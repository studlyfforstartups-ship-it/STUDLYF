/**
 * Complete idempotent seed catalog of 52 original STUDLYF startup templates across
 * 5 canonical categories (HR Templates: 10, Company Structure: 3, Legal, Compliance
 * & Investments: 16, Sales & Partnerships: 2, Startup Pitch Decks: 21).
 */

export const TEMPLATE_CATEGORY_LIST = [
  'HR Templates',
  'Company Structure',
  'Legal, Compliance & Investments',
  'Sales & Partnerships',
  'Startup Pitch Decks',
];

const LEGAL_DISCLAIMER =
  'Template for informational purposes only. Not legal advice. Review with a qualified professional before use.';

function hrDoc(title, roleNote, clauses) {
  return `> **Disclaimer:** ${LEGAL_DISCLAIMER}

# ${title}

**Company Name:** [Startup Legal Name]
**Registered Office:** [City, State, India]
**Date:** [DD Month YYYY]

---

## Recipient & Role Details
- **Candidate / Employee Name:** [Full Name]
- **Address:** [Residential Address]
- **Designation:** [Role / Title]
- **Department / Team:** [Engineering / Product / Growth / Operations]
${roleNote}

---

## Key Clauses & Terms
${clauses.map((c, idx) => `${idx + 1}. **${c.heading}**\n   ${c.body}`).join('\n\n')}

---

## Signatures & Acceptance
**For [Startup Legal Name]**
Authorized Signatory: _______________________
Name & Title: [Founder / HR Lead]

**Accepted By**
Signature: _______________________
Date: _______________________`;
}

function legalDoc(title, partiesBlock, clauses) {
  return `> **Disclaimer:** ${LEGAL_DISCLAIMER}

# ${title}

**Executed on:** [DD Month YYYY]
**Place of Execution:** [City, State, India]

---

## Parties
${partiesBlock}

---

## Operative Provisions
${clauses.map((c, idx) => `### ${idx + 1}. ${c.heading}\n${c.body}`).join('\n\n')}

---

## Governing Law & Execution
This document shall be governed by and construed in accordance with the laws of India, subject to the jurisdiction of courts at [City, State].

**Party A Signature:** _______________________   **Party B Signature:** _______________________
**Date:** [DD Month YYYY]`;
}

function pitchDeckDoc(title, sector, problemHint, solutionHint, metricsHint, gtmHint) {
  return `# ${title}

**Sector:** ${sector}
**Recommended Stage:** Pre-Seed / Seed
**Format:** 12-Slide Founder Deck Outline (STUDLYF Original Framework)

---

## Slide 1 — Title & Positioning
- **Startup Name:** [Your Startup Name]
- **One-Line Pitch:** [What you build, for whom, and measurable outcome]
- **City / Hub & Contact:** [City, India · founder@startup.in]

## Slide 2 — The Problem
- ${problemHint}
- Quantify current time lost, cost, or operational friction for your target Indian/global customer.

## Slide 3 — The Solution & Product
- ${solutionHint}
- Include 2–3 product screens or workflow steps showing time-to-value.

## Slide 4 — Why Now
- Regulatory tailwinds, infrastructure readiness (UPI, ONDC, AI, cloud costs), or buyer behaviour shift in ${sector}.

## Slide 5 — Market Opportunity (TAM / SAM / SOM)
- Bottom-up calculation: [Number of target customers] × [Annual ACV / ARPU in ₹ or $].
- Avoid top-down-only estimates; highlight your initial wedge market.

## Slide 6 — Business Model & Unit Economics
- ${metricsHint}
- Show gross margin, CAC, payback period, and LTV/CAC trajectory.

## Slide 7 — Traction & Proof
- Active pilots, MRR/ARR, retention cohorts, LOIs, or customer testimonials.

## Slide 8 — Go-To-Market (GTM) Strategy
- ${gtmHint}
- Outline your repeatable 90-day acquisition channel mix and sales motion.

## Slide 9 — Competitive Landscape & Wedge
- Compare incumbents vs. your product on speed, accuracy, cost, or distribution moat.

## Slide 10 — Founding Team
- Highlight why this founding team has unfair domain/execution insight in ${sector}.

## Slide 11 — 18-Month Roadmap & Financial Plan
- Key product milestones, hiring plan, monthly burn, and target metrics before Series A.

## Slide 12 — The Ask
- Round size ([₹X Cr / $X]), instrument (CCD / CCPS / Equity), and allocation (Product %, GTM %, Ops %).`;
}

const HR_HOW_TO = [
  'Review the template structure and confirm all bracketed placeholders.',
  'Select the appropriate startup entity version where applicable (Private Limited, LLP, or General).',
  'Replace all [placeholders] with verified company, role, compensation, and statutory details.',
  'Have your HR lead or legal counsel review terms against applicable Indian labour laws.',
  'Download, export to PDF/DOCX on company letterhead, and execute with both parties.',
];

const LEGAL_HOW_TO = [
  'Read every operative clause carefully to confirm alignment with your commercial terms.',
  'Select the matching entity structure (Private Limited / LLP / Partnership) if versions apply.',
  'Fill in party legal names, CIN/LLPIN/PAN details, jurisdiction, and specific schedules.',
  'Review with qualified legal counsel or a Company Secretary before execution or ROC/bank filing.',
  'Download, sign (wet ink or compliant e-sign), and archive in your Investor Data Room.',
];

const PITCH_HOW_TO = [
  'Download the structured 12-slide framework into your slide editor (Figma, PowerPoint, Google Slides, or Pitch).',
  'Replace bracketed prompts with specific metrics, customer quotes, and bottom-up TAM math.',
  'Keep each slide scannable: one core insight per slide with legible charts.',
  'Pair this deck with STUDLYF’s Investor Data Room Checklist before outreach.',
];

const SALES_HOW_TO = [
  'Customize header fields with your startup legal name, GSTIN, PAN, and registered address.',
  'Verify HSN/SAC codes, CGST/SGST/IGST rates, and payment terms with your CA or finance lead.',
  'Download, populate line items, and share as PDF with your customer or vendor.',
];

export const ALL_52_TEMPLATES = [
  // ======================== 1. HR TEMPLATES (10) ========================
  {
    id: 'tpl-offer-letter',
    slug: 'offer-letter',
    title: 'Offer Letter',
    category: 'HR Templates',
    summary: 'Formal job offer outlining designation, CTC breakdown, joining date, probation, and acceptance terms for Indian startups.',
    description: 'Standardized startup offer letter covering fixed & variable compensation, probation period, confidentiality expectations, and background verification conditions.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Hiring', 'Onboarding', 'CTC'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: true,
    displayOrder: 1,
    versions: ['Private Limited', 'LLP'],
    markdownContent: hrDoc(
      'Employment Offer Letter',
      '- **Proposed Joining Date:** [DD Month YYYY]\n- **Work Location / Mode:** [City / Hybrid / Remote]\n- **Annual CTC:** ₹[Amount] per annum (as detailed in Annexure A)',
      [
        { heading: 'Compensation & Benefits', body: 'Your total Cost to Company (CTC) shall be ₹[Amount] per annum, subject to applicable statutory deductions including TDS, PF, and Professional Tax.' },
        { heading: 'Probation Period', body: 'You will undergo a probation period of [3 / 6] months from the date of joining, during which either party may terminate employment with [15 / 30] days notice.' },
        { heading: 'Confidentiality & IP Assignment', body: 'This offer is contingent upon executing the Company’s standard Confidentiality & Intellectual Property Assignment Agreement on or before your joining date.' },
        { heading: 'Offer Validity', body: 'Kindly sign and return a scanned copy of this letter by [Expiry Date] to confirm acceptance.' },
      ]
    ),
  },
  {
    id: 'tpl-relieving-letter',
    slug: 'relieving-letter',
    title: 'Relieving Letter',
    category: 'HR Templates',
    summary: 'Official separation confirmation certifying completion of notice period, asset handover, and formal release from duties.',
    description: 'Issued upon an employee’s last working day after clearing exit formalities, laptop/access return, and full-and-final settlement initiation.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Offboarding', 'Exit'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: true,
    displayOrder: 2,
    markdownContent: hrDoc(
      'Relieving Letter',
      '- **Employee ID:** [EMP-XXX]\n- **Date of Joining:** [DD Month YYYY]\n- **Last Working Day:** [DD Month YYYY]',
      [
        { heading: 'Acceptance of Resignation', body: 'This is to certify that [Employee Name] resigned from the position of [Designation] and has been formally relieved from duties effective close of business on [Last Working Day].' },
        { heading: 'Clearance & Handover', body: 'All company assets, repositories, and access credentials have been handed over satisfactorily, and Full & Final settlement will be processed per company policy.' },
        { heading: 'Continuing Obligations', body: 'Confidentiality and IP protection obligations survive separation in accordance with your Employment Agreement.' },
      ]
    ),
  },
  {
    id: 'tpl-appointment-letter',
    slug: 'appointment-letter',
    title: 'Appointment Letter',
    category: 'HR Templates',
    summary: 'Detailed appointment confirmation issued at onboarding covering reporting structure, working hours, leave, and notice terms.',
    description: 'Complements the initial offer letter with full service rules, leave entitlements, code of conduct, and statutory compliance clauses.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Onboarding', 'Employment'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 3,
    markdownContent: hrDoc(
      'Letter of Appointment',
      '- **Effective Start Date:** [DD Month YYYY]\n- **Reporting Manager:** [Manager Name & Title]',
      [
        { heading: 'Role & Duties', body: 'You are appointed as [Designation] and shall diligently perform responsibilities assigned by your reporting manager and leadership team.' },
        { heading: 'Working Hours & Leave', body: 'Standard working hours are [Hours/Days], with [Paid Leave Count] days of annual paid leave as per the Startup Leave Policy.' },
        { heading: 'Termination & Notice Period', body: 'Post confirmation, employment may be terminated by either party by giving [30 / 60] days written notice or basic salary in lieu thereof.' },
      ]
    ),
  },
  {
    id: 'tpl-confirmation-letter',
    slug: 'job-confirmation-letter',
    title: 'Confirmation Letter',
    category: 'HR Templates',
    summary: 'Formal probation completion letter confirming permanent employment status and revised notice/benefit terms.',
    description: 'Issued after successful 3-to-6-month probation review confirming the employee onto regular rolls.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Probation', 'Confirmation'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 4,
    markdownContent: hrDoc(
      'Probation Confirmation Letter',
      '- **Employee ID:** [EMP-XXX]\n- **Confirmation Effective Date:** [DD Month YYYY]',
      [
        { heading: 'Confirmation of Service', body: 'Following successful completion of your probation review, we are pleased to confirm your appointment as [Designation] on permanent rolls effective [Date].' },
        { heading: 'Updated Terms', body: 'Your confirmed notice period shall be [30 / 60] days. All other terms of your Appointment Letter remain unchanged.' },
      ]
    ),
  },
  {
    id: 'tpl-employment-agreement',
    slug: 'employment-agreement',
    title: 'Employment Agreement',
    category: 'HR Templates',
    summary: 'Comprehensive full-time employment contract covering duties, IP ownership, confidentiality, non-solicitation, and termination.',
    description: 'Long-form bilateral employment contract tailored for early-stage and growth Indian startups protecting company IP and investor diligence readiness.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Contract', 'IP', 'Diligence'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 5,
    versions: ['Private Limited', 'LLP'],
    markdownContent: hrDoc(
      'Full-Time Employment Agreement',
      '- **Employment Type:** Full-Time\n- **Place of Posting:** [City, State]',
      [
        { heading: 'Scope of Employment & Exclusivity', body: 'Employee shall devote full working time and professional effort exclusively to the Company and avoid conflicting outside engagements.' },
        { heading: 'Inventions & Intellectual Property', body: 'All code, designs, documentation, inventions, and works created during employment or using Company resources shall be works made for hire and irrevocably assigned to the Company.' },
        { heading: 'Confidentiality & Non-Solicitation', body: 'Employee agrees not to disclose proprietary information and for [12] months post-separation not to solicit Company employees or active clients.' },
        { heading: 'Dispute Resolution', body: 'Governed by Indian law with exclusive jurisdiction of courts at [City, State].' },
      ]
    ),
  },
  {
    id: 'tpl-employment-agreement-esop',
    slug: 'employment-agreement-with-stock-options',
    title: 'Employment Agreement with Stock Options',
    category: 'HR Templates',
    summary: 'Full-time employment contract paired with ESOP grant terms, 4-year vesting, 1-year cliff, and exercise conditions.',
    description: 'Designed for key early startup hires receiving equity incentives alongside cash salary under a Private Limited ESOP Pool.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'ESOP', 'Equity', 'Vesting'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 6,
    markdownContent: hrDoc(
      'Employment Agreement with Stock Options (ESOP)',
      '- **ESOP Grant:** [Number] Options under the [Startup ESOP Plan Year]\n- **Vesting Schedule:** 4 years with 1-year cliff (25% after 12 months, monthly/quarterly thereafter)',
      [
        { heading: 'Cash & Equity Compensation', body: 'Employee receives annual fixed CTC of ₹[Amount] plus eligibility for [Number] Stock Options subject to Board approval and execution of the ESOP Grant Letter.' },
        { heading: 'Cliff & Vesting Mechanics', body: 'No options vest prior to completing 12 continuous months of service. Upon separation, unvested options lapse immediately and vested options follow the ESOP Plan exercise window.' },
        { heading: 'IP Assignment & Confidentiality', body: 'All intellectual property created in connection with Company business vests solely in the Company.' },
      ]
    ),
  },
  {
    id: 'tpl-employment-contract',
    slug: 'employment-contract',
    title: 'Employment Contract Template',
    category: 'HR Templates',
    summary: 'Concise fixed-term or standard startup employment contract covering deliverables, remuneration, and mutual termination.',
    description: 'Lean contract format suited for early hires, fixed-duration roles, and operational staff.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Sole Proprietorship'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['HR', 'Contract', 'Hiring'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 7,
    markdownContent: hrDoc(
      'Employment Contract',
      '- **Contract Term:** [Permanent / Fixed-Term until Date]\n- **Monthly Gross Salary:** ₹[Amount]',
      [
        { heading: 'Engagement & Responsibilities', body: 'Company engages Employee as [Designation] reporting to [Manager] for key responsibilities listed in Schedule A.' },
        { heading: 'Remuneration & Reimbursements', body: 'Salary is payable monthly by the [7th] of each succeeding month, plus pre-approved business expenses.' },
        { heading: 'Termination', body: 'Either party may terminate by providing [30] days prior written notice.' },
      ]
    ),
  },
  {
    id: 'tpl-experience-letter',
    slug: 'experience-letter',
    title: 'Experience Letter',
    category: 'HR Templates',
    summary: 'Verified employment tenure and role certificate issued to departing or alumni startup team members.',
    description: 'Standard HR certificate verifying exact employment dates, final designation, and professional conduct.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Alumni', 'Certificate'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 8,
    markdownContent: hrDoc(
      'Certificate of Experience',
      '- **Employee Name:** [Full Name]\n- **Tenure:** [Start Date] to [End Date]\n- **Final Designation:** [Role]',
      [
        { heading: 'Service Verification', body: 'To whomsoever it may concern: [Employee Name] was employed with [Startup Legal Name] from [Start Date] to [End Date] as [Final Designation].' },
        { heading: 'Role & Conduct', body: 'During this tenure, [he/she/they] contributed to [Department/Projects] and maintained professional conduct.' },
      ]
    ),
  },
  {
    id: 'tpl-startup-trainee-agreement',
    slug: 'startup-trainee-agreement',
    title: 'Startup Trainee Agreement',
    category: 'HR Templates',
    summary: 'Structured internship/trainee agreement defining stipend, duration, mentorship, and IP/confidentiality ownership.',
    description: 'Essential for Indian startups onboarding campus interns, fellows, and engineering trainees while keeping IP clean for investors.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['HR', 'Internship', 'Campus', 'Trainee'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 9,
    markdownContent: hrDoc(
      'Startup Trainee / Internship Agreement',
      '- **Duration:** [Start Date] to [End Date] ([X] Weeks/Months)\n- **Monthly Stipend:** ₹[Amount] (or Unpaid Academic Credit)',
      [
        { heading: 'Training Scope', body: 'Trainee joins the [Product/Engineering/Growth] team under mentorship of [Mentor Name] for learning and project execution.' },
        { heading: 'No Automatic Employment Guarantee', body: 'Completion of the training period does not guarantee permanent employment unless a formal Offer Letter is issued.' },
        { heading: 'IP & Confidentiality', body: 'All code, designs, and deliverables built during the training tenure belong exclusively to the Company.' },
      ]
    ),
  },
  {
    id: 'tpl-termination-letter',
    slug: 'termination-letter',
    title: 'Termination Letter',
    category: 'HR Templates',
    summary: 'Formal notice of employment termination documenting effective date, notice/cause basis, handover, and settlement.',
    description: 'Structured notice ensuring clear written record of separation terms, severance/notice pay, and asset return.',
    howToUse: HR_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['HR', 'Compliance', 'Separation'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 10,
    markdownContent: hrDoc(
      'Notice of Termination of Employment',
      '- **Employee ID:** [EMP-XXX]\n- **Effective Separation Date:** [DD Month YYYY]',
      [
        { heading: 'Termination Notice', body: 'Further to [performance review / restructuring / clause X of Employment Agreement], your employment with [Startup Legal Name] stands terminated effective [Date].' },
        { heading: 'Notice Pay & Final Settlement', body: 'Full and final settlement including accrued salary and [notice pay if applicable] will be processed within [30–45] days subject to asset clearance.' },
        { heading: 'Return of Property & Confidentiality', body: 'All devices, credentials, and confidential files must be returned immediately on or before your last working day.' },
      ]
    ),
  },

  // ======================== 2. COMPANY STRUCTURE (3) ========================
  {
    id: 'tpl-partnership-deed',
    slug: 'partnership-deed',
    title: 'Deed of Partnership',
    category: 'Company Structure',
    summary: 'Foundational partnership deed specifying capital contributions, profit/loss ratios, partner duties, and dissolution rules.',
    description: 'Governed by the Indian Partnership Act, 1932 — ideal for early founders launching a registered partnership firm before converting to Private Limited.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Partnership'],
    startupStages: ['Idea', 'Pre-Seed'],
    tags: ['Incorporation', 'Partnership', 'Structure'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: true,
    displayOrder: 11,
    markdownContent: legalDoc(
      'Deed of Partnership',
      '- **Partner 1:** [Name, Age, Address, PAN]\n- **Partner 2:** [Name, Age, Address, PAN]\n- **Firm Name:** M/s [Firm Name]',
      [
        { heading: 'Business & Principal Place', body: 'The Partners carry on the business of [Business Description] under the firm name [Firm Name] at [Registered Address].' },
        { heading: 'Capital Contribution & Profit Sharing', body: 'Partner 1 contributes ₹[Amount] ([X]%) and Partner 2 contributes ₹[Amount] ([Y]%). Net profits and losses shall be shared in the same proportion unless mutually amended.' },
        { heading: 'Banking & Signing Authority', body: 'Bank accounts in the firm name shall be operated [jointly / severally] as resolved by the Partners.' },
        { heading: 'Retirement, Admission & Dissolution', body: 'No new partner may be admitted without unanimous written consent. Disputes shall be resolved via arbitration in [City, State].' },
      ]
    ),
  },
  {
    id: 'tpl-founder-advisor',
    slug: 'founder-advisor',
    title: 'Founder Advisor Standard Template',
    category: 'Company Structure',
    summary: 'FAST-style startup advisor agreement defining advisory hours, 2-year vesting equity/retainer, and IP protection.',
    description: 'Helps Indian founders onboard industry mentors, domain operators, and GTM advisors with clear time commitments and milestone-aligned equity.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Advisory', 'Mentors', 'Equity', 'FAST'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 12,
    markdownContent: legalDoc(
      'Founder Advisor Agreement',
      '- **Company:** [Startup Legal Name]\n- **Advisor:** [Advisor Name, Address, PAN]',
      [
        { heading: 'Advisory Services & Commitment', body: 'Advisor agrees to provide strategic guidance (~[2–4] hours/month) across [Product / GTM / Fundraising] for a term of [24] months.' },
        { heading: 'Compensation / Equity Vesting', body: 'Subject to applicable Indian corporate/FEMA rules, Advisor receives [Equity % / Advisory Fee ₹], vesting monthly over [24] months with a [3-month] cliff.' },
        { heading: 'Confidentiality & Non-Conflict', body: 'Advisor shall keep all Company strategy, financials, and customer data strictly confidential.' },
      ]
    ),
  },
  {
    id: 'tpl-founder-agreement',
    slug: 'founder-agreement',
    title: 'Founder Agreement',
    category: 'Company Structure',
    summary: 'Co-founder alignment contract covering equity splits, 4-year reverse vesting, roles, IP assignment, and exit/deadlock rules.',
    description: 'Critical pre-funding agreement protecting the startup if a co-founder leaves early, preventing dead-equity cap table issues.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Co-Founders', 'Vesting', 'Equity', 'Cap Table'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 13,
    versions: ['Private Limited', 'Pre-Incorporation'],
    markdownContent: legalDoc(
      'Co-Founder Agreement',
      '- **Co-Founder 1:** [Name, Role, Equity %]\n- **Co-Founder 2:** [Name, Role, Equity %]\n- **Company:** [Startup Name]',
      [
        { heading: 'Roles & Full-Time Commitment', body: 'Each Co-Founder commits full-time executive effort to their designated domain ([CEO / CTO / COO]) and agrees not to pursue competing ventures.' },
        { heading: 'Equity Split & Reverse Vesting', body: 'Founder shares vest over [4] years with a [1-year] cliff. Unvested shares of a departing founder may be bought back at face value / nominal price as permitted by law.' },
        { heading: 'Intellectual Property Assignment', body: 'All pre-incorporation and post-incorporation code, trademarks, domains, and product assets vest exclusively in the Company.' },
        { heading: 'Decision-Making & Deadlock', body: 'Reserved matters require unanimous consent; deadlocks escalate to neutral mediation/arbitration in [City].' },
      ]
    ),
  },

  // ======================== 3. LEGAL, COMPLIANCE & INVESTMENTS (16) ========================
  {
    id: 'tpl-nda',
    slug: 'nda',
    title: 'Non-Disclosure Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'One-way confidentiality agreement protecting sensitive product, customer, pricing, and technical disclosures.',
    description: 'Standard unilateral NDA used when sharing proprietary architecture, financials, or commercial terms with vendors, agencies, or prospective hires.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership', 'Sole Proprietorship'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['Legal', 'NDA', 'Confidentiality'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: true,
    displayOrder: 14,
    versions: ['Private Limited', 'LLP / General'],
    markdownContent: legalDoc(
      'Non-Disclosure Agreement (Unilateral)',
      '- **Disclosing Party:** [Startup Legal Name]\n- **Receiving Party:** [Recipient Legal Name]',
      [
        { heading: 'Definition of Confidential Information', body: 'Includes all non-public technical, source code, financial, customer, and strategic data disclosed orally, visually, or in writing.' },
        { heading: 'Non-Use & Non-Disclosure Obligations', body: 'Receiving Party shall use Confidential Information solely for [Purpose] and protect it using at least reasonable care.' },
        { heading: 'Exclusions & Term', body: 'Excludes publicly available or independently developed data. Confidentiality survives for [3] years post termination.' },
      ]
    ),
  },
  {
    id: 'tpl-spa',
    slug: 'share-purchase-agreement',
    title: 'Share Purchase Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Secondary share transfer agreement governing purchase price, closing mechanics, warranties, and share transfer deeds.',
    description: 'Used when existing shareholders transfer shares to incoming buyers/investors under Indian Companies Act, 2013.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['Legal', 'Investment', 'Shares', 'Secondary'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: true,
    displayOrder: 15,
    markdownContent: legalDoc(
      'Share Purchase Agreement (SPA)',
      '- **Seller:** [Selling Shareholder]\n- **Purchaser:** [Buyer Name]\n- **Company:** [Startup Private Limited, CIN]',
      [
        { heading: 'Sale & Purchase of Shares', body: 'Seller agrees to transfer [Number] equity/preference shares at ₹[Price/Share] for total consideration of ₹[Total].' },
        { heading: 'Conditions Precedent & Closing', body: 'Completion requires Board approval, execution of SH-4 share transfer form, stamp duty payment, and register update.' },
        { heading: 'Seller Representations & Warranties', body: 'Seller warrants clear, unencumbered legal title to the Sale Shares.' },
      ]
    ),
  },
  {
    id: 'tpl-bank-resolution',
    slug: 'bank-resolution',
    title: 'Board Resolution for Bank Account',
    category: 'Legal, Compliance & Investments',
    summary: 'Certified Board Resolution extract authorizing opening and operation of a startup corporate current account.',
    description: 'Required by Indian banks during current account opening for newly incorporated Private Limited companies.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Compliance', 'Banking', 'Board Resolution', 'ROC'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 16,
    markdownContent: legalDoc(
      'Certified True Copy — Board Resolution for Bank Account Opening',
      '- **Company:** [Startup Private Limited] (CIN: [CIN])\n- **Meeting Date & Venue:** [Date, Registered Office]',
      [
        { heading: 'Authorization to Open Account', body: '"RESOLVED THAT a current bank account in the name of [Company Name] be opened with [Bank Name, Branch] and the bank be instructed to honour cheques/electronic instructions signed by [Director(s) Name] [severally/jointly]."' },
        { heading: 'Digital & NetBanking Access', body: '"RESOLVED FURTHER THAT [Authorized Signatory] is authorized to apply for corporate internet banking, UPI/payment gateway settlement, and submit KYC documents."' },
      ]
    ),
  },
  {
    id: 'tpl-gst-resolution',
    slug: 'gst-resolution',
    title: 'Board Resolution for GST',
    category: 'Legal, Compliance & Investments',
    summary: 'Board resolution appointing the Authorized Signatory for GST registration, returns, and portal filings.',
    description: 'Mandatory attachment uploaded on the GST Portal when applying for GSTIN for a Private Limited startup.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Compliance', 'GST', 'Tax', 'Board Resolution'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 17,
    markdownContent: legalDoc(
      'Certified True Copy — Board Resolution for GST Registration',
      '- **Company:** [Startup Private Limited] (CIN: [CIN])',
      [
        { heading: 'Authorization for GST Filings', body: '"RESOLVED THAT [Director / Officer Name, PAN] be and is hereby appointed as Authorized Signatory for obtaining GST registration in [State] and signing returns, applications, and responses before GST authorities."' },
        { heading: 'Certification', body: 'Certified True Copy signed by two Directors / Company Secretary.' },
      ]
    ),
  },
  {
    id: 'tpl-commercial-lease',
    slug: 'commercial-lease-agreement',
    title: 'Commercial Lease Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Office/co-working lease agreement specifying monthly rent, security deposit, lock-in, escalation, and GST/TDS terms.',
    description: 'Covers startup office premises, municipal compliance, maintenance charges, and notice for early exit.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership', 'Sole Proprietorship'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['Legal', 'Office', 'Lease'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 18,
    markdownContent: legalDoc(
      'Commercial Office Lease Agreement',
      '- **Lessor (Landlord):** [Owner Name]\n- **Lessee (Startup):** [Startup Legal Name]',
      [
        { heading: 'Premises & Lease Term', body: 'Lessor leases [Sq. Ft. / Address] for commercial office use for [11 / 36] months commencing [Start Date].' },
        { heading: 'Rent, Escalation & Security Deposit', body: 'Monthly rent of ₹[Amount] (subject to TDS under Sec 194I if applicable), annual escalation of [5–7]%, and refundable security deposit of ₹[Deposit].' },
        { heading: 'Lock-In & Termination', body: 'Initial lock-in of [6 / 12] months; thereafter [2] months written notice by either party.' },
      ]
    ),
  },
  {
    id: 'tpl-non-compete',
    slug: 'non-compete-agreement',
    title: 'Confidentiality and Non-Compete Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Protective covenant governing trade secrets, IP, non-solicitation, and reasonable exclusivity obligations.',
    description: 'Structured for key executives, contractors, or founders in alignment with Indian Contract Act enforceability principles.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['Legal', 'Confidentiality', 'IP'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 19,
    markdownContent: legalDoc(
      'Confidentiality & Non-Compete Agreement',
      '- **Company:** [Startup Legal Name]\n- **Recipient / Key Individual:** [Full Name]',
      [
        { heading: 'Strict Confidentiality', body: 'Covers source code, algorithms, customer lists, pricing models, and unpublished roadmap items.' },
        { heading: 'Exclusivity During Engagement & Non-Solicit', body: 'During engagement, Individual shall not work for or advise direct competitors, and for [12] months thereafter shall not solicit Company staff or clients.' },
      ]
    ),
  },
  {
    id: 'tpl-ip-assignment',
    slug: 'confidentiality-ip-agreement',
    title: 'Confidentiality & Intellectual Property Assignment Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'PIIA agreement ensuring all code, patents, designs, and brand assets belong cleanly to the startup entity.',
    description: 'Crucial diligence document requested by angel investors and VCs to confirm zero third-party IP leakage.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['IP', 'PIIA', 'Diligence', 'Legal'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 20,
    markdownContent: legalDoc(
      'Confidentiality & IP Assignment (PIIA) Agreement',
      '- **Company:** [Startup Legal Name]\n- **Contributor / Employee:** [Full Name]',
      [
        { heading: 'Present Assignment of Inventions', body: 'Contributor irrevocably assigns worldwide right, title, and interest in all inventions, software, designs, and copyrightable works conceived for the Company.' },
        { heading: 'Prior Inventions Schedule', body: 'Contributor lists any pre-existing personal projects in Schedule B so boundaries are unambiguous.' },
        { heading: 'Moral Rights Waiver & Assistance', body: 'Contributor agrees to sign patent/copyright filings required to register Company IP.' },
      ]
    ),
  },
  {
    id: 'tpl-consultancy',
    slug: 'consultancy-agreement',
    title: 'Consultancy Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Independent contractor agreement defining scope of deliverables, milestones, GST invoicing, and IP ownership.',
    description: 'Used when startups engage freelance engineers, designers, fractional CFOs, or growth consultants.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership', 'Sole Proprietorship'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Consultants', 'Freelance', 'Contract'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 21,
    markdownContent: legalDoc(
      'Independent Consultancy Agreement',
      '- **Client:** [Startup Legal Name]\n- **Consultant:** [Consultant Name / Entity, PAN/GSTIN]',
      [
        { heading: 'Scope & Independent Status', body: 'Consultant delivers [Deliverables] as an independent contractor—not an employee or agent of the Company.' },
        { heading: 'Fees & TDS', body: 'Fee of ₹[Amount] payable against valid invoice within [15] days, net of applicable TDS under Section 194J.' },
        { heading: 'Work-for-Hire IP', body: 'All deliverables paid for under this Agreement vest solely in the Client.' },
      ]
    ),
  },
  {
    id: 'tpl-engagement-agreement',
    slug: 'engagement-agreement',
    title: 'Engagement Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Service engagement contract outlining SLA deliverables, commercial fees, liability caps, and termination.',
    description: 'B2B client/partner engagement agreement for startup pilots, agency engagements, or enterprise onboarding.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['B2B', 'Engagement', 'SLA'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 22,
    markdownContent: legalDoc(
      'Master Service Engagement Agreement',
      '- **Service Provider:** [Provider Name]\n- **Client:** [Client Name]',
      [
        { heading: 'Services & Statement of Work', body: 'Provider delivers services set out in SOW-1 according to agreed milestones.' },
        { heading: 'Payment & Late Interest', body: 'Invoices due within [15 / 30] days of receipt.' },
        { heading: 'Limitation of Liability', body: 'Aggregate liability under this engagement is capped at fees paid in the preceding [6 / 12] months.' },
      ]
    ),
  },
  {
    id: 'tpl-loi',
    slug: 'letter-of-intent',
    title: 'Letter of Intent',
    category: 'Legal, Compliance & Investments',
    summary: 'Non-binding commercial or pilot LOI expressing customer/partner intent prior to a definitive contract.',
    description: 'Helpful for B2B startups proving early customer demand to accelerators, grants, and seed investors.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Sales', 'Pilot', 'LOI', 'Traction'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 23,
    markdownContent: legalDoc(
      'Non-Binding Letter of Intent (Pilot / Partnership)',
      '- **Startup:** [Startup Name]\n- **Prospective Partner / Customer:** [Organization Name]',
      [
        { heading: 'Proposed Collaboration / Pilot Scope', body: 'Both parties express good-faith intent to evaluate/deploy [Product] across [Scope/Users] for [Duration].' },
        { heading: 'Non-Binding Nature', body: 'Except for Confidentiality and Governing Law, this LOI is non-binding and subject to executing a definitive agreement.' },
      ]
    ),
  },
  {
    id: 'tpl-mutual-nda',
    slug: 'mutual-nda',
    title: 'Mutual Non-Disclosure Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Two-way NDA protecting confidential technical and commercial exchanges during partnerships, JVs, or M&A talks.',
    description: 'Balanced bilateral confidentiality agreement where both startups or enterprise partners share proprietary data.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['NDA', 'Partnerships', 'Bilateral'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 24,
    markdownContent: legalDoc(
      'Mutual Non-Disclosure Agreement',
      '- **Party A:** [Startup Legal Name]\n- **Party B:** [Counterparty Legal Name]',
      [
        { heading: 'Reciprocal Protection', body: 'Both parties owe identical duties of care regarding Confidential Information exchanged for [Purpose].' },
        { heading: 'Term & Return of Materials', body: 'Remains effective for [2] years; confidentiality obligations survive for [3] years.' },
      ]
    ),
  },
  {
    id: 'tpl-pre-sha',
    slug: 'pre-shareholder-agreement',
    title: 'Pre Shareholder Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Interim pre-SHA framework aligning early angel/founder governance expectations before full round closing.',
    description: 'Captures board observer rights, information rights, and founder lock-in prior to formal SHA execution.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Pre-Seed', 'Seed'],
    tags: ['Fundraising', 'SHA', 'Governance'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 25,
    markdownContent: legalDoc(
      'Pre-Shareholder Alignment Agreement',
      '- **Founders:** [Names]\n- **Early Backers:** [Investor Names]\n- **Company:** [Startup Private Limited]',
      [
        { heading: 'Information Rights & Quarterly Reporting', body: 'Company shall share quarterly MIS covering cash runway, revenue, and key product milestones.' },
        { heading: 'Supercession by Definitive SHA', body: 'Upon completion of the priced equity round, this agreement stands superseded by the executed Shareholders Agreement.' },
      ]
    ),
  },
  {
    id: 'tpl-sha',
    slug: 'shareholders-agreement',
    title: 'Shareholders Agreement',
    category: 'Legal, Compliance & Investments',
    summary: 'Core governance agreement defining Board composition, affirmative voting rights, anti-dilution, ROFR, and drag/tag-along.',
    description: 'Foundational post-investment contract among founders, investors, and the Private Limited company.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['Fundraising', 'SHA', 'Investors', 'Governance'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 26,
    markdownContent: legalDoc(
      'Shareholders Agreement (SHA)',
      '- **Company:** [Startup Private Limited]\n- **Founders:** [Founder Names]\n- **Investors:** [Investor Entities]',
      [
        { heading: 'Board Composition & Quorum', body: 'Board shall comprise [X] Founder Directors and [Y] Investor Nominee Director(s).' },
        { heading: 'Reserved Matters (Affirmative Vote)', body: 'Key actions including M&A, new share issuance, debt above ₹[Limit], and business pivots require Investor consent.' },
        { heading: 'Transfer Restrictions, ROFR & Tag-Along', body: 'Shares are subject to founder lock-in, Right of First Refusal (ROFR), and pro-rata Tag-Along rights.' },
      ]
    ),
  },
  {
    id: 'tpl-termsheet-ccd',
    slug: 'termsheet-ccd',
    title: 'Term Sheet (CCD)',
    category: 'Legal, Compliance & Investments',
    summary: 'Non-binding term sheet for Compulsorily Convertible Debentures (CCD) covering valuation cap, discount, coupon, and conversion.',
    description: 'Widely used in Indian pre-seed/bridge rounds when deferring priced equity valuation to a qualified Series round.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Pre-Seed', 'Seed'],
    tags: ['Term Sheet', 'CCD', 'Fundraising', 'Convertible'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 27,
    markdownContent: legalDoc(
      'Term Sheet — Compulsorily Convertible Debentures (CCD)',
      '- **Issuer:** [Startup Private Limited]\n- **Lead Investor(s):** [Investor Name]',
      [
        { heading: 'Instrument & Amount', body: 'Issue of [Number] unsecured CCDs aggregating ₹[Amount], carrying nominal interest of [0.01%–8%] p.a.' },
        { heading: 'Conversion Triggers', body: 'Mandatory conversion upon Qualified Financing at lower of [Valuation Cap ₹] or [20]% discount, or at Long-Stop Date ([18–24] months).' },
        { heading: 'Exclusivity & Confidentiality', body: 'Non-binding except for [30]-day exclusivity, confidentiality, and governing law.' },
      ]
    ),
  },
  {
    id: 'tpl-termsheet-ccps',
    slug: 'termsheet-ccps',
    title: 'Term Sheet (CCPS)',
    category: 'Legal, Compliance & Investments',
    summary: 'Priced seed/Series-A term sheet for Compulsorily Convertible Preference Shares covering liquidation preference and anti-dilution.',
    description: 'Standard Indian VC investment instrument structure aligned with Companies Act, 2013 & FEMA pricing guidelines.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Seed', 'Early Growth', 'Growth'],
    tags: ['Term Sheet', 'CCPS', 'VC', 'Seed'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 28,
    markdownContent: legalDoc(
      'Term Sheet — Compulsorily Convertible Preference Shares (CCPS)',
      '- **Company:** [Startup Private Limited]\n- **Investors:** [Fund / Syndicate]',
      [
        { heading: 'Pre-Money Valuation & Investment', body: 'Investment of ₹[Amount] at a pre-money valuation of ₹[Valuation] (including an unallocated ESOP pool of [10]%).' },
        { heading: 'Liquidation Preference & Anti-Dilution', body: '1x non-participating liquidation preference; broad-based weighted-average anti-dilution protection.' },
        { heading: 'Conditions Precedent', body: 'Satisfactory legal/financial diligence, Valuation Certificate (Rule 11UA / FEMA), and execution of SHA & SSA.' },
      ]
    ),
  },
  {
    id: 'tpl-termsheet-equity',
    slug: 'term-sheet-equity',
    title: 'Term Sheet (Equity)',
    category: 'Legal, Compliance & Investments',
    summary: 'Direct equity investment term sheet for angel/seed rounds specifying share price, ESOP pool, governance, and closing steps.',
    description: 'Clear, founder-friendly term sheet for straight equity rounds with angel investors or syndicates.',
    howToUse: LEGAL_HOW_TO,
    entityTypes: ['Private Limited'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Term Sheet', 'Equity', 'Angel'],
    primaryFormat: 'DOCX / Markdown',
    isPopular: false,
    displayOrder: 29,
    markdownContent: legalDoc(
      'Term Sheet — Direct Equity Financing',
      '- **Company:** [Startup Private Limited]\n- **Investor(s):** [Angel / Fund Name]',
      [
        { heading: 'Round Size & Valuation', body: 'Subscription to [Number] Equity Shares at ₹[Price/Share] totalling ₹[Amount].' },
        { heading: 'Founder Vesting & ESOP Pool', body: 'Creation/expansion of ESOP pool to [10]% post-money; 4-year founder share vesting with 1-year cliff.' },
        { heading: 'Information & Pro-Rata Rights', body: 'Quarterly financial updates and pro-rata participation right in the next qualified round.' },
      ]
    ),
  },

  // ======================== 4. SALES & PARTNERSHIPS (2) ========================
  {
    id: 'tpl-purchase-order',
    slug: 'purchase-order-template',
    title: 'Purchase Order Template',
    category: 'Sales & Partnerships',
    summary: 'Clean B2B Purchase Order (PO) specifying vendor GSTIN, SKU line items, HSN/SAC, delivery schedule, and payment terms.',
    description: 'Helps startups formalize vendor procurement and enterprise pilot billing cleanly with audit-ready PO numbers.',
    howToUse: SALES_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership', 'Sole Proprietorship'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['Sales', 'Procurement', 'PO', 'B2B'],
    primaryFormat: 'XLSX / Markdown',
    isPopular: true,
    displayOrder: 30,
    markdownContent: `# Purchase Order (PO)

**PO Number:** [PO-2026-001] | **PO Date:** [DD Month YYYY]
**Buyer:** [Startup Legal Name] | **GSTIN:** [Buyer GSTIN]
**Vendor:** [Vendor Legal Name] | **GSTIN:** [Vendor GSTIN]

---

| # | Item / Service Description | HSN / SAC | Qty | Unit Price (₹) | Tax (GST %) | Line Total (₹) |
|---|---|---:|---:|---:|---:|---:|
| 1 | [Deliverable / SKU 1] | [9983] | 1 | [0.00] | 18% | [0.00] |

- **Subtotal:** ₹[0.00]
- **CGST / SGST / IGST:** ₹[0.00]
- **Grand Total:** ₹[0.00]

**Delivery Address:** [Office Address]
**Payment Terms:** [Net 15 / 30 days from valid invoice]
**Authorized Signatory:** _______________________`,
  },
  {
    id: 'tpl-basic-invoice',
    slug: 'basic-invoice-template',
    title: 'Basic Invoice Template',
    category: 'Sales & Partnerships',
    summary: 'GST-ready Indian startup tax invoice template with HSN/SAC, bank NEFT/UPI details, and itemized billing table.',
    description: 'Ready-to-customize invoice template for SaaS subscriptions, consulting retainers, and B2B pilot deliverables.',
    howToUse: SALES_HOW_TO,
    entityTypes: ['Private Limited', 'LLP', 'Partnership', 'Sole Proprietorship'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['Billing', 'Invoice', 'GST', 'Sales'],
    primaryFormat: 'XLSX / Markdown',
    isPopular: false,
    displayOrder: 31,
    markdownContent: `# Tax Invoice

**Invoice Number:** [INV-2026-001] | **Invoice Date:** [DD Month YYYY] | **Due Date:** [DD Month YYYY]

**Billed By:** [Your Startup Legal Name], [Address]
**PAN:** [PAN] | **GSTIN:** [GSTIN or "Unregistered under threshold"]

**Billed To:** [Client Legal Name], [Client Address] | **Client GSTIN:** [GSTIN]

---

| # | Description | HSN / SAC | Qty | Rate (₹) | Tax (%) | Amount (₹) |
|---|---|---:|---:|---:|---:|---:|
| 1 | [Product / Service Line Item] | [998314] | 1 | [0.00] | 18% | [0.00] |

- **Taxable Value:** ₹[0.00]
- **Total GST:** ₹[0.00]
- **Invoice Total:** ₹[0.00]

**Bank Transfer Details:**
Account Name: [Startup Legal Name] | Bank: [Bank Name] | A/C: [Number] | IFSC: [Code]`,
  },

  // ======================== 5. STARTUP PITCH DECKS (21) ========================
  {
    id: 'tpl-agritech-deck',
    slug: 'agri-tech-startup-pitch-deck',
    title: 'Agri Tech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide investor deck framework tailored for farm-input marketplaces, precision agriculture, and agri-supply chains.',
    description: 'Structured around FPO/mandi unit economics, seasonal yield improvement, and rural distribution moats.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'AgriTech', 'Fundraising'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 32,
    markdownContent: pitchDeckDoc(
      'Agri Tech Pitch Deck',
      'AgriTech & Food Supply Chain',
      'Fragmented farm-to-mandi value chains, post-harvest wastage, and unpredictable input pricing for Indian farmers.',
      'Full-stack advisory, IoT/satellite yield scoring, or direct B2B mandi linkage improving farmer net realization.',
      'Take-rate per tonne, input gross margin, farmer repeat crop-cycle retention, and working-capital cycle.',
      'FPO partnerships, village-level agri-entrepreneurs, and regional mandi hub expansion.'
    ),
  },
  {
    id: 'tpl-ai-stylist-deck',
    slug: 'ai-personal-stylist-startup-pitch-deck',
    title: 'AI Personal Stylist Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide investor deck for AI personalization, virtual try-on, and curated fashion/beauty commerce startups.',
    description: 'Highlights conversion lift, return-rate reduction, computer vision accuracy, and repeat basket metrics.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'AI', 'Consumer', 'Fashion'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 33,
    markdownContent: pitchDeckDoc(
      'AI Personal Stylist Pitch Deck',
      'Consumer AI & FashionTech',
      'High fashion e-commerce return rates (25–35%) and choice overload reducing discovery-to-checkout conversion.',
      'Multimodal AI stylist matching body profile, occasion, and wardrobe history with instant curated looks.',
      'Affiliate/direct GMV margin, B2B SaaS SDK pricing, CAC payback, and 90-day repeat purchase rate.',
      'Creator lookbooks, D2C brand Shopify plugins, and social try-on sharing loops.'
    ),
  },
  {
    id: 'tpl-carpooling-deck',
    slug: 'carpooling-services-startup-pitch-deck',
    title: 'Carpooling / Mobility Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide framework for shared urban commute, EV ride-sharing, and enterprise employee mobility platforms.',
    description: 'Focuses on corridor density, match-rate liquidity, safety verification, and per-km unit economics.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'Mobility', 'Marketplace'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 34,
    markdownContent: pitchDeckDoc(
      'Carpooling / Mobility Pitch Deck',
      'Urban Mobility & Shared Transit',
      'Peak-hour metro congestion, single-occupancy commute costs, and unreliable last-mile transit in Tier-1/2 hubs.',
      'Verified peer/corporate route matching optimizing empty seats along recurring IT-corridor commutes.',
      'Commission per seat, corporate subscription per employee, match completion %, and weekly active riders.',
      'Tech-park enterprise tie-ups, university clusters, and corridor-by-corridor density seeding.'
    ),
  },
  {
    id: 'tpl-cleantech-deck',
    slug: 'clean-tech-startup-pitch-deck',
    title: 'Clean Tech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide investor & grant deck for battery recycling, solar microgrids, water treatment, and industrial efficiency.',
    description: 'Balances hardware TRL milestones, pilot ROI for industrial buyers, and non-dilutive grant/debt leverage.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'CleanTech', 'Hardware'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 35,
    markdownContent: pitchDeckDoc(
      'Clean Tech Pitch Deck',
      'CleanTech & Industrial Sustainability',
      'Rising industrial energy/water compliance costs and inefficient legacy waste/grid infrastructure.',
      'Modular clean-tech hardware/software lowering kWh, water, or material loss with measurable ROI.',
      'Hardware capex + recurring AMC/SaaS, customer payback months, and unit BOM reduction at scale.',
      'Industrial cluster pilots, ESG procurement mandates, and DST/BIRAC/SIDBI blended capital.'
    ),
  },
  {
    id: 'tpl-climatetech-deck',
    slug: 'climate-tech-startup-pitch-deck',
    title: 'Climate Tech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for decarbonization, carbon MRV, EV infrastructure, and climate-resilience platforms.',
    description: 'Covers emissions-reduction quantification, regulatory drivers (CBAM/ESG), and enterprise contract structure.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'ClimateTech', 'ESG'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 36,
    markdownContent: pitchDeckDoc(
      'Climate Tech Pitch Deck',
      'ClimateTech & Carbon Infrastructure',
      'Enterprises lack auditable Scope 1–3 emissions tracking and affordable decarbonization pathways.',
      'Automated carbon accounting, grid/fleet optimization, or low-carbon material substitution.',
      'ARR per enterprise site, verified tCO2e abated, gross margin, and multi-year contract retention.',
      'Export-oriented manufacturers (CBAM), ESG consultants, and climate-focused institutional pilots.'
    ),
  },
  {
    id: 'tpl-consumertech-deck',
    slug: 'consumer-tech-startup-pitch-deck',
    title: 'Consumer Tech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide pitch deck for mobile-first consumer apps, community platforms, and vernacular India digital products.',
    description: 'Centers on organic acquisition, D1/D7/D30 retention curves, and crisp monetization levers.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'Consumer', 'Mobile'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 37,
    markdownContent: pitchDeckDoc(
      'Consumer Tech Pitch Deck',
      'Consumer Internet & Social',
      'Generic global apps fail to serve vernacular habits, high-frequency micro-needs, or trust gaps in India.',
      'Mobile-native consumer experience delivering daily utility or community engagement in under 60 seconds.',
      'DAU/MAU ratio, D30 cohort retention, organic K-factor, ARPU, and blended CAC.',
      'Campus ambassadors, short-video viral loops, and referral rewards.'
    ),
  },
  {
    id: 'tpl-dating-app-deck',
    slug: 'dating-app-startup-pitch-deck',
    title: 'Dating App Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide investor deck for curated social discovery, interest-based matching, and high-trust dating apps.',
    description: 'Addresses gender-ratio balance, safety verification, conversion to paid tiers, and city-by-city launch.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'Social', 'Consumer'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 38,
    markdownContent: pitchDeckDoc(
      'Dating App Pitch Deck',
      'Social Discovery & Relationships',
      'Swipe fatigue, fake profiles, and low-intent matching driving high churn on legacy dating apps.',
      'Verified, interest-curated or event-first matching creating higher real-world conversation rates.',
      'Paid subscriber conversion %, ARPPU, gender ratio balance, and match-to-chat conversion.',
      'Invite-only metro launches, curated offline mixers, and creator partnerships.'
    ),
  },
  {
    id: 'tpl-edtech-deck',
    slug: 'edtech-startup-pitch-deck',
    title: 'EdTech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for cohort-based upskilling, AI tutoring, test-prep, and B2B campus/enterprise learning.',
    description: 'Emphasizes learner completion rates, placement/learning outcomes, and sustainable low-CAC acquisition.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'EdTech', 'Learning'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 39,
    markdownContent: pitchDeckDoc(
      'EdTech Pitch Deck',
      'EdTech & Workforce Upskilling',
      'Low completion rates on passive video courses and high employer skill gaps among graduates.',
      'Outcome-driven cohort/AI-adaptive learning with real projects, mentor feedback, and verified credentials.',
      'Course gross margin, learner completion %, NPS, refund rate, and CAC-to-LTV.',
      'College institutional partnerships, free diagnostic assessments, and alumni placement proof.'
    ),
  },
  {
    id: 'tpl-furniture-renting-deck',
    slug: 'furniture-renting-startup-pitch-deck',
    title: 'Furniture Renting Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for circular furniture/appliance subscriptions, asset financing, and reverse-logistics unit economics.',
    description: 'Breaks down asset payback months, refurbishment cost, utilization %, and debt/equity capital efficiency.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'Subscriptions', 'Commerce'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 40,
    markdownContent: pitchDeckDoc(
      'Furniture Renting Pitch Deck',
      'Circular Commerce & Subscriptions',
      'Young urban professionals relocate frequently and face high upfront furniture capex and resale losses.',
      'Flexible monthly furniture & appliance subscriptions with 48-hour delivery, swap, and pickup.',
      'Asset utilization %, average tenure (months), payback period on BOM, and refurbishment cost %.',
      'Co-living partnerships, relocation portals, and neighborhood cluster fulfillment.'
    ),
  },
  {
    id: 'tpl-hrtech-deck',
    slug: 'hr-tech-startup-pitch-deck',
    title: 'HR Tech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for AI recruiting, compliance/payroll automation, blue-collar staffing, and employee retention.',
    description: 'Highlights time-to-hire savings, ACV expansion, and sticky workflow integration.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'HRTech', 'B2B SaaS'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 41,
    markdownContent: pitchDeckDoc(
      'HR Tech Pitch Deck',
      'HRTech & Workforce SaaS',
      'Manual resume screening, fragmented statutory compliance, and high early attrition drain HR teams.',
      'Automated screening, skill verification, or India-compliant payroll/onboarding in one workflow.',
      'Net Dollar Retention (NDR), ACV per employer, time-to-hire reduction %, and gross margin.',
      'Founder-led mid-market outbound, ATS integrations, and HR community playbooks.'
    ),
  },
  {
    id: 'tpl-legaltech-deck',
    slug: 'legal-tech-startup-pitch-deck',
    title: 'Legal Tech Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for AI contract review, automated corporate compliance, IP filing, and legal ops workflows.',
    description: 'Focuses on accuracy benchmarks, turnaround reduction, and high-value enterprise/SMB retention.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'LegalTech', 'AI', 'B2B'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 42,
    markdownContent: pitchDeckDoc(
      'Legal Tech Pitch Deck',
      'LegalTech & RegTech',
      'Slow, expensive manual contract redlining and missed statutory/ROC deadlines create heavy SME risk.',
      'Domain-tuned AI drafting, clause risk scoring, and automated compliance tracking.',
      'ACV, seat expansion, document turnaround reduction (hours -> minutes), and churn < 5%.',
      'CA/CS partner channels, startup ecosystem bundles, and in-house counsel pilots.'
    ),
  },
  {
    id: 'tpl-logistics-deck',
    slug: 'logistics-startup-pitch-deck',
    title: 'Logistics Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for B2B freight aggregation, cold-chain visibility, hyperlocal delivery, and warehouse automation.',
    description: 'Covers corridor utilization, on-time SLA %, take-rate economics, and enterprise shipper retention.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'Logistics', 'Supply Chain'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 43,
    markdownContent: pitchDeckDoc(
      'Logistics Pitch Deck',
      'Logistics & Supply Chain Tech',
      'Empty return miles, opaque freight pricing, and high last-mile RTO losses hurt Indian shippers.',
      'Real-time dispatch optimization, telematics visibility, and automated carrier/route matching.',
      'Gross margin per shipment, empty-mile reduction %, on-time SLA %, and monthly shipper GMV.',
      'Industrial hub anchors, D2C aggregator APIs, and fleet owner onboarding.'
    ),
  },
  {
    id: 'tpl-manufacturing-deck',
    slug: 'manufacturing-startup-pitch-deck',
    title: 'Manufacturing Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for contract manufacturing marketplaces, factory IoT/MES, and Industry 4.0 precision supply.',
    description: 'Demonstrates vendor QA moat, lead-time compression, order book visibility, and working-capital turnover.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'Manufacturing', 'Industry 4.0'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 44,
    markdownContent: pitchDeckDoc(
      'Manufacturing Pitch Deck',
      'Smart Manufacturing & B2B Supply',
      'OEMs struggle with fragmented MSME supplier discovery, inconsistent tolerances, and unpredictable lead times.',
      'Digitally networked manufacturing platform offering instant DFM quoting, QA telemetry, and on-time delivery.',
      'Order value, take-rate / gross margin, repeat OEM order share, and defect rate < 0.5%.',
      'Direct OEM procurement teams, Make-in-India export buyers, and cluster onboarding.'
    ),
  },
  {
    id: 'tpl-nocode-deck',
    slug: 'no-code-startup-pitch-deck',
    title: 'No-Code Design Tool Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for visual builders, workflow automation, internal tool studios, and AI app generators.',
    description: 'Showcases PLG adoption velocity, template ecosystem flywheel, and free-to-paid team upgrades.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'No-Code', 'DevTools', 'SaaS'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 45,
    markdownContent: pitchDeckDoc(
      'No-Code Design Tool Pitch Deck',
      'No-Code & Product Creation SaaS',
      'Engineering bottlenecks delay shipping internal tools, landing pages, and MVP workflows by weeks.',
      'Visual drag-and-drop + AI prompt studio publishing production-ready apps and automations in minutes.',
      'Weekly active builders, free-to-pro conversion %, team seat expansion, and NDR.',
      'Product Hunt / community templates, agency partner tiers, and showcase-driven organic loops.'
    ),
  },
  {
    id: 'tpl-payment-card-deck',
    slug: 'payment-card-startup-pitch-deck',
    title: 'Payment Card Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for corporate spend cards, UPI-linked credit products, and expense-management FinTechs.',
    description: 'Addresses interchange economics, underwriting/risk guardrails, RBI-compliant partner banking, and TPV growth.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'FinTech', 'Cards', 'Payments'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 46,
    markdownContent: pitchDeckDoc(
      'Payment Card Pitch Deck',
      'FinTech & Corporate Spend',
      'Founders and finance teams lose hours reconciling fragmented reimbursements, vendor cards, and GST receipts.',
      'Smart corporate cards + automated approval rules, real-time spend analytics, and accounting sync.',
      'Monthly TPV, net interchange + SaaS fee bps, default/NPA rate, and active card retention.',
      'Startup & SME accounting firm channels, co-branded ecosystem perks, and CFO outbound.'
    ),
  },
  {
    id: 'tpl-plant-protein-deck',
    slug: 'plant-based-protein-startup-pitch-deck',
    title: 'Plant-Based Protein Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide D2C/FoodTech deck covering taste parity, clean-label formulation, retail velocity, and repeat cohorts.',
    description: 'Balanced around retail turns per store, quick-commerce unit economics, and co-packing scalability.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'FoodTech', 'D2C'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 47,
    markdownContent: pitchDeckDoc(
      'Plant-Based Protein Pitch Deck',
      'FoodTech & Clean Nutrition D2C',
      '70%+ of Indian diets are protein-deficient, yet existing supplements cause bloating or lack familiar flavours.',
      'Clean-label, localized plant protein formulations delivering complete amino profile and great taste.',
      'Gross margin (55%+), 60-day repeat rate, quick-commerce velocity, and blended ROAS.',
      'Quick-commerce (Blinkit/Zepto), fitness studio sampling, and nutritionist advocacy.'
    ),
  },
  {
    id: 'tpl-quickcommerce-deck',
    slug: 'quickcommerce-startup-pitch-deck',
    title: 'Quick Commerce Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for vertical 15–30 min delivery, dark-store micro-fulfillment, and niche rapid retail.',
    description: 'Focuses on dark-store breakeven orders/day, AOV expansion, rider utilization, and inventory shrink.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'QuickCommerce', 'Retail'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 48,
    markdownContent: pitchDeckDoc(
      'Quick Commerce Pitch Deck',
      'Vertical Quick Commerce',
      'Horizontal quick-commerce apps lack specialized curation, cold-chain care, or expert discovery in [Vertical].',
      'Micro-warehouse network delivering curated high-margin [Vertical] SKUs under [20] minutes.',
      'AOV (₹), dark-store contribution margin, orders/rider/hour, and dark-store payback months.',
      'Hyperlocal radius geo-ads, apartment community activations, and high-frequency essentials.'
    ),
  },
  {
    id: 'tpl-retail-deck',
    slug: 'retail-startup-pitch-deck',
    title: 'Retail Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for omnichannel retail brands, kirana-tech enablement, and modern store POS/inventory platforms.',
    description: 'Details store-level payback, same-store sales growth (SSSG), and omnichannel customer LTV.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'Retail', 'Omnichannel'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 49,
    markdownContent: pitchDeckDoc(
      'Retail Pitch Deck',
      'Omnichannel & RetailTech',
      'Offline retailers lack real-time inventory visibility and digital loyalty, limiting margin and repeat traffic.',
      'Unified omnichannel storefront + smart store operations improving sell-through and customer retention.',
      'Store-level EBITDA, inventory days, SSSG %, and digital vs. offline repeat mix.',
      'Anchor mall/high-street flagships paired with regional franchise or SaaS dealer rollout.'
    ),
  },
  {
    id: 'tpl-saas-deck',
    slug: 'saas-startup-pitch-deck',
    title: 'SaaS Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: 'Classic 12-slide B2B SaaS investor deck covering ARR waterfall, ACV, NRR, payback, and enterprise GTM.',
    description: 'Benchmark structure built for Indian SaaS founders pitching domestic or US/global seed and Series A funds.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed', 'Early Growth', 'Growth'],
    tags: ['Pitch Deck', 'SaaS', 'B2B', 'ARR'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 50,
    markdownContent: pitchDeckDoc(
      'SaaS Pitch Deck',
      'B2B SaaS & Cloud Software',
      'Teams waste hours stitching legacy spreadsheets and point tools together with zero auditability.',
      'Purpose-built cloud workflow automating [Core Process] with API-first integrations and instant ROI.',
      'MRR/ARR growth, ACV, Gross Margin (80%+), CAC Payback (< 12 mo), Logo Churn, and NRR (> 115%).',
      'Product-led self-serve funnel + targeted outbound SDRs for mid-market/US expansion.'
    ),
  },
  {
    id: 'tpl-semiconductor-deck',
    slug: 'semiconductor-startup-pitch-deck',
    title: 'Semiconductor Technology Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deep-tech deck for fabless chip design, RISC-V IP cores, EDA tools, and packaging/testing startups.',
    description: 'Structures tape-out milestones, IP licensing/royalty economics, DLI/ISM government support, and OEM design wins.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Pre-Seed', 'Seed', 'Early Growth'],
    tags: ['Pitch Deck', 'DeepTech', 'Semiconductor', 'Hardware'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 51,
    markdownContent: pitchDeckDoc(
      'Semiconductor Technology Pitch Deck',
      'DeepTech & Semiconductor Design',
      'Edge AI, telecom, and automotive OEMs face power/latency bottlenecks and supply-chain dependency on legacy silicon.',
      'Custom [ASIC / IP Core / EDA] architecture delivering [X]x performance-per-watt improvement.',
      'NRE + IP licensing fees + per-unit silicon royalty at volume tape-out.',
      'India Semiconductor Mission (ISM) DLI grants, foundry shuttle runs, and Tier-1 OEM design-ins.'
    ),
  },
  {
    id: 'tpl-software-plugin-deck',
    slug: 'software-plugin-startup-pitch-deck',
    title: 'Software Plugin Pitch Deck',
    category: 'Startup Pitch Decks',
    summary: '12-slide deck for Shopify/Figma/VS Code/Browser extensions and ecosystem-native developer or commerce plugins.',
    description: 'Highlights marketplace organic installs, low-CAC distribution leverage, and expansion into standalone SaaS.',
    howToUse: PITCH_HOW_TO,
    entityTypes: ['Startup/General'],
    startupStages: ['Idea', 'Pre-Seed', 'Seed'],
    tags: ['Pitch Deck', 'Plugin', 'Marketplace', 'SaaS'],
    primaryFormat: 'PPTX / Markdown',
    isPopular: false,
    displayOrder: 52,
    markdownContent: pitchDeckDoc(
      'Software Plugin Pitch Deck',
      'Ecosystem Plugins & Micro-SaaS',
      'Users of [Host Platform] hit recurring workflow gaps that native features ignore.',
      'Lightweight 1-click plugin embedding natively inside [Host Platform] to automate [Job] without switching tabs.',
      'Marketplace install-to-paid %, MRR, near-zero CAC via app store ranking, and 12-month retention.',
      'App store SEO, integration tutorials, and cross-platform expansion.'
    ),
  },
];
