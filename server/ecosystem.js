import crypto from 'node:crypto';
import { db } from './db.js';
import { requireAuth, requireRole } from './auth.js';
import { createNotificationAndEmail } from './services/emailService.js';

const OPPORTUNITY_CATEGORIES = [
  'Grant',
  'Government Scheme',
  'Accelerator',
  'Incubator',
  'Competition',
  'Startup Credits',
];

const OPPORTUNITY_STATUSES = ['Draft', 'Published', 'Archived'];
const OPPORTUNITY_APPLICATION_STATUSES = [
  'Draft',
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Accepted',
  'Rejected',
  'Withdrawn',
];

const MEETING_RESPONSE_STATUSES = [
  'Confirmed',
  'Accepted',
  'Declined',
  'Cancelled',
  'Completed',
  'Reschedule Requested',
];

const INVESTMENT_STAGES = [
  'Proposal',
  'Accepted Proposal',
  'Due Diligence',
  'Agreement Pending',
  'External Execution Pending',
];

const LEGAL_DISCLAIMER =
  'STUDLYF facilitates introductions and tracks non-binding workflow stages. It does not execute legally binding investment agreements, hold funds, or transfer money. Legal documentation and settlement must be completed independently with qualified professionals.';

const nowIso = () => new Date().toISOString();
const uid = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const str = (value) => (typeof value === 'string' ? value.trim() : '');
const jsonArr = (value) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function safeUrl(value) {
  const raw = str(value);
  if (!raw) return '';
  try {
    const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function validIsoDate(value) {
  if (!str(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime());
}

async function notify({ userId, type, title, body }) {
  if (!userId) return null;
  const user = await db.prepare('SELECT id, email FROM users WHERE id = ?').get(userId);
  if (!user) return null;
  return createNotificationAndEmail({
    userId: user.id,
    recipientEmail: user.email,
    type,
    title,
    body,
  });
}

function audit(helpers, payload) {
  if (typeof helpers?.audit === 'function') {
    helpers.audit({ actorUserId: null, actorRole: '', ...payload });
  }
}

function formatOpportunity(row) {
  if (!row) return null;
  const officialUrl = row.application_url || row.source_url || row.website || '';
  return {
    id: row.id,
    title: row.title,
    provider: row.provider,
    category: row.category || 'Grant',
    description: row.description || '',
    supportSummary: row.support_summary || '',
    offer: row.offer_text || row.funding_amount || '',
    fundingAmount: row.funding_amount || '',
    amount: row.funding_amount || row.offer_text || '',
    eligibility: row.eligibility || '',
    deadline: row.deadline || '',
    expiryDate: row.expiry_date || '',
    location: row.location_restriction || 'India',
    sector: row.industry || 'All Sectors',
    sectors: jsonArr(row.sectors_json),
    stage: row.startup_stage || 'Early Stage',
    stages: jsonArr(row.stages_json),
    officialUrl,
    applicationUrl: officialUrl,
    website: row.website || '',
    source: row.source_name || row.provider || '',
    sourceUrl: row.source_url || '',
    logo: row.logo_doc_id ? `/api/public/logos/${row.logo_doc_id}` : row.logo_url || '',
    logoUrl: row.logo_url || '',
    logoDocId: row.logo_doc_id || null,
    status: row.status || 'Open',
    publishStatus: row.publish_status || 'Published',
    isFeatured: Boolean(row.is_featured),
    verificationStatus: row.verification_status || '',
    requiredDocuments: row.required_documents || '',
    openingDate: row.opening_date || '',
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

async function opportunityWhere(req) {
  const { q, category, sector, stage, location, sort = 'deadline' } = req.query;
  let rows = (await db
    .prepare("SELECT * FROM grants WHERE COALESCE(publish_status, 'Published') = 'Published' AND COALESCE(status, 'Open') != 'Closed'")
    .all())
    .map(formatOpportunity);

  const search = str(q).toLowerCase();
  if (search) {
    rows = rows.filter((r) =>
      [r.title, r.provider, r.description, r.eligibility, r.sector, r.category, r.offer]
        .join(' ')
        .toLowerCase()
        .includes(search)
    );
  }
  if (category && category !== 'All') rows = rows.filter((r) => r.category === category);
  if (sector && sector !== 'All Sectors') {
    rows = rows.filter(
      (r) =>
        r.sector === sector ||
        r.sector === 'All Sectors' ||
        r.sectors.includes(sector)
    );
  }
  if (stage && stage !== 'All Stages') {
    rows = rows.filter(
      (r) =>
        r.stage === stage ||
        r.stage === 'All Stages' ||
        r.stages.includes(stage)
    );
  }
  if (location && location !== 'All') {
    const loc = String(location).toLowerCase();
    rows = rows.filter((r) => r.location.toLowerCase().includes(loc) || r.location === 'India');
  }

  if (sort === 'newest') rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  else if (sort === 'title') rows.sort((a, b) => a.title.localeCompare(b.title));
  else rows.sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  return rows;
}

function allowedChatPair(roleA, roleB) {
  const roles = [roleA, roleB].sort().join(':');
  return ['founder:investor', 'founder:mentor', 'expert:founder'].includes(roles);
}

async function getConversationSummary(conversation, viewerId) {
  const otherId =
    conversation.participant_a_user_id === viewerId
      ? conversation.participant_b_user_id
      : conversation.participant_a_user_id;
  const other = await db
    .prepare('SELECT id, full_name, email, role, avatar_url FROM users WHERE id = ?')
    .get(otherId);
  const otherProfile =
    other?.role === 'investor'
      ? await db.prepare('SELECT organization FROM investor_profiles WHERE user_id = ?').get(otherId)
      : other && ['mentor', 'expert'].includes(other.role)
        ? await db.prepare('SELECT name, organization, expertise FROM ' + (other.role === 'mentor' ? 'mentors' : 'experts') + ' WHERE user_id = ?').get(otherId)
        : null;

  const lastMessage = await db
    .prepare('SELECT id, body, sender_user_id, attachment_doc_id, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(conversation.id);

  const unreadCount = (await db
    .prepare('SELECT COUNT(*) AS cnt FROM messages WHERE conversation_id = ? AND sender_user_id != ? AND read_at IS NULL')
    .get(conversation.id, viewerId)).cnt;

  return {
    id: conversation.id,
    contextType: conversation.context_type,
    contextId: conversation.context_id,
    otherUser: other
      ? {
          id: other.id,
          fullName: other.full_name,
          role: other.role,
          avatarUrl: other.avatar_url || '',
          organization: otherProfile?.organization || '',
          expertise: otherProfile?.expertise || '',
        }
      : null,
    lastMessage: lastMessage
      ? { ...lastMessage, isMine: lastMessage.sender_user_id === viewerId }
      : null,
    unreadCount,
    createdAt: conversation.created_at,
    updatedAt: conversation.updated_at,
    lastMessageAt: conversation.last_message_at,
  };
}

async function getOrCreateConversation(userA, userB, { contextType = 'ecosystem', contextId = '' } = {}) {
  const [a, b] = [userA.id, userB.id].sort();
  const existing = await db
    .prepare('SELECT * FROM conversations WHERE participant_a_user_id = ? AND participant_b_user_id = ?')
    .get(a, b);
  if (existing) return existing;
  const now = nowIso();
  const id = uid('cnv');
  await db.prepare(`
    INSERT INTO conversations (id, participant_a_user_id, participant_b_user_id, context_type, context_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, a, b, contextType, String(contextId || ''), now, now);
  return await db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
}

async function formatMeeting(row, viewerId) {
  const otherId =
    row.founder_user_id === viewerId ? row.target_user_id || row.investor_user_id : row.founder_user_id;
  const other = otherId
    ? await db.prepare('SELECT id, full_name, email, role, avatar_url FROM users WHERE id = ?').get(otherId)
    : null;
  let otherProfile = null;
  if (other?.role === 'investor') {
    otherProfile = await db.prepare('SELECT organization FROM investor_profiles WHERE user_id = ?').get(other.id);
  } else if (other && ['mentor', 'expert'].includes(other.role)) {
    otherProfile = await db.prepare(`SELECT organization, expertise FROM ${other.role === 'mentor' ? 'mentors' : 'experts'} WHERE user_id = ?`).get(other.id);
  }
  const startup = row.startup_id
    ? await db.prepare('SELECT name FROM startup_profiles WHERE id = ?').get(row.startup_id)
    : null;
  const isPast = new Date(row.scheduled_at).getTime() < Date.now();
  return {
    ...row,
    participants: jsonArr(row.participants_json),
    otherUser: other
      ? {
          id: other.id,
          fullName: other.full_name,
          role: other.role,
          avatarUrl: other.avatar_url || '',
          organization: otherProfile?.organization || '',
          expertise: otherProfile?.expertise || '',
        }
      : null,
    startupName: startup?.name || '',
    isPast,
    isMine: row.founder_user_id === viewerId,
  };
}

async function recordOpportunityApplicationHistory({ applicationId, fromStatus, toStatus, note = '', actorUserId = null }) {
  await db.prepare(`
    INSERT INTO opportunity_application_history (id, application_id, from_status, to_status, note, actor_user_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uid('oah'), applicationId, fromStatus || null, toStatus, str(note), actorUserId, nowIso());
}

async function founderProfilePayload(user) {
  const profile = await db.prepare('SELECT * FROM founder_profiles WHERE user_id = ?').get(user.id) || {};
  const startup = await db
    .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1')
    .get(user.id);
  return {
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
      avatarUrl: user.avatar_url || '',
    },
    profile: {
      bio: profile.bio || '',
      linkedin: profile.linkedin || '',
      location: profile.location || '',
      website: profile.website || '',
      twitter: profile.twitter || '',
      github: profile.github || '',
      instagram: profile.instagram || '',
      startupSector: profile.startup_sector || '',
      startupStage: profile.startup_stage || '',
    },
    startup: startup
      ? {
          id: startup.id,
          name: startup.name,
          logoDocId: startup.logo_doc_id || null,
          logoUrl: startup.logo_doc_id ? `/api/public/logos/${startup.logo_doc_id}` : startup.logo_url || '',
          description: startup.description || '',
          shortDescription: startup.short_description || '',
          problemStatement: startup.problem_statement || '',
          solutionUvp: startup.solution_uvp || '',
          industry: startup.industry || '',
          fundingStage: startup.funding_stage || '',
          fundingRequirements: startup.funding_requirements || '',
          location: `${startup.headquarters || ''}, ${startup.state_name || ''}`.trim(),
          headquarters: startup.headquarters || '',
          stateName: startup.state_name || '',
          website: startup.website || '',
          teamMembers: jsonArr(startup.team_members_json),
          pitchDeckDocId: startup.pitch_deck_doc_id || null,
          startupStatus: startup.startup_status || 'Active',
          verificationStatus: startup.verification_status || '',
        }
      : null,
  };
}

export async function registerEcosystemRoutes(app, helpers = {}) {
  // ------------------------------------------------------------------
  // NOTIFICATIONS
  // ------------------------------------------------------------------
  app.get('/api/notifications', requireAuth, async (req, res) => {
    const notifications = await db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
      .all(req.user.id);
    const unreadCount = (await db
      .prepare('SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.user.id)).cnt;
    res.json({ notifications, unreadCount });
  });

  app.patch('/api/notifications/read-all', requireAuth, async (req, res) => {
    await db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(req.user.id);
    res.json({ ok: true, unreadCount: 0 });
  });

  // ------------------------------------------------------------------
  // OPPORTUNITY DISCOVERY (PUBLIC + FOUNDER PERSONALISATION)
  // ------------------------------------------------------------------
  app.get('/api/opportunities/catalog', async (req, res) => {
    const opportunities = await opportunityWhere(req);
    res.json({ opportunities, categories: OPPORTUNITY_CATEGORIES });
  });

  app.get('/api/opportunities/:id', async (req, res) => {
    const row = await db.prepare('SELECT * FROM grants WHERE id = ?').get(req.params.id);
    if (!row || (row.publish_status || 'Published') !== 'Published') {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    res.json({ opportunity: formatOpportunity(row) });
  });

  app.post('/api/opportunities/:id/save', requireAuth, requireRole('founder'), async (req, res) => {
    const opp = await db.prepare("SELECT id, title FROM grants WHERE id = ? AND COALESCE(publish_status, 'Published') = 'Published'").get(req.params.id);
    if (!opp) return res.status(404).json({ error: 'Opportunity not found.' });
    await db.prepare('INSERT OR IGNORE INTO saved_grants (user_id, grant_id, saved_at) VALUES (?, ?, ?)').run(
      req.user.id,
      opp.id,
      nowIso()
    );
    res.json({ ok: true, saved: true, opportunityId: opp.id });
  });

  app.delete('/api/opportunities/:id/save', requireAuth, requireRole('founder'), async (req, res) => {
    await db.prepare('DELETE FROM saved_grants WHERE user_id = ? AND grant_id = ?').run(req.user.id, req.params.id);
    res.json({ ok: true, saved: false, opportunityId: req.params.id });
  });

  app.get('/api/founder/opportunities', requireAuth, requireRole('founder'), async (req, res) => {
    const opportunities = await opportunityWhere(req);
    const savedIds = (await db
      .prepare('SELECT grant_id FROM saved_grants WHERE user_id = ?')
      .all(req.user.id))
      .map((r) => r.grant_id);
    const applications = await Promise.all(((await db
      .prepare(`
        SELECT ga.*, g.title AS opportunity_title, g.provider AS opportunity_provider,
               g.category AS opportunity_category, g.deadline AS opportunity_deadline,
               g.source_url AS opportunity_source_url, g.application_url AS opportunity_application_url
        FROM grant_applications ga
        JOIN grants g ON g.id = ga.grant_id
        WHERE ga.founder_user_id = ?
        ORDER BY ga.created_at DESC
      `)
      .all(req.user.id))
      .map(async (a) => ({
        ...a,
        history: await db
          .prepare('SELECT * FROM opportunity_application_history WHERE application_id = ? ORDER BY created_at DESC')
          .all(a.id),
      }))));
    res.json({ opportunities, savedIds, applications, categories: OPPORTUNITY_CATEGORIES });
  });

  app.post('/api/founder/opportunities/:id/apply', requireAuth, requireRole('founder'), async (req, res) => {
    const opp = await db
      .prepare("SELECT * FROM grants WHERE id = ? AND COALESCE(publish_status, 'Published') = 'Published'")
      .get(req.params.id);
    if (!opp) return res.status(404).json({ error: 'Opportunity not found.' });

    const { statement, notes = '', documentId = '', startupId = '', status = 'Submitted' } = req.body || {};
    if (!OPPORTUNITY_APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }
    if (status !== 'Draft' && !str(statement)) {
      return res.status(400).json({ error: 'Please describe why your startup is a fit before submitting.' });
    }
    if (documentId) {
      const doc = await db.prepare('SELECT id FROM uploaded_documents WHERE id = ? AND owner_user_id = ?').get(documentId, req.user.id);
      if (!doc) return res.status(403).json({ error: 'Document not owned by you.' });
    }
    const ownedStartup = await db
      .prepare('SELECT id FROM startup_profiles WHERE id = ? AND owner_user_id = ?')
      .get(startupId, req.user.id) ||
      await db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1').get(req.user.id);

    const id = uid('oapp');
    const now = nowIso();
    await db.prepare(`
      INSERT INTO grant_applications (id, grant_id, founder_user_id, startup_id, statement, document_id, status, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, opp.id, req.user.id, ownedStartup?.id || null, str(statement), documentId || null, status, str(notes), now, now);

    await recordOpportunityApplicationHistory({
      applicationId: id,
      fromStatus: null,
      toStatus: status,
      note: str(notes) || (status === 'Draft' ? 'Draft saved' : 'Application submitted'),
      actorUserId: req.user.id,
    });

    const admins = await db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const admin of admins) {
      await notify({
        userId: admin.id,
        type: 'opportunity_application',
        title: `New ${status === 'Draft' ? 'Draft' : 'Application'}: ${opp.title}`,
        body: `${req.user.full_name} ${status === 'Draft' ? 'saved a draft for' : 'applied to'} "${opp.title}".`,
      });
    }

    res.status(201).json({ id, status, opportunityId: opp.id, createdAt: now });
  });

  app.patch('/api/founder/opportunity-applications/:id', requireAuth, requireRole('founder'), async (req, res) => {
    const appRow = await db
      .prepare('SELECT * FROM grant_applications WHERE id = ? AND founder_user_id = ?')
      .get(req.params.id, req.user.id);
    if (!appRow) return res.status(404).json({ error: 'Application not found.' });

    const { status, statement, notes } = req.body || {};
    const nextStatus = status || appRow.status;
    if (!OPPORTUNITY_APPLICATION_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }
    if (!['Draft', 'Submitted', 'Withdrawn'].includes(nextStatus)) {
      return res.status(403).json({ error: 'Only founders can save drafts, submit, or withdraw applications.' });
    }
    const now = nowIso();
    await db.prepare(`
      UPDATE grant_applications
      SET status = ?, statement = ?, notes = ?, updated_at = ?
      WHERE id = ?
    `).run(nextStatus, str(statement) || appRow.statement, str(notes) || appRow.notes, now, appRow.id);

    if (nextStatus !== appRow.status) {
      await recordOpportunityApplicationHistory({
        applicationId: appRow.id,
        fromStatus: appRow.status,
        toStatus: nextStatus,
        note: str(notes),
        actorUserId: req.user.id,
      });
    }
    res.json({ ok: true, status: nextStatus });
  });

  app.delete('/api/documents/:id', requireAuth, async (req, res) => {
    const doc = await db.prepare('SELECT * FROM uploaded_documents WHERE id = ?').get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    if (doc.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own documents.' });
    }
    const referenced = await db.prepare(`
      SELECT 1 AS used FROM startup_profiles WHERE logo_doc_id = ? OR pitch_deck_doc_id = ? OR financial_doc_id = ? OR dpiit_certificate_doc_id = ?
      UNION ALL SELECT 1 FROM investment_offers WHERE attachment_doc_id = ?
      UNION ALL SELECT 1 FROM assignments WHERE attachment_doc_id = ? OR submission_doc_id = ?
      UNION ALL SELECT 1 FROM founder_stories WHERE video_doc_id = ? OR thumbnail_doc_id = ?
      LIMIT 1
    `).get(doc.id, doc.id, doc.id, doc.id, doc.id, doc.id, doc.id, doc.id, doc.id);
    if (referenced) {
      return res.status(400).json({ error: 'This document is linked to a profile, offer, assignment, or story. Replace it before deleting.' });
    }
    await db.prepare('DELETE FROM uploaded_documents WHERE id = ?').run(doc.id);
    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'DOCUMENT_DELETED', targetType: 'document', targetId: doc.id });
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // FOUNDER PROFILE & JOURNEY
  // ------------------------------------------------------------------
  app.get('/api/founder/profile', requireAuth, requireRole('founder'), async (req, res) => {
    res.json(await founderProfilePayload(req.user));
  });

  app.put('/api/founder/profile', requireAuth, requireRole('founder'), async (req, res) => {
    const {
      fullName,
      phone,
      avatarUrl,
      bio,
      linkedin,
      website,
      twitter,
      github,
      instagram,
      location,
      startupSector,
      startupStage,
      startupName,
      startupDescription,
      startupIndustry,
      startupWebsite,
      startupStatus,
    } = req.body || {};

    if (fullName !== undefined && !str(fullName)) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }
    const now = nowIso();
    await db.prepare('UPDATE users SET full_name = ?, phone = ?, avatar_url = ? WHERE id = ?').run(
      str(fullName) || req.user.full_name,
      str(phone),
      safeUrl(avatarUrl),
      req.user.id
    );
    await db.prepare(`
      INSERT INTO founder_profiles (user_id, bio, linkedin, location, website, twitter, github, instagram, startup_sector, startup_stage)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        bio = excluded.bio, linkedin = excluded.linkedin, location = excluded.location,
        website = excluded.website, twitter = excluded.twitter, github = excluded.github,
        instagram = excluded.instagram, startup_sector = excluded.startup_sector,
        startup_stage = excluded.startup_stage
    `).run(
      req.user.id,
      str(bio),
      safeUrl(linkedin),
      str(location),
      safeUrl(website),
      safeUrl(twitter),
      safeUrl(github),
      safeUrl(instagram),
      str(startupSector),
      str(startupStage)
    );

    const startup = await db
      .prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(req.user.id);
    if (startup && (startupName || startupDescription || startupIndustry || startupWebsite || startupStatus)) {
      await db.prepare(`
        UPDATE startup_profiles
        SET name = COALESCE(?, name), description = COALESCE(?, description),
            short_description = CASE WHEN ? IS NOT NULL THEN SUBSTR(?, 1, 180) ELSE short_description END,
            industry = COALESCE(?, industry), website = COALESCE(?, website),
            startup_status = COALESCE(?, startup_status), updated_at = ?
        WHERE id = ? AND owner_user_id = ?
      `).run(
        str(startupName) || null,
        str(startupDescription) || null,
        str(startupDescription) || null,
        str(startupDescription) || null,
        str(startupIndustry) || null,
        startupWebsite !== undefined ? safeUrl(startupWebsite) : null,
        str(startupStatus) || null,
        now,
        startup.id,
        req.user.id
      );
    }

    const updatedUser = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json(await founderProfilePayload(updatedUser));
  });

  app.get('/api/founder/journey', requireAuth, requireRole('founder'), async (req, res) => {
    const startup = await db
      .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(req.user.id);
    const founderProfile = await db.prepare('SELECT * FROM founder_profiles WHERE user_id = ?').get(req.user.id);
    const savedCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM saved_grants WHERE user_id = ?').get(req.user.id)).cnt;
    const appCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM grant_applications WHERE founder_user_id = ?').get(req.user.id)).cnt;
    const investorAppCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM startup_applications WHERE founder_user_id = ?').get(req.user.id)).cnt;
    const meetingCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM meetings WHERE founder_user_id = ?').get(req.user.id)).cnt;
    const mentorRequestCount = (await db.prepare('SELECT COUNT(*) AS cnt FROM mentorship_requests WHERE requester_user_id = ?').get(req.user.id)).cnt;

    const computed = {
      '01:idea:problem': Boolean(startup?.problem_statement),
      '01:idea:solution': Boolean(startup?.solution_uvp),
      '01:idea:profile': Boolean(founderProfile?.bio && req.user.full_name),
      '02:register:startup': Boolean(startup),
      '02:register:details': Boolean(startup?.description && startup?.industry && startup?.headquarters),
      '02:register:team': jsonArr(startup?.team_members_json).length > 0,
      '03:fund:deck': Boolean(startup?.pitch_deck_doc_id),
      '03:fund:requirements': Boolean(startup?.funding_requirements),
      '03:fund:applications': investorAppCount > 0,
      '04:build:website': Boolean(startup?.website),
      '04:build:product': Boolean(startup?.product_info),
      '04:build:traction': Boolean(startup?.traction),
      '05:grow:opportunities': savedCount > 0,
      '05:grow:grant-application': appCount > 0,
      '05:grow:mentor': mentorRequestCount > 0,
      '06:scale:meetings': meetingCount > 0,
      '06:scale:offers': (await db.prepare('SELECT COUNT(*) AS cnt FROM investment_offers WHERE founder_user_id = ?').get(req.user.id)).cnt > 0,
      '07:growth:verified': Boolean(startup?.is_verified),
    };

    const manual = {};
    for (const row of await db.prepare('SELECT * FROM founder_journey_progress WHERE user_id = ?').all(req.user.id)) {
      manual[`${row.stage_key}:${row.step_key}`] = Boolean(row.completed);
    }
    res.json({ computed, manual, savedCount, applicationCount: appCount + investorAppCount });
  });

  app.put('/api/founder/journey', requireAuth, requireRole('founder'), async (req, res) => {
    const { stageKey, stepKey, completed } = req.body || {};
    if (!str(stageKey) || !str(stepKey)) {
      return res.status(400).json({ error: 'Stage and step are required.' });
    }
    await db.prepare(`
      INSERT INTO founder_journey_progress (user_id, stage_key, step_key, completed, completed_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id, stage_key, step_key) DO UPDATE SET
        completed = excluded.completed,
        completed_at = excluded.completed
    `).run(req.user.id, str(stageKey), str(stepKey), completed ? 1 : 0, completed ? nowIso() : null);
    res.json({ ok: true, stageKey, stepKey, completed: Boolean(completed) });
  });

  // ------------------------------------------------------------------
  // MESSAGING (PERSISTED, AUTHORIZED, ONE-TO-ONE)
  // ------------------------------------------------------------------
  app.get('/api/messages/conversations', requireAuth, async (req, res) => {
    if (req.user.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts do not use member messaging.' });
    }
    const conversations = await db
      .prepare(`
        SELECT * FROM conversations
        WHERE participant_a_user_id = ? OR participant_b_user_id = ?
        ORDER BY COALESCE(last_message_at, updated_at) DESC
      `)
      .all(req.user.id, req.user.id);
    const conversationSummaries = await Promise.all(
      conversations.map((c) => getConversationSummary(c, req.user.id))
    );
    const unreadCount = conversationSummaries.reduce((sum, c) => sum + c.unreadCount, 0);
    res.json({ conversations: conversationSummaries, unreadCount });
  });

  app.post('/api/messages/conversations', requireAuth, async (req, res) => {
    const { targetUserId, contextType = 'ecosystem', contextId = '', initialMessage = '' } = req.body || {};
    if (!targetUserId || targetUserId === req.user.id) {
      return res.status(400).json({ error: 'Select another member to message.' });
    }
    if (req.user.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts do not use member messaging.' });
    }
    const target = await db.prepare('SELECT id, full_name, email, role FROM users WHERE id = ?').get(targetUserId);
    if (!target) return res.status(404).json({ error: 'Recipient not found.' });
    if (!allowedChatPair(req.user.role, target.role)) {
      return res.status(403).json({ error: 'Messaging is available between founders, investors, mentors, and experts only.' });
    }

    const conversation = await getOrCreateConversation(req.user, target, { contextType, contextId });
    if (str(initialMessage)) {
      const now = nowIso();
      const messageId = uid('msg');
      await db.prepare(`
        INSERT INTO messages (id, conversation_id, sender_user_id, body, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(messageId, conversation.id, req.user.id, str(initialMessage), now);
      await db.prepare('UPDATE conversations SET last_message_at = ?, updated_at = ? WHERE id = ?').run(now, now, conversation.id);
      await notify({
        userId: target.id,
        type: 'new_message',
        title: `New message from ${req.user.full_name}`,
        body: str(initialMessage).slice(0, 240),
      });
    }
    const fresh = await db.prepare('SELECT * FROM conversations WHERE id = ?').get(conversation.id);
    res.status(201).json({ conversation: await getConversationSummary(fresh, req.user.id) });
  });

  app.get('/api/messages/conversations/:id', requireAuth, async (req, res) => {
    const conversation = await db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    if (conversation.participant_a_user_id !== req.user.id && conversation.participant_b_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You cannot access this conversation.' });
    }
    const messages = (await db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(conversation.id))
      .map((m) => ({
        ...m,
        isMine: m.sender_user_id === req.user.id,
        attachmentUrl: m.attachment_doc_id ? `/api/documents/${m.attachment_doc_id}?token=` : null,
      }));
    res.json({ conversation: await getConversationSummary(conversation, req.user.id), messages });
  });

  app.post('/api/messages/conversations/:id/messages', requireAuth, async (req, res) => {
    const conversation = await db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    if (conversation.participant_a_user_id !== req.user.id && conversation.participant_b_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You cannot send messages in this conversation.' });
    }
    const { body, attachmentDocId = '' } = req.body || {};
    const text = str(body);
    if (!text && !attachmentDocId) {
      return res.status(400).json({ error: 'Write a message or attach a document.' });
    }
    if (text.length > 4000) return res.status(400).json({ error: 'Message is too long (4000 characters maximum).' });
    if (attachmentDocId) {
      const doc = await db
        .prepare('SELECT id FROM uploaded_documents WHERE id = ? AND owner_user_id = ?')
        .get(attachmentDocId, req.user.id);
      if (!doc) return res.status(403).json({ error: 'Attachment must be a document you uploaded.' });
    }
    const recipientId =
      conversation.participant_a_user_id === req.user.id
        ? conversation.participant_b_user_id
        : conversation.participant_a_user_id;
    const now = nowIso();
    const id = uid('msg');
    await db.prepare(`
      INSERT INTO messages (id, conversation_id, sender_user_id, body, attachment_doc_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, conversation.id, req.user.id, text, attachmentDocId || null, now);
    await db.prepare('UPDATE conversations SET last_message_at = ?, updated_at = ? WHERE id = ?').run(now, now, conversation.id);

    await notify({
      userId: recipientId,
      type: 'new_message',
      title: `New message from ${req.user.full_name}`,
      body: text.slice(0, 240) || 'Shared a document with you.',
    });

    res.status(201).json({
      message: {
        id,
        conversationId: conversation.id,
        sender_user_id: req.user.id,
        body: text,
        attachment_doc_id: attachmentDocId || null,
        created_at: now,
        read_at: null,
        isMine: true,
      },
    });
  });

  app.patch('/api/messages/conversations/:id/read', requireAuth, async (req, res) => {
    const conversation = await db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    if (conversation.participant_a_user_id !== req.user.id && conversation.participant_b_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You cannot access this conversation.' });
    }
    await db.prepare(
      'UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_user_id != ? AND read_at IS NULL'
    ).run(nowIso(), conversation.id, req.user.id);
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // AVAILABILITY & MEETING SCHEDULING
  // ------------------------------------------------------------------
  app.get('/api/availability', requireAuth, async (req, res) => {
    const slots = await db
      .prepare('SELECT * FROM availability_slots WHERE user_id = ? ORDER BY start_at ASC')
      .all(req.user.id);
    res.json({ slots });
  });

  app.get('/api/availability/:userId', requireAuth, async (req, res) => {
    const user = await db.prepare('SELECT id, role, full_name FROM users WHERE id = ?').get(req.params.userId);
    if (!user) return res.status(404).json({ error: 'Member not found.' });
    if (!['investor', 'mentor', 'expert'].includes(user.role)) {
      return res.status(400).json({ error: 'This member does not offer bookable availability.' });
    }
    const slots = await db
      .prepare(`
        SELECT * FROM availability_slots
        WHERE user_id = ? AND is_booked = 0 AND start_at >= ?
        ORDER BY start_at ASC
      `)
      .all(user.id, nowIso());
    res.json({ userId: user.id, fullName: user.full_name, role: user.role, slots });
  });

  app.post('/api/availability', requireAuth, requireRole('investor', 'mentor', 'expert'), async (req, res) => {
    const rawSlots = Array.isArray(req.body?.slots) ? req.body.slots : [req.body || {}];
    if (!rawSlots.length || rawSlots.length > 60) {
      return res.status(400).json({ error: 'Provide between 1 and 60 availability slots.' });
    }
    const insert = db.prepare(`
      INSERT INTO availability_slots (id, user_id, start_at, end_at, timezone, note, is_booked, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `);
    const now = nowIso();
    const created = [];
    for (const slot of rawSlots) {
      const startAt = str(slot.startAt || slot.start_at);
      const endAt = str(slot.endAt || slot.end_at);
      const timezone = str(slot.timezone) || 'Asia/Kolkata';
      if (!validIsoDate(startAt) || !validIsoDate(endAt)) {
        return res.status(400).json({ error: 'Each slot needs valid start and end ISO date-times.' });
      }
      const startIso = new Date(startAt).toISOString();
      const endIso = new Date(endAt).toISOString();
      if (new Date(startIso) >= new Date(endIso)) {
        return res.status(400).json({ error: 'Slot end time must be after start time.' });
      }
      if (new Date(startIso) <= new Date()) {
        return res.status(400).json({ error: 'Availability slots must be in the future.' });
      }
      const duplicate = await db
        .prepare('SELECT id FROM availability_slots WHERE user_id = ? AND start_at = ? AND end_at = ?')
        .get(req.user.id, startIso, endIso);
      if (duplicate) continue;
      const id = uid('slot');
      await insert.run(id, req.user.id, startIso, endIso, timezone, str(slot.note), now);
      created.push(id);
    }
    res.status(201).json({ createdIds: created, count: created.length });
  });

  app.delete('/api/availability/:id', requireAuth, async (req, res) => {
    const slot = await db.prepare('SELECT * FROM availability_slots WHERE id = ?').get(req.params.id);
    if (!slot) return res.status(404).json({ error: 'Slot not found.' });
    if (slot.user_id !== req.user.id) return res.status(403).json({ error: 'You can only remove your own availability.' });
    if (slot.is_booked) return res.status(400).json({ error: 'Cannot delete a booked slot. Cancel or reschedule the meeting first.' });
    await db.prepare('DELETE FROM availability_slots WHERE id = ?').run(slot.id);
    res.json({ ok: true });
  });

  app.get('/api/meetings', requireAuth, async (req, res) => {
    const rows = await db
      .prepare(`
        SELECT * FROM meetings
        WHERE founder_user_id = ? OR target_user_id = ? OR investor_user_id = ?
        ORDER BY scheduled_at ASC
      `)
      .all(req.user.id, req.user.id, req.user.id);
    const meetings = await Promise.all(rows.map((r) => formatMeeting(r, req.user.id)));
    res.json({
      meetings,
      upcoming: meetings.filter((m) => !m.isPast && !['Cancelled', 'Declined', 'Completed'].includes(m.status)),
      past: meetings.filter((m) => m.isPast || ['Cancelled', 'Declined', 'Completed'].includes(m.status)),
    });
  });

  app.post('/api/meetings/request', requireAuth, requireRole('founder'), async (req, res) => {
    const { targetUserId, slotId, scheduledAt, durationMinutes = 30, purpose, meetingLink = '', timezone = 'Asia/Kolkata' } = req.body || {};
    if (!targetUserId) return res.status(400).json({ error: 'Select an investor, mentor, or expert.' });
    const target = await db.prepare('SELECT id, full_name, email, role FROM users WHERE id = ?').get(targetUserId);
    if (!target || !['investor', 'mentor', 'expert'].includes(target.role)) {
      return res.status(400).json({ error: 'Meetings can be requested with investors, mentors, or experts.' });
    }
    if (!str(purpose)) return res.status(400).json({ error: 'Please provide a meeting purpose.' });

    let startIso;
    let endIso;
    let bookSlot = null;
    if (slotId) {
      bookSlot = await db
        .prepare('SELECT * FROM availability_slots WHERE id = ? AND user_id = ? AND is_booked = 0')
        .get(slotId, target.id);
      if (!bookSlot) return res.status(400).json({ error: 'The selected availability slot is no longer available.' });
      startIso = bookSlot.start_at;
      endIso = bookSlot.end_at;
    } else if (scheduledAt) {
      if (!validIsoDate(scheduledAt)) return res.status(400).json({ error: 'Invalid meeting date/time.' });
      startIso = new Date(scheduledAt).toISOString();
      const mins = Math.max(15, Math.min(180, Number(durationMinutes) || 30));
      endIso = new Date(new Date(startIso).getTime() + mins * 60000).toISOString();
    } else {
      return res.status(400).json({ error: 'Select an available slot or propose a date/time.' });
    }
    if (new Date(startIso) <= new Date()) {
      return res.status(400).json({ error: 'Meeting time must be in the future.' });
    }

    const id = uid('mtg');
    const now = nowIso();
    const startup = await db
      .prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(req.user.id);
    await db.prepare(`
      INSERT INTO meetings (
        id, startup_id, investor_user_id, founder_user_id, requester_user_id, target_user_id,
        meeting_type, title, agenda, description, scheduled_at, timezone, duration_minutes,
        meeting_link, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Requested', ?, ?)
    `).run(
      id,
      startup?.id || null,
      target.role === 'investor' ? target.id : null,
      req.user.id,
      req.user.id,
      target.id,
      target.role,
      str(purpose),
      str(purpose),
      str(purpose),
      startIso,
      bookSlot?.timezone || timezone,
      bookSlot ? Math.round((new Date(bookSlot.end_at) - new Date(bookSlot.start_at)) / 60000) : Math.max(15, Math.min(180, Number(durationMinutes) || 30)),
      safeUrl(meetingLink),
      now,
      now
    );

    if (bookSlot) {
      await db.prepare('UPDATE availability_slots SET is_booked = 1, meeting_id = ? WHERE id = ?').run(id, bookSlot.id);
    }

    await notify({
      userId: target.id,
      type: 'meeting_request',
      title: `Meeting request from ${req.user.full_name}`,
      body: `"${str(purpose)}" proposed for ${startIso} (${timezone}). Review and respond in your workspace.`,
    });

    res.status(201).json({ id, status: 'Requested', scheduledAt: startIso, targetUserId: target.id });
  });

  async function updateMeetingStatus(meeting, actor, { status, scheduledAt, rescheduleNote, meetingLink, notes } = {}) {
    if (status && !MEETING_RESPONSE_STATUSES.includes(status)) {
      return { error: 'Invalid meeting status.' };
    }
    const normalizedStatus = status === 'Accepted' ? 'Confirmed' : status;
    const now = nowIso();
    let nextScheduledAt = scheduledAt ? new Date(scheduledAt).toISOString() : meeting.scheduled_at;
    if (scheduledAt && !validIsoDate(scheduledAt)) return { error: 'Invalid meeting date/time.' };
    if (scheduledAt && new Date(nextScheduledAt) <= new Date()) return { error: 'Meeting time must be in the future.' };

    let proposed = null;
    if (normalizedStatus === 'Reschedule Requested') {
      proposed = scheduledAt ? new Date(scheduledAt).toISOString() : meeting.proposed_scheduled_at;
      if (proposed && new Date(proposed) <= new Date()) return { error: 'Proposed time must be in the future.' };
    }

    await db.prepare(`
      UPDATE meetings
      SET status = COALESCE(?, status),
          scheduled_at = ?,
          proposed_scheduled_at = ?,
          reschedule_note = COALESCE(?, reschedule_note),
          meeting_link = COALESCE(?, meeting_link),
          notes = COALESCE(?, notes),
          attendance_status = CASE
            WHEN ? = 'Confirmed' THEN 'Confirmed'
            WHEN ? IN ('Declined', 'Cancelled') THEN ?
            ELSE attendance_status END,
          updated_at = ?
      WHERE id = ?
    `).run(
      normalizedStatus || null,
      normalizedStatus === 'Reschedule Requested' ? meeting.scheduled_at : nextScheduledAt,
      normalizedStatus === 'Reschedule Requested' ? proposed : normalizedStatus === 'Confirmed' ? null : meeting.proposed_scheduled_at,
      str(rescheduleNote) || null,
      str(meetingLink) || null,
      str(notes) || null,
      normalizedStatus || null,
      normalizedStatus || null,
      normalizedStatus || null,
      now,
      meeting.id
    );

    if (meeting.mentorship_request_id) {
      const map = { Confirmed: 'Scheduled', Declined: 'Declined', Completed: 'Completed', Cancelled: 'Declined' };
      if (map[normalizedStatus]) {
        await db.prepare('UPDATE mentorship_requests SET status = ?, updated_at = ? WHERE id = ?').run(map[normalizedStatus], now, meeting.mentorship_request_id);
      }
    }

    const otherId = meeting.founder_user_id === actor.id
      ? meeting.target_user_id || meeting.investor_user_id
      : meeting.founder_user_id;
    await notify({
      userId: otherId,
      type: 'meeting_update',
      title: `Meeting ${normalizedStatus || 'Updated'}: ${meeting.title}`,
      body: `Your meeting "${meeting.title}" is now ${normalizedStatus || 'updated'}.${scheduledAt ? ` New time: ${nextScheduledAt}` : ''}${str(rescheduleNote) ? `\nNote: ${str(rescheduleNote)}` : ''}`,
    });
    return { ok: true, status: normalizedStatus || meeting.status, scheduledAt: nextScheduledAt };
  }

  function isMeetingParticipant(meeting, userId) {
    return [meeting.founder_user_id, meeting.target_user_id, meeting.investor_user_id].includes(userId);
  }

  app.patch('/api/meetings/:id/respond', requireAuth, async (req, res) => {
    const meeting = await db.prepare('SELECT * FROM meetings WHERE id = ?').get(req.params.id);
    if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });
    if (!isMeetingParticipant(meeting, req.user.id)) {
      return res.status(403).json({ error: 'You are not a participant in this meeting.' });
    }
    const isTarget = meeting.target_user_id === req.user.id || meeting.investor_user_id === req.user.id;
    const isFounder = meeting.founder_user_id === req.user.id;
    if (!isTarget && !isFounder) return res.status(403).json({ error: 'You cannot respond to this meeting.' });

    const { status, scheduledAt, rescheduleNote, meetingLink, notes } = req.body || {};
    if (status === 'Completed' && !isTarget && !['admin'].includes(req.user.role)) {
      // Either participant may mark a meeting completed after it has taken place.
      if (new Date(meeting.scheduled_at) > new Date()) {
        return res.status(400).json({ error: 'A future meeting cannot be marked completed.' });
      }
    }
    const result = await updateMeetingStatus(meeting, req.user, { status, scheduledAt, rescheduleNote, meetingLink, notes });
    if (result.error) return res.status(400).json({ error: result.error });
    res.json(result);
  });

  app.patch('/api/meetings/:id/reschedule', requireAuth, async (req, res) => {
    const meeting = await db.prepare('SELECT * FROM meetings WHERE id = ?').get(req.params.id);
    if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });
    if (!isMeetingParticipant(meeting, req.user.id)) {
      return res.status(403).json({ error: 'You are not a participant in this meeting.' });
    }
    const { scheduledAt, rescheduleNote = '' } = req.body || {};
    if (!validIsoDate(scheduledAt)) {
      return res.status(400).json({ error: 'A valid new date/time is required.' });
    }
    const result = await updateMeetingStatus(meeting, req.user, {
      status: 'Confirmed',
      scheduledAt,
      rescheduleNote: str(rescheduleNote) || 'Meeting rescheduled and confirmed.',
    });
    if (result.error) return res.status(400).json({ error: result.error });
    res.json(result);
  });

  app.patch('/api/meetings/:id/notes', requireAuth, async (req, res) => {
    const meeting = await db.prepare('SELECT * FROM meetings WHERE id = ?').get(req.params.id);
    if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });
    if (!isMeetingParticipant(meeting, req.user.id)) {
      return res.status(403).json({ error: 'You are not a participant in this meeting.' });
    }
    await db.prepare('UPDATE meetings SET notes = ?, updated_at = ? WHERE id = ?').run(str(req.body?.notes), nowIso(), meeting.id);
    res.json({ ok: true, notes: str(req.body?.notes) });
  });

  // ------------------------------------------------------------------
  // INVESTMENT INTEREST & NON-BINDING WORKFLOW STAGES
  // ------------------------------------------------------------------
  app.get('/api/interests', requireAuth, async (req, res) => {
    const rows = await db
      .prepare(`
        SELECT i.*, sp.name AS startup_name, inv.full_name AS investor_name, fnd.full_name AS founder_name
        FROM investment_interests i
        JOIN startup_profiles sp ON sp.id = i.startup_id
        JOIN users inv ON inv.id = i.investor_user_id
        JOIN users fnd ON fnd.id = i.founder_user_id
        WHERE i.investor_user_id = ? OR i.founder_user_id = ?
        ORDER BY i.updated_at DESC
      `)
      .all(req.user.id, req.user.id);
    res.json({ interests: rows, disclaimer: LEGAL_DISCLAIMER });
  });

  app.post('/api/investor/interests', requireAuth, requireRole('investor'), async (req, res) => {
    const { startupId, message = '' } = req.body || {};
    const startup = await db.prepare('SELECT id, name, owner_user_id FROM startup_profiles WHERE id = ?').get(startupId);
    if (!startup) return res.status(404).json({ error: 'Startup not found.' });
    if (!startup.owner_user_id) return res.status(400).json({ error: 'This public record is not linked to a founder account.' });
    const founder = await db.prepare('SELECT id, full_name, email FROM users WHERE id = ?').get(startup.owner_user_id);
    if (!founder) return res.status(404).json({ error: 'Founder not found.' });

    const existing = await db
      .prepare("SELECT id FROM investment_interests WHERE investor_user_id = ? AND startup_id = ? AND status IN ('Expressed', 'Responded')")
      .get(req.user.id, startup.id);
    if (existing) return res.status(409).json({ error: 'You have already expressed interest in this startup.' });

    const id = uid('int');
    const now = nowIso();
    await db.prepare(`
      INSERT INTO investment_interests (id, investor_user_id, founder_user_id, startup_id, message, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'Expressed', ?, ?)
    `).run(id, req.user.id, founder.id, startup.id, str(message), now, now);

    await notify({
      userId: founder.id,
      type: 'investment_interest',
      title: `Investment interest from ${req.user.full_name}`,
      body: `${req.user.full_name} expressed interest in ${startup.name}.${str(message) ? `\n${str(message).slice(0, 240)}` : ''}`,
    });
    res.status(201).json({ id, status: 'Expressed', disclaimer: LEGAL_DISCLAIMER });
  });

  app.patch('/api/founder/interests/:id', requireAuth, requireRole('founder'), async (req, res) => {
    const interest = await db
      .prepare('SELECT * FROM investment_interests WHERE id = ? AND founder_user_id = ?')
      .get(req.params.id, req.user.id);
    if (!interest) return res.status(404).json({ error: 'Interest record not found.' });
    const { status = 'Responded', founderResponse = '' } = req.body || {};
    if (!['Responded', 'Closed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid interest status.' });
    }
    await db.prepare('UPDATE investment_interests SET status = ?, founder_response = ?, updated_at = ? WHERE id = ?').run(
      status,
      str(founderResponse),
      nowIso(),
      interest.id
    );
    await notify({
      userId: interest.investor_user_id,
      type: 'interest_response',
      title: `Interest ${status}: ${req.user.full_name}`,
      body: str(founderResponse) || `Your expression of interest was marked ${status}.`,
    });
    res.json({ ok: true, status });
  });

  app.patch('/api/offers/:id/stage', requireAuth, async (req, res) => {
    const offer = await db.prepare('SELECT * FROM investment_offers WHERE id = ?').get(req.params.id);
    if (!offer) return res.status(404).json({ error: 'Proposal not found.' });
    if (offer.investor_user_id !== req.user.id && offer.founder_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not a party to this proposal.' });
    }
    const { stage, note = '', acknowledgeExternal = false } = req.body || {};
    if (!INVESTMENT_STAGES.includes(stage)) {
      return res.status(400).json({ error: 'Invalid investment workflow stage.' });
    }
    const currentIndex = INVESTMENT_STAGES.indexOf(offer.workflow_stage || 'Proposal');
    const nextIndex = INVESTMENT_STAGES.indexOf(stage);
    if (nextIndex <= currentIndex) {
      return res.status(400).json({ error: 'Workflow stage cannot move backwards.' });
    }
    if (stage !== 'Proposal' && offer.status !== 'Accepted') {
      return res.status(400).json({ error: 'The founder must accept the proposal before due diligence or later stages.' });
    }
    if (stage === 'External Execution Pending' && !acknowledgeExternal) {
      return res.status(400).json({ error: 'Please acknowledge that legal documentation and funds transfer happen outside STUDLYF.' });
    }
    const now = nowIso();
    await db.prepare('UPDATE investment_offers SET workflow_stage = ?, stage_notes = ?, updated_at = ? WHERE id = ?').run(
      stage,
      str(note) || offer.stage_notes || '',
      now,
      offer.id
    );
    await db.prepare(`
      INSERT INTO offer_status_history (id, offer_id, status, actor_user_id, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uid('osh'), offer.id, stage, req.user.id, str(note), now);

    const recipientId = offer.founder_user_id === req.user.id ? offer.investor_user_id : offer.founder_user_id;
    await notify({
      userId: recipientId,
      type: 'investment_stage',
      title: `Investment Stage: ${stage}`,
      body: `Stage updated for proposal ${offer.id}: ${stage}.${str(note) ? `\n${str(note).slice(0, 240)}` : ''}\n${LEGAL_DISCLAIMER}`,
    });
    res.json({ ok: true, stage, disclaimer: LEGAL_DISCLAIMER });
  });

  // ------------------------------------------------------------------
  // ADMIN CMS: OPPORTUNITIES, APPROVALS, ANNOUNCEMENTS, REAL STATS
  // ------------------------------------------------------------------
  app.get('/api/admin/ecosystem-stats', requireAuth, requireRole('admin'), async (req, res) => {
    const count = async (sql, ...params) => (await db.prepare(sql).get(...params))?.cnt ?? 0;
    const [
      totalUsers, founders, investors, mentors, experts, adminAccounts,
      publishedOpportunities, draftOpportunities, archivedOpportunities,
      startupApps, grantApps, meetings, messages, conversations,
      founderStories, publishedStories, pendingMentors, pendingExperts, pendingStartups,
    ] = await Promise.all([
      count('SELECT COUNT(*) AS cnt FROM users'),
      count("SELECT COUNT(*) AS cnt FROM users WHERE role = 'founder'"),
      count("SELECT COUNT(*) AS cnt FROM users WHERE role = 'investor'"),
      count("SELECT COUNT(*) AS cnt FROM users WHERE role = 'mentor'"),
      count("SELECT COUNT(*) AS cnt FROM users WHERE role = 'expert'"),
      count("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'"),
      count("SELECT COUNT(*) AS cnt FROM grants WHERE COALESCE(publish_status, 'Published') = 'Published'"),
      count("SELECT COUNT(*) AS cnt FROM grants WHERE publish_status = 'Draft'"),
      count("SELECT COUNT(*) AS cnt FROM grants WHERE publish_status = 'Archived'"),
      count('SELECT COUNT(*) AS cnt FROM startup_applications'),
      count('SELECT COUNT(*) AS cnt FROM grant_applications'),
      count('SELECT COUNT(*) AS cnt FROM meetings'),
      count('SELECT COUNT(*) AS cnt FROM messages'),
      count('SELECT COUNT(*) AS cnt FROM conversations'),
      count('SELECT COUNT(*) AS cnt FROM founder_stories'),
      count('SELECT COUNT(*) AS cnt FROM founder_stories WHERE is_published = 1'),
      count("SELECT COUNT(*) AS cnt FROM mentors WHERE approval_status = 'Pending'"),
      count("SELECT COUNT(*) AS cnt FROM experts WHERE approval_status = 'Pending'"),
      count("SELECT COUNT(*) AS cnt FROM startup_profiles WHERE verification_status = 'User submitted'"),
    ]);
    res.json({
      totalUsers, founders, investors, mentors, experts, adminAccounts,
      publishedOpportunities, draftOpportunities, archivedOpportunities,
      applications: startupApps + grantApps,
      meetings, messages, conversations, founderStories, publishedStories,
      pendingApprovals: pendingMentors + pendingExperts + pendingStartups,
    });
  });

  app.get('/api/admin/opportunities', requireAuth, requireRole('admin'), async (req, res) => {
    const rows = await db.prepare('SELECT * FROM grants ORDER BY updated_at DESC, created_at DESC, title ASC').all();
    res.json({ opportunities: rows.map(formatOpportunity), categories: OPPORTUNITY_CATEGORIES });
  });

  function opportunityFromBody(body, { partial = false, existing = null } = {}) {
    const data = body || {};
    const get = (key, fallback = '') => (partial ? (data[key] !== undefined ? data[key] : existing?.[key] ?? fallback) : data[key] ?? fallback);
    const title = str(get('title'));
    const description = str(get('description'));
    const eligibility = str(get('eligibility'));
    const deadline = str(get('deadline'));
    const category = str(get('category', 'Grant'));
    const publishStatus = str(get('publishStatus', existing?.publish_status || 'Draft'));
    if (!partial && (!title || !description)) {
      return { error: 'Title and description are required.' };
    }
    if (!OPPORTUNITY_CATEGORIES.includes(category)) return { error: 'Invalid opportunity category.' };
    if (!OPPORTUNITY_STATUSES.includes(publishStatus)) return { error: 'Invalid publish status.' };
    const officialUrl = safeUrl(get('officialUrl') || get('applicationUrl') || get('sourceUrl') || get('website'));
    if (!partial && officialUrl && !officialUrl.startsWith('https://') && !officialUrl.startsWith('http://')) {
      return { error: 'Invalid official URL.' };
    }
    const sectors = Array.isArray(get('sectors', [])) ? get('sectors', []) : [];
    const stages = Array.isArray(get('stages', [])) ? get('stages', []) : [];
    return {
      values: {
        title,
        provider: str(get('provider')) || 'STUDLYF Partner',
        category,
        grant_type: category,
        description,
        support_summary: str(get('supportSummary')) || description.slice(0, 180),
        funding_amount: str(get('amount') || get('fundingAmount') || get('offer')),
        offer_text: str(get('offer')),
        eligibility,
        deadline,
        location_restriction: str(get('location'), 'India') || 'India',
        industry: str(get('sector'), 'All Sectors') || 'All Sectors',
        startup_stage: str(get('stage'), 'All Stages') || 'All Stages',
        sectors_json: JSON.stringify(sectors),
        stages_json: JSON.stringify(stages),
        website: safeUrl(get('website')) || officialUrl,
        source_url: safeUrl(get('sourceUrl')) || officialUrl,
        application_url: officialUrl,
        source_name: str(get('source')) || str(get('provider')) || 'STUDLYF Partner',
        logo_url: safeUrl(get('logoUrl')),
        logo_doc_id: get('logoDocId', null) || null,
        expiry_date: str(get('expiryDate')),
        publish_status: publishStatus,
        is_featured: get('isFeatured', false) ? 1 : 0,
        status: get('status', existing?.status || 'Open') === 'Closed' ? 'Closed' : 'Open',
        verification_status: 'Admin Verified',
      },
    };
  }

  app.post('/api/admin/opportunities', requireAuth, requireRole('admin'), async (req, res) => {
    const parsed = opportunityFromBody(req.body);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const id = uid('opp');
    const now = nowIso();
    const v = parsed.values;
    await db.prepare(`
      INSERT INTO grants (
        id, title, provider, category, grant_type, description, support_summary, funding_amount, offer_text,
        eligibility, deadline, location_restriction, industry, startup_stage, sectors_json, stages_json,
        website, source_url, application_url, source_name, logo_url, logo_doc_id, expiry_date,
        publish_status, is_featured, status, verification_status, created_at, updated_at
      ) VALUES (
        @id, @title, @provider, @category, @grant_type, @description, @support_summary, @funding_amount, @offer_text,
        @eligibility, @deadline, @location_restriction, @industry, @startup_stage, @sectors_json, @stages_json,
        @website, @source_url, @application_url, @source_name, @logo_url, @logo_doc_id, @expiry_date,
        @publish_status, @is_featured, @status, @verification_status, @created_at, @updated_at
      )
    `).run({ ...v, id, created_at: now, updated_at: now });

    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'OPPORTUNITY_CREATED', targetType: 'opportunity', targetId: id, metadata: { category: v.category, publishStatus: v.publish_status } });
    if (v.publish_status === 'Published') {
      await notifyFoundersOfPublishedOpportunity(v.title, id);
    }
    res.status(201).json({ id, publishStatus: v.publish_status });
  });

  async function notifyFoundersOfPublishedOpportunity(title, id) {
    const founders = await db.prepare("SELECT id FROM users WHERE role = 'founder'").all();
    for (const founder of founders) {
      await notify({
        userId: founder.id,
        type: 'opportunity_published',
        title: `New opportunity: ${title}`,
        body: `${title} is now published on STUDYLF. Review eligibility and deadlines in Opportunity Discovery.`,
      });
    }
    return id;
  }

  app.patch('/api/admin/opportunities/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const existing = await db.prepare('SELECT * FROM grants WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Opportunity not found.' });
    const parsed = opportunityFromBody(req.body, { partial: true, existing });
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const v = parsed.values;
    const now = nowIso();
    await db.prepare(`
      UPDATE grants SET
        title = @title, provider = @provider, category = @category, grant_type = @grant_type, description = @description,
        support_summary = @support_summary, funding_amount = @funding_amount, offer_text = @offer_text,
        eligibility = @eligibility, deadline = @deadline, location_restriction = @location_restriction,
        industry = @industry, startup_stage = @startup_stage, sectors_json = @sectors_json,
        stages_json = @stages_json, website = @website, source_url = @source_url,
        application_url = @application_url, source_name = @source_name, logo_url = @logo_url,
        logo_doc_id = @logo_doc_id, expiry_date = @expiry_date, publish_status = @publish_status,
        is_featured = @is_featured, status = @status, verification_status = @verification_status,
        updated_at = @updated_at
      WHERE id = @id
    `).run({ ...v, id: existing.id, updated_at: now });

    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'OPPORTUNITY_UPDATED', targetType: 'opportunity', targetId: existing.id, metadata: { publishStatus: v.publish_status } });
    if (v.publish_status === 'Published' && (existing.publish_status || 'Published') !== 'Published') {
      await notifyFoundersOfPublishedOpportunity(v.title, existing.id);
    }
    res.json({ ok: true, opportunity: formatOpportunity(await db.prepare('SELECT * FROM grants WHERE id = ?').get(existing.id)) });
  });

  app.delete('/api/admin/opportunities/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const existing = await db.prepare('SELECT id FROM grants WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Opportunity not found.' });
    if (req.query.hard === 'true') {
      await db.prepare('DELETE FROM grants WHERE id = ?').run(existing.id);
    } else {
      await db.prepare("UPDATE grants SET publish_status = 'Archived', updated_at = ? WHERE id = ?").run(nowIso(), existing.id);
    }
    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'OPPORTUNITY_ARCHIVED_OR_DELETED', targetType: 'opportunity', targetId: existing.id });
    res.json({ ok: true });
  });

  app.get('/api/admin/opportunity-applications', requireAuth, requireRole('admin'), async (req, res) => {
    const applications = await Promise.all(((await db
      .prepare(`
        SELECT ga.*, g.title AS opportunity_title, g.category AS opportunity_category,
               u.full_name AS founder_name, u.email AS founder_email
        FROM grant_applications ga
        JOIN grants g ON g.id = ga.grant_id
        JOIN users u ON u.id = ga.founder_user_id
        ORDER BY ga.created_at DESC
      `)
      .all())
      .map(async (a) => ({
        ...a,
        history: await db
          .prepare('SELECT * FROM opportunity_application_history WHERE application_id = ? ORDER BY created_at DESC')
          .all(a.id),
      }))));
    res.json({ applications, statuses: OPPORTUNITY_APPLICATION_STATUSES });
  });

  app.patch('/api/admin/opportunity-applications/:id/status', requireAuth, requireRole('admin'), async (req, res) => {
    const appRow = await db.prepare('SELECT * FROM grant_applications WHERE id = ?').get(req.params.id);
    if (!appRow) return res.status(404).json({ error: 'Application not found.' });
    const { status, note = '', nextAction = '' } = req.body || {};
    if (!OPPORTUNITY_APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid application status.' });
    }
    const now = nowIso();
    await db.prepare('UPDATE grant_applications SET status = ?, notes = ?, next_action = ?, updated_at = ? WHERE id = ?').run(
      status,
      str(note) || appRow.notes,
      str(nextAction),
      now,
      appRow.id
    );
    await recordOpportunityApplicationHistory({
      applicationId: appRow.id,
      fromStatus: appRow.status,
      toStatus: status,
      note: str(note) || (nextAction ? `Next action: ${str(nextAction)}` : ''),
      actorUserId: req.user.id,
    });
    const opp = await db.prepare('SELECT title FROM grants WHERE id = ?').get(appRow.grant_id);
    await notify({
      userId: appRow.founder_user_id,
      type: 'application_status_changed',
      title: `Application ${status}: ${opp?.title || 'Opportunity'}`,
      body: `Your application status is now ${status}.${str(note) ? `\n${str(note).slice(0, 240)}` : ''}${str(nextAction) ? `\nNext action: ${str(nextAction)}` : ''}`,
    });
    res.json({ ok: true, status });
  });

  app.patch('/api/admin/mentors/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const row = await db.prepare('SELECT * FROM mentors WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Mentor not found.' });
    const body = req.body || {};
    const approvalStatus = body.approvalStatus ?? row.approval_status;
    if (!['Pending', 'Approved', 'Rejected'].includes(approvalStatus)) {
      return res.status(400).json({ error: 'Invalid approval status.' });
    }
    const isPublished = body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : row.is_published;
    const isVerified = approvalStatus === 'Approved' ? 1 : 0;
    await db.prepare(`
      UPDATE mentors SET expertise = ?, industry = ?, organization = ?, description = ?,
        availability = ?, linkedin = ?, experience_years = ?, approval_status = ?,
        is_verified = ?, is_published = ? WHERE id = ?
    `).run(
      str(body.expertise) || row.expertise,
      str(body.industry) || row.industry,
      str(body.organization) || row.organization || '',
      str(body.description) || row.description,
      str(body.availability) || row.availability || '',
      str(body.linkedin) || row.linkedin || '',
      str(body.experienceYears) || row.experience_years || '',
      approvalStatus,
      isVerified,
      isPublished,
      row.id
    );
    if (row.user_id && approvalStatus !== row.approval_status) {
      await notify({
        userId: row.user_id,
        type: 'mentor_approval',
        title: `Mentor profile ${approvalStatus}`,
        body: `Your STUDYLF mentor profile was marked ${approvalStatus}${isPublished ? ' and published' : ''}.`,
      });
    }
    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'MENTOR_MODERATED', targetType: 'mentor', targetId: row.id, metadata: { approvalStatus, isPublished } });
    res.json({ ok: true });
  });

  app.patch('/api/admin/experts/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const row = await db.prepare('SELECT * FROM experts WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Expert not found.' });
    const body = req.body || {};
    const approvalStatus = body.approvalStatus ?? row.approval_status;
    if (!['Pending', 'Approved', 'Rejected'].includes(approvalStatus)) {
      return res.status(400).json({ error: 'Invalid approval status.' });
    }
    const isPublished = body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : row.is_published;
    const isVerified = approvalStatus === 'Approved' ? 1 : 0;
    await db.prepare(`
      UPDATE experts SET expertise = ?, industry = ?, organization = ?, description = ?,
        availability = ?, linkedin = ?, experience_years = ?, category = ?, approval_status = ?,
        is_verified = ?, is_published = ? WHERE id = ?
    `).run(
      str(body.expertise) || row.expertise,
      str(body.industry) || row.industry,
      str(body.organization) || row.organization || '',
      str(body.description) || row.description,
      str(body.availability) || row.availability || '',
      str(body.linkedin) || row.linkedin || '',
      str(body.experienceYears) || row.experience_years || '',
      str(body.category) || row.category,
      approvalStatus,
      isVerified,
      isPublished,
      row.id
    );
    if (row.user_id && approvalStatus !== row.approval_status) {
      await notify({
        userId: row.user_id,
        type: 'expert_approval',
        title: `Expert profile ${approvalStatus}`,
        body: `Your STUDYLF expert profile was marked ${approvalStatus}${isPublished ? ' and published' : ''}.`,
      });
    }
    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'EXPERT_MODERATED', targetType: 'expert', targetId: row.id, metadata: { approvalStatus, isPublished } });
    res.json({ ok: true });
  });

  app.patch('/api/admin/investors/:userId', requireAuth, requireRole('admin'), async (req, res) => {
    const profile = await db.prepare('SELECT * FROM investor_profiles WHERE user_id = ?').get(req.params.userId);
    if (!profile) return res.status(404).json({ error: 'Investor profile not found.' });
    const body = req.body || {};
    await db.prepare(`
      UPDATE investor_profiles SET organization = ?, investor_type = ?, website = ?, location = ?,
        preferred_industries_json = ?, investment_stages_json = ?, investment_range = ?,
        bio = ?, is_verified = ?, is_published = ? WHERE user_id = ?
    `).run(
      str(body.organization) || profile.organization || '',
      str(body.investorType) || profile.investor_type || '',
      safeUrl(body.website) || profile.website || '',
      str(body.location) || profile.location || '',
      JSON.stringify(Array.isArray(body.preferredIndustries) ? body.preferredIndustries : jsonArr(profile.preferred_industries_json)),
      JSON.stringify(Array.isArray(body.investmentStages) ? body.investmentStages : jsonArr(profile.investment_stages_json)),
      str(body.investmentRange) || profile.investment_range || '',
      str(body.bio) || profile.bio || '',
      body.isVerified !== undefined ? (body.isVerified ? 1 : 0) : profile.is_verified,
      body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : profile.is_published,
      profile.user_id
    );
    await notify({
      userId: profile.user_id,
      type: 'investor_profile_update',
      title: 'Investor profile updated by STUDYLF Admin',
      body: 'Your investor profile verification/publication status was reviewed by the STUDYLF team.',
    });
    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'INVESTOR_MODERATED', targetType: 'investor', targetId: profile.user_id });
    res.json({ ok: true });
  });

  app.get('/api/admin/announcements', requireAuth, requireRole('admin'), async (req, res) => {
    res.json({ announcements: await db.prepare('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 50').all() });
  });

  app.post('/api/admin/announcements', requireAuth, requireRole('admin'), async (req, res) => {
    const { title, body, targetRoles = [] } = req.body || {};
    if (!str(title) || !str(body)) {
      return res.status(400).json({ error: 'Title and body are required.' });
    }
    const roles = Array.isArray(targetRoles) ? targetRoles.filter((r) => ['founder', 'investor', 'mentor', 'expert', 'institution'].includes(r)) : [];
    const id = uid('ann');
    await db.prepare(`
      INSERT INTO announcements (id, title, body, target_roles_json, created_by, is_published, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `).run(id, str(title), str(body), JSON.stringify(roles), req.user.id, nowIso());

    const recipients = roles.length
      ? await db.prepare(`SELECT id FROM users WHERE role IN (${roles.map(() => '?').join(',')})`).all(...roles)
      : await db.prepare("SELECT id FROM users WHERE role != 'admin'").all();
    for (const recipient of recipients) {
      await notify({ userId: recipient.id, type: 'admin_announcement', title: str(title), body: str(body) });
    }
    audit(helpers, { actorUserId: req.user.id, actorRole: req.user.role, action: 'ANNOUNCEMENT_CREATED', targetType: 'announcement', targetId: id });
    res.status(201).json({ id, recipients: recipients.length });
  });

  app.delete('/api/admin/announcements/:id', requireAuth, requireRole('admin'), async (req, res) => {
    await db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });
}
