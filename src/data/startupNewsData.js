export const NEWS_CATEGORIES = [
  'All Stories',
  'Startup News',
  'Funding & Investment',
  'Founder Stories',
  'Technology & AI',
  'Startup Guides',
  'Market Insights',
];

export const FEATURED_ARTICLE = {
  slug: 'from-campus-ideas-to-real-world-startups',
  isFeatured: true,
  category: 'Founder Stories',
  editorialType: 'Original StudLyf Editorial',
  title: 'From Campus Ideas to Real-World Startups: The Next Generation of Indian Founders',
  description:
    'Explore how students and young innovators can turn their ideas into meaningful products, build teams, validate their markets, and take their first steps into entrepreneurship.',
  image:
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1400&q=80',
  imageAlt: 'Young Indian founders and students collaborating around laptops in a studio',
  author: 'StudLyf Editorial Desk',
  sourceAttribution: 'Original StudLyf Editorial',
  publishedAt: 'December 2026',
  readingTime: '6 min read',
  sections: [
    {
      heading: 'Why Campus Builders Have a Structural Advantage',
      paragraphs: [
        'Across engineering institutes, business schools, and regional universities in India, students are building software, hardware, and local service businesses earlier than ever before. Unlike established teams with heavy fixed overhead, campus founders can experiment rapidly, talk directly to early users, and iterate without risking large capital.',
        'The transition from a promising campus project to a durable company rarely happens because of a pitch deck alone. It happens when a team shifts from building for a hackathon rubric to solving a recurring problem for real customers.',
      ],
    },
    {
      heading: 'Turning an Idea Into a Testable Product',
      paragraphs: [
        'Before writing months of code, strong student founders spend time interviewing twenty to thirty people who experience the problem firsthand. Their goal is not to ask whether the idea sounds good, but to understand how users currently cope with the pain point and what they already pay for or spend time on.',
        'Once the core workflow is clear, a focused minimum viable product (MVP) should solve one critical job well. Shipping a lean first version to a small cohort of early adopters surfaces real usability gaps far faster than internal brainstorming.',
      ],
    },
    {
      heading: 'Forming a Balanced Founding Team',
      paragraphs: [
        'Early teams thrive when co-founders bring complementary strengths across product engineering, customer discovery, and execution. Clear role ownership, shared expectations around commitment, and transparent communication matter more in the first year than formal titles.',
        'Surrounding the team with experienced operators, campus incubators, and domain mentors helps first-time founders avoid common incorporation, compliance, and go-to-market mistakes.',
      ],
    },
  ],
};

export const STARTUP_NEWS_ARTICLES = [
  {
    slug: 'how-to-turn-a-startup-idea-into-your-first-mvp',
    category: 'Startup Guides',
    editorialType: 'Original StudLyf Editorial',
    title: 'How to Turn a Startup Idea into Your First MVP',
    description:
      'A step-by-step guide to scoping core user flows, avoiding feature bloat, and shipping a testable first product to early adopters.',
    image:
      'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Product architecture sketches and wireframes on a founder desk',
    author: 'StudLyf Editorial Desk',
    sourceAttribution: 'Original StudLyf Editorial',
    publishedAt: 'December 2026',
    readingTime: '5 min read',
    sections: [
      {
        heading: 'Define the Single Job to Be Done',
        paragraphs: [
          'Most first-time founders overbuild because they confuse a product roadmap with a launch requirement. An effective MVP focuses on the single highest-value workflow that proves whether users want your solution.',
          'Write down the exact user journey from entry to outcome in five steps or fewer. Anything outside that core loop belongs in a later iteration.',
        ],
      },
      {
        heading: 'Ship Fast, Measure Real Usage',
        paragraphs: [
          'Use existing UI libraries, managed backends, or no-code tools wherever they save weeks of boilerplate. Early customers care about whether their problem is solved reliably—not whether every internal service was built from scratch.',
          'Track activation and repeat usage with your first ten to twenty users, and schedule short feedback calls to observe where they hesitate or drop off.',
        ],
      },
    ],
  },
  {
    slug: 'what-should-founders-prepare-before-approaching-investors',
    category: 'Funding & Investment',
    editorialType: 'Original StudLyf Editorial',
    title: 'What Should Founders Prepare Before Approaching Investors?',
    description:
      'Learn the core narrative, traction evidence, unit economics, and data-room essentials angel investors and seed funds expect to see.',
    image:
      'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Founder reviewing financial projections and fundraising checklist',
    author: 'StudLyf Editorial Desk',
    sourceAttribution: 'Original StudLyf Editorial',
    publishedAt: 'December 2026',
    readingTime: '6 min read',
    sections: [
      {
        heading: 'Clarity Over Hype in Your Pitch Narrative',
        paragraphs: [
          'Early-stage investors evaluate clarity of thought. Before reaching out, founders should be able to explain the specific problem, why existing alternatives fall short, who the target customer is, and what early evidence proves demand.',
          'A concise ten-to-twelve slide deck that pairs plain-language explanations with concrete product screenshots and user learnings is far stronger than generic market-size slides.',
        ],
      },
      {
        heading: 'The Core Readiness Checklist',
        paragraphs: [
          'Prepare a clean cap table, incorporation and DPIIT registration documents (if applicable), a 12-to-18 month milestone plan tied to the capital you are raising, and honest metrics on customer retention or pilot pipelines.',
          'Equally important is researching investor thesis fit—approaching angels and funds that actively back your sector and stage saves months of unfocused outreach.',
        ],
      },
    ],
  },
  {
    slug: 'ai-is-changing-how-early-stage-startups-build-products',
    category: 'Technology & AI',
    editorialType: 'Original StudLyf Editorial',
    title: 'AI Is Changing How Early-Stage Startups Build Products',
    description:
      'How small engineering teams are using AI workflows to compress prototyping cycles, automate support, and ship faster with lean capital.',
    image:
      'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Abstract visualization of modern AI engineering and product systems',
    author: 'StudLyf Editorial Desk',
    sourceAttribution: 'Original StudLyf Editorial',
    publishedAt: 'December 2026',
    readingTime: '5 min read',
    sections: [
      {
        heading: 'Smaller Teams, Higher Output',
        paragraphs: [
          'Modern AI-assisted development tools allow two- or three-person founding teams to prototype interfaces, write tests, and ship production workflows in days rather than quarters.',
          'However, speed alone is no longer a durable moat. Because competitors can also build faster, defensibility increasingly comes from proprietary workflows, domain distribution, and deep customer trust.',
        ],
      },
      {
        heading: 'Designing AI Around Real User Outcomes',
        paragraphs: [
          'The strongest AI-native startups embed intelligence quietly into existing workflows—reducing manual data entry, summarizing complex compliance documents, or personalizing onboarding—rather than forcing users to learn a generic chat box.',
        ],
      },
    ],
  },
  {
    slug: 'from-student-project-to-startup-a-practical-roadmap',
    category: 'Founder Stories',
    editorialType: 'Original StudLyf Editorial',
    title: 'From Student Project to Startup: A Practical Roadmap',
    description:
      'A grounded framework for student builders transitioning from academic prototypes to customer-backed startups.',
    image:
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'University innovators discussing startup roadmap and product milestones',
    author: 'StudLyf Editorial Desk',
    sourceAttribution: 'Original StudLyf Editorial',
    publishedAt: 'November 2026',
    readingTime: '5 min read',
    sections: [
      {
        heading: 'Bridging the Gap After Demo Day',
        paragraphs: [
          'Many promising student projects stall right after a campus competition or semester showcase. Moving forward requires testing whether users outside your college network will adopt and pay for the solution.',
          'Start by identifying five external pilot users—local businesses, creators, or professionals—and committing to weekly product updates based on their feedback.',
        ],
      },
      {
        heading: 'Leveraging Campus Incubators & Grants',
        paragraphs: [
          'India’s university incubators and Technology Business Incubators (TBIs) offer workspace, mentorship, and non-dilutive grant pathways that help student founders bridge early product development without premature equity dilution.',
        ],
      },
    ],
  },
  {
    slug: 'understanding-startup-funding-pre-seed-seed-and-series-a',
    category: 'Funding & Investment',
    editorialType: 'Original StudLyf Editorial',
    title: 'Understanding Startup Funding: Pre-Seed, Seed and Series A',
    description:
      'A clear breakdown of what each early funding stage is meant to prove, typical milestones, and how capital expectations evolve.',
    image:
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Startup growth metrics and funding stage planning dashboard',
    author: 'StudLyf Editorial Desk',
    sourceAttribution: 'Original StudLyf Editorial',
    publishedAt: 'November 2026',
    readingTime: '6 min read',
    sections: [
      {
        heading: 'Pre-Seed: Proving the Problem & Prototype',
        paragraphs: [
          'Pre-seed capital—often sourced from founders, angel investors, or incubator grants—funds initial product development and early customer discovery. At this stage, investors look closely at team capability and problem urgency.',
        ],
      },
      {
        heading: 'Seed & Series A: Validating Fit and Repeatable Growth',
        paragraphs: [
          'Seed funding supports turning an early MVP into a product with consistent retention and initial revenue. By Series A, institutional venture funds expect clear product-market fit, predictable acquisition channels, and disciplined unit economics.',
        ],
      },
    ],
  },
  {
    slug: 'why-customer-validation-matters-more-than-just-having-an-idea',
    category: 'Market Insights',
    editorialType: 'Original StudLyf Editorial',
    title: 'Why Customer Validation Matters More Than Just Having an Idea',
    description:
      'Why talking to real buyers early prevents wasted months and reveals the true shape of market demand.',
    image:
      'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Founders conducting customer discovery and market research session',
    author: 'StudLyf Editorial Desk',
    sourceAttribution: 'Original StudLyf Editorial',
    publishedAt: 'November 2026',
    readingTime: '4 min read',
    sections: [
      {
        heading: 'Ideas Are Cheap; Validated Pain Is Rare',
        paragraphs: [
          'In almost every sector, dozens of teams think of similar concepts at the same time. What separates enduring startups is deep empathy for a specific customer workflow and willingness to adapt when initial assumptions are disproven.',
          'Focus discovery conversations on past behaviour: ask customers how they solved the problem last week, how much time it cost them, and what tools they already tried.',
        ],
      },
    ],
  },
  {
    slug: 'india-startup-policy-and-incubator-support-overview',
    category: 'Startup News',
    editorialType: 'Ecosystem Policy Brief',
    title: 'Navigating India’s Public Incubator & Startup Recognition Frameworks',
    description:
      'An overview of DPIIT startup recognition, DST Technology Business Incubators, and state innovation portals available to registered Indian founders.',
    image:
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Modern Indian commercial and innovation hub architecture',
    author: 'StudLyf Research Desk',
    sourceAttribution: 'Referenced from official portals: Startup India (DPIIT) & DST NIDHI',
    publishedAt: 'November 2026',
    readingTime: '4 min read',
    sections: [
      {
        heading: 'Official Recognition & Institutional Channels',
        paragraphs: [
          'Founders building incorporated entities in India can explore DPIIT Startup India recognition as well as accredited incubators under DST NIDHI, BIRAC, and state startup missions such as Startup Karnataka, T-Hub, and StartupTN.',
          'Always verify active application windows and eligibility rules directly on the respective official government or incubator portal before submitting proposals.',
        ],
      },
    ],
  },
];

export const ALL_ARTICLES = [FEATURED_ARTICLE, ...STARTUP_NEWS_ARTICLES];
