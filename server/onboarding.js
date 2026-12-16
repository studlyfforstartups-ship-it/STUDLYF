import crypto from 'node:crypto';
import { db } from './db.js';
import { requireAuth, signToken } from './auth.js';
import { text as validatedText, stringArray, url as validateUrl } from './validation.js';

const VALID_ROLES = ['founder', 'investor', 'mentor', 'expert'];
const ROLE_TABLES = { mentor: 'mentors', expert: 'experts' };

function parseJson(value, fallback = []) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function asArray(value) {
  try {
    return stringArray(value, 'value', { maxItems: 30, maxLength: 200 });
  } catch {
    return [];
  }
}

function asText(value) {
  return validatedText(value, 'value', { max: 4000 });
}

function asUrl(value) {
  if (value === undefined || value === null || value === '') return '';
  return validateUrl(value, 'URL', { max: 1000 });
}

export function getAuthUser(userId) {
  return db.prepare(`
    SELECT id, full_name, email, phone, role, email_verified, avatar_url,
           auth_provider, provider_account_id, onboarding_completed, token_version,
           account_status, created_at, updated_at
    FROM users WHERE id = ?
  `).get(userId);
}

export function safeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone || '',
    role: user.role || null,
    email_verified: Boolean(user.email_verified),
    avatar_url: user.avatar_url || '',
    profileImage: user.avatar_url || '',
    auth_provider: user.auth_provider || 'email',
    provider_account_id: user.provider_account_id || null,
    onboarding_completed: Boolean(user.onboarding_completed),
    account_status: user.account_status || 'active',
    created_at: user.created_at,
    updated_at: user.updated_at || null,
  };
}

function roleProfile(role, userId) {
  if (!role) return null;
  if (role === 'founder') {
    const founder = db.prepare('SELECT * FROM founder_profiles WHERE user_id = ?').get(userId) || {};
    const startup = db.prepare(
      'SELECT * FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1'
    ).get(userId) || {};
    return {
      ...founder,
      lookingFor: parseJson(founder.looking_for_json),
      profileImage: founder.profile_image_url || '',
      startup: {
        id: startup.id || null,
        name: startup.name || '',
        description: startup.description || '',
        industry: startup.industry || '',
        stage: startup.funding_stage || '',
        website: startup.website || '',
        headquarters: startup.headquarters || '',
        stateId: startup.state_id || '',
        stateName: startup.state_name || '',
      },
    };
  }
  if (role === 'investor') {
    const row = db.prepare('SELECT * FROM investor_profiles WHERE user_id = ?').get(userId) || {};
    return {
      ...row,
      preferredIndustries: parseJson(row.preferred_industries_json),
      investmentStages: parseJson(row.investment_stages_json),
      preferredLocations: parseJson(row.preferred_locations_json),
      investmentInterests: parseJson(row.investment_interests_json),
      lookingFor: parseJson(row.looking_for_json),
      profileImage: row.profile_image_url || '',
    };
  }
  if (role === 'mentor' || role === 'expert') {
    const table = ROLE_TABLES[role];
    const row = db.prepare(`SELECT * FROM ${table} WHERE user_id = ?`).get(userId) || {};
    return {
      ...row,
      skills: parseJson(row.skills_json),
      helpFounders: parseJson(row.help_founders_json),
      profileImage: row.profile_image_url || '',
    };
  }
  return null;
}

/** Required fields unlock the dashboard; optional fields can be skipped and finished later. */
export function completionReport(user) {
  const role = user?.role || null;
  const p = role ? roleProfile(role, user.id) : null;
  const checks = [];
  const add = (label, done, required) => checks.push({ label, done: Boolean(done), required });
  add('Full name', user?.full_name, true);

  if (role === 'founder') {
    add('Short bio', p?.bio, true);
    add('City', p?.city, true);
    add('State', p?.state, true);
    add('What you are looking for', p?.lookingFor?.length, false);
    add('Startup name', p?.startup?.name, true);
    add('Startup description', p?.startup?.description, true);
    add('Industry / sector', p?.startup?.industry, true);
    add('Startup location', p?.startup?.headquarters, false);
    add('Startup stage', p?.startup?.stage, false);
    add('Website', p?.startup?.website, false);
    add('LinkedIn', p?.linkedin, false);
    add('Profile photo', p?.profileImage, false);
  } else if (role === 'investor') {
    add('Short bio', p?.bio, true);
    add('City', p?.city, true);
    add('State', p?.state, true);
    add('Organization', p?.organization, true);
    add('Investor type', p?.investor_type, true);
    add('Preferred sectors', p?.preferredIndustries?.length, true);
    add('Investment stages', p?.investmentStages?.length, true);
    add('Investment interests', p?.investmentInterests?.length, false);
    add('Geographic preference', p?.geographic_preference, false);
    add('Website', p?.website, false);
    add('LinkedIn', p?.linkedin, false);
    add('Profile photo', p?.profileImage, false);
  } else if (role === 'mentor' || role === 'expert') {
    add('Short bio', p?.description, true);
    add('City', p?.city, true);
    add('State', p?.state, true);
    add('Areas of expertise', p?.expertise, true);
    add('Years of experience', p?.experience_years, true);
    add('Industry', p?.industry, true);
    add('Current designation', p?.current_designation, false);
    add('Previous experience', p?.previous_experience, false);
    add('Skills', p?.skills?.length, false);
    add('Help founders with', p?.helpFounders?.length, false);
    add('LinkedIn', p?.linkedin, false);
    add('Website', p?.website, false);
    add('Profile photo', p?.profileImage, false);
  }

  const required = checks.filter((c) => c.required);
  const optional = checks.filter((c) => !c.required);
  const done = checks.filter((c) => c.done).length;
  return {
    percent: checks.length ? Math.round((done / checks.length) * 100) : 0,
    required: {
      total: required.length,
      done: required.filter((c) => c.done).length,
      missing: required.filter((c) => !c.done).map((c) => c.label),
    },
    optional: {
      total: optional.length,
      done: optional.filter((c) => c.done).length,
      missing: optional.filter((c) => !c.done).map((c) => c.label),
    },
    fields: checks,
  };
}

export function onboardingStatus(user) {
  const role = user?.role || null;
  const completion = completionReport(user);
  let nextStep = 'done';
  if (!role) nextStep = 'role';
  else if (!user.onboarding_completed) nextStep = role;
  return {
    role,
    completed: Boolean(user?.onboarding_completed),
    profileCompletion: completion.percent,
    required: completion.required,
    optional: completion.optional,
    nextStep,
  };
}

export function buildAuthResponse(user) {
  return {
    token: signToken(user),
    user: safeUser(user),
    onboarding: onboardingStatus(user),
  };
}

function ensureRoleRow(userId, role, user) {
  const now = new Date().toISOString();
  if (role === 'founder') {
    if (!db.prepare('SELECT user_id FROM founder_profiles WHERE user_id = ?').get(userId)) {
      db.prepare('INSERT INTO founder_profiles (user_id, updated_at) VALUES (?, ?)').run(userId, now);
    }
  } else if (role === 'investor') {
    if (!db.prepare('SELECT user_id FROM investor_profiles WHERE user_id = ?').get(userId)) {
      db.prepare('INSERT INTO investor_profiles (user_id, updated_at) VALUES (?, ?)').run(userId, now);
    }
    if (!db.prepare("SELECT id FROM shortlists WHERE investor_user_id = ?").get(userId)) {
      db.prepare('INSERT INTO shortlists (id, investor_user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
        `sl-${crypto.randomUUID()}`,
        userId,
        'Primary Watchlist',
        now
      );
    }
  } else if (ROLE_TABLES[role]) {
    const table = ROLE_TABLES[role];
    if (!db.prepare(`SELECT id FROM ${table} WHERE user_id = ?`).get(userId)) {
      db.prepare(`
        INSERT INTO ${table} (id, user_id, name, email, expertise, industry, description, is_verified, updated_at)
        VALUES (?, ?, ?, ?, '', 'Cross-Sector', '', 0, ?)
      `).run(`${role === 'mentor' ? 'mtr' : 'exp'}-${crypto.randomUUID()}`, userId, user.full_name, user.email, now);
    }
  }
}

function saveRoleProfile(user, body) {
  const role = user.role;
  const now = new Date().toISOString();
  ensureRoleRow(user.id, role, user);

  const profileImage = asUrl(body.profileImage);
  if (profileImage) {
    db.prepare('UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?').run(profileImage, now, user.id);
  }

  if (role === 'founder') {
    const lookingFor = JSON.stringify(asArray(body.lookingFor));
    db.prepare(`
      UPDATE founder_profiles
      SET bio = COALESCE(?, bio), linkedin = COALESCE(?, linkedin),
          city = COALESCE(?, city), state = COALESCE(?, state),
          location = COALESCE(?, location), looking_for_json = ?,
          profile_image_url = COALESCE(?, profile_image_url), updated_at = ?
      WHERE user_id = ?
    `).run(
      asText(body.bio) || null,
      asUrl(body.linkedin) || null,
      asText(body.city) || null,
      asText(body.state) || null,
      [asText(body.city), asText(body.state)].filter(Boolean).join(', ') || null,
      lookingFor,
      profileImage || null,
      now,
      user.id
    );

    const startupFields = {
      name: asText(body.startupName),
      description: asText(body.startupDescription),
      industry: asText(body.industry),
      headquarters: asText(body.startupCity || body.headquarters),
      stateName: asText(body.startupState || body.state),
      website: asText(body.website),
      fundingStage: asText(body.stage || body.fundingStage),
    };
    const existing = db.prepare(
      'SELECT id FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1'
    ).get(user.id);
    if (existing) {
      db.prepare(`
        UPDATE startup_profiles SET
          name = COALESCE(?, name), description = COALESCE(?, description),
          short_description = COALESCE(?, short_description), industry = COALESCE(?, industry),
          headquarters = COALESCE(?, headquarters), state_name = COALESCE(?, state_name),
          website = COALESCE(?, website), funding_stage = COALESCE(?, funding_stage),
          founder_details = COALESCE(?, founder_details), updated_at = ?
        WHERE id = ?
      `).run(
        startupFields.name || null,
        startupFields.description || null,
        startupFields.description.slice(0, 180) || null,
        startupFields.industry || null,
        startupFields.headquarters || null,
        startupFields.stateName || null,
        startupFields.website || null,
        startupFields.fundingStage || null,
        user.full_name,
        now,
        existing.id
      );
    } else if (startupFields.name) {
      db.prepare(`
        INSERT INTO startup_profiles (
          id, owner_user_id, name, short_description, description, industry,
          state_id, state_name, headquarters, founder_details, funding_stage,
          is_verified, verification_status, source_name, provenance, popularity_score,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'ka', ?, ?, ?, ?, 0, 'User submitted', 'User submitted',
          'Submitted directly by founder during onboarding', 55, ?, ?)
      `).run(
        `stp-${crypto.randomUUID()}`,
        user.id,
        startupFields.name,
        startupFields.description.slice(0, 180),
        startupFields.description,
        startupFields.industry || 'Other',
        startupFields.stateName || 'Karnataka',
        startupFields.headquarters || '',
        user.full_name,
        startupFields.fundingStage || 'Idea',
        now,
        now
      );
    }
  } else if (role === 'investor') {
    db.prepare(`
      UPDATE investor_profiles SET
        organization = COALESCE(?, organization), investor_type = COALESCE(?, investor_type),
        website = COALESCE(?, website), location = COALESCE(?, location),
        city = COALESCE(?, city), state = COALESCE(?, state), bio = COALESCE(?, bio),
        linkedin = COALESCE(?, linkedin), investment_range = COALESCE(?, investment_range),
        investment_experience = COALESCE(?, investment_experience),
        portfolio_info = COALESCE(?, portfolio_info),
        investment_preferences = COALESCE(?, investment_preferences),
        preferred_industries_json = COALESCE(?, preferred_industries_json),
        investment_stages_json = COALESCE(?, investment_stages_json),
        preferred_locations_json = COALESCE(?, preferred_locations_json),
        investment_interests_json = COALESCE(?, investment_interests_json),
        geographic_preference = COALESCE(?, geographic_preference),
        looking_for_json = COALESCE(?, looking_for_json),
        profile_image_url = COALESCE(?, profile_image_url), updated_at = ?
      WHERE user_id = ?
    `).run(
      asText(body.organization) || null,
      asText(body.investorType) || null,
      asUrl(body.website) || null,
      [asText(body.city), asText(body.state)].filter(Boolean).join(', ') || null,
      asText(body.city) || null,
      asText(body.state) || null,
      asText(body.bio) || null,
      asUrl(body.linkedin) || null,
      asText(body.investmentRange) || null,
      asText(body.investmentExperience) || null,
      asText(body.portfolioInfo) || null,
      asText(body.lookingForText || body.investmentPreferences) || null,
      body.sectors ? JSON.stringify(asArray(body.sectors)) : null,
      body.stages ? JSON.stringify(asArray(body.stages)) : null,
      body.preferredLocations ? JSON.stringify(asArray(body.preferredLocations)) : null,
      body.interests ? JSON.stringify(asArray(body.interests)) : null,
      asText(body.geographicPreference) || null,
      body.lookingFor ? JSON.stringify(asArray(body.lookingFor)) : null,
      profileImage || null,
      now,
      user.id
    );
  } else if (ROLE_TABLES[role]) {
    const table = ROLE_TABLES[role];
    db.prepare(`
      UPDATE ${table} SET
        name = COALESCE(?, name), description = COALESCE(?, description),
        expertise = COALESCE(?, expertise), experience_years = COALESCE(?, experience_years),
        industry = COALESCE(?, industry), organization = COALESCE(?, organization),
        availability = COALESCE(?, availability), linkedin = COALESCE(?, linkedin),
        website = COALESCE(?, website), city = COALESCE(?, city), state = COALESCE(?, state),
        current_designation = COALESCE(?, current_designation),
        previous_experience = COALESCE(?, previous_experience),
        skills_json = COALESCE(?, skills_json), help_founders_json = COALESCE(?, help_founders_json),
        profile_image_url = COALESCE(?, profile_image_url), updated_at = ?
      WHERE user_id = ?
    `).run(
      asText(body.fullName) || null,
      asText(body.bio) || null,
      asText(body.expertise) || null,
      asText(body.experienceYears) || null,
      asText(body.industry) || null,
      asText(body.currentDesignation) || null,
      asText(body.availability) || null,
      asUrl(body.linkedin) || null,
      asUrl(body.website) || null,
      asText(body.city) || null,
      asText(body.state) || null,
      asText(body.currentDesignation) || null,
      asText(body.previousExperience) || null,
      body.skills ? JSON.stringify(asArray(body.skills)) : null,
      body.helpFounders ? JSON.stringify(asArray(body.helpFounders)) : null,
      profileImage || null,
      now,
      user.id
    );
  }

  const fullName = asText(body.fullName);
  if (fullName) {
    db.prepare('UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?').run(fullName, now, user.id);
  }

  const refreshed = getAuthUser(user.id);
  const report = completionReport(refreshed);
  if (report.required.missing.length === 0) {
    db.prepare('UPDATE users SET onboarding_completed = 1, updated_at = ? WHERE id = ?').run(now, user.id);
  }
  return getAuthUser(user.id);
}

function statusResponse(userId) {
  const user = getAuthUser(userId);
  return {
    user: safeUser(user),
    onboarding: onboardingStatus(user),
    profile: roleProfile(user.role, user.id),
    completion: completionReport(user),
  };
}

export function registerOnboardingRoutes(app) {
  app.get('/api/onboarding/status', requireAuth, (req, res) => {
    res.json(statusResponse(req.user.id));
  });

  app.post('/api/onboarding/role', requireAuth, (req, res) => {
    const role = req.body?.role;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Choose a valid role: founder, investor, or mentor.' });
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET role = ?, onboarding_completed = 0, updated_at = ? WHERE id = ?')
      .run(role, now, req.user.id);
    const user = getAuthUser(req.user.id);
    ensureRoleRow(user.id, role, user);
    res.json(statusResponse(user.id));
  });

  app.patch('/api/onboarding/profile', requireAuth, (req, res) => {
    if (!req.user.role) {
      return res.status(400).json({ error: 'Select a role before completing your profile.' });
    }
    const user = saveRoleProfile(req.user, req.body || {});
    res.json(statusResponse(user.id));
  });

  for (const role of VALID_ROLES) {
    app.patch(`/api/onboarding/${role}`, requireAuth, (req, res) => {
      if (req.user.role !== role) {
        return res.status(403).json({ error: 'This onboarding step does not match your role.' });
      }
      const user = saveRoleProfile(req.user, req.body || {});
      res.json(statusResponse(user.id));
    });
  }

  app.get('/api/profile', requireAuth, (req, res) => {
    res.json(statusResponse(req.user.id));
  });

  app.patch('/api/profile', requireAuth, (req, res) => {
    const now = new Date().toISOString();
    const fullName = asText(req.body?.fullName);
    const phone = asText(req.body?.phone);
    const profileImage = asUrl(req.body?.profileImage);
    if (fullName || phone || profileImage) {
      db.prepare(`
        UPDATE users SET
          full_name = COALESCE(?, full_name),
          phone = COALESCE(?, phone),
          avatar_url = COALESCE(?, avatar_url),
          updated_at = ?
        WHERE id = ?
      `).run(fullName || null, phone || null, profileImage || null, now, req.user.id);
    }
    if (req.user.role && req.body?.profile) {
      saveRoleProfile(getAuthUser(req.user.id), req.body.profile);
    }
    res.json(statusResponse(req.user.id));
  });
}
