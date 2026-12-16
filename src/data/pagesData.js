/**
 * Static UI option lists (states, stages, investor types/tags, benefits and
 * resources) used by the /investors and /founders pages. These are form/UI
 * options only — all business records come from the live API.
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
