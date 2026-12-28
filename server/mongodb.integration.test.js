import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';

const suffix = crypto.randomUUID().slice(0, 8);
let mongod;
let server;
let baseUrl;
let app;
let db;
let connectMongo;
let closeMongo;
let DB_BACKEND;
let ADMIN_USERNAME;
let ADMIN_PASSWORD;

let tokens = {};
let users = {};
let startupId;
let mentorProfileId;
let storyId;
let mediaDocId;
const createdOppIds = [];

async function req(p, { method = 'GET', body, token, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${p}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body instanceof FormData || typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : null;
  return { status: res.status, data, res };
}

async function register(role, tag, extra = {}) {
  const r = await req('/api/auth/register', {
    method: 'POST',
    body: {
      role, fullName: `Mongo ${role} ${tag}`, email: `mongo-${role}-${tag}-${suffix}@example.in`,
      password: 'Password@2026', ...extra,
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data;
}

test.before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { dbName: `studlyf_${suffix}`, launchTimeout: 60000 } });
  process.env.MONGODB_URI = `${mongod.getUri()}?retryWrites=false`;
  process.env.MONGODB_DB_NAME = `studlyf_${suffix}`;
  process.env.JWT_SECRET = `test-secret-${suffix}`;
  process.env.NODE_ENV = 'test';
  process.env.FRONTEND_ORIGIN = 'https://studlyf-five.vercel.app';

  ({ app } = await import('./index.js'));
  ({ db, connectMongo, closeMongo } = await import('./db.js'));
  ({ DB_BACKEND } = await import('./dbConfig.js'));
  ({ ADMIN_USERNAME, ADMIN_PASSWORD } = await import('./adminConfig.js'));

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  const founder = await register('founder', 'a', {
    startupName: `MongoStartup-${suffix}`, industry: 'AI', stateId: 'ka',
    stateName: 'Karnataka', headquarters: 'Bengaluru', startupDescription: 'Mongo test startup',
  });
  const investor = await register('investor', 'a');
  const mentor = await register('mentor', 'a');
  users = { founder: founder.user, investor: investor.user, mentor: mentor.user };
  tokens = { founder: founder.token, investor: investor.token, mentor: mentor.token };
  startupId = (await db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ?').get(users.founder.id)).id;
  mentorProfileId = (await db.prepare('SELECT id FROM mentors WHERE user_id = ?').get(users.mentor.id)).id;

  const admin = await req('/api/auth/login', {
    method: 'POST', body: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
  });
  assert.equal(admin.status, 200, JSON.stringify(admin.data));
  tokens.admin = admin.data.token;
  users.admin = admin.data.user;
});

test.after(async () => {
  for (const id of createdOppIds) await db.prepare('DELETE FROM grants WHERE id = ?').run(id);
  server?.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => setTimeout(resolve, 300));
  await closeMongo();
  await mongod.stop();
  // Ensure the runner exits even if a driver socket keeps an event-loop handle.
  setImmediate(() => process.exit(process.exitCode || 0));
});

test('MongoDB is the active backend and health reports it', async () => {
  assert.equal(DB_BACKEND, 'mongodb');
  const health = await req('/api/health');
  assert.equal(health.status, 200);
  assert.match(health.data.database, /mongodb/);
  const stats = await req('/api/admin/ecosystem-stats', { token: tokens.admin });
  assert.equal(stats.status, 200);
  assert.equal(stats.data.adminAccounts, 1);
});

test('Authentication, RBAC and single canonical admin on MongoDB', async () => {
  assert.equal((await req('/api/admin/overview')).status, 401);
  assert.equal((await req('/api/admin/overview', { token: tokens.founder })).status, 403);
  assert.equal((await req('/api/founder/workspace', { token: tokens.mentor })).status, 403);
  const adminRow = await db.prepare('SELECT password_hash FROM users WHERE role = ?').get('admin');
  assert.match(adminRow.password_hash, /^\$2[aby]\$/);
  assert.equal((await req('/api/auth/register', {
    method: 'POST', body: { role: 'admin', fullName: 'Bad', email: `bad-${suffix}@example.in`, password: 'Password@2026' },
  })).status, 400);
});

test('Founder, investor and mentor profiles persist', async () => {
  const f = await req('/api/founder/profile', {
    method: 'PUT', token: tokens.founder, body: { fullName: 'Mongo Founder', bio: 'MongoDB bio', location: 'Bengaluru' },
  });
  assert.equal(f.status, 200);
  assert.equal(f.data.profile.bio, 'MongoDB bio');

  const i = await req('/api/investor/profile', {
    method: 'PUT', token: tokens.investor,
    body: { organization: 'Mongo Capital', bio: 'Invests in AI', contactPreferences: 'In-app' },
  });
  assert.equal(i.status, 200);
  assert.equal(i.data.profile.bio, 'Invests in AI');

  const m = await req('/api/network/profile', {
    method: 'PUT', token: tokens.mentor, body: { expertise: 'Go-to-market', industry: 'SaaS', availability: 'Tue/Thu' },
  });
  assert.equal(m.status, 200);
  const mw = await req('/api/network/workspace', { token: tokens.mentor });
  assert.equal(mw.data.profile.expertise, 'Go-to-market');
});

test('Opportunity CMS CRUD, publication and founder applications', async () => {
  const grant = await req('/api/admin/opportunities', {
    method: 'POST', token: tokens.admin,
    body: {
      title: `Mongo Grant ${suffix}`, provider: 'Mongo Foundation', category: 'Grant',
      description: 'Mongo grant description', eligibility: 'Indian startups', amount: '₹20L',
      deadline: '2027-12-31', officialUrl: 'https://example.in/mongo', publishStatus: 'Draft',
    },
  });
  assert.equal(grant.status, 201, JSON.stringify(grant.data));
  createdOppIds.push(grant.data.id);
  let cat = await req('/api/opportunities/catalog');
  assert.equal(cat.status, 200, JSON.stringify(cat.data));
  assert.ok(!cat.data.opportunities.some((o) => o.id === grant.data.id));

  assert.equal((await req(`/api/admin/opportunities/${grant.data.id}`, {
    method: 'PATCH', token: tokens.admin, body: { publishStatus: 'Published', isFeatured: true },
  })).status, 200);
  cat = await req('/api/opportunities/catalog');
  assert.ok(cat.data.opportunities.some((o) => o.id === grant.data.id && o.isFeatured));

  assert.equal((await req(`/api/opportunities/${grant.data.id}/save`, { method: 'POST', token: tokens.founder })).status, 200);
  const applied = await req(`/api/founder/opportunities/${grant.data.id}/apply`, {
    method: 'POST', token: tokens.founder, body: { statement: 'Great fit' },
  });
  assert.equal(applied.status, 201);
  assert.equal((await req(`/api/admin/opportunity-applications/${applied.data.id}/status`, {
    method: 'PATCH', token: tokens.admin, body: { status: 'Shortlisted', nextAction: 'Send deck' },
  })).status, 200);
  const mine = await req('/api/founder/opportunities', { token: tokens.founder });
  const row = mine.data.applications.find((a) => a.id === applied.data.id);
  assert.equal(row.status, 'Shortlisted');
  assert.ok(row.history.length >= 2);

  assert.equal((await req(`/api/admin/opportunities/${grant.data.id}`, {
    method: 'PATCH', token: tokens.admin, body: { publishStatus: 'Draft' },
  })).status, 200);
  cat = await req('/api/opportunities/catalog');
  assert.ok(!cat.data.opportunities.some((o) => o.id === grant.data.id));
});

test('Conversations and messages persist with authorization', async () => {
  const c1 = await req('/api/messages/conversations', {
    method: 'POST', token: tokens.founder,
    body: { targetUserId: users.investor.id, initialMessage: 'Mongo investor hello' },
  });
  assert.equal(c1.status, 201);
  assert.equal((await req(`/api/messages/conversations/${c1.data.conversation.id}`, { token: tokens.mentor })).status, 403);
  assert.equal((await req(`/api/messages/conversations/${c1.data.conversation.id}/messages`, {
    method: 'POST', token: tokens.investor, body: { body: 'Mongo investor reply' },
  })).status, 201);
  const thread = await req(`/api/messages/conversations/${c1.data.conversation.id}`, { token: tokens.founder });
  assert.equal(thread.status, 200, JSON.stringify(thread.data));
  assert.equal(thread.data.messages.length, 2);
  assert.ok(thread.data.conversation.unreadCount >= 1);
  assert.equal((await req(`/api/messages/conversations/${c1.data.conversation.id}/read`, { method: 'PATCH', token: tokens.founder })).status, 200);

  const c2 = await req('/api/messages/conversations', {
    method: 'POST', token: tokens.founder,
    body: { targetUserId: users.mentor.id, initialMessage: 'Mongo mentor hello' },
  });
  assert.equal(c2.status, 201);
});

test('Availability, meeting request, confirmation, reschedule and notes', async () => {
  const start = new Date(Date.now() + 3 * 86400000);
  const slot = await req('/api/availability', {
    method: 'POST', token: tokens.mentor,
    body: { slots: [{ startAt: start.toISOString(), endAt: new Date(start.getTime() + 1800000).toISOString() }] },
  });
  assert.equal(slot.status, 201, JSON.stringify(slot.data));
  const meeting = await req('/api/meetings/request', {
    method: 'POST', token: tokens.founder,
    body: { targetUserId: users.mentor.id, slotId: slot.data.createdIds[0], purpose: 'Mongo session' },
  });
  assert.equal(meeting.status, 201, JSON.stringify(meeting.data));
  assert.equal((await req(`/api/meetings/${meeting.data.id}/respond`, {
    method: 'PATCH', token: tokens.mentor, body: { status: 'Confirmed' },
  })).status, 200);
  const newTime = new Date(Date.now() + 4 * 86400000).toISOString();
  assert.equal((await req(`/api/meetings/${meeting.data.id}/reschedule`, {
    method: 'PATCH', token: tokens.founder, body: { scheduledAt: newTime },
  })).status, 200);
  assert.equal((await req(`/api/meetings/${meeting.data.id}/notes`, {
    method: 'PATCH', token: tokens.mentor, body: { notes: 'Mongo session notes' },
  })).status, 200);
  const list = await req('/api/meetings', { token: tokens.founder });
  assert.equal(list.status, 200, JSON.stringify(list.data));
  const m = list.data.meetings.find((x) => x.id === meeting.data.id);
  assert.equal(m.status, 'Confirmed');
  assert.equal(m.notes, 'Mongo session notes');
});

test('Investment interest, offer, acceptance and stage tracking', async () => {
  const interest = await req('/api/investor/interests', {
    method: 'POST', token: tokens.investor, body: { startupId, message: 'Mongo interest' },
  });
  assert.equal(interest.status, 201, JSON.stringify(interest.data));

  const appToInv = await req('/api/founder/applications', {
    method: 'POST', token: tokens.founder,
    body: { investorUserId: users.investor.id, pitchNote: 'Mongo pitch' },
  });
  assert.equal(appToInv.status, 201);
  const offer = await req('/api/investor/offers', {
    method: 'POST', token: tokens.investor,
    body: {
      startupId, applicationId: appToInv.data.applicationId, proposedAmount: '₹1 Cr',
      termsAndConditions: 'Non-binding Mongo proposal', expiryDate: '2027-12-31',
      signatureName: 'Mongo Investor', confirmSend: true,
    },
  });
  assert.equal(offer.status, 201, JSON.stringify(offer.data));
  assert.equal((await req(`/api/founder/offers/${offer.data.offer.id}`, {
    method: 'PATCH', token: tokens.founder,
    body: { action: 'accept', founderSignatureName: 'Mongo Founder' },
  })).status, 200);
  assert.equal((await req(`/api/offers/${offer.data.offer.id}/stage`, {
    method: 'PATCH', token: tokens.investor, body: { stage: 'Due Diligence' },
  })).status, 200);
});

test('Notifications, Founder Stories and GridFS media', async () => {
  const notif = await req('/api/notifications', { token: tokens.founder });
  assert.equal(notif.status, 200, JSON.stringify(notif.data));
  assert.ok(notif.data.notifications.length > 0);
  assert.equal((await req('/api/notifications/read-all', { method: 'PATCH', token: tokens.founder })).status, 200);

  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from('fake-mp4-bytes-for-gridfs')], { type: 'video/mp4' }), 'mongo-story.mp4');
  fd.append('kind', 'video');
  const media = await req('/api/admin/founder-stories/media', { method: 'POST', token: tokens.admin, body: fd });
  assert.equal(media.status, 201, JSON.stringify(media.data));
  mediaDocId = media.data.docId || media.data.id;

  const created = await req('/api/admin/founder-stories', {
    method: 'POST', token: tokens.admin,
    body: {
      title: `Mongo Story ${suffix}`, founderName: 'Mongo Founder', description: 'GridFS story',
      videoDocId: mediaDocId, isPublished: true,
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  storyId = created.data.story.id;
  assert.equal(created.data.story.mediaType, 'video', JSON.stringify(created.data));

  const stream = await fetch(`${baseUrl}/api/founder-stories/media/${mediaDocId}`, { headers: { Range: 'bytes=0-3' } });
  assert.equal(stream.status, 206, `range stream status ${stream.status}`);
  assert.equal(await stream.text(), 'fake');

  const reel = await req('/api/admin/founder-stories', {
    method: 'POST', token: tokens.admin,
    body: { title: `Mongo Reel ${suffix}`, instagramUrl: 'https://www.instagram.com/reel/DgfwNP9PgUw/', isPublished: true },
  });
  assert.equal(reel.status, 201, JSON.stringify(reel.data));
  assert.equal(reel.data.story.instagramUrl, 'https://www.instagram.com/reel/DgfwNP9PgUw/', JSON.stringify(reel.data));
  const ext = await req('/api/admin/founder-stories', {
    method: 'POST', token: tokens.admin,
    body: { title: `Mongo External ${suffix}`, externalVideoUrl: 'https://cdn.example.com/story.mp4', isPublished: true },
  });
  assert.equal(ext.status, 201, JSON.stringify(ext.data));
  assert.equal(ext.data.story.mediaType, 'external', JSON.stringify(ext.data));

  const pub = await req('/api/founder-stories');
  assert.ok(pub.data.stories.some((s) => s.id === storyId));

  assert.equal((await req(`/api/admin/founder-stories/${storyId}`, {
    method: 'PATCH', token: tokens.admin, body: { isPublished: false },
  })).status, 200);
  const pubAfter = await req('/api/founder-stories');
  assert.ok(!pubAfter.data.stories.some((s) => s.id === storyId));
});

test('MongoDB persistence across connection reset', async () => {
  await closeMongo();
  await connectMongo();
  const profile = await req('/api/founder/profile', { token: tokens.founder });
  assert.equal(profile.data.profile.bio, 'MongoDB bio');
  const apps = await req('/api/founder/opportunities', { token: tokens.founder });
  assert.equal(apps.status, 200, JSON.stringify(apps.data));
  assert.ok(apps.data.applications.length >= 1);
  const adminRow = await db.prepare('SELECT role FROM users WHERE id = ?').get(users.admin.id);
  assert.equal(adminRow.role, 'admin');
  if (storyId) await req(`/api/admin/founder-stories/${storyId}`, { method: 'DELETE', token: tokens.admin });
});
