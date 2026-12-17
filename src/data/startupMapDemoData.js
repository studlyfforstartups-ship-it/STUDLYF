/**
 * LANDING-PAGE SHOWCASE DATA — FRONTEND PRESENTATION ONLY
 * ---------------------------------------------------------------------------
 * A single curated showcase of well-known Indian startups used to keep the
 * public landing page (India startup map, hover cards, discovery drawer and
 * profile popups) visually rich, exactly like the original STUDLYF landing
 * experience. It restores the old 28-startup / 11-state presentation layer.
 *
 * CORE RULE — these are VISUAL SHOWCASE ENTRIES, NOT PLATFORM RECORDS:
 *   - They are plain frontend constants. They are never sent to the API and
 *     are never written to MongoDB (or any database).
 *   - They are NOT registered users, founders, investors or mentors, and they
 *     are NOT accounts on STUDLYF.
 *   - They are NOT applications, grants, opportunities or platform activity.
 *   - They are NOT included in dashboard statistics, public stats or counts.
 *   - Each entry is explicitly labelled as an illustrative showcase entry and
 *     must never be presented as a live STUDLYF platform record.
 *
 * Real public records are API/MongoDB driven. When real published startups
 * exist, the landing page merges them ahead of this showcase (see App.jsx
 * `landingStartups`) and they render through the same components.
 *
 * Keep this structure isolated. Do not "promote" showcase entries into seeds
 * or fixtures that run against a production database.
 */

const SHOWCASE_SOURCE = 'Landing-page showcase · illustrative only';
const SHOWCASE_STATUS = 'Illustrative showcase entry (not a STUDLYF record)';

const SHOWCASE = [
  // Karnataka (Bengaluru)
  ['razorpay', 'Razorpay', 'RP', '#3B49DF', 'FinTech', 'Payments Infrastructure', 'Growth / Public', 'Payments and banking APIs for Indian businesses.', 'Bengaluru', 'ka', 'Karnataka', 2014, 96],
  ['zerodha', 'Zerodha', 'ZD', '#0E1012', 'FinTech', 'Retail Broking', 'Growth / Public', 'India’s largest self-serve retail brokerage.', 'Bengaluru', 'ka', 'Karnataka', 2010, 95],
  ['flipkart', 'Flipkart', 'FK', '#D83290', 'E-commerce', 'Marketplace', 'Growth / Public', 'Consumer marketplace built for Indian shoppers.', 'Bengaluru', 'ka', 'Karnataka', 2007, 94],
  ['swiggy', 'Swiggy', 'SW', '#E87048', 'E-commerce', 'Food Delivery', 'Growth / Public', 'On-demand delivery across Indian cities.', 'Bengaluru', 'ka', 'Karnataka', 2014, 93],
  ['ather-energy', 'Ather Energy', 'AE', '#138808', 'CleanTech', 'Electric Mobility', 'Series A', 'Electric scooters and charging networks for India.', 'Bengaluru', 'ka', 'Karnataka', 2013, 90],
  ['skyroot-aerospace', 'Skyroot Aerospace', 'SA', '#281058', 'DeepTech', 'Launch Vehicles', 'Series A', 'Small satellite launch vehicles built in India.', 'Hyderabad', 'tg', 'Telangana', 2018, 92],

  // Maharashtra (Mumbai / Pune)
  ['nykaa', 'Nykaa', 'NY', '#D83290', 'E-commerce', 'Beauty & Personal Care', 'Growth / Public', 'Beauty and wellness commerce for Indian consumers.', 'Mumbai', 'mh', 'Maharashtra', 2012, 89],
  ['firstcry', 'FirstCry', 'FC', '#E87048', 'E-commerce', 'Kids & Mothercare', 'Growth / Public', 'Mothercare and kids commerce across India.', 'Pune', 'mh', 'Maharashtra', 2010, 84],

  // Haryana (Gurugram NCR)
  ['urban-company', 'Urban Company', 'UC', '#0E1012', 'E-commerce', 'Home Services', 'Series A', 'Marketplace for trusted home services.', 'Gurugram', 'hr', 'Haryana', 2014, 88],
  ['ofbusiness', 'OfBusiness', 'OB', '#4F46E5', 'SaaS', 'B2B Commerce & Lending', 'Growth / Public', 'Raw-material commerce and credit for enterprises.', 'Gurugram', 'hr', 'Haryana', 2015, 87],
  ['delhivery', 'Delhivery', 'DL', '#281058', 'SaaS', 'Logistics Network', 'Growth / Public', 'Supply-chain network moving goods across India.', 'Gurugram', 'hr', 'Haryana', 2011, 91],

  // Delhi NCR
  ['bharatpe', 'BharatPe', 'BP', '#3B49DF', 'FinTech', 'Merchant Payments', 'Series A', 'Payments and credit for offline merchants.', 'New Delhi', 'dl', 'Delhi', 2018, 86],
  ['shiprocket', 'Shiprocket', 'SR', '#4F46E5', 'SaaS', 'Shipping Platform', 'Series A', 'Logistics platform for direct-to-consumer sellers.', 'New Delhi', 'dl', 'Delhi', 2017, 85],
  ['zomato', 'Zomato', 'ZM', '#E87048', 'E-commerce', 'Restaurant Discovery', 'Growth / Public', 'Restaurant discovery and food delivery.', 'Gurugram', 'dl', 'Delhi', 2008, 92],

  // Uttar Pradesh (Noida)
  ['paytm', 'Paytm', 'PT', '#3B49DF', 'FinTech', 'Digital Payments', 'Growth / Public', 'Payments and financial services for India.', 'Noida', 'up', 'Uttar Pradesh', 2010, 94],
  ['physicswallah', 'PhysicsWallah', 'PW', '#138808', 'EdTech', 'Test Preparation', 'Growth / Public', 'Affordable test-prep learning at scale.', 'Noida', 'up', 'Uttar Pradesh', 2016, 90],
  ['indiamart', 'IndiaMART', 'IM', '#4F46E5', 'SaaS', 'B2B Marketplace', 'Growth / Public', 'Discovery platform connecting Indian suppliers and buyers.', 'Noida', 'up', 'Uttar Pradesh', 1999, 88],

  // Tamil Nadu (Chennai)
  ['zoho', 'Zoho', 'ZO', '#281058', 'SaaS', 'Business Software Suite', 'Growth / Public', 'Business software built end-to-end in India.', 'Chennai', 'tn', 'Tamil Nadu', 1996, 93],
  ['kissflow', 'Kissflow', 'KF', '#4F46E5', 'SaaS', 'Workflow Platform', 'Series A', 'No-code workflow and process automation.', 'Chennai', 'tn', 'Tamil Nadu', 2012, 83],
  ['agnikul-cosmos', 'Agnikul Cosmos', 'AC', '#0E1012', 'DeepTech', 'Launch Vehicles', 'Series A', 'On-demand small rocket launches from Indian soil.', 'Chennai', 'tn', 'Tamil Nadu', 2017, 89],

  // Telangana (Hyderabad)
  ['darwinbox', 'Darwinbox', 'DB', '#4F46E5', 'SaaS', 'HR Technology', 'Series A', 'Modern HR suite for large enterprises.', 'Hyderabad', 'tg', 'Telangana', 2015, 87],

  // Gujarat (Ahmedabad)
  ['lendingkart', 'Lendingkart', 'LK', '#3B49DF', 'FinTech', 'SME Lending', 'Series A', 'Working-capital credit for small businesses.', 'Ahmedabad', 'gj', 'Gujarat', 2014, 82],
  ['matter-motor', 'Matter Motor', 'MM', '#138808', 'CleanTech', 'Electric Motorcycles', 'Seed', 'Electric motorcycles designed for Indian roads.', 'Ahmedabad', 'gj', 'Gujarat', 2019, 80],

  // Rajasthan (Jaipur)
  ['cardekho', 'CarDekho', 'CD', '#D83290', 'E-commerce', 'Auto Marketplace', 'Series A', 'Car research, discovery and financing.', 'Jaipur', 'rj', 'Rajasthan', 2008, 85],

  // Kerala (Kochi)
  ['entri', 'Entri', 'EN', '#138808', 'EdTech', 'Vernacular Learning', 'Seed', 'Vernacular skilling for job seekers.', 'Kochi', 'kl', 'Kerala', 2017, 81],
  ['genrobotics', 'Genrobotics', 'GR', '#0E1012', 'DeepTech', 'Robotics', 'Series A', 'Robotic solutions for industrial and social use.', 'Kochi', 'kl', 'Kerala', 2015, 84],

  // West Bengal (Kolkata)
  ['wow-momo', 'Wow! Momo', 'WM', '#E87048', 'E-commerce', 'Food Brand', 'Series A', 'Fast-growing Indian food brand chain.', 'Kolkata', 'wb', 'West Bengal', 2015, 82],
  ['mihup', 'Mihup', 'MH', '#4F46E5', 'AI', 'Conversational AI', 'Seed', 'Voice and conversation AI for Indian languages.', 'Kolkata', 'wb', 'West Bengal', 2016, 79],
];

function entry([
  slug, name, monogram, accent, industry, subIndustry, stage,
  shortDescription, headquarters, stateId, stateName, foundingYear, popularityScore,
]) {
  const id = `demo-${slug}`;
  return {
    id,
    name,
    monogram,
    accent,
    logo: '',
    logoDocId: null,
    category: industry,
    industry,
    subIndustry,
    stage,
    fundingStage: stage,
    shortDescription,
    description: `${name} — ${shortDescription} Showcased as part of STUDLYF’s illustrative landing-page map of India’s startup ecosystem.`,
    founders: `Showcase entry · ${headquarters}`,
    location: `${headquarters}, ${stateName}`,
    headquarters,
    stateId,
    stateName,
    foundingYear,
    website: '',
    fundingAsk: '',
    fundingRequirements: '',
    businessModel: 'Illustrative showcase entry',
    problemStatement: '',
    solutionUvp: shortDescription,
    traction: '',
    tags: [],
    popularityScore,
    isVerified: false,
    verificationStatus: SHOWCASE_STATUS,
    sourceName: SHOWCASE_SOURCE,
    restrictedDocuments: [],
  };
}

export const startupMapDemoData = SHOWCASE.map(entry);

export default startupMapDemoData;
