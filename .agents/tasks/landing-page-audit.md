# STUDLYF Landing Page — Read-Only Forensic Audit Report

**Workspace:** `c:\Users\yenug\Downloads\StudLyf-main`  
**Investigation type:** Read-only frontend audit  
**Scope:** Landing page (`/`) and all files it imports  

---

## 1. LANDING PAGE SECTION ORDER (TOP → BOTTOM)

The landing page is defined in `src/App.jsx` (the `/` route). Sections render in this order:

| # | Section / Component | Section ID |
|---|---|---|
| 1 | **Hero** — Interactive India Map + Editorial Headline | `#top` |
| 2 | **Navbar** (floating bottom pill, appears after Hero) | — |
| 3 | **StartupJourney** — 7-stage interactive journey | — |
| 4 | **EditorialBanner** — Full-width editorial image | — |
| 5 | **EcosystemVideoSection** — Video + animated counters | — |
| 6 | **EcosystemSection** — "Everything Around Your Startup" | `#ecosystem` |
| 7 | **EcosystemAudienceSection** — For Investors / Founders / Mentors tabs | `#investors` / `#founders` |
| 8 | **OpportunitiesNetwork** — Grants, Investors, Mentors, Experts tabs | `#opportunities` |
| 9 | **ReelsSection** — 9:16 Reels cylindrical carousel | `#reels` |
| 10 | **StartupNewsSection** — Editorial news hub | — |
| 11 | **AboutSection** — About STUDLYF | `#about` |
| 12 | **Footer** — Interactive drawing board + social + navigation | — |

---

## 2. HERO SECTION

**File:** `src/components/Hero.jsx`

### Headline
Main h1 (Instrument Serif, `clamp(3rem,5.8vw,5.75rem)`):
```
Building a Startup is hard.
```
("hard." is italic and cobalt accent color `#3B49DF`)  
Words animate in one-by-one with upward slide (`y: 110% → 0%`, staggered ~65ms per word, `EASE_OUT_EXPO [0.22,1,0.36,1]`).

### Supporting Headline
```
Finding the right opportunities shouldn't be.
```
Instrument Serif, `clamp(1.5rem,2.1vw,2rem)`. Left-side cobalt vertical bar (`2.5px`, scales in from top). Slides in from x:14 with opacity fade.

### Body Text
```
STUDLYF connects Indian founders, angel and institutional investors, and official grant
programmes through evidence-backed profiles and permission-controlled fundraising workflows.
```
Inter Tight, 16–17px, `text-[var(--text-muted)]` (#4E5258).

### Eyebrow Label
```
● INDIA STARTUP NETWORK
```
Rounded pill, monospace, 11px, tracking `0.18em`, uppercase. Cobalt dot bullet. Slides in from y:12.

### Top Bar
- **Left:** `StudlyfLogo` component (PNG logo file: `src/assets/studylf-logo.png`)
- **Right (unauthenticated):** "Login" (secondary button) + "Join STUDLYF" (primary button)
- **Right (authenticated):** "Open Workspace" (primary button)
- Positioned `absolute top-6` with `z-30`; fades in with 0.45s delay 0.02s

### Layout
- Split-screen: **54% left** = InteractiveIndiaMap, **46% right** = Typography
- Mobile: typography stacked above map; desktop: side by side
- Background: `#F4F4F0` (Stone Alabaster)
- Dashed architectural outer frame lines visible on desktop (`border-dashed`, `--border`)
- Two SVG orbital rings (dashed circle r=180, solid circle r=235) behind the map, 70% opacity

### Interactive India Map (Left Panel)
See Section 3 for full detail.

### Map Background Decorations
- Extruded 3D depth silhouette (all state paths offset `translate(3.5, 5.5)`, `#DCDCD4`, opacity 0.48)
- Ashoka Chakra watermark: 24-spoke wheel centered at SVG (222, 405), opacity 0.035
- Cobalt dashed corridor arcs between state hubs, animated with pulse traversal
- Hub hub markers with ping animation circles (CSS `animate-ping`, 3.2s)

### Transitions / Animations
- Framer Motion `useReducedMotion` respected throughout
- Entry: opacity + y slide for eyebrow, word-by-word h1 lift, cobalt bar scale, body paragraph fade
- Map container: `opacity: 0, scale: 0.96 → opacity: 1, scale: 1` over 0.65s, delay 0.08s
- ScrollDownHint appears after 3s delay while near page top (`src/components/ScrollDownHint.jsx`): floating "Scroll ↓" pill with bouncing arrow (magenta `#D83290`)

### Responsive Behavior
- `lg:grid-cols-[54fr_46fr]` split on desktop; single column stacked on mobile
- Map order: `order-2 lg:order-1` (renders below text on mobile, left on desktop)
- Text order: `order-1 lg:order-2`
- Min height: `min-h-[100svh]`

---

## 3. STARTUP MAP — COMPLETE DATASET

### Map Component
**File:** `src/components/InteractiveIndiaMap.jsx`  
**Map Library:** `@svg-maps/india` v2.0.0 (36 state/UT SVG paths, `indiaMap.locations`)  
**Animation library:** Framer Motion v12  
**Icons:** Lucide React  

### SVG Viewport
```
viewBox: "-18 -14 648 724"
```

### Coordinate Projection
**File:** `src/data/ecosystemData.js`, function `projectIndiaCoords(lat, lon)`  
Maps geographic WGS84 coordinates onto the @svg-maps/india 611.86×667.77 coordinate space using a Mercator projection:
- `lonMin=68.18`, `lonMax=97.41`, `latMin=8.07`, `latMax=37.09`

---

### COMPLETE STARTUP DATASET

**File:** `src/data/ecosystemData.js`  
**Export name:** `STARTUP_DATABASE_BY_STATE` (grouped by state) + `VERIFIED_STARTUPS` (flat array) + `SAMPLE_STARTUPS` (alias for VERIFIED_STARTUPS)  
**Total startups:** **28 startups across 11 states**

Logo source: `https://www.google.com/s2/favicons?domain=<domain>&sz=128` (Google S2 favicon service at 128px)

---

#### Karnataka (5 startups) — Hub: Bengaluru (lat: 12.9716, lon: 77.5946) — Accent: `#281058`

| Field | Razorpay | Zerodha | Flipkart | Swiggy | Ather Energy |
|---|---|---|---|---|---|
| **id** | razorpay | zerodha | flipkart | swiggy | ather-energy |
| **industry** | FinTech | FinTech | E-commerce | E-commerce | CleanTech |
| **logo** | `faviconLogo('razorpay.com')` | `faviconLogo('zerodha.com')` | `faviconLogo('flipkart.com')` | `faviconLogo('swiggy.com')` | `faviconLogo('atherenergy.com')` |
| **headquarters** | Bengaluru | Bengaluru | Bengaluru | Bengaluru | Bengaluru |
| **stage** | Growth / Public | Growth / Public | Growth / Public | Growth / Public | Growth / Public |
| **website** | razorpay.com | zerodha.com | flipkart.com | swiggy.com | atherenergy.com |
| **founders** | Harshil Mathur & Shashank Kumar | Nithin Kamath & Nikhil Kamath | Sachin Bansal & Binny Bansal | Sriharsha Majety, Nandan Reddy & Rahul Jaimini | Tarun Mehta & Swapnil Jain |
| **popularityScore** | 98 | 97 | 96 | 93 | 90 |
| **shortDescription** | Full-stack payments, business banking, and payroll infrastructure powering digital commerce across India. | Technology-driven retail stockbroking and capital-markets investment platform built in Bengaluru. | Leading pan-India digital commerce marketplace connecting millions of consumers and MSME sellers. | On-demand food delivery and quick-commerce urban convenience platform. | Electric two-wheeler engineering and fast-charging energy grid network designed in India. |

---

#### Telangana (3 startups) — Hub: Hyderabad (lat: 17.385, lon: 78.4867) — Accent: `#138808`

| Field | Darwinbox | Skyroot Aerospace | Dhruva Space |
|---|---|---|---|
| **id** | darwinbox | skyroot-aerospace | dhruva-space |
| **industry** | SaaS | DeepTech | DeepTech |
| **logo** | `faviconLogo('darwinbox.com')` | `faviconLogo('skyroot.in')` | `faviconLogo('dhruvaspace.com')` |
| **headquarters** | Hyderabad | Hyderabad | Hyderabad |
| **stage** | Growth / Public | Series A | Series A |
| **website** | darwinbox.com | skyroot.in | dhruvaspace.com |
| **founders** | Chaitanya Peddi, Jayant Paleti & Rohit Chennamaneni | Pawan Kumar Chandana & Naga Bharath Daka | Sanjay Nekkanti, Chaitanya Dora Surapureddy, Abhay Egoor & Krishna Teja Penamakuru |
| **popularityScore** | 94 | 93 | 88 |
| **shortDescription** | Enterprise human-capital management cloud platform serving global workforces from Hyderabad. | Private aerospace manufacturer building Vikram small-satellite launch vehicles in Hyderabad. | Full-stack space engineering company delivering satellite platforms, orbital deployers, and ground stations. |

---

#### Maharashtra (4 startups) — Hub: Mumbai (lat: 19.076, lon: 72.8777) — Accent: `#138808`

| Field | Nykaa | BrowserStack | Dream11 | FirstCry |
|---|---|---|---|---|
| **id** | nykaa | browserstack | dream11 | firstcry |
| **industry** | E-commerce | SaaS | E-commerce | E-commerce |
| **logo** | `faviconLogo('nykaa.com')` | `faviconLogo('browserstack.com')` | `faviconLogo('dream11.com')` | `faviconLogo('firstcry.com')` |
| **headquarters** | Mumbai | Mumbai | Mumbai | Pune |
| **stage** | Growth / Public | Growth / Public | Growth / Public | Growth / Public |
| **website** | nykaa.com | browserstack.com | dream11.com | firstcry.com |
| **founders** | Falguni Nayar | Ritesh Arora & Nakul Aggarwal | Harsh Jain & Bhavit Sheth | Supam Maheshwari & Amitava Saha |
| **popularityScore** | 95 | 94 | 91 | 89 |
| **shortDescription** | Omnichannel beauty, wellness, and fashion retail platform headquartered in Mumbai. | Cloud web and mobile testing platform trusted by software engineering teams worldwide. | Sports technology and digital fan-engagement platform operating at massive concurrent scale. | Omnichannel baby, maternity, and kids products platform headquartered in Pune. |

---

#### Haryana (5 startups) — Hub: Gurugram (lat: 28.4595, lon: 77.0266) — Accent: `#D83290`

| Field | Zomato | Urban Company | OfBusiness | Delhivery | Policybazaar |
|---|---|---|---|---|---|
| **id** | zomato | urban-company | ofbusiness | delhivery | policybazaar |
| **industry** | E-commerce | E-commerce | FinTech | SaaS | FinTech |
| **logo** | zomato.com | urbancompany.com | ofbusiness.in | delhivery.com | policybazaar.com |
| **headquarters** | Gurugram | Gurugram | Gurugram | Gurugram | Gurugram |
| **stage** | Growth / Public | Growth / Public | Growth / Public | Growth / Public | Growth / Public |
| **founders** | Deepinder Goyal & Pankaj Chaddah | Abhiraj Singh Bhal, Varun Khaitan & Raghav Chandra | Asish Mohapatra, Ruchi Kalra, Bhavik Gupta, Chandranshu Sinha & Nitin Jain | Sahil Barua, Mohit Tandon, Bhavesh Manglani, Suraj Saharan & Kapil Bharati | Yashish Dahiya, Alok Bansal & Avaneesh Nirjar |
| **popularityScore** | 96 | 94 | 93 | 92 | 90 |
| **shortDescription** | Food delivery, dining discovery, and quick-commerce logistics platform headquartered in Gurugram. | App-based home services marketplace connecting trained professionals with urban households. | B2B raw-material procurement and cash-flow financing platform serving manufacturing SMEs. | Integrated express parcel, freight, and supply-chain logistics technology platform. | Digital insurance marketplace simplifying health, life, and motor protection across India. |

---

#### Delhi (2 startups) — Hub: New Delhi (lat: 28.6139, lon: 77.209) — Accent: `#281058`

| Field | BharatPe | Shiprocket |
|---|---|---|
| **id** | bharatpe | shiprocket |
| **industry** | FinTech | SaaS |
| **logo** | `faviconLogo('bharatpe.com')` | `faviconLogo('shiprocket.in')` |
| **headquarters** | New Delhi | New Delhi |
| **stage** | Growth / Public | Growth / Public |
| **founders** | Ashneer Grover, Shashvat Nakrani & Bhavik Koladiya | Saahil Goel, Gautam Kapoor & Vishesh Khurana |
| **popularityScore** | 92 | 90 |
| **shortDescription** | Interoperable QR payments and merchant credit infrastructure serving offline shopkeepers across India. | AI-enabled shipping aggregation, fulfillment, and checkout software for D2C merchants. |

---

#### Uttar Pradesh (3 startups) — Hub: Noida (lat: 28.5355, lon: 77.391) — Accent: `#138808`

| Field | Paytm | PhysicsWallah | IndiaMART |
|---|---|---|---|
| **id** | paytm | physicswallah | indiamart |
| **industry** | FinTech | EdTech | E-commerce |
| **logo** | `faviconLogo('paytm.com')` | `faviconLogo('pw.live')` | `faviconLogo('indiamart.com')` |
| **headquarters** | Noida | Noida | Noida |
| **stage** | Growth / Public | Growth / Public | Growth / Public |
| **founders** | Vijay Shekhar Sharma | Alakh Pandey & Prateek Maheshwari | Dinesh Agarwal & Brijesh Agrawal |
| **popularityScore** | 94 | 93 | 89 |
| **shortDescription** | Digital payments, Soundbox merchant acceptance, and financial distribution platform based in Noida. | Accessible test-preparation and hybrid skilling platform serving students across India from Noida. | India's largest online B2B marketplace connecting manufacturers, wholesalers, and SME buyers. |

---

#### Tamil Nadu (3 startups) — Hub: Chennai (lat: 13.0827, lon: 80.2707) — Accent: `#138808`

| Field | Zoho | Agnikul Cosmos | Kissflow |
|---|---|---|---|
| **id** | zoho | agnikul-cosmos | kissflow |
| **industry** | SaaS | DeepTech | SaaS |
| **logo** | `faviconLogo('zoho.com')` | `faviconLogo('agnikul.in')` | `faviconLogo('kissflow.com')` |
| **headquarters** | Chennai | Chennai | Chennai |
| **stage** | Growth / Public | Series A | Growth / Public |
| **founders** | Sridhar Vembu & Tony Thomas | Srinath Ravichandran & Moin SPM | Suresh Sambandam |
| **popularityScore** | 97 | 92 | 87 |
| **shortDescription** | Global suite of cloud CRM, finance, workplace, and developer software built from Chennai. | Space-tech company building 3D-printed semi-cryogenic orbital rockets incubated at IIT Madras. | Low-code and no-code enterprise workflow automation platform headquartered in Chennai. |

---

#### Gujarat (2 startups) — Hub: Ahmedabad (lat: 23.0225, lon: 72.5714) — Accent: `#138808`

| Field | Lendingkart | Matter Motor |
|---|---|---|
| **id** | lendingkart | matter-motor |
| **industry** | FinTech | CleanTech |
| **logo** | `faviconLogo('lendingkart.com')` | `faviconLogo('matter.in')` |
| **headquarters** | Ahmedabad | Ahmedabad |
| **stage** | Growth / Public | Series A |
| **founders** | Harshvardhan Lunia & Mukul Sachan | Mohal Lalbhai, Kumar Prasad Telikepalli, Saran Babu & Arun Pratap Singh |
| **popularityScore** | 89 | 87 |
| **shortDescription** | Digital MSME lending and credit-underwriting platform headquartered in Ahmedabad. | Electric mobility and power-electronics company engineering geared electric motorcycles in Ahmedabad. |

---

#### Rajasthan (1 startup) — Hub: Jaipur (lat: 26.9124, lon: 75.7873) — Accent: `#D83290`

| Field | CarDekho |
|---|---|
| **id** | cardekho |
| **industry** | E-commerce |
| **logo** | `faviconLogo('cardekho.com')` |
| **headquarters** | Jaipur |
| **stage** | Growth / Public |
| **founders** | Amit Jain & Anurag Jain |
| **popularityScore** | 91 |
| **shortDescription** | Automotive discovery, financing, and insurance technology group headquartered in Jaipur. |

---

#### Kerala (2 startups) — Hub: Thiruvananthapuram (lat: 9.9312, lon: 76.2673) — Accent: `#281058`

| Field | Genrobotics | Entri |
|---|---|---|
| **id** | genrobotics | entri |
| **industry** | DeepTech | EdTech |
| **logo** | `faviconLogo('genrobotics.org')` | `faviconLogo('entri.app')` |
| **headquarters** | Thiruvananthapuram | Kochi |
| **stage** | Seed | Series A |
| **founders** | Vimal Govind MK, Arun George, Nikhil NP & Rashid Bin Abdulla Khan | Mohammed Hisamuddin & Rahul Ramesh |
| **popularityScore** | 88 | 85 |
| **shortDescription** | Robotics engineering company creating Bandicoot robotic systems to eliminate manual scavenging. | Vernacular skilling and job-readiness learning platform headquartered in Kochi. |

---

#### West Bengal (2 startups) — Hub: Kolkata (lat: 22.5726, lon: 88.3639) — Accent: `#E87048`

| Field | Wow! Momo | Mihup |
|---|---|---|
| **id** | wow-momo | mihup |
| **industry** | E-commerce | AI |
| **logo** | `faviconLogo('wowmomo.com')` | `faviconLogo('mihup.com')` |
| **headquarters** | Kolkata | Kolkata |
| **stage** | Growth / Public | Series A |
| **founders** | Sagar Daryani & Binod Homagai | Tapan Barman & Biplab Chakraborty |
| **popularityScore** | 90 | 85 |
| **shortDescription** | Homegrown quick-service food and FMCG brand scaled across India from Kolkata. | Conversational voice AI and multilingual speech-analytics platform built in Kolkata. |

---

### STATE HUB CORRIDORS (13 connecting arcs)

Defined in `src/data/ecosystemData.js` as `HUB_CORRIDORS`:
```
dl ↔ rj, dl ↔ wb, dl ↔ tg, rj ↔ gj, gj ↔ mh,
mh ↔ ka, mh ↔ tg, tg ↔ ka, tg ↔ tn, ka ↔ tn,
ka ↔ kl, wb ↔ tg, wb ↔ tn
```
Rendered as animated Bézier arcs: static dashed base + traveling pulse dot.

### Map Interactions

**Hover (desktop pointer only):**
- State path color shifts to highlight (purple-tinted fill + colored stroke)
- Floating card appears next to state showing:
  - State name + startup count pill
  - Up to 3 top startups: logo, name, industry, city, stage, website link
  - "View All Startups" button → opens side panel
- Card positioned automatically to avoid viewport overflow
- 130ms debounce on close

**Click / Tap:**
- Opens **side panel** (desktop: right drawer, mobile: bottom sheet)
- Side panel contains:
  - State name + count + overview text
  - Search input ("Search startups in [State]...")
  - Stage filter dropdown (All Stages, Pre-Seed, Seed, Series A, Growth / Public)
  - Sort dropdown (Popularity, Stage, Name A–Z)
  - Category filter pills (All + AI, FinTech, SaaS, HealthTech, EdTech, DeepTech, CleanTech, E-commerce)
  - Full list of `StartupCard` components for that state
  - "Register a Startup" button if no startups
- Escape key closes panel

**Autoplay Discovery Sequence:**
- Component: `useStartupDiscoverySequence` hook (`src/hooks/useStartupDiscoverySequence.js`)
- Timing: `markerHold: 550ms → cardHold: 4300ms → fadeHold: 600ms → gapHold: 450ms`
- Pauses when user hovers/clicks, resumes 2200ms after user goes idle
- Builds geographically interleaved sequence, sorted by popularityScore within states
- Shows animated orange pulse ring + orange state tint + compact card
- Desktop card: `lg:w-[276px]`, positioned near the active marker
- Mobile card: docked below map, `max-w-[320px]`, inside a `min-h-[96px]` container

### Map Markers (per active hub)
- Outer ping circle: `r=10`, `#3B49DF`, opacity 0.16, CSS `animate-ping` 3.2s
- Leader line from hub to label: 1.1px cobalt stroke
- Hub dot: `r=5.5` (unhovered) or `r=7.5` (hovered), white fill, `#3B49DF` stroke 1.9–2.2px
- Inner dot: `r=2.3–3`, fill `#3B49DF`
- State label: `font-sans 13.5px font-semibold`, white stroke paint-order, cobalt fill
- Auto-discovery marker (active): orange `#E87048` color scheme, pulse ring scale 0.9→2.9

### Filters Available in Side Panel
- Text search (name, industry, city, description)
- Funding stage: All Stages / Pre-Seed / Seed / Series A / Growth / Public
- Sort: Popularity / Stage / Name A–Z
- Category pills: All / AI / FinTech / SaaS / HealthTech / EdTech / DeepTech / CleanTech / E-commerce

---

## 4. OTHER FRONTEND DEMO CONTENT

### 4a. EcosystemAudienceSection ("Funding & Ecosystem Hub")
**File:** `src/components/EcosystemAudienceSection.jsx`  
**Data file:** `src/data/ecosystemAudienceData.js`  
**Data source:** Fully hardcoded in data file

**Three audience tabs:** FOR INVESTORS | FOR FOUNDERS | FOR MENTORS  
Animated tab selection with spring-animated pill (`framer-motion layoutId`), slide transition between panels.

**FOR FOUNDERS tab** shows:
- 4 Funding Programme cards (from `FUNDING_PROGRAMMES_FOR_FOUNDERS`):
  1. **Startup India Seed Fund Scheme (SISFS)** — DPIIT, Ministry of Commerce & Industry — Up to ₹20L & ₹50L — "Check Official Portal" — seedfund.startupindia.gov.in
  2. **IIT Madras Incubation Cell** — IIT Madras DeepTech Incubation Program — Up to ₹50L seed & R&D lab — "Quarterly Screening" — incubation.iitm.ac.in
  3. **T-Hub Lab32 & Acceleration** — T-Hub Hyderabad — Investor & enterprise connect — "Rolling Review" — t-hub.co
  4. **NSRCEL Launchpad & Women Startup Programme** — IIM Bangalore — Cohort incubation + grant — "Cohort Intake" — nsrcel.org
- **Golden Startup Fund** card (proposed STUDLYF programme) with 6 pillars:
  1. Pre-seed, seed & early-stage funding pathways
  2. Government grants & institutional funding
  3. Startup discovery & sector benchmarking
  4. Fundraising preparation
  5. Investor discovery
  6. Pitch deck preparation

**FOR INVESTORS tab** shows 6 feature cards:
1. Startup Discovery & Profiles
2. Industry & Sector Filters (AI, FinTech, SaaS, HealthTech, DeepTech, CleanTech, EdTech, E-commerce)
3. Funding Stage Information
4. Investment Opportunities & Pitch Decks
5. Startup Ecosystem Benchmarks (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Chennai)
6. Founder Connections & Investor Networking

**FOR MENTORS tab** shows 6 feature cards:
1. Mentor Profiles
2. Expertise & Industry Categories (product, engineering, GTM, legal, finance, compliance, fundraising)
3. Mentorship Requests
4. Founder Connections
5. Startup Advisory Opportunities
6. Mentorship Programmes, Events & Networking

---

### 4b. OpportunitiesNetwork Section
**File:** `src/components/OpportunitiesNetwork.jsx`  
**Data files:** `src/data/opportunitiesCatalog.js`, `src/data/pagesData.js`

**4 tabs:** Grants | Investors | Mentors | Experts

**Data source for Grants:** Backend API (`api.getOpportunities()`) + fallback to `INDIAN_GRANT_SCHEMES` from `pagesData.js`:
1. **Startup India Seed Fund Scheme (SISFS)** — DPIIT — seedfund.startupindia.gov.in — Closed May 2026
2. **NIDHI-PRAYAS** — DST — nidhi.dst.gov.in
3. **BIRAC BIG** — DBT — birac.nic.in
4. **Atal Innovation Mission (AIM)** — NITI Aayog — aim.gov.in
5. **MeitY Startup Hub (MSH) & TIDE 2.0** — MeitY — msh.meity.gov.in
6. **State Startup Policy Incentives** — Karnataka, Telangana, Maharashtra, TN, AP — startupindia.gov.in

**Data source for Investors:** Backend API + fallback to `SAMPLE_INVESTORS` from `pagesData.js`:
1. **Meera Nair** — Deccan Seed Collective — Angel — AI/FinTech/SaaS/DeepTech — ₹50L–₹2Cr — Bengaluru — Pre-Seed/Seed — `isVerified: true`
2. **Vikramaditya Rao** — Sahyadri Frontier Ventures — VC — DeepTech/CleanTech/AI — ₹2Cr–₹10Cr — Mumbai — Seed/Series A — `isSample: true`
3. **Ananya Deshmukh** — Indus Corporate Innovation Arm — Corporate Investor — FinTech/HealthTech/SaaS — ₹10Cr+ — Hyderabad — Series A/B — `isSample: true`
4. **Raghavendra Iyer** — Cauvery Family Office — Family Office — E-commerce/CleanTech/EdTech — ₹2Cr–₹10Cr — Chennai — Seed/Series A — `isSample: true`
5. **Karan Malhotra** — Yamuna Operator Angels — Angel — AI/SaaS/EdTech — ₹10L–₹50L — Delhi NCR — Pre-Seed — `isSample: true`

**Accelerators (hardcoded in `opportunitiesCatalog.js`):**
1. NSRCEL Venture Incubation — IIM Bangalore — Pre-Seed — All Sectors
2. T-Hub Lab32 Scale — T-Hub Hyderabad — Seed — SaaS
3. IIT Madras DeepTech Incubation — IITM — Pre-Seed — DeepTech — Up to ₹50L
4. Peak XV Surge Early-Stage Cohort — Seed — AI — $1M–$2M
5. Accel Atoms Pre-Seed Program — Pre-Seed — AI — Up to $500K
6. IIMA Ventures Climate & FinTech Track — CIIE.CO — Pre-Seed — CleanTech — ₹25L–₹1Cr

**Programs (hardcoded in `opportunitiesCatalog.js`):**
1. Google for Startups Accelerator India — Seed — AI — Equity-Free
2. Microsoft for Startups Founders Hub — Pre-Seed — SaaS — Up to $150K Azure Credits
3. AWS Activate Portfolio & Founders — Pre-Seed — All Sectors — $1K–$100K
4. NVIDIA Inception — Seed — DeepTech — GPU Credits
5. Atal Innovation Mission AIC Network — NITI Aayog — Pre-Seed — All Sectors
6. IIMA Ventures (duplicate path from accelerators)

---

### 4c. StartupJourney Section
**File:** `src/components/StartupJourney.jsx`  
**Data file:** `src/data/startupJourneyData.js`  
**Data source:** Fully hardcoded

7 interactive stages (numbered tabs with progress bar):
1. **IDEA (01)** — Problem discovery & opportunity framing — Tools: Idea Validation Workspace, Problem Discovery Toolkit, Business Model Canvas
2. **VALIDATION (02)** — Demand testing & market intelligence — Tools: SWOT Analysis Workspace, Market Discovery Directory, Competitor Comparison
3. **TEAM (03)** — Co-founders, operators & mentors — Tools: Co-Founder Discovery, Team Builder, Mentor Directory
4. **PRODUCT (04)** — MVP execution & product architecture — Tools: MVP Planning Workspace, Product Roadmap, Prototype Planning
5. **CUSTOMERS (05)** — Early adoption & go-to-market — Tools: Customer Discovery, Marketing Planner, Growth Tracker
6. **FUNDING (06)** — Capital readiness & investor alignment — Tools: Investor Discovery, Pitch Deck Workspace, Funding Readiness Checklist
7. **GROWTH (07)** — Scale, partnerships & market expansion — Tools: Growth Strategy Planner, Partnership Discovery, Business Performance Tracker

Each stage has: code, title, tagline, description, 3 tools (name, description, badge, link), 2 resources.  
Active stage persists to `sessionStorage` as `studylf_startup_journey_stage`.  
Hash navigation supported: `#journey-stage-01` through `#journey-stage-07`.

---

### 4d. EcosystemSection ("Everything Around Your Startup")
**File:** `src/components/EcosystemSection.jsx`  
**Data source:** Fully hardcoded

Shows 4 node buttons in a visual network diagram (SVG connecting lines, dot-grid background):
- Founders (top-left), Investors & Capital (top-right)
- Talent & Mentors (bottom-left), Opportunities (bottom-right)

**Sector statistics (`STARTUPS_BY_SECTOR`):**
1. FinTech — 6 startups
2. E-commerce — 5 startups
3. SaaS — 3 startups
4. FoodTech — 2 startups
5. Consumer Technology — 1 startup
6. Mobility & EV — 1 startup

**Funding track statistics (`FUNDING_BY_TRACK`):**
1. Accelerator Funding — 2 programs
2. Government Grant — 1 program
3. Incubator Funding — 1 program
4. University Incubation — 1 program
5. Seed Funding — 1 program

---

### 4e. EcosystemVideoSection (Counters + Video)
**File:** `src/components/EcosystemVideoSection.jsx`  
**Data source:** Hardcoded in component (`DEFAULT_ECOSYSTEM_HIGHLIGHTS`)

**4 animated counters** (count up on scroll-into-view using Framer Motion `animate()`):
1. **10+** STARTUPS
2. **450+** INVESTORS
3. **1,000+** GOVT SCHEMES
4. **100+** MENTORS

Video: `public/media/studylf-ecosystem-intro.mp4` (file exists, placeholder; `DEFAULT_VIDEO_SRC = ''` means video is not wired by default)  
Video poster: `public/media/studylf-ecosystem-poster.svg`  
Mute toggle button (Volume2 / VolumeX icons)  
Fallback: when no video, renders placeholder frame

---

### 4f. ReelsSection (Instagram Reels Carousel)
**File:** `src/components/ReelsSection.jsx`  
**Data file:** `src/data/reelsData.js`  
**Data source:** Hardcoded (verified public Instagram reels from @studlyf.in)  
**Animation library:** GSAP + ScrollTrigger

**6 reels** in a 3D cylindrical carousel:

| id | Title | Founder | Tags | URL |
|---|---|---|---|---|
| DgfwNP9PgUw | Idea to First Traction: 0 to 5 Lakhs | @_saieshwar_ | Founders, Traction | instagram.com/studlyf.in/reel/DgfwNP9PgUw/ |
| Dgc3VsoIl-t | 100 Real Problem Statements | @_saieshwar_ | Builders, ProofOfWork | instagram.com/studlyf.in/reel/Dgc3VsoIl-t/ |
| DgXvSEWTK2e | Startup Execution Over Placement Hype | @_saieshwar_ | Startups, Internships | instagram.com/studlyf.in/reel/DgXvSEWTK2e/ |
| DgIYz3Zh7fv | Proof of Work in the AI Hiring Era | @_saieshwar_ | AI, Hiring | instagram.com/studlyf.in/reel/DgIYz3Zh7fv/ |
| DgDPPdIToSK | Commitment & Fellowship Execution | @_saieshwar_ | Fellowship, Builders | instagram.com/studlyf.in/reel/DgDPPdIToSK/ |
| De1xzjkzuED | ILLUMINATE \| INNOVENTRA Workshop | @ecell_cvrce | E-Cell, Campus | instagram.com/studlyf.in/reel/De1xzjkzuED/ |

Each reel has: `poster` (CDN Instagram image URL), `video: ''` (empty — no local video files).  
Opens in iframe modal on click (Instagram embed URL).

---

### 4g. StartupNewsSection (Editorial News Hub)
**File:** `src/components/StartupNewsSection.jsx`  
**Data file:** `src/data/startupNewsData.js`  
**Data source:** Fully hardcoded

**7 categories:** All Stories / Startup News / Funding & Investment / Founder Stories / Technology & AI / Startup Guides / Market Insights

**1 Featured Article:**
- "From Campus Ideas to Real-World Startups: The Next Generation of Indian Founders" — Founder Stories — Dec 2026 — 6 min read — StudLyf Editorial Desk

**7 Regular Articles:**
1. How to Turn a Startup Idea into Your First MVP — Startup Guides — Dec 2026
2. What Should Founders Prepare Before Approaching Investors? — Funding & Investment — Dec 2026
3. AI Is Changing How Early-Stage Startups Build Products — Technology & AI — Dec 2026
4. From Student Project to Startup: A Practical Roadmap — Founder Stories — Nov 2026
5. Understanding Startup Funding: Pre-Seed, Seed and Series A — Funding & Investment — Nov 2026
6. Why Customer Validation Matters More Than Just Having an Idea — Market Insights — Nov 2026
7. Navigating India's Public Incubator & Startup Recognition Frameworks — Startup News — Nov 2026 — Referenced from DPIIT/DST

All article images are Unsplash placeholder URLs.  
Shows 3 initially; "Load More" in steps of 3; search and category filter.

---

### 4h. AboutSection
**File:** `src/components/AboutSection.jsx`  
**Data source:** Hardcoded

Headline: **"Connecting India's Ideas With India's Investors."**  
3 value proposition cards:
1. **Clarity First** — coral bar `#E87048`
2. **Pan-India Reach** — dark bar
3. *(third card visible in full file)*

**4 ProofBadge variants** displayed inline:
- Self-declared / Document checked / Source connected / Auditor certified

**2 CTA buttons:** Join as Founder / Join as Investor

---

### 4i. EditorialBanner
**File:** `src/components/EditorialBanner.jsx`  
Unsplash image: `photo-1497366216548-37526070297c` (startup studio, 1600×700)  
Overlay color: `#380D16` at 72% opacity (deep burgundy)  
Eyebrow: "Built Across India's Innovation Hubs"  
Quote: "Where India's next-generation builders meet aligned capital."  
Scroll-triggered reveal (`whileInView`, once, 0.4 amount).

---

### 4j. Mentor Problem Cards (OpportunitiesNetwork data)
**File:** `src/data/opportunitiesCatalog.js` — `STARTUP_PROBLEM_CARDS`  
6 fictional startup mentorship request cards shown in the Mentors tab:

| Startup | City | Industry | Stage | Domain | Problem |
|---|---|---|---|---|---|
| KisanPulse AgriTech | Pune | CleanTech | Pre-Seed | Product/GTM | FPO pilot pricing & hardware-SaaS bundling |
| VaaniStack AI | Bengaluru | AI | Seed | AI Architecture | Indic voice-LLM latency <320ms on edge GPUs |
| ArogyaGrid Labs | Hyderabad | HealthTech | Pre-Seed | Fundraising | BIRAC BIG & pre-seed data room |
| LedgerSetu FinTech | Ahmedabad | FinTech | Seed | Legal/Compliance | NBFC co-lending compliance & iSAFE cap-table |
| SkillForge Bharat | Jaipur | EdTech | Pre-Seed | Growth/Bharat | Tier-2/3 learner CAC via college ambassadors |
| AeroFlux Propulsion | Chennai | DeepTech | Series A | Finance/Ops | UAV propulsion manufacturing & working capital |

6 Mentor Expertise Categories also hardcoded:
1. Product & GTM Strategy (14 challenges)
2. Fundraising & Data Rooms (11 challenges)
3. AI, Cloud & DeepTech (9 challenges)
4. Distribution & Bharat Growth (8 challenges)
5. Legal, IP & DPIIT (7 challenges)
6. Unit Economics & Ops (6 challenges)

---

## 5. ANIMATIONS AND INTERACTIONS

### Present in this repository:

**A. Framer Motion Animations (throughout)**
- `useReducedMotion` hook respected everywhere
- Entry animations: `y: 110% → 0%` word-by-word (Hero h1), `opacity+y` fades
- Cobalt accent bar: `scaleY: 0 → 1` (transform-origin: top)
- Map container: `scale: 0.96 → 1`
- Hub markers: `scale: 0 → 1` with stagger 0.06s per hub
- Tab/panel transitions: `x: ±20 → 0` slide with `AnimatePresence`
- Section reveals: `opacity+y` with `whileInView`, once
- EditorialBanner: scroll-triggered opacity+y

**B. Automated Startup Discovery Sequence (InteractiveIndiaMap)**
- Deterministic cycling through all 28 startups
- Phase cycle: marker → card → fade → gap (5.9s total per startup)
- Orange state tint + pulse ring on active startup
- Compact floating card auto-positioned near marker
- Pauses during user interaction, 2.2s resume delay

**C. GSAP Cylindrical Reels Carousel**
- File: `src/components/ReelsSection.jsx` — GSAP + ScrollTrigger
- 3D CSS transform: `translate3d + rotateY + scale` applied directly to DOM (zero React re-renders)
- Radius: 210–410px based on stage width
- Scroll-driven rotation, mouse drag support
- Front panels: full opacity, zero blur; side panels: depth-of-field blur up to 3.2px
- Hover slightly scales up front panel

**D. Animated Stat Counters**
- EcosystemVideoSection: `animate(0 → value)` from Framer Motion, 1.05s, `[0.22,1,0.36,1]`
- Triggers once when section enters view (IntersectionObserver + `useInView`)
- PageWidgets.jsx `AnimatedCounter`: scroll-triggered cubic eased count-up, 650ms

**E. Corridor Arc Pulse Animation**
- 13 Bézier arcs between hubs
- Static dashed base + traveling pulse dot (`strokeDasharray: "24 180"`, animated `strokeDashoffset`)
- Pulse speeds: 3.6–5.5s per cycle, staggered starts

**F. Hub Marker Ping**
- CSS `animate-ping` class with 3.2s duration
- Blue `#3B49DF` circle, r=10, opacity 0.16

**G. Navbar Appear/Disappear**
- Framer `AnimatePresence`: `y: 12 → 0` / `y: 0 → 12` (0.25s spring)
- Triggers when Hero leaves viewport (`IntersectionObserver`, 0.08 threshold)

**H. Footer Interactive Drawing Board**
- Full-screen HTML5 `<canvas>` covering entire footer
- 4 tools: Pencil (quadratic bezier smooth strokes), Spray (particle scatter), Fill (flood fill algorithm), Eraser
- 4 brush sizes: Small (3px), Medium (7px), Large (14px), Extra Large (24px)
- 14 color swatches
- Custom cursor: pencil dot / eraser ring / spray dashed circle / fill label
- "DRAG TO DRAW" tooltip on first hover
- Flood fill: BFS span-fill with tolerance 34, Uint8Array visited buffer
- Canvas resize preserves artwork (snapshot before resize, re-draw after)
- DPR cap at 1.5 for performance
- Reset button clears canvas

**I. ScrollDownHint**
- Appears after 3s delay when near top of page
- Bouncing arrow animation `y: [0, 3, 0]` 1.8s easeInOut loop
- Hides past 80px scroll

**J. StartupJourney Progress Bar**
- Animated progress `((index+1)/7)*100%` bar
- Slide direction animation between stages

**K. Floating Navigation Tabs (Footer)**
- 5 tilted pill-tabs on right side of footer (`FLOATING_NAV_TABS`)
- Rest rotation: -4°, +3.5°, -3°, +4°, -2.5°
- Hover: spring animation to near-0° + translate x:-8 + scale 1.04

**NOT PRESENT in this repository:**
- GlitchText — not found
- CollabCursors — not found
- PixelDivider — not found
- Parallax effects — not found
- Marquee effects — not found
- Zoom transitions (page-level) — not found

---

## 6. NAVBAR

**File:** `src/components/Navbar.jsx`

**Position:** Fixed bottom, `bottom-[12px]` mobile / `bottom-[36px]` md+  
**Style:** Floating glass pill — `rgba(244,244,240,0.92)` background, `blur(16px) saturate(140%)` backdrop filter, 48px height, `border-radius: 9999px`, max-w `calc(100%-24px)` mobile / `fit-content` desktop  
**Shadow:** `0 10px 30px rgba(14,16,18,0.10)`

**Nav links:**
1. For Investors → `/investors`
2. For Founders → `/founders`
3. For Mentors → `/mentors`
4. Opportunities → `/opportunities`
5. Templates → `/templates`
6. About Us → `/about`

Font: Inter Tight, 12–12.5px, tracking 0.05em, uppercase

**Active state:** Dark pill (`var(--bg-dark)` = `#141518`), white text, font-semibold, `border-radius: 10px`  
**Hover state:** Animated shared layout pill (`layoutId="studylf-nav-hover-pill"`) — spring transition `stiffness:420 damping:34`  
**aria-current:** `location` on active link

**Visibility:**
- On home route: hidden during Hero viewport, appears once Hero leaves (IntersectionObserver 0.08 threshold)
- On non-home routes: always visible
- Hides when footer drawing canvas is "active" (`footerActive` state via IntersectionObserver on footer)
- Entry/exit: `y: 12 → 0 / opacity: 0 → 1` Framer `AnimatePresence`

**Logo:** Not in Navbar itself — appears in Hero top bar (`StudlyfLogo`)  
**Auth buttons:** In Hero top bar only, not in the pill navbar  
**Mobile menu:** No hamburger; pill nav scrolls horizontally with `overflow-x-auto scrollbar-hidden`  
**No mobile menu dropdown** exists — links are inline-scrollable

---

## 7. FOOTER

**File:** `src/components/Footer.jsx`

**Background:** `#141518` (Obsidian Charcoal)  
**Text:** `#F4F4F0`  
**Min height:** `min-h-[100svh]`  
**Border top:** `border-[var(--border-strong)]`

### Interactive Drawing Board (THE KEY FEATURE)

The entire footer is an interactive drawing canvas. This is a significant unique feature.

**How it works:**
1. A `<canvas>` element fills the entire footer (`absolute inset-0 z-10`)
2. The canvas uses the Pointer Events API (works with mouse, touch, and stylus)
3. `canvas.setPointerCapture()` keeps drawing smooth across element boundaries

**4 Drawing Tools:**
- **Pencil:** Smooth quadratic Bézier curves (midpoint algorithm). `lineCap/lineJoin: round`
- **Spray:** Random pixel scatter in a circular radius. Density = `max(18, radius * 2.6)`, spread = `radius * 1.9`. Randomized dot sizes 0.7–2.5px, opacity 0.25–0.9
- **Fill:** Flood fill using scanline BFS with tolerance 34. `Uint8Array` visited buffer for memory efficiency. Span-fill algorithm for performance
- **Eraser:** `globalCompositeOperation: destination-out`. Size scaled 2.2× brush size, min 12px

**4 Brush Sizes:** Small (3px dot: 6px), Medium (7px dot: 11px), Large (14px dot: 17px), XL (24px dot: 24px)

**14 Color Swatches:**
`#F4F4F0` (Stone White), `#3B49DF` (Cobalt), `#818CF8` (Soft Indigo), `#E87048` (Coral), `#F59E0B` (Amber), `#FACC15` (Yellow), `#22C55E` (Mint), `#14463A` (Forest), `#06B6D4` (Cyan), `#EC4899` (Magenta), `#EF4444` (Crimson), `#A855F7` (Violet), `#94A3B8` (Slate), `#141518` (Obsidian)

**Custom Cursor (desktop):**
- Pencil/spray/eraser: custom cursor dot/ring following mouse
- "DRAG TO DRAW" badge appears before first stroke on pencil
- Fill: crosshair cursor + "FILL" label
- Canvas has `cursor-none` on `lg:` to hide system cursor

**Tool Panel (desktop/tablet, `md:flex`):** Left side, two stacked trays:
1. Tool tray: tool buttons + brush size selector + Reset button
2. Color tray: color well + 2-column color grid

**Reset:** Clears canvas, sets `hasDrawn: false`

**Canvas Resize Preservation:** `ResizeObserver` detects size changes, snapshots existing artwork to temp canvas, resizes, redraws snapshot

**Initial hint:** "Drag to Draw" pill visible in center when canvas is empty, disappears on first stroke

---

### Footer Branding (Upper Center)
- `StudlyfLogo` with `surface="plate"` (white bordered card)
- Italic serif tagline in cobalt pill: *"Where ideas meet the right opportunities."*
- Mono subtext: "Your canvas. Your idea. Start drawing."

### Right-Side Navigation Tabs (desktop/tablet `md:flex`)
5 tilted pill-tabs at right edge:
1. **FOR FOUNDERS** `#3B49DF` blue, -4° rest, -1° hover, `/founders`
2. **FOR INVESTORS** `#14463A` forest, +3.5° rest, +0.5° hover, `/investors`
3. **FOR MENTORS** `#1E212B` near-black, -3° rest, 0° hover, `/mentors`
4. **OPPORTUNITIES** `#F4F4F0` light, +4° rest, +1° hover, `/opportunities`
5. **ABOUT US** `#2530A8` indigo, -2.5° rest, 0° hover, `/about`

Framer Motion spring animation: `stiffness:360 damping:24`. Each tab has ArrowUpRight icon.

### Bottom-Left Info (desktop/tablet)
**Ask AI links:** ChatGPT, Google Gemini, Claude, Perplexity (pre-filled queries about STUDLYF)

**Social icons:** LinkedIn, Instagram (@studlyf.in), YouTube, X (𝕏)

**Legal links:** Contact STUDLYF (opens modal), Privacy Policy, Terms & Conditions

**Copyright:** `© {currentYear} STUDLYF` + "Built for founders, investors & mentors."

### Mobile Footer
Compact bottom toolbar with drawing tools + colors (not fully read but present in component structure after offset 892)

### Footer Active State
`IntersectionObserver` on footer element notifies App to hide the navbar when footer is in view (`footerActive` state, threshold 0.28 / intersection 0.45)

---

## 8. LANDING PAGE ASSETS

### Local Assets
| File | Size | Usage |
|---|---|---|
| `src/assets/studylf-logo.png` | 7,486 bytes | STUDLYF wordmark (transparent PNG, black letterforms). Used by `StudlyfLogo.jsx` |
| `public/media/studylf-ecosystem-intro.mp4` | (present, placeholder) | Video for EcosystemVideoSection (not wired by default) |
| `public/media/studylf-ecosystem-poster.svg` | (present) | Video poster frame |

### External Images (Unsplash CDN)
Used as placeholder images, not local assets:
- EditorialBanner: `photo-1497366216548-37526070297c` (startup studio)
- OpportunitiesNetwork tabs: 4 Unsplash photos for Grants/Investors/Mentors/Experts
- Featured article: `photo-1522071820081-009f0129c71c`
- 7 news article images: individual Unsplash URLs (see `startupNewsData.js`)

### Startup Logos
Not local — fetched from Google S2 favicon service:
`https://www.google.com/s2/favicons?domain=<domain>&sz=128`

For all 28 startups, domains include: razorpay.com, zerodha.com, flipkart.com, swiggy.com, atherenergy.com, darwinbox.com, skyroot.in, dhruvaspace.com, nykaa.com, browserstack.com, dream11.com, firstcry.com, zomato.com, urbancompany.com, ofbusiness.in, delhivery.com, policybazaar.com, bharatpe.com, shiprocket.in, paytm.com, pw.live, indiamart.com, zoho.com, agnikul.in, kissflow.com, lendingkart.com, matter.in, cardekho.com, genrobotics.org, entri.app, wowmomo.com, mihup.com

### Icons
Lucide React icons used throughout (ArrowRight, MapPin, Search, Bookmark, etc.)

### Fonts
Loaded via CSS or Vite — defined in CSS variables:
- **Instrument Serif** — heading/serif (h1, h2, stat numbers)
- **Inter Tight** — body sans-serif
- **JetBrains Mono** — monospace (eyebrows, labels, badges)

---

## 9. DESIGN SYSTEM

### Background Colors
- **Primary (stone alabaster):** `--bg: #F4F4F0`
- **Surface (white):** `--surface: #FFFFFF`
- **Surface muted:** `--surface-muted: #EAEAE4`
- **Dark band (obsidian):** `--bg-dark: #141518`

### Typography
| Token | Value |
|---|---|
| `--font-heading` | "Instrument Serif", Georgia, serif |
| `--font-body` | "Inter Tight", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif |
| `--font-mono` | "JetBrains Mono", ui-monospace, SFMono-Regular, monospace |

### Text Colors
- **Primary:** `--text: #0E1012`
- **Muted:** `--text-muted: #4E5258`
- **On dark:** `--text-on-dark: #F4F4F0`
- **Muted on dark:** `--muted-on-dark: #B6B9BF`

### Accent Colors
- **Primary accent (cobalt-indigo):** `--accent: #3B49DF`
- **Accent text/hover:** `--accent-text: #2F3CC8`
- **Accent deep:** `--accent-deep: #2530A8`
- **Accent on dark:** `--accent-on-dark: #818CF8`

### Brand Legacy Colors (from CSS variables)
- Brand purple: `#281058`
- Brand magenta: `#D83290`
- Brand coral: `#E87048`
- Forest: `#14463A`
- Brass: `#7A5C24`

### Borders
- **Standard:** `--border: #DCDCD4`
- **Strong:** `--border-strong: #0A0A0A` (ink)
- **On dark:** `--border-on-dark: rgba(244,244,240,0.16)`

### Section Container
- Max width: `80rem` (1280px)
- Padding: 1rem (mobile) / 1.5rem (sm) / 2rem (lg+)

### Section Spacing
- Padding block: `clamp(64px, 10vw, 140px)`

### Button Styles
- **Primary:** `bg: #141518 / border: #0A0A0A / text: #F4F4F0 → hover: bg #2530A8 / shadow`
- **Secondary:** `bg: #F4F4F0 / border: #0A0A0A / text: #0A0A0A → hover: dark`
- Border radius: `rounded-full` (pill) or `rounded-lg` / `rounded-xl`

### Card Styles
- Border radius: `rounded-xl` (12px) or `rounded-2xl` (16px)
- Border: `1px solid var(--border)` (#DCDCD4)
- Hover: `-translate-y-0.5`, darker border, `shadow-md`

### Animation Style
- Primary easing: `EASE_OUT_EXPO [0.22, 1, 0.36, 1]` (custom cubic-bezier)
- Spring: `stiffness:360–420 / damping:24–34`
- Duration standard: 0.25–0.45s entry, 0.16–0.24s exit

### Responsive Breakpoints (Tailwind v4)
- `sm`: 640px
- `md`: 768px
- `lg`: 1024px
- `xl`: 1280px
- Used for: 2-col grid on sm, 3-col on lg, map layout on lg, navbar bottom on md

### Scrollbar
Custom: 8px width, `--border` track, rounded thumb, `--text-muted` hover

---

## 10. STATIC VS API TABLE

| Section | Data Source | Frontend Demo Data? | Exact File |
|---|---|---|---|
| Hero (layout, text) | Hardcoded in component | N/A | `src/components/Hero.jsx` |
| Interactive India Map (startup data) | Mixed: API primary (`api.getStartups()`), fallback to `SAMPLE_STARTUPS` | YES — `VERIFIED_STARTUPS` (28 entries) | `src/data/ecosystemData.js` |
| Map Corridors & Hub Metadata | Hardcoded | YES | `src/data/ecosystemData.js` |
| Startup Journey (7 stages) | Hardcoded | YES | `src/data/startupJourneyData.js` |
| Editorial Banner | Hardcoded (Unsplash image) | No | `src/components/EditorialBanner.jsx` |
| Ecosystem Video Counters | Hardcoded (`DEFAULT_ECOSYSTEM_HIGHLIGHTS`) | YES (10+, 450+, 1000+, 100+) | `src/components/EcosystemVideoSection.jsx` |
| Ecosystem Section (node network) | Hardcoded | YES (sector/funding counts) | `src/components/EcosystemSection.jsx` |
| Ecosystem Audience — Investors tab | Hardcoded | YES (6 feature cards) | `src/data/ecosystemAudienceData.js` |
| Ecosystem Audience — Founders tab | Hardcoded | YES (4 grant programs + Golden Fund) | `src/data/ecosystemAudienceData.js` |
| Ecosystem Audience — Mentors tab | Hardcoded | YES (6 feature cards) | `src/data/ecosystemAudienceData.js` |
| Opportunities — Grants | Mixed: API + fallback `INDIAN_GRANT_SCHEMES` | YES (6 grant schemes) | `src/data/pagesData.js` |
| Opportunities — Investors | Mixed: API + fallback `SAMPLE_INVESTORS` | YES (5 sample investors) | `src/data/pagesData.js` |
| Opportunities — Accelerators | Hardcoded | YES (6 accelerators) | `src/data/opportunitiesCatalog.js` |
| Opportunities — Programs | Hardcoded | YES (5 programs) | `src/data/opportunitiesCatalog.js` |
| Opportunities — Mentors | API (`opportunities.mentors`) | No local fallback | `src/components/OpportunitiesNetwork.jsx` |
| Opportunities — Experts | API (`opportunities.experts`) | No local fallback | `src/components/OpportunitiesNetwork.jsx` |
| Mentor Problem Cards | Hardcoded | YES (6 fictional startup cards) | `src/data/opportunitiesCatalog.js` |
| Reels Section | Hardcoded | YES (6 real Instagram reels) | `src/data/reelsData.js` |
| News Articles | Hardcoded | YES (1 featured + 7 articles) | `src/data/startupNewsData.js` |
| About Section | Hardcoded | YES (text, proof badges) | `src/components/AboutSection.jsx` |
| Footer (drawing board) | Hardcoded (interactive canvas) | No data | `src/components/Footer.jsx` |
| Navbar | Hardcoded | No data | `src/components/Navbar.jsx` |

---

## 11. RECOVERY LIST

### MUST RESTORE

| Item | Description | Old File Path | Data / Assets Required | Dependencies |
|---|---|---|---|---|
| **Interactive India Map** | Full interactive SVG map of India with clickable state regions, hover cards, state drill-down panel, search/filter | `src/components/InteractiveIndiaMap.jsx` | `@svg-maps/india` npm package, `ecosystemData.js` | framer-motion, lucide-react, `useStartupDiscoverySequence` hook, `StartupCard`, `StartupLogo` |
| **Startup Demo Dataset (28 startups)** | Complete `STARTUP_DATABASE_BY_STATE` with all 28 startups, 11 states, coordinates, descriptions, founders, stages | `src/data/ecosystemData.js` | Google S2 favicon URLs for logos | None |
| **State Hub Metadata** | 11 state hub coordinates, accent colors, overview text, label offsets | `src/data/ecosystemData.js` | None | `projectIndiaCoords()` function |
| **Hub Corridors (13 arcs)** | Ecosystem network connecting arcs between state hubs | `src/data/ecosystemData.js` | None | `InteractiveIndiaMap.jsx` |
| **Autoplay Discovery Sequence** | Deterministic cycling through startups with phase-timed animations | `src/hooks/useStartupDiscoverySequence.js` | None | framer-motion |
| **Startup Hover Cards** | Fixed-position floating cards on state hover showing top 3 startups | `src/components/InteractiveIndiaMap.jsx` | `StartupLogo`, `StartupCard` | None |
| **State Drill-Down Panel** | Side panel / bottom sheet with full startup list + search + filters per state | `src/components/InteractiveIndiaMap.jsx` | None | framer-motion AnimatePresence |
| **StartupCard Component** | Reusable startup card with logo, name, stage, location, save/bookmark, description | `src/components/StartupCard.jsx` | `StartupLogo.jsx` | lucide-react |
| **StartupLogo Component** | Logo renderer with Google favicon + monogram fallback | `src/components/StartupLogo.jsx` | Google S2 favicon URLs | None |
| **Hero Split Layout** | 54/46 split-screen with editorial typography on right | `src/components/Hero.jsx` | Logo PNG: `src/assets/studylf-logo.png` | framer-motion, `StudlyfLogo`, `InteractiveIndiaMap` |
| **Hero Entrance Animations** | Word-by-word h1 lift, cobalt bar scale, body text fade | `src/components/Hero.jsx` | None | framer-motion |
| **Footer Drawing Board** | Full-screen interactive canvas with 4 tools, brush sizes, 14 colors, flood fill, custom cursor | `src/components/Footer.jsx` | None (pure canvas API) | framer-motion, lucide-react |
| **Navbar Floating Pill** | Bottom-fixed glass pill with 6 nav links, hover animation, scroll-triggered reveal | `src/components/Navbar.jsx` | None | framer-motion |
| **Ecosystem Video Counters** | 4 animated counters: 10+ Startups, 450+ Investors, 1000+ Govt Schemes, 100+ Mentors | `src/components/EcosystemVideoSection.jsx` | Video file (optional): `public/media/studylf-ecosystem-intro.mp4` | framer-motion `animate`, `useInView` |
| **StudlyfLogo Component** | Official logo PNG renderer with size/surface variants | `src/components/StudlyfLogo.jsx` | `src/assets/studylf-logo.png` | None |
| **STUDLYF Logo PNG** | The only local brand image asset | `src/assets/studylf-logo.png` | 7,486-byte PNG | None |

---

### SHOULD RESTORE

| Item | Description | Old File Path | Data / Assets Required | Dependencies |
|---|---|---|---|---|
| **StartupJourney (7-stage)** | Interactive 7-stage startup journey navigator with tools and resources per stage | `src/components/StartupJourney.jsx`, `src/data/startupJourneyData.js` | None | framer-motion, lucide-react, react-router-dom |
| **EcosystemAudienceSection** | 3-tab section (Investors/Founders/Mentors) with funding programs and feature cards | `src/components/EcosystemAudienceSection.jsx`, `src/data/ecosystemAudienceData.js` | None | framer-motion, `EcosystemAudienceSection.css` |
| **EcosystemSection (network viz)** | Visual network diagram + sector/funding statistics | `src/components/EcosystemSection.jsx` | None | framer-motion, lucide-react |
| **ReelsSection (cylindrical carousel)** | 3D GSAP cylindrical carousel of 6 Instagram reels | `src/components/ReelsSection.jsx`, `src/data/reelsData.js` | Reel poster image URLs (CDN) | GSAP, ScrollTrigger |
| **Sample Investor Data** | 5 sample investor profiles for Opportunities section | `src/data/pagesData.js` (`SAMPLE_INVESTORS`) | None | None |
| **Grant Scheme Data** | 6 official Indian government grant schemes | `src/data/pagesData.js` (`INDIAN_GRANT_SCHEMES`) | None | None |
| **Opportunities Catalog** | 6 accelerators + 5 programs + unified builder function | `src/data/opportunitiesCatalog.js` | None | None |
| **EditorialBanner** | Full-width editorial image section between Hero and Video | `src/components/EditorialBanner.jsx` | Unsplash image URL (or local replacement) | framer-motion |
| **ProofBadge Component** | 4-tier data provenance badges | `src/components/ProofBadge.jsx` | None | lucide-react |
| **AnimatedCounter / SectionReveal** | Scroll-triggered counter and reveal utilities | `src/components/PageWidgets.jsx` | None | framer-motion |
| **ScrollDownHint** | Floating "Scroll ↓" hint for new visitors | `src/components/ScrollDownHint.jsx` | None | framer-motion, lucide-react |
| **Footer tilted nav tabs** | 5 tilted navigation pills on footer right edge | `src/components/Footer.jsx` (FLOATING_NAV_TABS) | None | framer-motion |
| **Footer Ask AI links** | ChatGPT/Gemini/Claude/Perplexity quicklinks | `src/components/Footer.jsx` (ASK_AI_PROVIDERS) | None | lucide-react |

---

### OPTIONAL

| Item | Description | Old File Path | Data / Assets Required | Dependencies |
|---|---|---|---|---|
| **StartupNewsSection** | Editorial news hub with 8 articles, search, category filter | `src/components/StartupNewsSection.jsx`, `src/data/startupNewsData.js` | Unsplash image URLs | framer-motion, lucide-react, `StartupNewsSection.css` |
| **AboutSection** | STUDLYF mission text + proof badges + 3 value cards | `src/components/AboutSection.jsx` | None | lucide-react, `BrandLogo`, `ProofBadge` |
| **Mentor Problem Cards** | 6 fictional startup mentorship request cards | `src/data/opportunitiesCatalog.js` (`STARTUP_PROBLEM_CARDS`) | None | None |
| **Mentor Expertise Categories** | 6 domain categories with challenge counts | `src/data/opportunitiesCatalog.js` (`MENTOR_EXPERTISE_CATEGORIES`) | None | None |
| **EcosystemVideoSection video** | Local brand video asset | `public/media/studylf-ecosystem-intro.mp4` | MP4 video file | None |
| **BrandLogo wrapper** | Thin wrapper around StudlyfLogo | `src/components/BrandLogo.jsx` | None | `StudlyfLogo.jsx` |
| **CSS custom scrollbar** | Thin styled scrollbar | `src/index.css` | None | None |

---

## 12. EXACT FILE INVENTORY

### Pages
```
src/App.jsx            — Main router; home route renders all landing page sections in order
```

### Landing Page Components
```
src/components/Hero.jsx                       — Split-screen hero: India Map + editorial typography
src/components/InteractiveIndiaMap.jsx        — SVG India map, hub markers, corridors, hover cards, state panel
src/components/StartupJourney.jsx             — 7-stage interactive journey navigator
src/components/StartupJourney.css             — Journey CSS
src/components/EditorialBanner.jsx            — Full-width editorial image section
src/components/EcosystemVideoSection.jsx      — Video player + 4 animated counters
src/components/EcosystemSection.jsx           — Network visualization + sector/funding stats
src/components/EcosystemAudienceSection.jsx   — 3-tab investors/founders/mentors section
src/components/EcosystemAudienceSection.css   — Audience section CSS
src/components/OpportunitiesNetwork.jsx       — Grants/Investors/Mentors/Experts tabs
src/components/ReelsSection.jsx               — GSAP 3D cylindrical reels carousel
src/components/StartupNewsSection.jsx         — Editorial news hub with search/filter
src/components/StartupNewsSection.css         — News section CSS
src/components/AboutSection.jsx               — About STUDLYF section
src/components/Navbar.jsx                     — Floating bottom-pill navigation
src/components/Footer.jsx                     — Full-screen interactive drawing board footer
src/components/StartupCard.jsx                — Reusable startup card component
src/components/StartupLogo.jsx                — Startup logo with monogram fallback
src/components/StudlyfLogo.jsx                — Official STUDLYF PNG logo renderer
src/components/BrandLogo.jsx                  — Thin wrapper for StudlyfLogo
src/components/ProofBadge.jsx                 — Data provenance tier badge
src/components/PageWidgets.jsx                — AnimatedCounter + SectionReveal utilities
src/components/ScrollDownHint.jsx             — Floating scroll-down hint
src/components/ErrorBoundary.jsx              — Error boundary wrapper (used in App.jsx)
```

### Data
```
src/data/ecosystemData.js          — 28 startup entries, state metadata, hub corridors, projectIndiaCoords()
src/data/ecosystemAudienceData.js  — Audience tabs content, 4 funding programs, Golden Fund pillars
src/data/opportunitiesCatalog.js   — 6 accelerators, 5 programs, 6 mentor categories, 6 problem cards
src/data/pagesData.js              — 5 sample investors, 6 grant schemes, investor type constants
src/data/startupJourneyData.js     — 7 startup journey stages with tools and resources
src/data/startupNewsData.js        — 1 featured + 7 news articles
src/data/reelsData.js              — 6 Instagram reels with poster URLs
```

### Assets
```
src/assets/studylf-logo.png                       — STUDLYF brand PNG (7,486 bytes)
public/media/studylf-ecosystem-intro.mp4          — Brand video (placeholder / present)
public/media/studylf-ecosystem-poster.svg         — Video poster SVG
```

### Styles
```
src/index.css                                     — Global CSS, design tokens, component classes, fonts
src/components/EcosystemAudienceSection.css       — Section-specific styles
src/components/StartupJourney.css                 — Journey-specific styles
src/components/StartupNewsSection.css             — News section styles
```

### Utilities / Hooks
```
src/hooks/useStartupDiscoverySequence.js          — Autoplay sequence logic for startup map
src/components/PageWidgets.jsx                    — AnimatedCounter, SectionReveal (reusable widgets)
```

### Configuration
```
package.json          — Dependencies: React 19, framer-motion 12, gsap 3, @svg-maps/india 2, react-router-dom 7, lucide-react, @supabase/supabase-js, tailwindcss 4
vite.config.js        — Vite + React + Tailwind CSS v4
index.html            — HTML entry point
```

---

*Report generated from read-only file inspection. No files were modified.*
