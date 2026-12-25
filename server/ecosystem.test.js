import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { db } from './db.js';
import { app } from './index.js';
import { ADMIN_USERNAME, ADMIN_PASSWORD } from './adminConfig.js';

const suffix = crypto.randomUUID().slice(0, 8);
const createdUserIds = [];
const createdOppIds = [];
let server;
let baseUrl;

let tokens = {};
let users = {};
let startupId;
let mentorProfileId;
let founderProfileId;

async function request(path, { method = 'GET', body, token = '', headers = {} } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body instanceof FormData || typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined,
  });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;
  return { status: response.status, data };
}

async function register(role, tag, extra = {}) {
  const res = await request('/api/auth/register', {
    method: 'POST',
    body: {
      role,
      fullName: `Eco ${role} ${tag}`,
      email: `eco-${role}-${tag}-${suffix}@example.in`,
      password: 'Password@2026',
      ...extra,
    },
  });
  assert.equal(res.status, 201, `register ${role}: ${JSON.stringify(res.data)}`);
  createdUserIds.push(res.data.user.id);
  return res.data;
}

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const founder = await register('founder', 'a', {
    startupName: `EcoStartup-${suffix}`,
    industry: 'AI',
    stateId: 'ka',
    stateName: 'Karnataka',
    headquarters: 'Bengaluru',
    startupDescription: 'Ecosystem verification startup',
  });
  const investor = await register('investor', 'a');
  const mentor = await register('mentor', 'a');
  const outider = await register('founder', 'b', {
    startupName: `EcoStartupB-${suffix}`,
    industry: 'FinTech',
    stateId: 'mh',
    stateName: 'Maharashtra',
    headquarters: 'Mumbai',
    startupDescription: 'Another ecosystem verification startup',
  });

  users = { founder: founder.user, investor: investor.user, mentor: mentor.user, outsider: outider.user };
  tokens = { founder: founder.token, investor: investor.token, mentor: mentor.token, outsider: outider.token };

  const adminLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, 'admin');
  tokens.admin = adminLogin.data.token;
  users.admin = adminLogin.data.user;

  startupId = db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ?').get(users.founder.id).id;
  founderProfileId = users.founder.id;
  mentorProfileId = db.prepare('SELECT id FROM mentors WHERE user_id = ?').get(users.mentor.id).id;
});

test.after(async () => {
  for (const id of createdOppIds) db.prepare('DELETE FROM grants WHERE id = ?').run(id);
  for (const id of createdUserIds) db.prepare('DELETE FROM users WHERE id = ?').run(id);
  await new Promise((resolve) => server.close(resolve));
});

test('RBAC: anonymous 401, normal roles 403 on admin endpoints, admin 200', async () => {
  const anonymous = await request('/api/admin/ecosystem-stats');
  assert.equal(anonymous.status, 401);
  for (const role of ['founder', 'investor', 'mentor']) {
    const forbidden = await request('/api/admin/ecosystem-stats', { token: tokens[role] });
    assert.equal(forbidden.status, 403);
    const scopeForbidden = await request('/api/founder/workspace', { token: tokens[role] });
    if (role !== 'founder') assert.equal(scopeForbidden.status, 403);
  }
  const ok = await request('/api/admin/ecosystem-stats', { token: tokens.admin });
  assert.equal(ok.status, 200);
  assert.equal(typeof ok.data.totalUsers, 'number');
  assert.equal(ok.data.adminAccounts, 1);
});

test('Admin opportunity CMS: draft -> publish -> edit -> unpublish -> public visibility', async () => {
  const base = {
    title: `Ecosystem Grant ${suffix}`,
    provider: 'Test Foundation',
    category: 'Grant',
    description: 'Working capital support for verified startups.',
    eligibility: 'DPIIT-registered startups',
    amount: '₹25L',
    deadline: '2027-06-30',
    officialUrl: 'https://example.in/grant',
    publishStatus: 'Draft',
  };
  const created = await request('/api/admin/opportunities', { method: 'POST', token: tokens.admin, body: base });
  assert.equal(created.status, 201);
  const oppId = created.data.id;
  createdOppIds.push(oppId);

  let publicList = await request('/api/opportunities/catalog');
  assert.ok(!publicList.data.opportunities.some((o) => o.id === oppId), 'draft must be private');

  const published = await request(`/api/admin/opportunities/${oppId}`, {
    method: 'PATCH', token: tokens.admin,
    body: { publishStatus: 'Published', isFeatured: true, nextAction: '' },
  });
  assert.equal(published.status, 200, JSON.stringify(published.data));
  assert.equal(published.data.opportunity.isFeatured, true);

  publicList = await request('/api/opportunities/catalog');
  const visible = publicList.data.opportunities.find((o) => o.id === oppId);
  assert.ok(visible, 'published grant must appear publicly');
  assert.equal(visible.title, base.title);

  const edited = await request(`/api/admin/opportunities/${oppId}`, {
    method: 'PATCH', token: tokens.admin, body: { title: `Edited Grant ${suffix}` },
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.opportunity.title, `Edited Grant ${suffix}`);

  const accelerator = await request('/api/admin/opportunities', {
    method: 'POST', token: tokens.admin,
    body: { ...base, title: `Ecosystem Accelerator ${suffix}`, category: 'Accelerator', publishStatus: 'Published' },
  });
  assert.equal(accelerator.status, 201);
  createdOppIds.push(accelerator.data.id);
  publicList = await request('/api/opportunities/catalog?category=Accelerator');
  assert.ok(publicList.data.opportunities.some((o) => o.id === accelerator.data.id));

  const unpublished = await request(`/api/admin/opportunities/${oppId}`, {
    method: 'PATCH', token: tokens.admin, body: { publishStatus: 'Draft' },
  });
  assert.equal(unpublished.status, 200);
  publicList = await request('/api/opportunities/catalog');
  assert.ok(!publicList.data.opportunities.some((o) => o.id === oppId), 'unpublished must disappear publicly');

  oppId && (await request('/api/admin/opportunities', { token: tokens.admin }));
});

test('Founder profile, journey persistence, bookmarks and opportunity applications', async () => {
  const profile = await request('/api/founder/profile', {
    method: 'PUT', token: tokens.founder,
    body: {
      fullName: 'Eco Founder Updated', bio: 'Building ecosystem tooling',
      location: 'Bengaluru, Karnataka', website: 'https://founder.example.in',
      startupStatus: 'Active',
    },
  });
  assert.equal(profile.status, 200);
  assert.equal(profile.data.profile.bio, 'Building ecosystem tooling');
  assert.equal(profile.data.user.fullName, 'Eco Founder Updated');

  const saved = await request(`/api/opportunities/${createdOppIds[1]}/save`, { method: 'POST', token: tokens.founder });
  assert.equal(saved.status, 200);
  const oppData = await request('/api/founder/opportunities', { token: tokens.founder });
  assert.equal(oppData.status, 200);
  assert.ok(oppData.data.savedIds.includes(createdOppIds[1]));

  const applied = await request(`/api/founder/opportunities/${createdOppIds[1]}/apply`, {
    method: 'POST', token: tokens.founder,
    body: { statement: 'Strong product-market fit and DPIIT registration.', notes: 'First submission' },
  });
  assert.equal(applied.status, 201);
  const applicationId = applied.data.id;

  const statusChanged = await request(`/api/admin/opportunity-applications/${applicationId}/status`, {
    method: 'PATCH', token: tokens.admin,
    body: { status: 'Shortlisted', note: 'Screening passed', nextAction: 'Submit pitch deck' },
  });
  assert.equal(statusChanged.status, 200);

  const myApps = await request('/api/founder/opportunities', { token: tokens.founder });
  const appRow = myApps.data.applications.find((a) => a.id === applicationId);
  assert.equal(appRow.status, 'Shortlisted');
  assert.equal(appRow.next_action, 'Submit pitch deck');
  assert.ok(appRow.history.length >= 2);

  const journey = await request('/api/founder/journey', {
    method: 'PUT', token: tokens.founder, body: { stageKey: '03', stepKey: 'custom-goal', completed: true },
  });
  assert.equal(journey.status, 200);
  const journeyRead = await request('/api/founder/journey', { token: tokens.founder });
  assert.equal(journeyRead.data.manual['03:custom-goal'], true);
});

test('Messaging: founder <-> investor and founder <-> mentor with authorization and persistence', async () => {
  const denied = await request('/api/messages/conversations', { token: tokens.admin });
  assert.equal(denied.status, 403);

  const badPair = await request('/api/messages/conversations', {
    method: 'POST', token: tokens.investor, body: { targetUserId: users.mentor.id },
  });
  assert.equal(badPair.status, 403);

  const created = await request('/api/messages/conversations', {
    method: 'POST', token: tokens.investor,
    body: { targetUserId: users.founder.id, initialMessage: 'Interested in your seed round.' },
  });
  assert.equal(created.status, 201);
  const conversationId = created.data.conversation.id;

  const intruder = await request(`/api/messages/conversations/${conversationId}`, { token: tokens.outsider });
  assert.equal(intruder.status, 403);

  const founderInbox = await request('/api/messages/conversations', { token: tokens.founder });
  assert.ok(founderInbox.data.unreadCount >= 1);

  const reply = await request(`/api/messages/conversations/${conversationId}/messages`, {
    method: 'POST', token: tokens.founder, body: { body: 'Happy to share our deck.' },
  });
  assert.equal(reply.status, 201);

  const history = await request(`/api/messages/conversations/${conversationId}`, { token: tokens.founder });
  assert.equal(history.data.messages.length, 2);
  assert.equal(history.data.messages[1].body, 'Happy to share our deck.');

  const read = await request(`/api/messages/conversations/${conversationId}/read`, { method: 'PATCH', token: tokens.investor });
  assert.equal(read.status, 200);
  const afterRead = await request('/api/messages/conversations', { token: tokens.investor });
  const conv = afterRead.data.conversations.find((c) => c.id === conversationId);
  assert.equal(conv.unreadCount, 0);

  const mentorChat = await request('/api/messages/conversations', {
    method: 'POST', token: tokens.founder,
    body: { targetUserId: users.mentor.id, initialMessage: 'Can we discuss GTM?' },
  });
  assert.equal(mentorChat.status, 201);
});

test('Scheduling: availability -> meeting request -> confirm -> reschedule -> notes', async () => {
  const start = new Date(Date.now() + 3 * 86400000);
  const end = new Date(start.getTime() + 30 * 60000);
  const slot = await request('/api/availability', {
    method: 'POST', token: tokens.mentor,
    body: { slots: [{ startAt: start.toISOString(), endAt: end.toISOString(), timezone: 'Asia/Kolkata' }] },
  });
  assert.equal(slot.status, 201, JSON.stringify(slot.data));
  const slotId = slot.data.createdIds[0];

  const publicSlots = await request(`/api/availability/${users.mentor.id}`, { token: tokens.founder });
  assert.ok(publicSlots.data.slots.some((s) => s.id === slotId));

  const requested = await request('/api/meetings/request', {
    method: 'POST', token: tokens.founder,
    body: { targetUserId: users.mentor.id, slotId, purpose: 'Go-to-market review' },
  });
  assert.equal(requested.status, 201, JSON.stringify(requested.data));
  const meetingId = requested.data.id;

  const outsiderPatch = await request(`/api/meetings/${meetingId}/respond`, {
    method: 'PATCH', token: tokens.outsider, body: { status: 'Confirmed' },
  });
  assert.equal(outsiderPatch.status, 403);

  const confirmed = await request(`/api/meetings/${meetingId}/respond`, {
    method: 'PATCH', token: tokens.mentor, body: { status: 'Confirmed', meetingLink: 'https://meet.example.in/room' },
  });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.data.status, 'Confirmed');

  const newStart = new Date(Date.now() + 4 * 86400000).toISOString();
  const rescheduled = await request(`/api/meetings/${meetingId}/reschedule`, {
    method: 'PATCH', token: tokens.mentor, body: { scheduledAt: newStart, rescheduleNote: 'Moved by one day' },
  });
  assert.equal(rescheduled.status, 200);
  assert.equal(rescheduled.data.scheduledAt, newStart);

  const notes = await request(`/api/meetings/${meetingId}/notes`, {
    method: 'PATCH', token: tokens.mentor, body: { notes: 'Discussed enterprise distribution.' },
  });
  assert.equal(notes.status, 200);

  const meetings = await request('/api/meetings', { token: tokens.founder });
  const saved = meetings.data.meetings.find((m) => m.id === meetingId);
  assert.equal(saved.status, 'Confirmed');
  assert.equal(saved.notes, 'Discussed enterprise distribution.');
});

test('Investment workflow: interest, offer, acceptance, non-binding stage tracking', async () => {
  const interest = await request('/api/investor/interests', {
    method: 'POST', token: tokens.investor, body: { startupId, message: 'Seed interest' },
  });
  assert.equal(interest.status, 201);

  const interestRespond = await request(`/api/founder/interests/${interest.data.id}`, {
    method: 'PATCH', token: tokens.founder, body: { status: 'Responded', founderResponse: 'Open to discussion' },
  });
  assert.equal(interestRespond.status, 200);

  const investorApplication = await request('/api/founder/applications', {
    method: 'POST', token: tokens.founder,
    body: { investorUserId: users.investor.id, startupId, pitchNote: 'Seed round opening' },
  });
  assert.equal(investorApplication.status, 201, JSON.stringify(investorApplication.data));
  const applicationId = investorApplication.data.applicationId;

  const offer = await request('/api/investor/offers', {
    method: 'POST', token: tokens.investor,
    body: {
      startupId,
      applicationId,
      proposedAmount: '₹1.5 Cr',
      valuation: '₹12 Cr Pre-money',
      termsAndConditions: 'Non-binding seed proposal subject to due diligence.',
      expiryDate: '2027-12-31',
      signatureName: 'Eco Investor',
      confirmSend: true,
    },
  });
  assert.equal(offer.status, 201, JSON.stringify(offer.data));
  const offerId = offer.data.id || offer.data.offer?.id;

  const accepted = await request(`/api/founder/offers/${offerId}`, {
    method: 'PATCH', token: tokens.founder,
    body: { action: 'accept', responseNote: 'Accepted for diligence', founderSignatureName: 'Eco Founder Updated' },
  });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.data));

  const stage = await request(`/api/offers/${offerId}/stage`, {
    method: 'PATCH', token: tokens.investor, body: { stage: 'Due Diligence', note: 'Data room requested' },
  });
  assert.equal(stage.status, 200, JSON.stringify(stage.data));
  assert.match(stage.data.disclaimer, /does not execute legally binding/);

  const illegalStage = await request(`/api/offers/${offerId}/stage`, {
    method: 'PATCH', token: tokens.investor,
    body: { stage: 'External Execution Pending', acknowledgeExternal: false },
  });
  assert.equal(illegalStage.status, 400);
});

test('Notifications: persisted events, unread count, mark as read and read-all', async () => {
  const list = await request('/api/notifications', { token: tokens.founder });
  assert.equal(list.status, 200);
  assert.ok(list.data.notifications.length > 0);
  assert.ok(list.data.unreadCount > 0);

  const first = list.data.notifications[0];
  const single = await request(`/api/notifications/${first.id}/read`, { method: 'PATCH', token: tokens.founder });
  assert.equal(single.status, 200);

  const all = await request('/api/notifications/read-all', { method: 'PATCH', token: tokens.founder });
  assert.equal(all.status, 200);
  const after = await request('/api/notifications', { token: tokens.founder });
  assert.equal(after.data.unreadCount, 0);
  assert.equal(founderProfileId, users.founder.id);
  assert.ok(mentorProfileId);
});

test('Admin announcements and mentor moderation persist', async () => {
  const announcement = await request('/api/admin/announcements', {
    method: 'POST', token: tokens.admin,
    body: { title: `Platform update ${suffix}`, body: 'New workspace capabilities are live.', targetRoles: ['founder'] },
  });
  assert.equal(announcement.status, 201);
  assert.ok(announcement.data.recipients >= 2);

  const moderated = await request(`/api/admin/mentors/${mentorProfileId}`, {
    method: 'PATCH', token: tokens.admin, body: { approvalStatus: 'Approved', isPublished: true },
  });
  assert.equal(moderated.status, 200);
  const publicMentors = await request('/api/opportunities');
  assert.ok(publicMentors.data.mentors.some((m) => m.id === mentorProfileId));
});
