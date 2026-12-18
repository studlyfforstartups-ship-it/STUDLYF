export const AUDIENCE_TABS = [
  { id: 'investors', label: 'FOR INVESTORS' },
  { id: 'founders', label: 'FOR FOUNDERS' },
  { id: 'mentors', label: 'FOR MENTORS' },
];

export const FUNDING_PROGRAMMES_FOR_FOUNDERS = [
  {
    id: 'sisfs',
    name: 'Startup India Seed Fund Scheme (SISFS)',
    provider: 'DPIIT, Ministry of Commerce & Industry',
    support: 'Proof-of-concept grants up to ₹20L & debt/convertible support up to ₹50L',
    eligibility:
      'DPIIT-recognized startups applying via approved incubators. Closed to new startup applications on 31 May 2026 — check official portal for future cycles.',
    status: 'Check Official Portal',
    officialWebsite: 'https://seedfund.startupindia.gov.in/',
  },
  {
    id: 'iitm-ic',
    name: 'IIT Madras Incubation Cell',
    provider: 'IIT Madras DeepTech Incubation Program · Chennai',
    support: 'Up to ₹50L seed & R&D lab access',
    eligibility:
      'IP-led DeepTech, hardware, robotics, clean energy, and R&D spinouts registered in India.',
    status: 'Quarterly Screening',
    officialWebsite: 'https://www.incubation.iitm.ac.in/',
  },
  {
    id: 'thub-lab32',
    name: 'T-Hub Lab32 & Acceleration',
    provider: 'T-Hub Hyderabad',
    support: 'Investor & enterprise connect',
    eligibility:
      'Tech startups with a live product and early enterprise or B2B revenue seeking GTM scale.',
    status: 'Rolling Review',
    officialWebsite: 'https://t-hub.co/',
  },
  {
    id: 'nsrcel',
    name: 'NSRCEL Launchpad & Women Startup Programme',
    provider: 'IIM Bangalore (NSRCEL) · Bengaluru',
    support: 'Cohort incubation + grant pathways',
    eligibility:
      'Early-stage Indian ventures with MVP or initial customer pilots across sector & women-led cohorts.',
    status: 'Cohort Intake',
    officialWebsite: 'https://nsrcel.org/',
  },
];

export const GOLDEN_STARTUP_FUND_PILLARS = [
  'Pre-seed, seed & early-stage funding pathways',
  'Government grants & institutional funding',
  'Startup discovery & sector benchmarking',
  'Fundraising preparation',
  'Investor discovery',
  'Pitch deck preparation',
];

export const AUDIENCE_CONTENT = {
  founders: {
    id: 'founders',
    eyebrow: 'For Founders',
    heading: 'Build your startup from idea to conviction.',
    description:
      'Discover verified funding programmes, startup accelerators, market research resources and investor connections to turn your idea into a growing business.',
    actions: [
      { label: 'Explore Funding', to: '/opportunities', variant: 'primary' },
      { label: 'Discover Startups', to: '/founders', variant: 'secondary' },
      { label: 'Meet Investors', to: '/investors', variant: 'secondary' },
      { label: 'Learn About the Programme', to: '/about', variant: 'ghost' },
    ],
  },
  investors: {
    id: 'investors',
    eyebrow: 'For Investors',
    heading: 'Discover promising startups. Connect with founders.',
    description:
      'Explore emerging Indian startups, discover investment opportunities and connect with founders across industries.',
    highlights: [
      {
        id: 'startup-discovery',
        title: 'Startup Discovery & Profiles',
        description:
          'Evaluate emerging Indian startups with structured profiles covering founding teams, city hubs, and product differentiation.',
      },
      {
        id: 'sector-filters',
        title: 'Industry & Sector Filters',
        description:
          'Filter deal flow by AI, FinTech, SaaS, HealthTech, DeepTech, CleanTech, EdTech, and E-commerce mandates.',
      },
      {
        id: 'funding-stages',
        title: 'Funding Stage Information',
        description:
          'Review pre-seed, seed, and early-growth round requirements with clear capital stage context.',
      },
      {
        id: 'pitch-discovery',
        title: 'Investment Opportunities & Pitch Decks',
        description:
          'Discover active fundraising opportunities and review startup pitch deck summaries in one workflow.',
      },
      {
        id: 'benchmarks',
        title: 'Startup Ecosystem Benchmarks',
        description:
          'Track sector momentum and regional innovation trends across Bengaluru, Mumbai, Delhi NCR, Hyderabad, and Chennai.',
      },
      {
        id: 'founder-connections',
        title: 'Founder Connections & Investor Networking',
        description:
          'Initiate direct founder conversations and collaborate with aligned angel syndicates and institutional partners.',
      },
    ],
    actions: [
      { label: 'Explore Startups', to: '/investors', variant: 'primary' },
      { label: 'Discover Founders', to: '/founders', variant: 'secondary' },
      { label: 'Investor Network', to: '/investors', variant: 'secondary' },
    ],
  },
  mentors: {
    id: 'mentors',
    eyebrow: 'For Mentors',
    heading: 'Share your expertise. Help founders grow.',
    description:
      'Connect with ambitious founders, share industry knowledge and support the next generation of Indian startups.',
    highlights: [
      {
        id: 'mentor-profiles',
        title: 'Mentor Profiles',
        description:
          'Maintain a verified operator or domain-expert profile visible to early-stage founders across India.',
      },
      {
        id: 'expertise-categories',
        title: 'Expertise & Industry Categories',
        description:
          'Support teams across product, engineering, GTM, legal, finance, compliance, and fundraising readiness.',
      },
      {
        id: 'mentorship-requests',
        title: 'Mentorship Requests',
        description:
          'Review structured founder mentorship requests matched to your domain background and availability.',
      },
      {
        id: 'founder-connections',
        title: 'Founder Connections',
        description:
          'Build meaningful 1:1 relationships with high-conviction founders navigating critical early milestones.',
      },
      {
        id: 'advisory-opportunities',
        title: 'Startup Advisory Opportunities',
        description:
          'Engage in ongoing strategic advisory, product reviews, and pitch preparation with emerging startups.',
      },
      {
        id: 'programmes-events',
        title: 'Mentorship Programmes, Events & Networking',
        description:
          'Participate in cohort office hours, founder roundtables, and ecosystem networking sessions.',
      },
    ],
    actions: [
      { label: 'Explore Mentorship', to: '/mentors', variant: 'primary' },
      { label: 'Discover Founders', to: '/founders', variant: 'secondary' },
      { label: 'Join Mentor Network', action: 'join-mentor', variant: 'secondary' },
    ],
  },
};
