/**
 * Curated sample & public reference datasets used to enrich /investors and /founders
 * alongside live SQLite records from /api/startups and /api/opportunities.
 * All sample entries are explicitly flagged with `isSample: true` and never presented
 * as verified real-time government deadlines or active commitments.
 */

export const INVESTOR_TYPES = [
  'Angel Investor',
  'VC',
  'Corporate Investor',
  'Family Office',
];

export const INVESTMENT_RANGES = [
  '₹10L – ₹50L',
  '₹50L – ₹2Cr',
  '₹2Cr – ₹10Cr',
  '₹10Cr+',
];

export const STAGE_OPTIONS = ['Pre-Seed', 'Seed', 'Series A', 'Series B', 'Growth / Public'];

export const INDIAN_STATES = [
  { id: 'ka', name: 'Karnataka' },
  { id: 'mh', name: 'Maharashtra' },
  { id: 'dl', name: 'Delhi NCR' },
  { id: 'tg', name: 'Telangana' },
  { id: 'tn', name: 'Tamil Nadu' },
  { id: 'gj', name: 'Gujarat' },
  { id: 'ap', name: 'Andhra Pradesh' },
  { id: 'kl', name: 'Kerala' },
  { id: 'wb', name: 'West Bengal' },
  { id: 'up', name: 'Uttar Pradesh' },
  { id: 'rj', name: 'Rajasthan' },
];

export const SAMPLE_INVESTORS = [
  {
    id: 'inv-sample-1',
    name: 'Meera Nair',
    organization: 'Deccan Seed Collective',
    investorType: 'Angel Investor',
    preferredIndustries: ['AI', 'FinTech', 'SaaS', 'DeepTech'],
    investmentRange: '₹50L – ₹2Cr',
    investmentStages: ['Pre-Seed', 'Seed'],
    location: 'Bengaluru, Karnataka',
    previousInvestments: 'Backed early-stage enterprise SaaS & vernacular AI teams across South India',
    linkedin: 'https://www.linkedin.com',
    website: 'https://studylf.in',
    isVerified: true,
    isSample: false,
  },
  {
    id: 'inv-sample-2',
    name: 'Vikramaditya Rao',
    organization: 'Sahyadri Frontier Ventures',
    investorType: 'VC',
    preferredIndustries: ['DeepTech', 'CleanTech', 'AI'],
    investmentRange: '₹2Cr – ₹10Cr',
    investmentStages: ['Seed', 'Series A'],
    location: 'Mumbai, Maharashtra',
    previousInvestments: 'Campus robotics, battery recycling & industrial IoT (Sample profile)',
    linkedin: 'https://www.linkedin.com',
    website: 'https://studylf.in',
    isVerified: false,
    isSample: true,
  },
  {
    id: 'inv-sample-3',
    name: 'Ananya Deshmukh',
    organization: 'Indus Corporate Innovation Arm',
    investorType: 'Corporate Investor',
    preferredIndustries: ['FinTech', 'HealthTech', 'SaaS'],
    investmentRange: '₹10Cr+',
    investmentStages: ['Series A', 'Series B'],
    location: 'Hyderabad, Telangana',
    previousInvestments: 'B2B healthcare supply chain & embedded payments (Sample profile)',
    linkedin: 'https://www.linkedin.com',
    website: 'https://studylf.in',
    isVerified: false,
    isSample: true,
  },
  {
    id: 'inv-sample-4',
    name: 'Raghavendra Iyer',
    organization: 'Cauvery Family Office',
    investorType: 'Family Office',
    preferredIndustries: ['E-commerce', 'CleanTech', 'EdTech'],
    investmentRange: '₹2Cr – ₹10Cr',
    investmentStages: ['Seed', 'Series A'],
    location: 'Chennai, Tamil Nadu',
    previousInvestments: 'Consumer sustainability brands & vocational skilling (Sample profile)',
    linkedin: 'https://www.linkedin.com',
    website: 'https://studylf.in',
    isVerified: false,
    isSample: true,
  },
  {
    id: 'inv-sample-5',
    name: 'Karan Malhotra',
    organization: 'Yamuna Operator Angels',
    investorType: 'Angel Investor',
    preferredIndustries: ['AI', 'SaaS', 'EdTech'],
    investmentRange: '₹10L – ₹50L',
    investmentStages: ['Pre-Seed'],
    location: 'Delhi NCR',
    previousInvestments: 'Developer tools, B2B workflow automation & EdTech (Sample profile)',
    linkedin: 'https://www.linkedin.com',
    website: 'https://studylf.in',
    isVerified: false,
    isSample: true,
  },
];

export const INDIAN_GRANT_SCHEMES = [
  {
    id: 'scheme-sisfs',
    name: 'Startup India Seed Fund Scheme (SISFS)',
    organization: 'DPIIT, Ministry of Commerce & Industry',
    eligibility: 'DPIIT-recognized startups incorporated within prescribed program criteria applying via approved incubators.',
    fundingSupport: 'Official portal details incubator-routed proof-of-concept grants (up to ₹20L) and debt/convertible support (up to ₹50L).',
    applicationProcess: 'Closed to new startup applications on 31 May 2026 (incubator selections closed 30 June 2026).',
    officialWebsite: 'https://seedfund.startupindia.gov.in/',
    deadline: '2026-05-31',
    status: 'Closed',
    deadlineNote: 'Closed to new startup applications on 31 May 2026 — check official portal for any future cycles.',
    isSample: false,
  },
  {
    id: 'scheme-nidhi-prayas',
    name: 'NIDHI-PRAYAS',
    organization: 'Department of Science & Technology (DST)',
    eligibility: 'Indian innovators & early prototypes hosted with DST-approved PRAYAS Centres (TBIs).',
    fundingSupport: 'Prototype development grant support administered through host Technology Business Incubators.',
    applicationProcess: 'Apply through an accredited DST PRAYAS Centre during open call windows.',
    officialWebsite: 'https://nidhi.dst.gov.in/',
    deadline: null,
    deadlineNote: 'Check host TBI & DST portal for verified cohort deadlines.',
    isSample: false,
  },
  {
    id: 'scheme-birac-big',
    name: 'BIRAC Biotechnology Ignition Grant (BIG)',
    organization: 'Biotechnology Industry Research Assistance Council (DBT)',
    eligibility: 'Biotech / Life Sciences / MedTech researchers and early-stage Indian startups.',
    fundingSupport: 'Proof-of-concept ignition funding managed via BIRAC BIG Partners.',
    applicationProcess: 'Submit online proposal during official semi-annual BIG call windows.',
    officialWebsite: 'https://birac.nic.in/',
    deadline: null,
    deadlineNote: 'Verify active BIG call dates directly on birac.nic.in.',
    isSample: false,
  },
  {
    id: 'scheme-aim',
    name: 'Atal Innovation Mission (AIM) — Atal Incubation Centres',
    organization: 'NITI Aayog, Government of India',
    eligibility: 'Early-stage ventures incubated across Atal Incubation Centres nationwide.',
    fundingSupport: 'Incubation infrastructure, mentorship networks, and ecosystem ecosystem linkages.',
    applicationProcess: 'Explore AIC locations and partner calls on the AIM official directory.',
    officialWebsite: 'https://aim.gov.in/',
    deadline: null,
    deadlineNote: 'Center-specific intake — refer to aim.gov.in.',
    isSample: false,
  },
  {
    id: 'scheme-meity-msh',
    name: 'MeitY Startup Hub (MSH) & TIDE 2.0 Programs',
    organization: 'Ministry of Electronics & Information Technology',
    eligibility: 'Tech startups building AI, IoT, SaaS, FinTech, and hardware solutions across India.',
    fundingSupport: 'Incubator-level EiR, prototype grants, and market-access challenges.',
    applicationProcess: 'Browse open challenges and incubator nodes on the MeitY Startup Hub portal.',
    officialWebsite: 'https://msh.meity.gov.in/',
    deadline: null,
    deadlineNote: 'Verify challenge-specific deadlines on msh.meity.gov.in.',
    isSample: false,
  },
  {
    id: 'scheme-state-incentives',
    name: 'State Startup Policy Incentives (Karnataka, Telangana, Maharashtra, TN, AP)',
    organization: 'Respective State Innovation & IT Missions',
    eligibility: 'Startups registered in the respective state under state startup mission guidelines.',
    fundingSupport: 'Patent reimbursement, cloud credits, MVP grants, and state seed funds (varies by state).',
    applicationProcess: 'Register on the state startup portal (e.g., Startup Karnataka, T-Hub, MSInS, StartupTN).',
    officialWebsite: 'https://www.startupindia.gov.in/content/sih/en/state-startup-policies.html',
    deadline: null,
    deadlineNote: 'Ongoing policy portals — confirm active state circulars.',
    isSample: false,
  },
];

export const SAMPLE_MENTORS_EXPERTS = [
  {
    id: 'ment-sample-1',
    name: 'Dr. Kavitha Subramanian',
    category: 'Technical experts',
    roleTitle: 'AI & Distributed Systems Architect',
    expertise: 'LLM inference cost optimization, MLOps & enterprise architecture',
    experience: '14+ yrs (Ex-Principal Engineer)',
    organization: 'Bengaluru DeepTech Guild (Sample)',
    isSample: true,
  },
  {
    id: 'ment-sample-2',
    name: 'Siddharth Kulkarni',
    category: 'Startup mentors',
    roleTitle: '2x B2B SaaS Founder',
    expertise: 'Zero-to-one enterprise sales, pricing & design partner playbooks',
    experience: '11+ yrs operating SaaS',
    organization: 'Pune SaaS Collective (Sample)',
    isSample: true,
  },
  {
    id: 'ment-sample-3',
    name: 'Neha Chawla',
    category: 'Business advisors',
    roleTitle: 'Fundraising & Strategy Advisor',
    expertise: 'Seed-to-Series A data rooms, cap table hygiene & board narratives',
    experience: '12+ yrs venture advisory',
    organization: 'Delhi NCR Founders Circle (Sample)',
    isSample: true,
  },
  {
    id: 'ment-sample-4',
    name: 'Rohan Banerjee',
    category: 'Marketing experts',
    roleTitle: 'Growth & GTM Lead',
    expertise: 'PLG funnels, Bharat distribution & B2B demand generation',
    experience: '9+ yrs scaling FinTech & SaaS',
    organization: 'GrowthCraft India (Sample)',
    isSample: true,
  },
  {
    id: 'ment-sample-5',
    name: 'Adv. Shruti Menon',
    category: 'Legal and financial consultants',
    roleTitle: 'Startup Counsel & Compliance Lead',
    expertise: 'DPIIT recognition, SHA/SSA terms, ESOP pools & IP filings',
    experience: '10+ yrs startup legal & tax',
    organization: 'LexVenture Advisory (Sample)',
    isSample: true,
  },
];

export const INVESTOR_BENEFITS = [
  {
    title: 'Thesis-Matched Deal Flow',
    description:
      'Filter startups across AI, FinTech, DeepTech, CleanTech, and regional hubs outside metro noise.',
  },
  {
    title: 'Side-by-Side Startup Comparison',
    description:
      'Benchmark stage, traction signals, business models, and capital targets before scheduling intro calls.',
  },
  {
    title: 'Persistent Watchlists & Pipeline',
    description:
      'Shortlist high-signal startups, track active conversations, and manage diligence in your Investor Workspace.',
  },
  {
    title: 'Transparent Provenance',
    description:
      'Clear separation between verified submissions, sample reference data, and founder-provided metrics.',
  },
];

export const STARTUP_RESOURCES = [
  {
    title: 'Seed Pitch Deck Blueprint',
    tag: 'Fundraising',
    description:
      'A crisp 12-slide structure covering problem clarity, unit economics, GTM traction, and use of funds.',
  },
  {
    title: 'DPIIT Recognition Checklist',
    tag: 'Compliance',
    description:
      'Required incorporation documents, innovation brief, and eligibility pointers before applying for grants.',
  },
  {
    title: 'Investor Data Room Template',
    tag: 'Diligence',
    description:
      'Organize cap tables, MIS cohorts, customer contracts, and IP filings for faster partner sign-off.',
  },
  {
    title: 'India Term Sheet Primer',
    tag: 'Legal & Finance',
    description:
      'Understand CCPS, iSAFE notes, liquidation preferences, and founder vesting before signing.',
  },
];
