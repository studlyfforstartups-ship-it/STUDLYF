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

const faviconLogo = (domain) =>
  `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

/**
 * Provenance applied only to public-map showcase entries.
 * These are illustrative ecosystem examples — not STUDLYF platform records.
 */
const ILLUSTRATIVE_SHOWCASE = {
  isSample: true,
  verificationStatus: 'Illustrative showcase entry (not a STUDLYF record)',
  sourceName: 'STUDLYF illustrative ecosystem showcase',
};

/**
 * Structured startup dataset grouped by verified headquarters state.
 * Keyed by official Indian state name (matching @svg-maps/india `location.name`).
 */
export const STARTUP_DATABASE_BY_STATE = {
  Karnataka: [
    {
      id: 'razorpay',
      name: 'Razorpay',
      industry: 'FinTech',
      logo: faviconLogo('razorpay.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://razorpay.com',
      shortDescription:
        'Full-stack payments, business banking, and payroll infrastructure powering digital commerce across India.',
      founders: 'Harshil Mathur & Shashank Kumar',
      popularityScore: 98,
    },
    {
      id: 'zerodha',
      name: 'Zerodha',
      industry: 'FinTech',
      logo: faviconLogo('zerodha.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://zerodha.com',
      shortDescription:
        'Technology-driven retail stockbroking and capital-markets investment platform built in Bengaluru.',
      founders: 'Nithin Kamath & Nikhil Kamath',
      popularityScore: 97,
    },
    {
      id: 'flipkart',
      name: 'Flipkart',
      industry: 'E-commerce',
      logo: faviconLogo('flipkart.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://www.flipkart.com',
      shortDescription:
        'Leading pan-India digital commerce marketplace connecting millions of consumers and MSME sellers.',
      founders: 'Sachin Bansal & Binny Bansal',
      popularityScore: 96,
    },
    {
      id: 'swiggy',
      name: 'Swiggy',
      industry: 'E-commerce',
      logo: faviconLogo('swiggy.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://www.swiggy.com',
      shortDescription:
        'On-demand food delivery and quick-commerce urban convenience platform.',
      founders: 'Sriharsha Majety, Nandan Reddy & Rahul Jaimini',
      popularityScore: 93,
    },
    {
      id: 'ather-energy',
      name: 'Ather Energy',
      industry: 'CleanTech',
      logo: faviconLogo('atherenergy.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://www.atherenergy.com',
      shortDescription:
        'Electric two-wheeler engineering and fast-charging energy grid network designed in India.',
      founders: 'Tarun Mehta & Swapnil Jain',
      popularityScore: 90,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'phonepe-showcase',
      name: 'PhonePe',
      industry: 'FinTech',
      logo: faviconLogo('phonepe.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://www.phonepe.com',
      shortDescription:
        'Digital payments and financial services platform serving India’s merchant and consumer ecosystem.',
      founders: 'Sameer Nigam, Rahul Chari & Burzin Engineer',
      popularityScore: 92,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'meesho-showcase',
      name: 'Meesho',
      industry: 'E-commerce',
      logo: faviconLogo('meesho.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://www.meesho.com',
      shortDescription:
        'Social commerce marketplace connecting small resellers and entrepreneurs with nationwide buyers.',
      founders: 'Vidit Aatrey & Sanjeev Barnwal',
      popularityScore: 91,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'byjus-showcase',
      name: 'BYJU’S',
      industry: 'EdTech',
      logo: faviconLogo('byjus.com'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://byjus.com',
      shortDescription:
        'Technology-led learning platform for school and competitive-exam preparation across India.',
      founders: 'Byju Raveendran & Divya Gokulnath',
      popularityScore: 89,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'groww-showcase',
      name: 'Groww',
      industry: 'FinTech',
      logo: faviconLogo('groww.in'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://groww.in',
      shortDescription:
        'Digital investment platform simplifying mutual funds, stocks, and long-term wealth building.',
      founders: 'Lalit Singh, Harsh Jain & Ish Bharadwaj',
      popularityScore: 88,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'cred-showcase',
      name: 'CRED',
      industry: 'FinTech',
      logo: faviconLogo('cred.club'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Growth / Public',
      website: 'https://cred.club',
      shortDescription:
        'Members-only credit-card payments and rewards community for India’s financially aware consumers.',
      founders: 'Kunal Shah',
      popularityScore: 87,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'rapido-showcase',
      name: 'Rapido',
      industry: 'E-commerce',
      logo: faviconLogo('rapido.in'),
      headquarters: 'Bengaluru',
      stateName: 'Karnataka',
      stateId: 'ka',
      stage: 'Series A',
      website: 'https://rapido.in',
      shortDescription:
        'Bike taxi and hyperlocal ride-hailing network connecting commuters across Indian cities.',
      founders: 'Aravind Sanka, Pavan Guntupalli & Rishikesh SR',
      popularityScore: 84,
    },
  ],
  Telangana: [
    {
      id: 'darwinbox',
      name: 'Darwinbox',
      industry: 'SaaS',
      logo: faviconLogo('darwinbox.com'),
      headquarters: 'Hyderabad',
      stateName: 'Telangana',
      stateId: 'tg',
      stage: 'Growth / Public',
      website: 'https://darwinbox.com',
      shortDescription:
        'Enterprise human-capital management cloud platform serving global workforces from Hyderabad.',
      founders: 'Chaitanya Peddi, Jayant Paleti & Rohit Chennamaneni',
      popularityScore: 94,
    },
    {
      id: 'skyroot-aerospace',
      name: 'Skyroot Aerospace',
      industry: 'DeepTech',
      logo: faviconLogo('skyroot.in'),
      headquarters: 'Hyderabad',
      stateName: 'Telangana',
      stateId: 'tg',
      stage: 'Series A',
      website: 'https://skyroot.in',
      shortDescription:
        'Private aerospace manufacturer building Vikram small-satellite launch vehicles in Hyderabad.',
      founders: 'Pawan Kumar Chandana & Naga Bharath Daka',
      popularityScore: 93,
    },
    {
      id: 'dhruva-space',
      name: 'Dhruva Space',
      industry: 'DeepTech',
      logo: faviconLogo('dhruvaspace.com'),
      headquarters: 'Hyderabad',
      stateName: 'Telangana',
      stateId: 'tg',
      stage: 'Series A',
      website: 'https://www.dhruvaspace.com',
      shortDescription:
        'Full-stack space engineering company delivering satellite platforms, orbital deployers, and ground stations.',
      founders: 'Sanjay Nekkanti, Chaitanya Dora Surapureddy, Abhay Egoor & Krishna Teja Penamakuru',
      popularityScore: 88,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'greenko-showcase',
      name: 'Greenko',
      industry: 'CleanTech',
      logo: faviconLogo('greenko.com'),
      headquarters: 'Hyderabad',
      stateName: 'Telangana',
      stateId: 'tg',
      stage: 'Growth / Public',
      website: 'https://greenko.com',
      shortDescription:
        'Renewable-energy and pumped-storage platform building India’s round-the-clock clean power capacity.',
      founders: 'Anil Chalamalasetty & Mahesh Kolli',
      popularityScore: 86,
    },
  ],
  Maharashtra: [
    {
      id: 'nykaa',
      name: 'Nykaa',
      industry: 'E-commerce',
      logo: faviconLogo('nykaa.com'),
      headquarters: 'Mumbai',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://www.nykaa.com',
      shortDescription:
        'Omnichannel beauty, wellness, and fashion retail platform headquartered in Mumbai.',
      founders: 'Falguni Nayar',
      popularityScore: 95,
    },
    {
      id: 'browserstack',
      name: 'BrowserStack',
      industry: 'SaaS',
      logo: faviconLogo('browserstack.com'),
      headquarters: 'Mumbai',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://www.browserstack.com',
      shortDescription:
        'Cloud web and mobile testing platform trusted by software engineering teams worldwide.',
      founders: 'Ritesh Arora & Nakul Aggarwal',
      popularityScore: 94,
    },
    {
      id: 'dream11',
      name: 'Dream11',
      industry: 'E-commerce',
      logo: faviconLogo('dream11.com'),
      headquarters: 'Mumbai',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://www.dream11.com',
      shortDescription:
        'Sports technology and digital fan-engagement platform operating at massive concurrent scale.',
      founders: 'Harsh Jain & Bhavit Sheth',
      popularityScore: 91,
    },
    {
      id: 'firstcry',
      name: 'FirstCry',
      industry: 'E-commerce',
      logo: faviconLogo('firstcry.com'),
      headquarters: 'Pune',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://www.firstcry.com',
      shortDescription:
        'Omnichannel baby, maternity, and kids products platform headquartered in Pune.',
      founders: 'Supam Maheshwari & Amitava Saha',
      popularityScore: 89,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'bookmyshow-showcase',
      name: 'BookMyShow',
      industry: 'E-commerce',
      logo: faviconLogo('bookmyshow.com'),
      headquarters: 'Mumbai',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://in.bookmyshow.com',
      shortDescription:
        'Entertainment discovery and ticketing platform for films, live events, and experiences.',
      founders: 'Ashish Hemrajani, Parikshit Dar & Rajesh Balpande',
      popularityScore: 88,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'zepto-showcase',
      name: 'Zepto',
      industry: 'E-commerce',
      logo: faviconLogo('zepto.ninja'),
      headquarters: 'Mumbai',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://zepto.ninja',
      shortDescription:
        'Quick-commerce network delivering everyday groceries and essentials to Indian homes in minutes.',
      founders: 'Aadit Palicha & Kaivalya Vohra',
      popularityScore: 85,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'druva-showcase',
      name: 'Druva',
      industry: 'SaaS',
      logo: faviconLogo('druva.com'),
      headquarters: 'Pune',
      stateName: 'Maharashtra',
      stateId: 'mh',
      stage: 'Growth / Public',
      website: 'https://www.druva.com',
      shortDescription:
        'Cloud-native data protection and compliance platform trusted by global enterprises.',
      founders: 'Jaspreet Singh, Amit Khanuja & Sharad Agarwal',
      popularityScore: 84,
    },
  ],
  Haryana: [
    {
      id: 'zomato',
      name: 'Zomato',
      industry: 'E-commerce',
      logo: faviconLogo('zomato.com'),
      headquarters: 'Gurugram',
      stateName: 'Haryana',
      stateId: 'hr',
      stage: 'Growth / Public',
      website: 'https://www.zomato.com',
      shortDescription:
        'Food delivery, dining discovery, and quick-commerce logistics platform headquartered in Gurugram.',
      founders: 'Deepinder Goyal & Pankaj Chaddah',
      popularityScore: 96,
    },
    {
      id: 'urban-company',
      name: 'Urban Company',
      industry: 'E-commerce',
      logo: faviconLogo('urbancompany.com'),
      headquarters: 'Gurugram',
      stateName: 'Haryana',
      stateId: 'hr',
      stage: 'Growth / Public',
      website: 'https://www.urbancompany.com',
      shortDescription:
        'App-based home services marketplace connecting trained professionals with urban households.',
      founders: 'Abhiraj Singh Bhal, Varun Khaitan & Raghav Chandra',
      popularityScore: 94,
    },
    {
      id: 'ofbusiness',
      name: 'OfBusiness',
      industry: 'FinTech',
      logo: faviconLogo('ofbusiness.in'),
      headquarters: 'Gurugram',
      stateName: 'Haryana',
      stateId: 'hr',
      stage: 'Growth / Public',
      website: 'https://www.ofbusiness.in',
      shortDescription:
        'B2B raw-material procurement and cash-flow financing platform serving manufacturing SMEs.',
      founders: 'Asish Mohapatra, Ruchi Kalra, Bhuvan Gupta, Chandranshu Sinha & Nitin Jain',
      popularityScore: 93,
    },
    {
      id: 'delhivery',
      name: 'Delhivery',
      industry: 'SaaS',
      logo: faviconLogo('delhivery.com'),
      headquarters: 'Gurugram',
      stateName: 'Haryana',
      stateId: 'hr',
      stage: 'Growth / Public',
      website: 'https://www.delhivery.com',
      shortDescription:
        'Integrated express parcel, freight, and supply-chain logistics technology platform.',
      founders: 'Sahil Barua, Mohit Tandon, Bhavesh Manglani, Suraj Saharan & Kapil Bharati',
      popularityScore: 92,
    },
    {
      id: 'policybazaar',
      name: 'Policybazaar',
      industry: 'FinTech',
      logo: faviconLogo('policybazaar.com'),
      headquarters: 'Gurugram',
      stateName: 'Haryana',
      stateId: 'hr',
      stage: 'Growth / Public',
      website: 'https://www.policybazaar.com',
      shortDescription:
        'Digital insurance marketplace simplifying health, life, and motor protection across India.',
      founders: 'Yashish Dahiya, Alok Bansal & Avaneesh Nirjar',
      popularityScore: 90,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'mobikwik-showcase',
      name: 'MobiKwik',
      industry: 'FinTech',
      logo: faviconLogo('mobikwik.com'),
      headquarters: 'Gurugram',
      stateName: 'Haryana',
      stateId: 'hr',
      stage: 'Growth / Public',
      website: 'https://www.mobikwik.com',
      shortDescription:
        'Digital wallet, payments, and consumer-credit platform serving India’s merchants and households.',
      founders: 'Bipin Preet Singh & Upasana Taku',
      popularityScore: 86,
    },
  ],
  Delhi: [
    {
      id: 'bharatpe',
      name: 'BharatPe',
      industry: 'FinTech',
      logo: faviconLogo('bharatpe.com'),
      headquarters: 'New Delhi',
      stateName: 'Delhi',
      stateId: 'dl',
      stage: 'Growth / Public',
      website: 'https://bharatpe.com',
      shortDescription:
        'Interoperable QR payments and merchant credit infrastructure serving offline shopkeepers across India.',
      founders: 'Ashneer Grover, Shashvat Nakrani & Bhavik Koladiya',
      popularityScore: 92,
    },
    {
      id: 'shiprocket',
      name: 'Shiprocket',
      industry: 'SaaS',
      logo: faviconLogo('shiprocket.in'),
      headquarters: 'New Delhi',
      stateName: 'Delhi',
      stateId: 'dl',
      stage: 'Growth / Public',
      website: 'https://www.shiprocket.in',
      shortDescription:
        'AI-enabled shipping aggregation, fulfillment, and checkout software for D2C merchants.',
      founders: 'Saahil Goel, Gautam Kapoor & Vishesh Khurana',
      popularityScore: 90,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'snapdeal-showcase',
      name: 'Snapdeal',
      industry: 'E-commerce',
      logo: faviconLogo('snapdeal.com'),
      headquarters: 'New Delhi',
      stateName: 'Delhi',
      stateId: 'dl',
      stage: 'Growth / Public',
      website: 'https://www.snapdeal.com',
      shortDescription:
        'Value-focused online marketplace connecting India’s small businesses and national buyers.',
      founders: 'Kunal Bahl & Rohit Bansal',
      popularityScore: 85,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'mapmyindia-showcase',
      name: 'MapmyIndia',
      industry: 'DeepTech',
      logo: faviconLogo('mapmyindia.com'),
      headquarters: 'New Delhi',
      stateName: 'Delhi',
      stateId: 'dl',
      stage: 'Growth / Public',
      website: 'https://www.mapmyindia.com',
      shortDescription:
        'Indian digital mapping, geospatial, and location-intelligence platform powering connected mobility.',
      founders: 'Rakesh Verma',
      popularityScore: 83,
    },
  ],
  'Uttar Pradesh': [
    {
      id: 'paytm',
      name: 'Paytm',
      industry: 'FinTech',
      logo: faviconLogo('paytm.com'),
      headquarters: 'Noida',
      stateName: 'Uttar Pradesh',
      stateId: 'up',
      stage: 'Growth / Public',
      website: 'https://paytm.com',
      shortDescription:
        'Digital payments, Soundbox merchant acceptance, and financial distribution platform based in Noida.',
      founders: 'Vijay Shekhar Sharma',
      popularityScore: 94,
    },
    {
      id: 'physicswallah',
      name: 'PhysicsWallah',
      industry: 'EdTech',
      logo: faviconLogo('pw.live'),
      headquarters: 'Noida',
      stateName: 'Uttar Pradesh',
      stateId: 'up',
      stage: 'Growth / Public',
      website: 'https://www.pw.live',
      shortDescription:
        'Accessible test-preparation and hybrid skilling platform serving students across India from Noida.',
      founders: 'Alakh Pandey & Prateek Maheshwari',
      popularityScore: 93,
    },
    {
      id: 'indiamart',
      name: 'IndiaMART',
      industry: 'E-commerce',
      logo: faviconLogo('indiamart.com'),
      headquarters: 'Noida',
      stateName: 'Uttar Pradesh',
      stateId: 'up',
      stage: 'Growth / Public',
      website: 'https://www.indiamart.com',
      shortDescription:
        'India’s largest online B2B marketplace connecting manufacturers, wholesalers, and SME buyers.',
      founders: 'Dinesh Agarwal & Brijesh Agrawal',
      popularityScore: 89,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'shopclues-showcase',
      name: 'ShopClues',
      industry: 'E-commerce',
      logo: faviconLogo('shopclues.com'),
      headquarters: 'Noida',
      stateName: 'Uttar Pradesh',
      stateId: 'up',
      stage: 'Growth / Public',
      website: 'https://www.shopclues.com',
      shortDescription:
        'Online marketplace connecting value-conscious shoppers with small and mid-sized sellers.',
      founders: 'Sanjay Sethi, Radhika Aggarwal & Sandeep Komaravelly',
      popularityScore: 82,
    },
  ],
  'Tamil Nadu': [
    {
      id: 'zoho',
      name: 'Zoho',
      industry: 'SaaS',
      logo: faviconLogo('zoho.com'),
      headquarters: 'Chennai',
      stateName: 'Tamil Nadu',
      stateId: 'tn',
      stage: 'Growth / Public',
      website: 'https://www.zoho.com',
      shortDescription:
        'Global suite of cloud CRM, finance, workplace, and developer software built from Chennai.',
      founders: 'Sridhar Vembu & Tony Thomas',
      popularityScore: 97,
    },
    {
      id: 'agnikul-cosmos',
      name: 'Agnikul Cosmos',
      industry: 'DeepTech',
      logo: faviconLogo('agnikul.in'),
      headquarters: 'Chennai',
      stateName: 'Tamil Nadu',
      stateId: 'tn',
      stage: 'Series A',
      website: 'https://agnikul.in',
      shortDescription:
        'Space-tech company building 3D-printed semi-cryogenic orbital rockets incubated at IIT Madras.',
      founders: 'Srinath Ravichandran & Moin SPM',
      popularityScore: 92,
    },
    {
      id: 'kissflow',
      name: 'Kissflow',
      industry: 'SaaS',
      logo: faviconLogo('kissflow.com'),
      headquarters: 'Chennai',
      stateName: 'Tamil Nadu',
      stateId: 'tn',
      stage: 'Growth / Public',
      website: 'https://kissflow.com',
      shortDescription:
        'Low-code and no-code enterprise workflow automation platform headquartered in Chennai.',
      founders: 'Suresh Sambandam',
      popularityScore: 87,
    },
    {
      ...ILLUSTRATIVE_SHOWCASE,
      id: 'freshworks-showcase',
      name: 'Freshworks',
      industry: 'SaaS',
      logo: faviconLogo('freshworks.com'),
      headquarters: 'Chennai',
      stateName: 'Tamil Nadu',
      stateId: 'tn',
      stage: 'Growth / Public',
      website: 'https://www.freshworks.com',
      shortDescription:
        'Global customer-experience and IT service-management software suite built from Chennai.',
      founders: 'Girish Mathrubootham & Shan Krishnasamy',
      popularityScore: 90,
    },
  ],
  Gujarat: [
    {
      id: 'lendingkart',
      name: 'Lendingkart',
      industry: 'FinTech',
      logo: faviconLogo('lendingkart.com'),
      headquarters: 'Ahmedabad',
      stateName: 'Gujarat',
      stateId: 'gj',
      stage: 'Growth / Public',
      website: 'https://www.lendingkart.com',
      shortDescription:
        'Digital MSME lending and credit-underwriting platform headquartered in Ahmedabad.',
      founders: 'Harshvardhan Lunia & Mukul Sachan',
      popularityScore: 89,
    },
    {
      id: 'matter-motor',
      name: 'Matter Motor',
      industry: 'CleanTech',
      logo: faviconLogo('matter.in'),
      headquarters: 'Ahmedabad',
      stateName: 'Gujarat',
      stateId: 'gj',
      stage: 'Series A',
      website: 'https://www.matter.in',
      shortDescription:
        'Electric mobility and power-electronics company engineering geared electric motorcycles in Ahmedabad.',
      founders: 'Mohal Lalbhai, Kumar Prasad Telikepalli, Saran Babu & Arun Pratap Singh',
      popularityScore: 87,
    },
  ],
  Rajasthan: [
    {
      id: 'cardekho',
      name: 'CarDekho',
      industry: 'E-commerce',
      logo: faviconLogo('cardekho.com'),
      headquarters: 'Jaipur',
      stateName: 'Rajasthan',
      stateId: 'rj',
      stage: 'Growth / Public',
      website: 'https://www.cardekho.com',
      shortDescription:
        'Automotive discovery, financing, and insurance technology group headquartered in Jaipur.',
      founders: 'Amit Jain & Anurag Jain',
      popularityScore: 91,
    },
  ],
  Kerala: [
    {
      id: 'genrobotics',
      name: 'Genrobotics',
      industry: 'DeepTech',
      logo: faviconLogo('genrobotics.org'),
      headquarters: 'Thiruvananthapuram',
      stateName: 'Kerala',
      stateId: 'kl',
      stage: 'Seed',
      website: 'https://www.genrobotics.org',
      shortDescription:
        'Robotics engineering company creating Bandicoot robotic systems to eliminate manual scavenging.',
      founders: 'Vimal Govind MK, Arun George, Nikhil NP & Rashid Bin Abdulla Khan',
      popularityScore: 88,
    },
    {
      id: 'entri',
      name: 'Entri',
      industry: 'EdTech',
      logo: faviconLogo('entri.app'),
      headquarters: 'Kochi',
      stateName: 'Kerala',
      stateId: 'kl',
      stage: 'Series A',
      website: 'https://entri.app',
      shortDescription:
        'Vernacular skilling and job-readiness learning platform headquartered in Kochi.',
      founders: 'Mohammed Hisamuddin & Rahul Ramesh',
      popularityScore: 85,
    },
  ],
  'West Bengal': [
    {
      id: 'wow-momo',
      name: 'Wow! Momo',
      industry: 'E-commerce',
      logo: faviconLogo('wowmomo.com'),
      headquarters: 'Kolkata',
      stateName: 'West Bengal',
      stateId: 'wb',
      stage: 'Growth / Public',
      website: 'https://www.wowmomo.com',
      shortDescription:
        'Homegrown quick-service food and FMCG brand scaled across India from Kolkata.',
      founders: 'Sagar Daryani & Binod Homagai',
      popularityScore: 90,
    },
    {
      id: 'mihup',
      name: 'Mihup',
      industry: 'AI',
      logo: faviconLogo('mihup.com'),
      headquarters: 'Kolkata',
      stateName: 'West Bengal',
      stateId: 'wb',
      stage: 'Series A',
      website: 'https://mihup.com',
      shortDescription:
        'Conversational voice AI and multilingual speech-analytics platform built in Kolkata.',
      founders: 'Tapan Barman & Biplab Chakraborty',
      popularityScore: 85,
    },
  ],
};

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
      'India’s largest FinTech, SaaS, e-commerce, and deep-engineering hub anchored in Bengaluru.',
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
      'Eastern India’s flagship consumer brand and conversational AI hub in Kolkata.',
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

/**
 * Flattened startup array normalized for directory cards, search, and modals.
 */
export const VERIFIED_STARTUPS = Object.values(STARTUP_DATABASE_BY_STATE)
  .flat()
  .map((item, idx) => ({
    ...item,
    category: item.industry,
    city: item.headquarters,
    location: `${item.headquarters}, ${item.stateName}`,
    monogram: item.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase(),
    accent: STATE_HUB_METADATA[item.stateId]?.accent || '#281058',
    fundingAsk: item.stage,
    featuredRank: idx + 1,
    problem: `Addressing large-scale market inefficiencies from its ${item.headquarters}, ${item.stateName} headquarters.`,
    solution: item.shortDescription,
    highlights: [
      `Headquartered in ${item.headquarters}, ${item.stateName}`,
      `Primary Sector: ${item.industry} · Stage: ${item.stage}`,
      `Official Website: ${item.website.replace(/^https?:\/\//, '')}`,
    ],
  }));

export const SAMPLE_STARTUPS = VERIFIED_STARTUPS;
