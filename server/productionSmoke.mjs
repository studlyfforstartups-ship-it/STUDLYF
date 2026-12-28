import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN_USERNAME, ADMIN_PASSWORD } from './adminConfig.js';

const suffix = crypto.randomUUID().slice(0, 8);
const useMongo = process.argv.includes('--mongodb');
let mongod = null;
let db;
let closeMongo;

if (useMongo) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongod = await MongoMemoryServer.create({ instance: { dbName: `smoke_${suffix}`, launchTimeout: 60000 } });
  process.env.MONGODB_URI = `${mongod.getUri()}?retryWrites=false`;
  process.env.MONGODB_DB_NAME = `smoke_${suffix}`;
  process.env.JWT_SECRET = `smoke-secret-${suffix}`;
  process.env.FRONTEND_ORIGIN = 'https://studlyf-five.vercel.app';
  process.env.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || 'smoke-google-client-id';
}

({ db, closeMongo } = await import('./db.js'));
const { initSchema } = await import('./db.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const createdUserIds = [];
const createdOppIds = [];
const createdStoryIds = [];

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    const timer = setTimeout(() => reject(new Error('Server did not become healthy: ' + out)), 30000);
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { out += d.toString(); if (d.toString().includes('API_ERROR_STACK')) process.stderr.write(d); });
    const poll = setInterval(async () => {
      try {
        const res = await fetch(`${BASE}/api/health`);
        if (res.ok) {
          clearInterval(poll);
          clearTimeout(timer);
          resolve(child);
        }
      } catch { /* not ready */ }
    }, 300);
  });
}

function stopServer(child) {
  return new Promise((resolve) => {
    if (!child || child.killed) return resolve();
    child.once('exit', resolve);
    child.kill('SIGTERM');
    setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* ignore */ } resolve(); }, 3000);
  });
}

async function req(p, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: {
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function assert(cond, label, extra = '') {
  if (!cond) throw new Error(`FAILED: ${label} ${extra}`);
  console.log('  ✔', label);
}

async function register(role, tag, extra = {}) {
  const r = await req('/api/auth/register', {
    method: 'POST',
    body: {
      role, fullName: `Smoke ${role} ${tag}`,
      email: `smoke-${role}-${tag}-${suffix}@example.in`,
      password: 'Password@2026', ...extra,
    },
  });
  assert(r.status === 201, `register ${role}`, JSON.stringify(r.data));
  createdUserIds.push(r.data.user.id);
  return r.data;
}

let server;
try {
  await initSchema();
  console.log('Starting backend process (round 1)…');
  server = await startServer();

  const anonAdmin = await req('/api/admin/overview');
  assert(anonAdmin.status === 401, 'anonymous admin overview → 401');

  const founder = await register('founder', 'a', {
    startupName: `SmokeStartup-${suffix}`, industry: 'AI', stateId: 'ka',
    stateName: 'Karnataka', headquarters: 'Bengaluru', startupDescription: 'Smoke test startup',
  });
  const investor = await register('investor', 'a');
  const mentor = await register('mentor', 'a');
  const admin = await req('/api/auth/login', {
    method: 'POST', body: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD },
  });
  assert(admin.status === 200 && admin.data.user.role === 'admin', 'admin login → 200');

  const founderDenied = await req('/api/admin/overview', { token: founder.token });
  assert(founderDenied.status === 403, 'founder admin overview → 403');
  const mentorInFounder = await req('/api/founder/workspace', { token: mentor.token });
  assert(mentorInFounder.status === 403, 'mentor founder workspace → 403');

  const profile = await req('/api/founder/profile', {
    method: 'PUT', token: founder.token,
    body: { fullName: 'Smoke Founder Persisted', bio: 'Persistence verified bio', location: 'Bengaluru, Karnataka' },
  });
  assert(profile.status === 200 && profile.data.profile.bio === 'Persistence verified bio', 'founder profile update');

  const invProfile = await req('/api/investor/profile', {
    method: 'PUT', token: investor.token,
    body: { organization: 'Smoke Capital', investmentPreferences: 'Seed AI', bio: 'Investor bio', contactPreferences: 'In-app' },
  });
  assert(invProfile.status === 200 && invProfile.data.profile.bio === 'Investor bio', 'investor profile update');

  const grant = await req('/api/admin/opportunities', {
    method: 'POST', token: admin.data.token,
    body: {
      title: `Smoke Grant ${suffix}`, provider: 'Smoke Foundation', category: 'Grant',
      description: 'Persisted grant description', eligibility: 'Indian startups',
      amount: '₹10L', deadline: '2027-12-31', officialUrl: 'https://example.in/smoke',
      publishStatus: 'Draft',
    },
  });
  assert(grant.status === 201, 'admin creates draft grant');
  createdOppIds.push(grant.data.id);

  const pub = await req(`/api/admin/opportunities/${grant.data.id}`, {
    method: 'PATCH', token: admin.data.token, body: { publishStatus: 'Published', isFeatured: true },
  });
  assert(pub.status === 200, 'admin publishes grant');
  const catalog = await req('/api/opportunities/catalog');
  assert(catalog.data.opportunities.some((o) => o.id === grant.data.id), 'published grant appears publicly');

  const acc = await req('/api/admin/opportunities', {
    method: 'POST', token: admin.data.token,
    body: {
      title: `Smoke Accelerator ${suffix}`, provider: 'Smoke Labs', category: 'Accelerator',
      description: 'Persisted accelerator description', eligibility: 'Early stage',
      deadline: '2027-10-31', officialUrl: 'https://example.in/acc', publishStatus: 'Published',
    },
  });
  assert(acc.status === 201, 'admin creates published accelerator');
  createdOppIds.push(acc.data.id);

  const saved = await req(`/api/opportunities/${grant.data.id}/save`, { method: 'POST', token: founder.token });
  assert(saved.status === 200, 'founder bookmarks opportunity');
  const applied = await req(`/api/founder/opportunities/${grant.data.id}/apply`, {
    method: 'POST', token: founder.token, body: { statement: 'Strong fit', notes: 'Smoke note' },
  });
  assert(applied.status === 201, 'founder submits opportunity application');

  const statusChanged = await req(`/api/admin/opportunity-applications/${applied.data.id}/status`, {
    method: 'PATCH', token: admin.data.token, body: { status: 'Shortlisted', nextAction: 'Send pitch deck' },
  });
  assert(statusChanged.status === 200, 'admin updates application status');

  const conv = await req('/api/messages/conversations', {
    method: 'POST', token: founder.token,
    body: { targetUserId: investor.user.id, initialMessage: 'Persisted investor message' },
  });
  assert(conv.status === 201, 'founder-investor conversation created');
  const msgSent = await req(`/api/messages/conversations/${conv.data.conversation.id}/messages`, {
    method: 'POST', token: investor.token, body: { body: 'Persisted investor reply' },
  });
  assert(msgSent.status === 201, 'investor replies');

  const mentorConv = await req('/api/messages/conversations', {
    method: 'POST', token: founder.token,
    body: { targetUserId: mentor.user.id, initialMessage: 'Persisted mentor message' },
  });
  assert(mentorConv.status === 201, 'founder-mentor conversation created');

  const start = new Date(Date.now() + 3 * 86400000);
  const slot = await req('/api/availability', {
    method: 'POST', token: mentor.token,
    body: { slots: [{ startAt: start.toISOString(), endAt: new Date(start.getTime() + 1800000).toISOString() }] },
  });
  assert(slot.status === 201, 'mentor defines availability');
  const meeting = await req('/api/meetings/request', {
    method: 'POST', token: founder.token,
    body: { targetUserId: mentor.user.id, slotId: slot.data.createdIds[0], purpose: 'Persisted GTM session' },
  });
  assert(meeting.status === 201, 'founder requests meeting');
  const confirmed = await req(`/api/meetings/${meeting.data.id}/respond`, {
    method: 'PATCH', token: mentor.token, body: { status: 'Confirmed' },
  });
  assert(confirmed.status === 200, 'mentor confirms meeting');
  const newTime = new Date(Date.now() + 4 * 86400000).toISOString();
  const rescheduled = await req(`/api/meetings/${meeting.data.id}/reschedule`, {
    method: 'PATCH', token: founder.token, body: { scheduledAt: newTime },
  });
  assert(rescheduled.status === 200 && rescheduled.data.scheduledAt === newTime, 'meeting rescheduled');

  const startupId = (await db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ?').get(founder.user.id)).id;
  const interest = await req('/api/investor/interests', {
    method: 'POST', token: investor.token, body: { startupId, message: 'Persisted interest' },
  });
  assert(interest.status === 201, 'investor expresses interest');

  const appToInv = await req('/api/founder/applications', {
    method: 'POST', token: founder.token, body: { investorUserId: investor.user.id, pitchNote: 'Seed round' },
  });
  assert(appToInv.status === 201, 'founder applies to investor');
  const offer = await req('/api/investor/offers', {
    method: 'POST', token: investor.token,
    body: {
      applicationId: appToInv.data.applicationId, startupId, proposedAmount: '₹1 Cr',
      termsAndConditions: 'Non-binding proposal', expiryDate: '2027-12-31',
      signatureName: 'Smoke Investor', confirmSend: true,
    },
  });
  assert(offer.status === 201, 'investor sends proposal');
  const offerRes = await req(`/api/founder/offers/${offer.data.offer.id}`, {
    method: 'PATCH', token: founder.token,
    body: { action: 'accept', founderSignatureName: 'Smoke Founder Persisted' },
  });
  assert(offerRes.status === 200, 'founder accepts proposal');
  const stage = await req(`/api/offers/${offer.data.offer.id}/stage`, {
    method: 'PATCH', token: investor.token, body: { stage: 'Due Diligence' },
  });
  assert(stage.status === 200, 'proposal advances to due diligence');

  // Founder Stories + GridFS upload / byte-range streaming
  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from('smoke-gridfs-bytes')], { type: 'video/mp4' }), 'smoke.mp4');
  fd.append('kind', 'video');
  const media = await req('/api/admin/founder-stories/media', { method: 'POST', token: admin.data.token, body: fd });
  assert(media.status === 201 && media.data.storage === (useMongo ? 'gridfs' : 'document-store'), 'Founder Story media upload');
  const story = await req('/api/admin/founder-stories', {
    method: 'POST', token: admin.data.token,
    body: { title: `Smoke Story ${suffix}`, founderName: 'Smoke Founder', videoDocId: media.data.id, isPublished: true },
  });
  assert(story.status === 201, 'Founder Story published');
  createdStoryIds.push(story.data.story.id);
  const rangeRes = await fetch(`${BASE}/api/founder-stories/media/${media.data.id}`, { headers: { Range: 'bytes=0-4' } });
  assert(rangeRes.status === 206 && (await rangeRes.text()) === 'smoke', 'GridFS byte-range stream');
  const reel = await req('/api/admin/founder-stories', {
    method: 'POST', token: admin.data.token,
    body: { title: `Smoke Reel ${suffix}`, instagramUrl: 'https://www.instagram.com/reel/DgfwNP9PgUw/', isPublished: true },
  });
  assert(reel.status === 201 && reel.data.story.mediaType === 'instagram', 'Instagram Reel story');

  console.log('Stopping backend process and restarting to verify persistence…');
  await stopServer(server);
  server = await startServer();

  const profileAfter = await req('/api/founder/profile', { token: founder.token });
  assert(profileAfter.data.profile.bio === 'Persistence verified bio', 'profile persists after restart');

  const catalogAfter = await req('/api/opportunities/catalog');
  assert(catalogAfter.data.opportunities.some((o) => o.id === grant.data.id), 'published grant persists after restart');
  assert(catalogAfter.data.opportunities.some((o) => o.id === acc.data.id), 'published accelerator persists after restart');

  const appsAfter = await req('/api/founder/opportunities', { token: founder.token });
  const appRow = appsAfter.data.applications.find((a) => a.id === applied.data.id);
  assert(appRow?.status === 'Shortlisted' && appRow.history.length >= 2, 'application status + history persist after restart');

  const threadAfter = await req(`/api/messages/conversations/${conv.data.conversation.id}`, { token: founder.token });
  assert(threadAfter.data.messages.length === 2, 'messages persist after restart');

  const meetingsAfter = await req('/api/meetings', { token: founder.token });
  const savedMtg = meetingsAfter.data.meetings.find((m) => m.id === meeting.data.id);
  assert(savedMtg?.status === 'Confirmed' && savedMtg.scheduled_at === newTime, 'meeting confirmation + reschedule persist after restart');

  const offersAfter = await req('/api/investor/workspace', { token: investor.token });
  assert(offersAfter.status === 200, 'investor workspace after restart', JSON.stringify(offersAfter.data));
  const savedOffer = offersAfter.data.offers.find((o) => o.id === offer.data.offer.id);
  assert(savedOffer?.status === 'Accepted' && savedOffer?.workflow_stage === 'Due Diligence', 'offer status + stage persist after restart');

  const notifAfter = await req('/api/notifications', { token: founder.token });
  assert(notifAfter.data.notifications.length > 0 && notifAfter.data.unreadCount > 0, 'notifications persist after restart');

  console.log('\nPRODUCTION-STYLE SMOKE TEST: ALL CHECKS PASSED');
} finally {
  await stopServer(server);
  for (const id of createdStoryIds) await db.prepare('DELETE FROM founder_stories WHERE id = ?').run(id);
  for (const id of createdOppIds) await db.prepare('DELETE FROM grants WHERE id = ?').run(id);
  for (const id of createdUserIds) await db.prepare('DELETE FROM users WHERE id = ?').run(id);
  if (useMongo) {
    await closeMongo?.();
    await mongod?.stop();
  }
}
