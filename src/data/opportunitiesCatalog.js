/**
 * Public opportunity adapter.
 * All listings come from published admin-managed CMS records returned by the
 * backend. No hardcoded grants, accelerators, programs or investors are merged
 * into the public view.
 */

const PROGRAM_TYPES = new Set([
  'Program',
  'Programs',
  'Startup Program',
  'Government Program',
  'Fellowship Program',
]);

export function isProgramEntry(item = {}) {
  return PROGRAM_TYPES.has(item.opportunityType) || PROGRAM_TYPES.has(item.category);
}

export function buildUnifiedOpportunities(opportunities = {}) {
  const rawGrants = Array.isArray(opportunities?.grants) ? opportunities.grants : [];
  const dbGrants = rawGrants.map((g, idx) => ({
    id: g.id || `db-grant-${idx}`,
    category: 'Grants',
    title: g.title || 'Startup Grant Scheme',
    provider: g.provider || 'Public Innovation Mission',
    stage: g.startup_stage || 'Pre-Seed',
    industry: g.industry || 'All Sectors',
    location: g.location_restriction || 'Pan-India',
    fundingAmount: g.funding_amount || g.support_summary || 'Non-dilutive support',
    status: g.status || 'Open',
    deadline: g.deadline || 'Verify on official portal',
    description: g.description || g.support_summary || '',
    eligibility: g.eligibility || '',
    requirements: g.required_documents || '',
    officialWebsite: g.website || g.source_url || '',
    applicationLink: g.application_link || g.website || g.source_url || '',
    logoUrl: g.logoUrl || '',
    tags: g.tags || [g.grant_type || 'Grant'].filter(Boolean),
    isFeatured: Boolean(g.isFeatured),
    displayOrder: Number(g.displayOrder) || 0,
  }));

  const rawInvestors = Array.isArray(opportunities?.investors) ? opportunities.investors : [];
  const dbInvestors = rawInvestors.map((inv, idx) => ({
    id: inv.id || `db-inv-${idx}`,
    category: 'Investors',
    title: inv.organization || inv.name || 'Investor',
    provider: `${inv.name || 'Investment Team'}${inv.investorType ? ` · ${inv.investorType}` : ''}`,
    stage: (inv.investmentStages || [])[0] || 'Seed',
    industry: (inv.preferredIndustries || [])[0] || 'All Sectors',
    location: inv.location || '',
    fundingAmount: inv.investmentRange || '',
    status: 'Open',
    deadline: 'Rolling Review',
    description: inv.investmentPreferences || inv.portfolioInfo || '',
    eligibility: (inv.investmentStages || []).join(', '),
    requirements: 'Structured startup profile & pitch deck.',
    officialWebsite: inv.website || '',
    logoUrl: inv.logoUrl || '',
    tags: [inv.investorType, ...(inv.preferredIndustries || []).slice(0, 2)].filter(Boolean),
    rawInvestor: inv,
  }));

  const rawPrograms = Array.isArray(opportunities?.cmsAccelerators)
    ? opportunities.cmsAccelerators
    : [];
  const cmsPrograms = rawPrograms.map((p, idx) => ({
    id: p.id || `cms-program-${idx}`,
    category: isProgramEntry(p) ? 'Programs' : 'Accelerators',
    title: p.title,
    provider: p.organization || 'STUDYLF Ecosystem',
    stage: (p.stages || [])[0] || 'Early Stage',
    industry: (p.sectors || [])[0] || p.category || 'All Sectors',
    location: p.location || '',
    fundingAmount: p.fundingSupport || p.summary || '',
    status: p.status || 'Open',
    deadline: p.deadline || 'Check official portal',
    description: p.description || p.summary || '',
    eligibility: p.eligibility || '',
    requirements: p.applicationLink ? 'Apply via the official application link.' : '',
    officialWebsite: p.officialWebsite || p.applicationLink || '',
    applicationLink: p.applicationLink || p.officialWebsite || '',
    logoUrl: p.logoUrl || '',
    tags: p.tags || [],
    isFeatured: Boolean(p.isFeatured),
    displayOrder: Number(p.displayOrder) || 0,
  }));

  const sortItems = (a, b) =>
    Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
    (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0);

  return [...dbGrants, ...dbInvestors, ...cmsPrograms].sort(sortItems);
}

export const MENTOR_EXPERTISE_CATEGORIES = [
  {
    id: 'product-gtm',
    title: 'Product & GTM Strategy',
    description: 'Positioning, ICP validation, first 20 design partners, and pricing experiments.',
  },
  {
    id: 'fundraising',
    title: 'Fundraising & Data Rooms',
    description: 'Seed deck narrative, financial models, grant readiness, and investor outreach.',
  },
  {
    id: 'operations',
    title: 'Operations & Hiring',
    description: 'Founding team design, process foundations, and early operating cadence.',
  },
  {
    id: 'compliance',
    title: 'Legal, Finance & Compliance',
    description: 'Incorporation, cap tables, DPIIT, IP and statutory filings.',
  },
];

// Static interaction cards for the MentorPage "match a challenge" UI flow.
export const STARTUP_PROBLEM_CARDS = [
  {
    id: 'prob-1',
    startupName: 'KisanPulse AgriTech',
    city: 'Pune, Maharashtra',
    industry: 'CleanTech',
    stage: 'Pre-Seed',
    domain: 'product-gtm',
    urgency: 'High Priority',
    problemTitle: 'Structuring FPO pilot pricing & hardware-SaaS bundling',
    problemBrief:
      'Deploying low-cost soil telemetry across 18 farmer collectives; need GTM mentorship to convert 90-day pilots into annual SaaS renewals.',
    bandwidthNeeded: '2 hrs / month',
  },
  {
    id: 'prob-2',
    startupName: 'VaaniStack AI',
    city: 'Bengaluru, Karnataka',
    industry: 'AI',
    stage: 'Seed',
    domain: 'ai-architecture',
    urgency: 'Active Match',
    problemTitle: 'Reducing Indic voice-LLM latency under 320ms on edge GPUs',
    problemBrief:
      'Handling 40K daily customer support calls in 6 regional languages; seeking systems architecture guidance to cut inference cost by 40%.',
    bandwidthNeeded: '1 hr / week',
  },
  {
    id: 'prob-3',
    startupName: 'ArogyaGrid Labs',
    city: 'Hyderabad, Telangana',
    industry: 'HealthTech',
    stage: 'Pre-Seed',
    domain: 'fundraising',
    urgency: 'Grant + Seed',
    problemTitle: 'Preparing BIRAC BIG & pre-seed investor data room',
    problemBrief:
      'Completed clinical bench validation for point-of-care diagnostics; need guidance aligning non-dilutive grant milestones with angel round.',
    bandwidthNeeded: '2 hrs / month',
  },
  {
    id: 'prob-4',
    startupName: 'LedgerSetu FinTech',
    city: 'Ahmedabad, Gujarat',
    industry: 'FinTech',
    stage: 'Seed',
    domain: 'legal-compliance',
    urgency: 'Active Match',
    problemTitle: 'NBFC co-lending compliance & iSAFE cap-table cleanup',
    problemBrief:
      'Scaling MSME invoice reconciliation to 1,200 textile suppliers; looking for legal/fintech compliance review prior to Series A diligence.',
    bandwidthNeeded: '2 sessions',
  },
  {
    id: 'prob-5',
    startupName: 'SkillForge Bharat',
    city: 'Jaipur, Rajasthan',
    industry: 'EdTech',
    stage: 'Pre-Seed',
    domain: 'growth-bharat',
    urgency: 'High Priority',
    problemTitle: 'Reducing Tier-2/Tier-3 learner CAC via college ambassadors',
    problemBrief:
      'Delivering vernacular semiconductor & EV technician bootcamps; seeking repeatable B2B2C campus distribution playbooks.',
    bandwidthNeeded: '1 hr / biweekly',
  },
  {
    id: 'prob-6',
    startupName: 'AeroFlux Propulsion',
    city: 'Chennai, Tamil Nadu',
    industry: 'DeepTech',
    stage: 'Series A',
    domain: 'finance-ops',
    urgency: 'Scale Review',
    problemTitle: 'Manufacturing vendor localization & working capital runway',
    problemBrief:
      'Moving UAV propulsion motors from prototype batch to 200-unit monthly production; need supply-chain & CFO-level ops mentoring.',
    bandwidthNeeded: '2 hrs / month',
  },
];
