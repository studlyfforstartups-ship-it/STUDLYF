import { findOne, find, insertOne, updateOne, newId, now } from './store.js';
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
  if (typeof value === 'string' && value.startsWith('/api/') && !value.includes('..') && !/\s/.test(value)) {
    return value.trim();
  }
  return validateUrl(value, 'URL', { max: 1000 });
}

/** MongoDB equivalent of SQL `SET col = COALESCE(?, col)`: skip null/undefined values. */
function setCoalesced(target, values) {
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined) target[key] = value;
  }
  return target;
}

/** Returns the full user document (safeUser picks the public fields). */
export async function getAuthUser(userId) {
  return findOne('users', { id: userId });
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
    avatar_file_id: user.avatar_file_id || null,
    profileImage: user.avatar_url || '',
    auth_provider: user.auth_provider || 'email',
    provider_account_id: user.provider_account_id || null,
    onboarding_completed: Boolean(user.onboarding_completed),
    account_status: user.account_status || 'active',
    created_at: user.created_at,
    updated_at: user.updated_at || null,
  };
}

async function roleProfile(role, userId) {
  if (!role) return null;
  if (role === 'founder') {
    const founder = (await findOne('founder_profiles', { user_id: userId })) || {};
    const startups = await find('startup_profiles', { owner_user_id: userId }, {
      sort: { updated_at: -1 },
      limit: 1,
    });
    const startup = startups[0] || {};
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
    const row = (await findOne('investor_profiles', { user_id: userId })) || {};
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
    const row = (await findOne(table, { user_id: userId })) || {};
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
export async function completionReport(user) {
  const role = user?.role || null;
  const p = role ? await roleProfile(role, user.id) : null;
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

/** NOTE: async (MongoDB lookups) — callers MUST await this. */
export async function onboardingStatus(user) {
  const role = user?.role || null;
  const completion = await completionReport(user);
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

/** NOTE: async — callers MUST await this. */
export async function buildAuthResponse(user) {
  return {
    token: signToken(user),
    user: safeUser(user),
    onboarding: await onboardingStatus(user),
  };
}

async function ensureRoleRow(userId, role, user) {
  const timestamp = now();
  if (role === 'founder') {
    if (!(await findOne('founder_profiles', { user_id: userId }))) {
      await insertOne('founder_profiles', { user_id: userId, updated_at: timestamp });
    }
  } else if (role === 'investor') {
    if (!(await findOne('investor_profiles', { user_id: userId }))) {
      await insertOne('investor_profiles', { user_id: userId, updated_at: timestamp });
    }
    if (!(await findOne('shortlists', { investor_user_id: userId }))) {
      await insertOne('shortlists', {
        id: newId('sl'),
        investor_user_id: userId,
        name: 'Primary Watchlist',
        created_at: timestamp,
      });
    }
  } else if (ROLE_TABLES[role]) {
    const table = ROLE_TABLES[role];
    if (!(await findOne(table, { user_id: userId }))) {
      await insertOne(table, {
        id: newId(role === 'mentor' ? 'mtr' : 'exp'),
        user_id: userId,
        name: user.full_name,
        email: user.email,
        expertise: '',
        industry: 'Cross-Sector',
        description: '',
        is_verified: 0,
        updated_at: timestamp,
      });
    }
  }
}

async function saveRoleProfile(user, body) {
  const role = user.role;
  const timestamp = now();
  await ensureRoleRow(user.id, role, user);

  const profileImage = asUrl(body.profileImage);
  if (profileImage) {
    await updateOne('users', { id: user.id }, { $set: { avatar_url: profileImage, updated_at: timestamp } });
  }

  if (role === 'founder') {
    const lookingFor = JSON.stringify(asArray(body.lookingFor));
    const founderSet = setCoalesced({ looking_for_json: lookingFor, updated_at: timestamp }, {
      bio: asText(body.bio) || null,
      linkedin: asUrl(body.linkedin) || null,
      city: asText(body.city) || null,
      state: asText(body.state) || null,
      location: [asText(body.city), asText(body.state)].filter(Boolean).join(', ') || null,
      profile_image_url: profileImage || null,
    });
    await updateOne('founder_profiles', { user_id: user.id }, { $set: founderSet });

    const startupFields = {
      name: asText(body.startupName),
      description: asText(body.startupDescription),
      industry: asText(body.industry),
      headquarters: asText(body.startupCity || body.headquarters),
      stateName: asText(body.startupState || body.state),
      website: asText(body.website),
      fundingStage: asText(body.stage || body.fundingStage),
    };
    const existing = await find('startup_profiles', { owner_user_id: user.id }, {
      sort: { updated_at: -1 },
      limit: 1,
    });
    const startup = existing[0];
    if (startup) {
      const startupSet = setCoalesced({ updated_at: timestamp }, {
        name: startupFields.name || null,
        description: startupFields.description || null,
        short_description: startupFields.description.slice(0, 180) || null,
        industry: startupFields.industry || null,
        headquarters: startupFields.headquarters || null,
        state_name: startupFields.stateName || null,
        website: startupFields.website || null,
        funding_stage: startupFields.fundingStage || null,
        founder_details: user.full_name,
      });
      await updateOne('startup_profiles', { id: startup.id }, { $set: startupSet });
    } else if (startupFields.name) {
      await insertOne('startup_profiles', {
        id: newId('stp'),
        owner_user_id: user.id,
        name: startupFields.name,
        short_description: startupFields.description.slice(0, 180),
        description: startupFields.description,
        industry: startupFields.industry || 'Other',
        state_id: 'ka',
        state_name: startupFields.stateName || 'Karnataka',
        headquarters: startupFields.headquarters || '',
        founder_details: user.full_name,
        funding_stage: startupFields.fundingStage || 'Idea',
        is_verified: 0,
        verification_status: 'User submitted',
        source_name: 'User submitted',
        provenance: 'Submitted directly by founder during onboarding',
        popularity_score: 55,
        created_at: timestamp,
        updated_at: timestamp,
      });
    }
  } else if (role === 'investor') {
    const investorSet = setCoalesced({ updated_at: timestamp }, {
      organization: asText(body.organization) || null,
      investor_type: asText(body.investorType) || null,
      website: asUrl(body.website) || null,
      location: [asText(body.city), asText(body.state)].filter(Boolean).join(', ') || null,
      city: asText(body.city) || null,
      state: asText(body.state) || null,
      bio: asText(body.bio) || null,
      linkedin: asUrl(body.linkedin) || null,
      investment_range: asText(body.investmentRange) || null,
      investment_experience: asText(body.investmentExperience) || null,
      portfolio_info: asText(body.portfolioInfo) || null,
      investment_preferences: asText(body.lookingForText || body.investmentPreferences) || null,
      preferred_industries_json: body.sectors ? JSON.stringify(asArray(body.sectors)) : null,
      investment_stages_json: body.stages ? JSON.stringify(asArray(body.stages)) : null,
      preferred_locations_json: body.preferredLocations ? JSON.stringify(asArray(body.preferredLocations)) : null,
      investment_interests_json: body.interests ? JSON.stringify(asArray(body.interests)) : null,
      geographic_preference: asText(body.geographicPreference) || null,
      looking_for_json: body.lookingFor ? JSON.stringify(asArray(body.lookingFor)) : null,
      profile_image_url: profileImage || null,
    });
    await updateOne('investor_profiles', { user_id: user.id }, { $set: investorSet });
  } else if (ROLE_TABLES[role]) {
    const table = ROLE_TABLES[role];
    const roleSet = setCoalesced({ updated_at: timestamp }, {
      name: asText(body.fullName) || null,
      description: asText(body.bio) || null,
      expertise: asText(body.expertise) || null,
      experience_years: asText(body.experienceYears) || null,
      industry: asText(body.industry) || null,
      organization: asText(body.currentDesignation) || null,
      availability: asText(body.availability) || null,
      linkedin: asUrl(body.linkedin) || null,
      website: asUrl(body.website) || null,
      city: asText(body.city) || null,
      state: asText(body.state) || null,
      current_designation: asText(body.currentDesignation) || null,
      previous_experience: asText(body.previousExperience) || null,
      skills_json: body.skills ? JSON.stringify(asArray(body.skills)) : null,
      help_founders_json: body.helpFounders ? JSON.stringify(asArray(body.helpFounders)) : null,
      profile_image_url: profileImage || null,
    });
    await updateOne(table, { user_id: user.id }, { $set: roleSet });
  }

  const fullName = asText(body.fullName);
  if (fullName) {
    await updateOne('users', { id: user.id }, { $set: { full_name: fullName, updated_at: timestamp } });
  }

  const refreshed = await getAuthUser(user.id);
  const report = await completionReport(refreshed);
  if (report.required.missing.length === 0) {
    await updateOne('users', { id: user.id }, { $set: { onboarding_completed: 1, updated_at: timestamp } });
  }
  return getAuthUser(user.id);
}

async function statusResponse(userId) {
  const user = await getAuthUser(userId);
  return {
    user: safeUser(user),
    onboarding: await onboardingStatus(user),
    profile: await roleProfile(user.role, user.id),
    completion: await completionReport(user),
  };
}

export function registerOnboardingRoutes(app) {
  app.get('/api/onboarding/status', requireAuth, async (req, res) => {
    res.json(await statusResponse(req.user.id));
  });

  app.post('/api/onboarding/role', requireAuth, async (req, res) => {
    const role = req.body?.role;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Choose a valid role: founder, investor, or mentor.' });
    }
    const timestamp = now();
    await updateOne('users', { id: req.user.id }, {
      $set: { role, onboarding_completed: 0, updated_at: timestamp },
    });
    const user = await getAuthUser(req.user.id);
    await ensureRoleRow(user.id, role, user);
    res.json(await statusResponse(user.id));
  });

  app.patch('/api/onboarding/profile', requireAuth, async (req, res) => {
    if (!req.user.role) {
      return res.status(400).json({ error: 'Select a role before completing your profile.' });
    }
    const user = await saveRoleProfile(req.user, req.body || {});
    res.json(await statusResponse(user.id));
  });

  for (const role of VALID_ROLES) {
    app.patch(`/api/onboarding/${role}`, requireAuth, async (req, res) => {
      if (req.user.role !== role) {
        return res.status(403).json({ error: 'This onboarding step does not match your role.' });
      }
      const user = await saveRoleProfile(req.user, req.body || {});
      res.json(await statusResponse(user.id));
    });
  }

  app.get('/api/profile', requireAuth, async (req, res) => {
    res.json(await statusResponse(req.user.id));
  });

  app.patch('/api/profile', requireAuth, async (req, res) => {
    const timestamp = now();
    const fullName = asText(req.body?.fullName);
    const phone = asText(req.body?.phone);
    const profileImage = asUrl(req.body?.profileImage);
    if (fullName || phone || profileImage) {
      const userSet = setCoalesced({ updated_at: timestamp }, {
        full_name: fullName || null,
        phone: phone || null,
        avatar_url: profileImage || null,
      });
      await updateOne('users', { id: req.user.id }, { $set: userSet });
    }
    if (req.user.role && req.body?.profile) {
      await saveRoleProfile(await getAuthUser(req.user.id), req.body.profile);
    }
    res.json(await statusResponse(req.user.id));
  });
}
