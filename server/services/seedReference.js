import { STARTUP_DATABASE_BY_STATE } from '../../src/data/ecosystemData.js';

/**
 * Seeds ONLY verified public reference records (data sources, public company records,
 * and official Government of India grant portals with explicit provenance).
 * Never injects fake founder/investor accounts or demo applications in production.
 */
export async function seedPublicReferenceData(database) {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  // Public Data Sources Registry
  const srcCount = (await database.prepare('SELECT COUNT(*) AS cnt FROM data_sources').get()).cnt;
  if (srcCount === 0) {
    const insertSource = database.prepare(`
      INSERT INTO data_sources (id, source_name, source_url, provenance_type, limitations, retrieved_at, last_verified_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    await insertSource.run(
      'src-startup-india',
      'Startup India Seed Fund Scheme (DPIIT)',
      'https://seedfund.startupindia.gov.in',
      'Official Government Portal',
      'Deadlines depend on individual empaneled incubator cycles; confirm directly on portal.',
      now,
      today
    );
    await insertSource.run(
      'src-birac',
      'BIRAC Official Scheme Portal',
      'https://birac.nic.in',
      'Official Government Portal',
      'Calls open bi-annually; check current RFP window on birac.nic.in.',
      now,
      today
    );
    await insertSource.run(
      'src-meity',
      'MeitY Startup Hub (TIDE 2.0)',
      'https://meitystartuphub.in',
      'Official Government Portal',
      'Applications routed through designated TIDE 2.0 incubation centres.',
      now,
      today
    );
    await insertSource.run(
      'src-dst-nidhi',
      'DST NIDHI-PRAYAS Portal',
      'https://www.nidhi-prayas.org',
      'Official Government Portal',
      'Administered via DST-approved PRAYAS centres (PCs).',
      now,
      today
    );
    await insertSource.run(
      'src-public-companies',
      'Official Corporate Websites & Public Disclosures',
      'https://www.startupindia.gov.in',
      'Public Company Websites',
      'Headquarters state, industry, and official websites verified against public company pages; private revenue/valuations are omitted unless disclosed.',
      now,
      today
    );
  }

  // Ensure verified public companies have provenance metadata populated
  const startupCount = (await database.prepare('SELECT COUNT(*) AS cnt FROM startup_profiles WHERE owner_user_id IS NULL').get()).cnt;
  if (startupCount === 0) {
    const insertStartup = database.prepare(`
      INSERT INTO startup_profiles (
        id, owner_user_id, name, logo_url, short_description, description, website, industry,
        state_id, state_name, headquarters, founder_details, business_model, product_info,
        funding_stage, is_verified, verification_status, source_name, source_url,
        retrieved_at, last_verified_at, provenance, limitations, popularity_score, created_at, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'Verified Public Record', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const list of Object.values(STARTUP_DATABASE_BY_STATE)) {
      for (const s of list) {
        await insertStartup.run(
          s.id,
          s.name,
          s.logo,
          s.shortDescription,
          s.shortDescription,
          s.website,
          s.industry,
          s.stateId,
          s.stateName,
          s.headquarters,
          s.founders,
          'Publicly operating company',
          s.shortDescription,
          s.stage,
          'Official Company Website',
          s.website,
          now,
          today,
          'Publicly disclosed headquarters & official website',
          'Private financial metrics and unverified funding terms are intentionally omitted.',
          s.popularityScore || 85,
          now,
          now
        );
      }
    }
  } else {
    await database.prepare(`
      UPDATE startup_profiles
      SET verification_status = 'Verified Public Record',
          source_name = COALESCE(NULLIF(source_name, 'User submitted'), 'Official Company Website'),
          source_url = COALESCE(NULLIF(source_url, ''), website),
          last_verified_at = COALESCE(last_verified_at, ?),
          provenance = 'Publicly disclosed headquarters & official website'
      WHERE owner_user_id IS NULL AND is_verified = 1
    `).run(today);
  }

  // Ensure official Government of India grants have complete provenance metadata
  const grantsCount = (await database.prepare('SELECT COUNT(*) AS cnt FROM grants').get()).cnt;
  if (grantsCount === 0) {
    const insertGrant = database.prepare(`
      INSERT INTO grants (
        id, title, provider, grant_type, support_summary, funding_amount, eligibility,
        industry, startup_stage, location_restriction, opening_date, deadline,
        required_documents, website, source_name, source_url, retrieved_at, last_verified_at,
        verification_status, description, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Verified Public Scheme', ?, 'Open')
    `);

    const officialGrants = [
      [
        'grant-sisfs',
        'Startup India Seed Fund Scheme (SISFS)',
        'DPIIT · Government of India',
        'Government Grant',
        'Proof-of-concept grant and early commercialization assistance via empaneled incubators',
        'Disclosed per SISFS guidelines (varies by grant vs. debt/convertible track)',
        'DPIIT-recognized startups incorporated in India not more than 2 years ago at application',
        'All Sectors',
        'Pre-Seed / Seed',
        'India (Pan-India via Empaneled Incubators)',
        'Closed (31 May 2026)',
        '2026-05-31 (Closed for new startup applications; incubator selections closed 2026-06-30)',
        'DPIIT Recognition Certificate, Incorporation Certificate, Pitch Deck',
        'https://seedfund.startupindia.gov.in',
        'Startup India Seed Fund Portal',
        'https://seedfund.startupindia.gov.in',
        now,
        today,
        'Provides financial assistance to startups for proof of concept, prototype development, product trials, market entry, and commercialization.',
      ],
      [
        'grant-birac-big',
        'BIRAC Biotechnology Ignition Grant (BIG)',
        'BIRAC · Dept. of Biotechnology, Govt. of India',
        'Government Grant',
        'Early-stage biotech and HealthTech proof-of-concept ignition funding',
        'Disclosed on official BIRAC BIG call notice',
        'Indian biotech/MedTech founders, researchers, and early-stage companies under 5 years',
        'HealthTech / Biotech',
        'Pre-Seed / Proof of Concept',
        'India (via BIG Partners)',
        'Bi-annual Calls',
        'Check active call window on official BIRAC portal',
        'Project Proposal, Founder ID / Incorporation Proof, Technical Milestones',
        'https://birac.nic.in',
        'BIRAC Official Portal',
        'https://birac.nic.in',
        now,
        today,
        'Supports high-risk, innovative MedTech, HealthTech, diagnostics, and life-sciences ideas from ideation to proof of concept.',
      ],
      [
        'grant-tide2',
        'MeitY TIDE 2.0 Incubation Support',
        'Ministry of Electronics & Information Technology',
        'Incubation',
        'Prototype support, technical mentorship, and incubation access across TIDE 2.0 centres',
        'Varies by TIDE 2.0 EiR / Grant track per official guidelines',
        'Indian tech startups building in AI, IoT, robotics, fintech, or deep-tech hardware',
        'AI / SaaS / DeepTech / FinTech',
        'Pre-Seed / Seed',
        'India (Selected TIDE 2.0 Centres)',
        'Cohort-based',
        'Rolling per host incubator schedule',
        'Startup Brief, Prototype Overview, Incorporation / Team Details',
        'https://meitystartuphub.in',
        'MeitY Startup Hub',
        'https://meitystartuphub.in',
        now,
        today,
        'Empowers technology entrepreneurship through technical and financial support via premier academic & R&D incubators across India.',
      ],
      [
        'grant-nidhi-prayas',
        'DST NIDHI-PRAYAS Hardware Prototype Grant',
        'Dept. of Science & Technology, Govt. of India',
        'Government Grant',
        'Prototype development support & fab-lab access for physical product innovators',
        'Disclosed per DST NIDHI-PRAYAS guidelines',
        'Indian innovators and early hardware/DeepTech startups developing physical prototypes',
        'DeepTech / CleanTech / Hardware',
        'Pre-Seed / Prototype',
        'India (via PRAYAS Centres)',
        'Quarterly Cycles',
        'Check respective PRAYAS Centre call schedule',
        'Prototype Plan, Technical Drawings, Founder Identity Proof',
        'https://www.nidhi-prayas.org',
        'DST NIDHI-PRAYAS Portal',
        'https://www.nidhi-prayas.org',
        now,
        today,
        'Bridges the gap between idea and physical prototype for hardware, CleanTech, robotics, and engineering founders.',
      ],
    ];

    for (const g of officialGrants) insertGrant.run(...g);
    await database.prepare(`UPDATE grants SET status = 'Closed' WHERE id = 'grant-sisfs'`).run();
  } else {
    await database.prepare(`
      UPDATE grants
      SET source_name = COALESCE(NULLIF(source_name, ''), provider),
          source_url = COALESCE(NULLIF(source_url, ''), website),
          last_verified_at = COALESCE(NULLIF(last_verified_at, ''), ?),
          verification_status = 'Verified Public Scheme'
      WHERE source_name = '' OR source_name IS NULL
    `).run(today);
    database.prepare(`
      UPDATE grants
      SET status = 'Closed',
          opening_date = 'Closed (31 May 2026)',
          deadline = '2026-05-31 (Closed for new startup applications; incubator selections closed 2026-06-30)',
          last_verified_at = ?
      WHERE id = 'grant-sisfs'
    `).run(today);
  }
}
