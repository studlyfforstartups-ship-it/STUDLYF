export const STARTUP_CATEGORIES = [
  'AI',
  'FinTech',
  'SaaS',
  'HealthTech',
  'EdTech',
  'DeepTech',
  'CleanTech',
  'E-commerce',
];

export const FUNDING_STAGES = ['All Stages', 'Pre-Seed', 'Seed', 'Series A', 'Growth / Public'];

/**
 * Projects geographical coordinates (lat, lon) onto @svg-maps/india's 612x696 coordinate space.
 */
export function projectIndiaCoords(lat, lon) {
  const lonMin = 68.18;
  const lonMax = 97.41;
  const latMax = 37.09;
  const latMin = 8.07;
  const mapW = 611.86;
  const mapH = 667.77;

  const mercY = (deg) => Math.log(Math.tan(Math.PI / 4 + (deg * Math.PI) / 360));
  const mercTop = mercY(latMax);
  const mercBot = mercY(latMin);

  return {
    x: Number((((lon - lonMin) / (lonMax - lonMin)) * mapW).toFixed(1)),
    y: Number((((mercTop - mercY(lat)) / (mercTop - mercBot)) * mapH).toFixed(1)),
  };
}


/**
 * Geographic anchor coordinates for states with verified startup records.
 * Used for subtle hub markers & corridor lines without cluttering empty states.
 */
export const STATE_HUB_METADATA = {
  ka: {
    id: 'ka',
    name: 'Karnataka',
    accent: '#281058',
    lat: 12.9716,
    lon: 77.5946,
    labelOffset: { dx: -26, dy: 2, anchor: 'end' },
    overview:
      'Indiaâ€™s largest FinTech, SaaS, e-commerce, and deep-engineering hub anchored in Bengaluru.',
  },
  tg: {
    id: 'tg',
    name: 'Telangana',
    accent: '#138808',
    lat: 17.385,
    lon: 78.4867,
    labelOffset: { dx: 11, dy: -4, anchor: 'start' },
    overview:
      'Enterprise cloud SaaS and private aerospace & DeepTech corridor centered in Hyderabad.',
  },
  mh: {
    id: 'mh',
    name: 'Maharashtra',
    accent: '#138808',
    lat: 19.076,
    lon: 72.8777,
    labelOffset: { dx: -11, dy: -4, anchor: 'end' },
    overview:
      'Global SaaS, consumer commerce, and digital-first retail corridor spanning Mumbai and Pune.',
  },
  hr: {
    id: 'hr',
    name: 'Haryana',
    accent: '#D83290',
    lat: 28.4595,
    lon: 77.0266,
    labelOffset: { dx: -26, dy: -6, anchor: 'end' },
    overview:
      'Major NCR enterprise hub in Gurugram for consumer delivery, logistics tech, and InsurTech.',
  },
  dl: {
    id: 'dl',
    name: 'Delhi',
    accent: '#281058',
    lat: 28.6139,
    lon: 77.209,
    labelOffset: { dx: 24, dy: -22, anchor: 'start' },
    overview:
      'Merchant FinTech and D2C commerce-enablement hub headquartered in New Delhi.',
  },
  up: {
    id: 'up',
    name: 'Uttar Pradesh',
    accent: '#138808',
    lat: 28.5355,
    lon: 77.391,
    labelOffset: { dx: 28, dy: 16, anchor: 'start' },
    overview:
      'Noida technology corridor powering digital payments, mass-scale EdTech, and B2B marketplaces.',
  },
  tn: {
    id: 'tn',
    name: 'Tamil Nadu',
    accent: '#138808',
    lat: 13.0827,
    lon: 80.2707,
    labelOffset: { dx: 24, dy: 8, anchor: 'start' },
    overview:
      'Global B2B SaaS stronghold and IIT Madras-anchored space-tech hub in Chennai.',
  },
  gj: {
    id: 'gj',
    name: 'Gujarat',
    accent: '#138808',
    lat: 23.0225,
    lon: 72.5714,
    labelOffset: { dx: -11, dy: 4, anchor: 'end' },
    overview:
      'MSME FinTech and clean electric-mobility innovation hub across Ahmedabad and Gandhinagar.',
  },
  rj: {
    id: 'rj',
    name: 'Rajasthan',
    accent: '#D83290',
    lat: 26.9124,
    lon: 75.7873,
    labelOffset: { dx: -11, dy: -4, anchor: 'end' },
    overview:
      'Jaipur-anchored consumer automotive and digital retail hub serving pan-India markets.',
  },
  kl: {
    id: 'kl',
    name: 'Kerala',
    accent: '#281058',
    lat: 9.9312,
    lon: 76.2673,
    labelOffset: { dx: -11, dy: 6, anchor: 'end' },
    overview:
      'Applied robotics and vernacular EdTech ecosystem spanning Kochi and Thiruvananthapuram.',
  },
  wb: {
    id: 'wb',
    name: 'West Bengal',
    accent: '#E87048',
    lat: 22.5726,
    lon: 88.3639,
    labelOffset: { dx: 11, dy: 6, anchor: 'start' },
    overview:
      'Eastern Indiaâ€™s flagship consumer brand and conversational AI hub in Kolkata.',
  },
};

export const HUB_CORRIDORS = [
  ['dl', 'rj'],
  ['dl', 'wb'],
  ['dl', 'tg'],
  ['rj', 'gj'],
  ['gj', 'mh'],
  ['mh', 'ka'],
  ['mh', 'tg'],
  ['tg', 'ka'],
  ['tg', 'tn'],
  ['ka', 'tn'],
  ['ka', 'kl'],
  ['wb', 'tg'],
  ['wb', 'tn'],
];

/**
 * Computes popularity score using verified/baseline prominence + live investor session engagement.
 */
export function computePopularityScore(startup, savedIds = [], viewCounts = {}) {
  const base = startup.popularityScore || 75;
  const saveBonus = savedIds.includes(startup.id) ? 25 : 0;
  const viewBonus = (viewCounts[startup.id] || 0) * 5;
  return base + saveBonus + viewBonus;
}


