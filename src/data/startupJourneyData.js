export const STARTUP_JOURNEY_STAGES = [
  {
    id: 'idea',
    number: '01',
    code: 'STAGE 01',
    title: 'IDEA',
    tagline: 'Problem discovery & opportunity framing',
    description:
      'Discover problems, generate business ideas and identify market opportunities.',
    exploreCta: {
      label: 'Explore Founder Workspace',
      to: '/founders',
    },
    tools: [
      {
        id: 'idea-validation-workspace',
        name: 'Idea Validation Workspace',
        description: 'Structure your problem statement, target persona, and early value proposition.',
        to: '/founders',
        badge: 'Workspace',
      },
      {
        id: 'problem-discovery-toolkit',
        name: 'Problem Discovery Toolkit',
        description: 'Map underserved pain points across Indian sectors and regional markets.',
        to: '/opportunities',
        badge: 'Toolkit',
      },
      {
        id: 'business-model-canvas',
        name: 'Business Model Canvas',
        description: 'Outline revenue streams, cost structure, and distribution channels.',
        to: '/founders',
        badge: 'Canvas',
      },
    ],
    resources: [
      {
        id: 'how-to-find-startup-ideas',
        title: 'How to Find Startup Ideas',
        type: 'Founder Guide',
        to: '/founders',
      },
      {
        id: 'business-model-fundamentals',
        title: 'Business Model Fundamentals',
        type: 'Playbook',
        to: '/about',
      },
    ],
  },
  {
    id: 'validation',
    number: '02',
    code: 'STAGE 02',
    title: 'VALIDATION',
    tagline: 'Demand testing & market intelligence',
    description:
      'Test demand through customer discovery interviews, market sizing and competitive research.',
    exploreCta: {
      label: 'Explore Market Opportunities',
      to: '/opportunities',
    },
    tools: [
      {
        id: 'swot-analysis-workspace',
        name: 'SWOT Analysis Workspace',
        description: 'Evaluate strengths, weaknesses, opportunities, and competitive threats.',
        to: '/founders',
        badge: 'Workspace',
      },
      {
        id: 'market-discovery-directory',
        name: 'Market Discovery Directory',
        description: 'Browse active Indian startup sectors, grants, and ecosystem demand signals.',
        to: '/opportunities',
        badge: 'Directory',
      },
      {
        id: 'competitor-comparison',
        name: 'Competitor Comparison',
        description: 'Benchmark positioning and traction against funded peers in your category.',
        to: '/investors',
        badge: 'Benchmark',
      },
    ],
    resources: [
      {
        id: 'pmf-case-studies',
        title: 'Product-Market Fit Case Studies',
        type: 'Founder Stories',
        to: '#reels',
      },
      {
        id: 'explore-sector-benchmarks',
        title: 'Explore Sector Benchmarks',
        type: 'Market Brief',
        to: '/investors',
      },
    ],
  },
  {
    id: 'team',
    number: '03',
    code: 'STAGE 03',
    title: 'TEAM',
    tagline: 'Co-founders, operators & mentors',
    description:
      'Build your founding team, discover co-founders and connect with mentors.',
    exploreCta: {
      label: 'Explore Mentor Network',
      to: '/mentors',
    },
    tools: [
      {
        id: 'co-founder-discovery',
        name: 'Co-Founder Discovery',
        description: 'Connect with complementary builders across product, engineering, and GTM.',
        to: '/founders',
        badge: 'Network',
      },
      {
        id: 'team-builder',
        name: 'Team Builder',
        description: 'Define early roles, founding responsibilities, and hiring priorities.',
        to: '/founders',
        badge: 'Planner',
      },
      {
        id: 'mentor-directory',
        name: 'Mentor Directory',
        description: 'Book guidance with experienced operators, domain experts, and advisors.',
        to: '/mentors',
        badge: 'Directory',
      },
    ],
    resources: [
      {
        id: 'building-strong-founding-team',
        title: 'Building a Strong Founding Team',
        type: 'Operator Guide',
        to: '/mentors',
      },
      {
        id: 'founder-equity-basics',
        title: 'Founder Equity Basics',
        type: 'Playbook',
        to: '/founders',
      },
    ],
  },
  {
    id: 'product',
    number: '04',
    code: 'STAGE 04',
    title: 'PRODUCT',
    tagline: 'MVP execution & product architecture',
    description:
      'Convert your validated idea into a usable MVP and develop your product.',
    exploreCta: {
      label: 'Explore Product & Builders',
      to: '/founders',
    },
    tools: [
      {
        id: 'mvp-planning-workspace',
        name: 'MVP Planning Workspace',
        description: 'Scope core user flows and ship your first testable release quickly.',
        to: '/founders',
        badge: 'Workspace',
      },
      {
        id: 'product-roadmap',
        name: 'Product Roadmap',
        description: 'Sequence milestones from alpha prototype to public launch.',
        to: '/founders',
        badge: 'Roadmap',
      },
      {
        id: 'prototype-planning',
        name: 'Prototype Planning',
        description: 'Review UX architecture and technical feasibility with product mentors.',
        to: '/mentors',
        badge: 'Advisory',
      },
    ],
    resources: [
      {
        id: 'mvp-development-guide',
        title: 'MVP Development Guide',
        type: 'Build Guide',
        to: '/founders',
      },
      {
        id: 'product-development-fundamentals',
        title: 'Product Development Fundamentals',
        type: 'Playbook',
        to: '/mentors',
      },
    ],
  },
  {
    id: 'customers',
    number: '05',
    code: 'STAGE 05',
    title: 'CUSTOMERS',
    tagline: 'Early adoption & go-to-market',
    description:
      'Acquire early customers, understand feedback and develop effective marketing strategies.',
    exploreCta: {
      label: 'Explore Growth Channels',
      to: '/opportunities',
    },
    tools: [
      {
        id: 'customer-discovery',
        name: 'Customer Discovery',
        description: 'Identify early adopter cohorts and partner ecosystems for pilot launches.',
        to: '/opportunities',
        badge: 'Discovery',
      },
      {
        id: 'marketing-planner',
        name: 'Marketing Planner',
        description: 'Structure launch campaigns, founder storytelling, and distribution channels.',
        to: '/founders',
        badge: 'Planner',
      },
      {
        id: 'growth-tracker',
        name: 'Growth Tracker',
        description: 'Monitor activation, retention cohorts, and early revenue milestones.',
        to: '/founders',
        badge: 'Tracker',
      },
    ],
    resources: [
      {
        id: 'customer-acquisition-guide',
        title: 'Customer Acquisition Guide',
        type: 'GTM Guide',
        to: '/founders',
      },
      {
        id: 'go-to-market-strategy',
        title: 'Go-to-Market Strategy',
        type: 'Playbook',
        to: '/mentors',
      },
    ],
  },
  {
    id: 'funding',
    number: '06',
    code: 'STAGE 06',
    title: 'FUNDING',
    tagline: 'Capital readiness & investor alignment',
    description:
      'Prepare your fundraising strategy, discover relevant investors and present your business.',
    exploreCta: {
      label: 'Explore Investor Platform',
      to: '/investors',
    },
    tools: [
      {
        id: 'investor-discovery',
        name: 'Investor Discovery',
        description: 'Filter active angel networks, syndicates, and VCs by stage and thesis.',
        to: '/investors',
        badge: 'Directory',
      },
      {
        id: 'pitch-deck-workspace',
        name: 'Pitch Deck Workspace',
        description: 'Craft a clear narrative covering traction, market size, and unit economics.',
        to: '/founders',
        badge: 'Workspace',
      },
      {
        id: 'funding-readiness-checklist',
        name: 'Funding Readiness Checklist',
        description: 'Verify compliance, grants eligibility, and data-room essentials before pitching.',
        to: '/opportunities',
        badge: 'Checklist',
      },
    ],
    resources: [
      {
        id: 'startup-fundraising-guide',
        title: 'Startup Fundraising Guide',
        type: 'Capital Guide',
        to: '/investors',
      },
      {
        id: 'understanding-investment-stages',
        title: 'Understanding Investment Stages',
        type: 'Primer',
        to: '/opportunities',
      },
    ],
  },
  {
    id: 'growth',
    number: '07',
    code: 'STAGE 07',
    title: 'GROWTH',
    tagline: 'Scale, partnerships & market expansion',
    description:
      'Scale operations, strengthen partnerships and expand into new markets.',
    exploreCta: {
      label: 'Explore Ecosystem Scale',
      to: '/opportunities',
    },
    tools: [
      {
        id: 'growth-strategy-planner',
        name: 'Growth Strategy Planner',
        description: 'Plan multi-city expansion, team scaling, and operational playbooks.',
        to: '/founders',
        badge: 'Planner',
      },
      {
        id: 'partnership-discovery',
        name: 'Partnership Discovery',
        description: 'Connect with accelerators, enterprise programs, and institutional partners.',
        to: '/opportunities',
        badge: 'Network',
      },
      {
        id: 'business-performance-tracker',
        name: 'Business Performance Tracker',
        description: 'Track scale metrics and showcase verified momentum to follow-on investors.',
        to: '/investors',
        badge: 'Analytics',
      },
    ],
    resources: [
      {
        id: 'scaling-a-startup',
        title: 'Scaling a Startup',
        type: 'Scale Guide',
        to: '/about',
      },
      {
        id: 'expansion-strategy',
        title: 'Expansion Strategy',
        type: 'Playbook',
        to: '/opportunities',
      },
    ],
  },
];
