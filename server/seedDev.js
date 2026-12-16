import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, initSchema } from './db.js';

/**
 * DEVELOPMENT-ONLY seed script (`npm run seed:dev`).
 *
 * Creates sample accounts and sample business records ONLY when explicitly
 * executed by a developer on a local machine. It is never invoked by the
 * application at startup and is hard-blocked in production.
 */
export function runDevSeed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('seedDev: refusing to create demo data in production.');
  }
  initSchema();

  const now = new Date().toISOString();
  const pwHash = bcrypt.hashSync('Studylf@2026', 10);

  const ensureUser = (id, fullName, email, phone, role) => {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (!existing) {
      db.prepare(`
        INSERT INTO users (id, full_name, email, phone, password_hash, role, email_verified, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?)
      `).run(id, fullName, email, phone, pwHash, role, now);
      return id;
    }
    return existing.id;
  };

  const founderId = ensureUser(
    'usr-founder-demo',
    'Aarav Kulkarni',
    'founder@studylf.in',
    '+91 98450 11223',
    'founder'
  );
  const investorId = ensureUser(
    'usr-investor-demo',
    'Meera Nair',
    'investor@studylf.in',
    '+91 98201 44556',
    'investor'
  );
  const adminId = ensureUser(
    'usr-admin-dev',
    'STUDYLF Moderator',
    'admin@studylf.in',
    '+91 98000 00001',
    'admin'
  );

  const hasFounderProfile = db.prepare('SELECT user_id FROM founder_profiles WHERE user_id = ?').get(founderId);
  if (!hasFounderProfile) {
    db.prepare('INSERT INTO founder_profiles (user_id, bio, linkedin, location) VALUES (?, ?, ?, ?)').run(
      founderId,
      'Building Indic voice AI infrastructure for Indian enterprises.',
      'https://www.linkedin.com',
      'Bengaluru, Karnataka'
    );
  }

  const hasInvestorProfile = db.prepare('SELECT user_id FROM investor_profiles WHERE user_id = ?').get(investorId);
  if (!hasInvestorProfile) {
    db.prepare(`
      INSERT INTO investor_profiles (
        user_id, organization, investor_type, website, location,
        preferred_industries_json, investment_stages_json, investment_range,
        portfolio_info, investment_preferences, is_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      investorId,
      'Deccan Seed Collective',
      'Angel Syndicate',
      'https://studylf.in',
      'Bengaluru, Karnataka',
      JSON.stringify(['AI', 'FinTech', 'SaaS', 'DeepTech']),
      JSON.stringify(['Pre-Seed', 'Seed']),
      'Early Stage Seed',
      'Backs engineering-led Indian SaaS, FinTech infrastructure, and industrial DeepTech teams.',
      'Seeking founders with deep domain insight, clear B2B adoption paths, and capital discipline.'
    );
  }

  const hasStartup = db.prepare('SELECT id FROM startup_profiles WHERE owner_user_id = ?').get(founderId);
  if (!hasStartup) {
    db.prepare(`
      INSERT INTO startup_profiles (
        id, owner_user_id, name, short_description, description, website, industry,
        state_id, state_name, headquarters, founding_year, founder_details,
        business_model, product_info, funding_stage, funding_requirements,
        is_verified, verification_status, provenance, popularity_score, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'User submitted', ?, 82, ?, ?)
    `).run(
      'vaanistack-demo',
      founderId,
      'VaaniStack AI',
      'Indic-first voice AI infrastructure for Indian languages.',
      'Indic-first voice AI infrastructure enabling low-latency conversational agents across 14 Indian languages for enterprise workflows.',
      'https://vaanistack.example.in',
      'AI',
      'ka',
      'Karnataka',
      'Bengaluru',
      2024,
      'Aarav Kulkarni',
      'B2B usage-based API & enterprise licensing',
      'Real-time Indic ASR, code-mixed Hinglish NLU, and low-latency voice synthesis.',
      'Seed',
      'Seed capital for acoustic model scaling and enterprise GTM',
      'Founder account profile (VaaniStack AI)',
      now,
      now
    );
  }

  // Ensure mentor/expert reference directory exists in dev if empty
  const mCount = db.prepare('SELECT COUNT(*) AS cnt FROM mentors').get().cnt;
  if (mCount === 0) {
    ensureUser('usr-mentor-dev', 'Raghavendra Iyer', 'raghav.mentor@studylf.in', '+91 98100 11221', 'mentor');
    db.prepare(`
      INSERT INTO mentors (id, user_id, name, email, experience_years, expertise, industry, organization, description, availability, linkedin, is_verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      `mtr-${crypto.randomUUID()}`,
      'usr-mentor-dev',
      'Raghavendra Iyer',
      'raghav.mentor@studylf.in',
      '14+ years',
      'Enterprise GTM, Fundraising & SaaS Pricing',
      'SaaS',
      'Former VP Product',
      'Advises B2B SaaS founders on zero-to-one enterprise customer discovery and seed fundraising readiness.',
      'Tuesdays & Thursdays (IST Evenings)',
      'https://www.linkedin.com'
    );
  }

  const eCount = db.prepare('SELECT COUNT(*) AS cnt FROM experts').get().cnt;
  if (eCount === 0) {
    ensureUser('usr-expert-dev', 'Adv. Shalini Menon', 'shalini.legal@studylf.in', '+91 98200 22334', 'expert');
    db.prepare(`
      INSERT INTO experts (id, user_id, name, email, category, experience_years, expertise, industry, organization, description, availability, linkedin, is_verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      `exp-${crypto.randomUUID()}`,
      'usr-expert-dev',
      'Adv. Shalini Menon',
      'shalini.legal@studylf.in',
      'Legal and compliance',
      '12 years',
      'Startup Incorporation, SHA, IP & CCPS Structuring',
      'Cross-Sector',
      'Menon Corporate Law',
      'Specializes in Indian startup incorporation, founder vesting agreements, term sheet diligence, and DPIIT compliance.',
      'By Appointment',
      'https://www.linkedin.com'
    );
  }

  console.log('Development seed verified. Admin id:', adminId);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runDevSeed();
}
