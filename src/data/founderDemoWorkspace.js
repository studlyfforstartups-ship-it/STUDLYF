import { INDIAN_GRANT_SCHEMES, SAMPLE_INVESTORS, SAMPLE_MENTORS_EXPERTS } from './pagesData.js';

export function buildFounderDemoWorkspace(user, opportunities) {
  const founderName = user?.full_name || 'Aarav Sharma';
  const investorsList =
    opportunities?.investors?.length > 0 ? opportunities.investors : SAMPLE_INVESTORS;
  const grantsList =
    opportunities?.grants?.length > 0
      ? opportunities.grants
      : INDIAN_GRANT_SCHEMES.map((g) => ({
          id: g.id,
          title: g.name,
          provider: g.organization,
          funding_amount: g.fundingSupport,
          startup_stage: 'Pre-Seed / Seed',
          industry: 'All Sectors',
          location_restriction: 'India',
          eligibility: g.eligibility,
          official_website: g.officialWebsite,
          deadline: g.deadline,
        }));

  const startup = {
    id: 'demo-startup-1',
    name: 'Kinetix AI Labs',
    logo: '',
    shortDescription: 'AI-assisted supply chain and inventory intelligence for Indian MSMEs.',
    description:
      'Kinetix AI Labs builds lightweight demand forecasting and working-capital optimization tools tailored for Indian manufacturing and B2B distribution MSMEs.',
    website: 'https://kinetixai.example.in',
    industry: 'AI',
    subIndustry: 'Supply Chain Automation',
    stateId: 'ka',
    stateName: 'Karnataka',
    headquarters: 'Bengaluru',
    foundingYear: 2025,
    legalEntityType: 'Private Limited',
    founders: founderName,
    teamMembers: [founderName, 'Priya Nair (CTO)'],
    problemStatement:
      'Mid-sized distributors lose 12–18% of working capital to stockouts and manual Excel-based procurement.',
    solutionUvp:
      'Automated ERP-connected forecasting that predicts SKU reorder points across regional warehouses.',
    businessModel: 'B2B SaaS subscription (₹18,000/month per warehouse)',
    targetCustomers: 'Tier-1 & Tier-2 Indian B2B distributors and FMCG suppliers',
    marketInfo: '1.2M+ GST-registered B2B distributors across India',
    productInfo: 'Live web dashboard + Tally/Zoho inventory connector',
    traction: '14 paying MSME pilots across Bengaluru and Pune',
    revenueRange: '₹10L – ₹25L ARR',
    customerMetrics: '94% 90-day pilot retention',
    fundingStage: 'Seed',
    fundingRequirements: '₹1.5 Cr Seed Round for GTM & engineering',
    previousFunding: 'Bootstrapped + ₹10L incubator grant',
    b2bB2c: 'B2B',
    dpiitRecognized: true,
    verificationStatus: 'Demo Workspace Active',
  };

  const dayIso = (daysOffset) => new Date(Date.now() + daysOffset * 86400000).toISOString();

  const applications = [
    {
      id: 'demo-app-1',
      investor_id: investorsList[0]?.id || 'inv-1',
      investor_name: investorsList[0]?.name || 'Artha India Seed Syndicate',
      investor_org: investorsList[0]?.organization || 'Artha Ventures (Sample)',
      status: 'Shortlisted',
      pitch_note: 'Seed deck + 14 MSME pilot metrics shared for Q1 cohort review.',
      created_at: dayIso(-6),
      info_request_message: 'Please share your latest monthly cohort retention breakdown.',
      founder_response_message: '',
      isDemo: true,
    },
    {
      id: 'demo-app-2',
      investor_id: investorsList[1]?.id || 'inv-2',
      investor_name: investorsList[1]?.name || 'Deccan DeepTech Angels',
      investor_org: investorsList[1]?.organization || 'Deccan Angel Network (Sample)',
      status: 'Under Review',
      pitch_note: 'B2B SaaS + Tally integration demo walkthrough requested.',
      created_at: dayIso(-2),
      info_request_message: '',
      founder_response_message: '',
      isDemo: true,
    },
  ];

  const assignments = [
    {
      id: 'demo-asg-1',
      title: 'Unit Economics & 18-Month Burn Model',
      investor_name: investorsList[0]?.name || 'Artha India Seed Syndicate',
      investor_org: investorsList[0]?.organization || 'Artha Ventures (Sample)',
      due_date: dayIso(5).slice(0, 10),
      priority: 'High',
      status: 'Pending',
      description: 'Financial diligence task requested during Seed cohort screening.',
      instructions:
        'Upload your updated CAC, gross margin, and 18-month hiring plan before the partner call.',
      review_comments: '',
      submission_notes: '',
      comments: [],
      isDemo: true,
    },
    {
      id: 'demo-asg-2',
      title: 'Customer Pilot Case Study Summary',
      investor_name: investorsList[1]?.name || 'Deccan DeepTech Angels',
      investor_org: investorsList[1]?.organization || 'Deccan Angel Network (Sample)',
      due_date: dayIso(9).slice(0, 10),
      priority: 'Medium',
      status: 'Submitted',
      description: 'Summarize ROI metrics from two active Bengaluru MSME pilots.',
      instructions: 'Include 90-day inventory turnover improvement percentages.',
      review_comments: '',
      submission_notes: 'Submitted Q4 pilot summary.',
      comments: [
        {
          id: 'c1',
          author_name: founderName,
          comment: 'Attached Q4 pilot metrics summary.',
        },
      ],
      isDemo: true,
    },
  ];

  const meetings = [
    {
      id: 'demo-mtg-1',
      title: 'Seed Partner Intro & Product Demo (Sample)',
      organizer_name: investorsList[0]?.name || 'Artha India Seed Syndicate',
      scheduled_at: dayIso(2),
      duration_minutes: 30,
      timezone: 'Asia/Kolkata (IST)',
      meeting_link: 'https://meet.google.com/',
      agenda: 'Walk through live Tally connector and Q1 B2B pipeline.',
      status: 'Pending',
      isDemo: true,
    },
  ];

  const offers = [
    {
      id: 'demo-offer-1',
      investor_name: investorsList[0]?.name || 'Artha India Seed Syndicate',
      investor_org: investorsList[0]?.organization || 'Artha Ventures (Sample)',
      investor_email: 'deals@example.studylf.in',
      proposed_amount: '75,00,000',
      currency: 'INR',
      valuation: '₹8.5 Cr Pre-Money',
      instrument_type: 'CCPS',
      equity_terms: 'Standard Seed CCPS with 1x non-participating liquidation preference.',
      terms_and_conditions:
        'Sample non-binding term sheet preview: subject to legal diligence, founder vesting confirmation, and DPIIT verification.',
      offer_date: dayIso(0).slice(0, 10),
      expiry_date: dayIso(14).slice(0, 10),
      status: 'Sent',
      history: [{ status: 'Sent', created_at: dayIso(0) }],
      isDemo: true,
    },
  ];

  const documents = [
    {
      id: 'demo-doc-1',
      original_name: 'Kinetix_AI_Seed_Deck_2026.pdf',
      category: 'pitch_deck',
      uploaded_at: dayIso(-7),
      size_bytes: 2480000,
      isDemo: true,
    },
    {
      id: 'demo-doc-2',
      original_name: 'DPIIT_Startup_Recognition_Cert.pdf',
      category: 'dpiit_certificate',
      uploaded_at: dayIso(-14),
      size_bytes: 640000,
      isDemo: true,
    },
  ];

  const notifications = [
    {
      id: 'demo-notif-1',
      title: 'Sample Workspace Loaded',
      body: 'Exploring Kinetix AI Labs in open-access demo mode. Sample records are labeled.',
    },
    {
      id: 'demo-notif-2',
      title: 'Application Shortlisted (Sample)',
      body: `${applications[0].investor_name} shortlisted your Seed application for partner review.`,
    },
    {
      id: 'demo-notif-3',
      title: 'Recommended Grant Window',
      body: `${grantsList[0]?.title || 'Startup India Seed Fund Scheme'} matches your current stage.`,
    },
  ];

  const mentorshipRequests = [
    {
      id: 'demo-mreq-1',
      target_name: SAMPLE_MENTORS_EXPERTS[0]?.name || 'Vikramaditya Rao',
      target_type: 'mentor',
      topic: 'Enterprise B2B Pricing & GTM Strategy',
      status: 'Scheduled (Sample)',
      meeting_link: '',
      created_at: dayIso(-3),
      isDemo: true,
    },
  ];

  return {
    startup,
    overview: {
      profileCompletion: 88,
      applicationsSubmitted: applications.length,
      applicationsUnderReview: 1,
      shortlistedApplications: 1,
      investorConnections: investorsList.length,
      upcomingMeetings: meetings.length,
      pendingAssignments: 1,
      offersReceived: offers.length,
    },
    applications,
    grantApplications: [],
    savedGrantIds: grantsList[0]?.id ? [grantsList[0].id] : [],
    assignments,
    meetings,
    offers,
    documents,
    mentorshipRequests,
    notifications,
    aiConfig: { configured: true, provider: 'StudLyf Open Demo Assistant' },
    aiConversations: [],
  };
}
