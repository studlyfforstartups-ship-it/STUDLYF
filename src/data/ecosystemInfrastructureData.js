/**
 * Data & route definitions for the STUDLYF Ecosystem Infrastructure band.
 * All links resolve to existing verified STUDLYF routes.
 */

export const TOP_STAGE_SLOTS = [
  { id: 'idea', label: 'Idea Stage', row: 1 },
  { id: 'mvp', label: 'MVP', row: 1 },
  { id: 'dpiit', label: 'DPIIT Startup', row: 1 },
  { id: 'deeptech', label: 'DeepTech & Biotech', row: 2 },
  { id: 'growth', label: 'Growth Stage', row: 2 },
];

export const ROUTING_LAYER_NODES = [
  { id: 'eligibility', label: 'Eligibility Matching', to: '/schemes' },
  { id: 'verified', label: 'Verified Discovery', to: '/opportunities' },
];

export const MIDDLE_SPINE_NODES = {
  left: { id: 'resource-hub', label: 'Resource Hub', to: '/opportunities' },
  right: { id: 'data-opps', label: 'Data & Grants', to: '/grants' },
};

/**
 * 6 slots in the 3x2 left matrix. Rendered as crisp icon-emblem square tiles
 * matching Stripe's 40x40 SVG tile grid, with slots cycling periodically between
 * active ecosystem entities and empty dashed frames.
 */
export const LEFT_MATRIX_SLOTS = [
  {
    id: 'slot-1',
    front: { icon: 'award', label: 'Grants', tint: '#FFFFFF', fg: '#4F46E5', to: '/grants' },
    back: { icon: 'landmark', label: 'Schemes', tint: '#ECFEFF', fg: '#0F766E', to: '/schemes' },
  },
  {
    id: 'slot-2',
    front: { icon: 'briefcase', label: 'Investors', tint: '#FFFBEB', fg: '#D97706', to: '/discover/investors' },
    back: { icon: 'compass', label: 'Mandates', tint: '#EEF2FF', fg: '#3B49DF', to: '/investors' },
  },
  {
    id: 'slot-3',
    front: { icon: 'users', label: 'Mentors', tint: '#F5F3FF', fg: '#6D28D9', to: '/experts?role=mentor' },
    back: { icon: 'shield', label: 'Experts', tint: '#FAF5FF', fg: '#7E22CE', to: '/experts?role=expert' },
  },
  {
    id: 'slot-4',
    front: { icon: 'building', label: 'Incubators', tint: '#EFF6FF', fg: '#1D4ED8', to: '/incubators' },
    back: { icon: 'rocket', label: 'Accelerators', tint: '#FDF4FF', fg: '#A21CAF', to: '/accelerators' },
  },
  {
    id: 'slot-5',
    front: { icon: 'file', label: 'Templates', tint: '#F8FAFC', fg: '#0F172A', to: '/templates' },
    back: { icon: 'layers', label: 'Playbooks', tint: '#EEF2FF', fg: '#4338CA', to: '/templates' },
  },
  {
    id: 'slot-6',
    front: { icon: 'target', label: 'Founders', tint: '#ECFDF5', fg: '#047857', to: '/founders' },
    back: { icon: 'sparkles', label: 'Ecosystem', tint: '#EFF6FF', fg: '#2563EB', to: '/opportunities' },
  },
];

export const RIGHT_OUTCOME_FACES = [
  { icon: 'award', label: 'Grants', tint: '#FFFFFF', fg: '#4F46E5' },
  { icon: 'users', label: 'Mentorship', tint: '#F5F3FF', fg: '#6D28D9' },
  { icon: 'building', label: 'Incubation', tint: '#EFF6FF', fg: '#1D4ED8' },
  { icon: 'briefcase', label: 'Capital', tint: '#ECFDF5', fg: '#047857' },
];

export const BOTTOM_OUTCOMES = [
  { id: 'grants', label: 'Grants', short: 'GRT', icon: 'award', to: '/grants' },
  { id: 'schemes', label: 'Schemes', short: 'SCH', icon: 'landmark', to: '/schemes' },
  { id: 'investors', label: 'Investors', short: 'INV', icon: 'briefcase', to: '/discover/investors' },
  { id: 'experts', label: 'Mentors & Experts', short: 'MNT', icon: 'users', to: '/experts' },
];

export const ENTRY_PATHS = [
  {
    id: 'opportunities',
    title: 'Discover opportunities.',
    description: 'Find grants, government schemes and startup programs matched to your startup stage.',
    cta: 'Explore opportunities',
    to: '/opportunities',
  },
  {
    id: 'network',
    title: 'Find the right people.',
    description: 'Connect directly with verified investors, mentors and functional experts across India.',
    cta: 'Explore the network',
    to: '/experts',
  },
  {
    id: 'build',
    title: 'Build your startup.',
    description: 'Use STUDLYF pitch decks, diligence templates and structured founder resources for free.',
    cta: 'Explore resources',
    to: '/templates',
  },
];
