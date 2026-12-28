import '../server/env.js';
import { db, initSchema } from '../server/db.js';

/**
 * Dry-run / opt-in cleanup of confidently identified fake/demo user profiles.
 *
 *   npm run cleanup:demo                  # dry-run report, no writes
 *   npm run cleanup:demo -- --apply       # delete only confidently fake records
 *
 * Never deletes real registered users, canonical admin, CMS content, grants,
 * Founder Stories, audit/email logs, or public reference company records.
 */
const apply = process.argv.includes('--apply');
const strict = process.argv.includes('--strict');

const KNOWN_DEMO_IDS = new Set([
  'usr-founder-demo', 'usr-investor-demo', 'usr-investor-indus',
  'usr-mentor-dev', 'usr-expert-dev', 'usr-admin-dev',
]);
const KNOWN_DEMO_EMAILS = new Set([
  'founder@studylf.in', 'investor@studylf.in', 'admin@studylf.in',
  'vikram@indusventures.example.in',
  'raghav.mentor@studylf.in', 'shalini.legal@studylf.in',
]);
const TEST_NAME_PREFIXES = /^(Sec |Eco |Smoke |Responsive |Mongo |Typo |UI Flow |Story Test |IG |Admin |PDF )/i;
const DEMO_MENTOR_IDS = new Set(['mtr-1', 'mtr-2', 'mtr-3']);

await initSchema();

const users = await db.prepare('SELECT id, full_name, email, role, username, created_at FROM users').all();
const realUsers = [];
const demoUsers = [];
const uncertainUsers = [];

for (const u of users) {
  const email = String(u.email || '').toLowerCase();
  const reasons = [];
  if (KNOWN_DEMO_IDS.has(u.id)) reasons.push('known seed/demo ID');
  if (KNOWN_DEMO_EMAILS.has(email)) reasons.push('known demo email');
  if (email.endsWith('.example.in') || email.endsWith('@example.in')) reasons.push('reserved example/test domain');
  if (TEST_NAME_PREFIXES.test(String(u.full_name || '')) && email.endsWith('@example.in')) reasons.push('test fixture name');
  if (reasons.length) {
    // Never classify the canonical admin as demo even if it somehow had an odd field.
    if (u.username === 'studlyf-app') {
      realUsers.push({ ...u, reason: 'canonical admin' });
    } else {
      demoUsers.push({ ...u, reasons });
    }
  } else {
    realUsers.push({ ...u, reason: 'registered user' });
  }
}

const realIdSet = new Set(realUsers.map((u) => u.id));
const demoIdSet = new Set(demoUsers.map((u) => u.id));

const mentors = await db.prepare('SELECT id, user_id, name, email FROM mentors').all();
const experts = await db.prepare('SELECT id, user_id, name, email FROM experts').all();
const demoMentors = mentors.filter((m) =>
  !m.user_id || !realIdSet.has(m.user_id) || DEMO_MENTOR_IDS.has(m.id) ||
  String(m.email || '').toLowerCase().endsWith('.example.in')
);
const demoExperts = experts.filter((e) =>
  !e.user_id || !realIdSet.has(e.user_id) ||
  String(e.email || '').toLowerCase().endsWith('.example.in')
);

const founderProfiles = await db.prepare('SELECT user_id FROM founder_profiles').all();
const investorProfiles = await db.prepare('SELECT user_id FROM investor_profiles').all();
const orphanFounderProfiles = founderProfiles.filter((p) => !realIdSet.has(p.user_id));
const orphanInvestorProfiles = investorProfiles.filter((p) => !realIdSet.has(p.user_id));

const ownedStartups = await db.prepare('SELECT id, owner_user_id, name FROM startup_profiles WHERE owner_user_id IS NOT NULL').all();
const demoStartups = ownedStartups.filter((s) => demoIdSet.has(s.owner_user_id) || s.id === 'vaanistack-demo');

const report = {
  mode: apply ? 'APPLY' : 'DRY RUN',
  totalUsers: users.length,
  usersByRole: users.reduce((acc, u) => { acc[u.role || 'null'] = (acc[u.role || 'null'] || 0) + 1; return acc; }, {}),
  totalFounderProfiles: founderProfiles.length,
  totalInvestorProfiles: investorProfiles.length,
  totalMentors: mentors.length,
  totalExperts: experts.length,
  demoUsers: demoUsers.map((u) => ({ id: u.id, name: u.full_name, email: u.email, role: u.role, reasons: u.reasons })),
  realUsers: realUsers.map((u) => ({ id: u.id, name: u.full_name, email: u.email, role: u.role, reason: u.reason })),
  uncertainUsers: uncertainUsers.map((u) => ({ id: u.id, name: u.full_name, email: u.email, role: u.role })),
  demoMentors: demoMentors.map((m) => ({ id: m.id, name: m.name, email: m.email })),
  demoExperts: demoExperts.map((e) => ({ id: e.id, name: e.name, email: e.email })),
  orphanFounderProfiles: orphanFounderProfiles.map((p) => p.user_id),
  orphanInvestorProfiles: orphanInvestorProfiles.map((p) => p.user_id),
  demoStartups: demoStartups.map((s) => ({ id: s.id, name: s.name, owner: s.owner_user_id })),
  preservedCmsCounts: {
    grants: (await db.prepare('SELECT COUNT(*) AS c FROM grants').get()).c,
    founder_stories: (await db.prepare('SELECT COUNT(*) AS c FROM founder_stories').get()).c,
    data_sources: (await db.prepare('SELECT COUNT(*) AS c FROM data_sources').get()).c,
    publicCompanyRecords: (await db.prepare('SELECT COUNT(*) AS c FROM startup_profiles WHERE owner_user_id IS NULL').get()).c,
  },
};

console.log(JSON.stringify(report, null, 2));

if (strict && uncertainUsers.length) {
  console.error('STRICT MODE: uncertain users require manual review; no changes made.');
  process.exitCode = 1;
}

if (apply) {
  for (const u of demoUsers) await db.prepare('DELETE FROM users WHERE id = ?').run(u.id);
  for (const m of demoMentors) await db.prepare('DELETE FROM mentors WHERE id = ?').run(m.id);
  for (const e of demoExperts) await db.prepare('DELETE FROM experts WHERE id = ?').run(e.id);
  for (const p of orphanFounderProfiles) await db.prepare('DELETE FROM founder_profiles WHERE user_id = ?').run(p.user_id);
  for (const p of orphanInvestorProfiles) await db.prepare('DELETE FROM investor_profiles WHERE user_id = ?').run(p.user_id);
  for (const s of demoStartups) await db.prepare('DELETE FROM startup_profiles WHERE id = ?').run(s.id);
  console.log('\nAPPLIED: confidently identified demo records removed. Real users and CMS content preserved.');
} else {
  console.log('\nDRY RUN: no records modified. Run with --apply to remove confident demo records.');
}
