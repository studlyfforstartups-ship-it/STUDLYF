export const TEMPLATE_CATEGORIES = [
  'All',
  'Fundraising',
  'Product & Discovery',
  'Team & Legal',
  'Growth',
];

export const STARTUP_TEMPLATES = [
  {
    id: 'seed-pitch-deck-outline',
    title: 'Seed Pitch Deck Outline (12 Slides)',
    category: 'Fundraising',
    format: 'Markdown / Text',
    summary:
      'Slide-by-slide narrative structure covering problem, solution, market sizing, traction, business model, and ask.',
    content: `# Seed Pitch Deck Outline (12 Slides)

1. Title & One-Line Positioning
   - Startup name, tagline, city hub, founder contact

2. Problem
   - Who experiences this pain, how often, and why current alternatives fail

3. Solution & Product
   - Core workflow, product screenshots, and 10x improvement

4. Why Now
   - Regulatory, technology, or market shift enabling this today

5. Market Opportunity (TAM / SAM / SOM)
   - Bottom-up Indian & global addressable market math

6. Business Model & Pricing
   - Who pays, pricing tiers, unit economics, gross margin

7. Traction & Validation
   - Revenue, active users, pilot commitments, retention cohorts

8. Go-To-Market Strategy
   - Repeatable acquisition channels and sales cycle

9. Competitive Landscape
   - Direct/indirect alternatives and your defensible wedge

10. Founding Team
    - Relevant domain experience and why this team wins

11. Financial Plan & 18-Month Milestones
    - Key hires, product milestones, and burn runway

12. The Ask
    - Target round size, instrument, and exact use of funds`,
  },
  {
    id: 'investor-data-room-checklist',
    title: 'Investor Data Room Checklist',
    category: 'Fundraising',
    format: 'Checklist',
    summary:
      'Essential corporate, financial, IP, and compliance documents angel investors and VCs request during diligence.',
    content: `# Investor Data Room Checklist

## 1. Corporate & Incorporation
- Certificate of Incorporation (COI) & Memorandum/Articles of Association (MOA/AOA)
- DPIIT Startup India Recognition Certificate (if registered)
- PAN, TAN, and GST registration details

## 2. Cap Table & Governance
- Current fully diluted cap table (founders, ESOP pool, angels, SAFEs/CCD/CCPS)
- Executed SHA / SSA / SAFE / Convertible Note agreements
- Board & shareholder resolutions

## 3. Financials & Metrics
- Historical P&L, balance sheet, and cash flow (audited or CA-certified)
- 18–24 month financial projection & burn-rate model
- Monthly cohort retention, CAC, LTV, and unit-economics sheet

## 4. Product, IP & Customer Proof
- Pitch deck (latest PDF) & product demo link
- Trademark, patent filings, or IP assignment agreements from founders/contractors
- Key customer contracts, LOIs, or pilot agreements`,
  },
  {
    id: 'customer-discovery-interview-guide',
    title: 'Customer Discovery Interview Guide',
    category: 'Product & Discovery',
    format: 'Interview Script',
    summary:
      'Non-leading questions to validate real customer pain, current workarounds, and willingness to pay.',
    content: `# Customer Discovery Interview Guide

## Rules for the Interview
- Ask about past behaviour, not hypothetical future promises.
- Listen 80% of the time; avoid pitching your product until the end.

## Core Questions
1. Walk me through the last time you had to deal with [problem area].
2. What was the hardest or most time-consuming part of that process?
3. What tools or workarounds are you using right now to solve it?
4. Roughly how much time or money does this issue cost your team each month?
5. Have you tried looking for a better solution? What stopped you from switching?
6. If a tool solved [specific pain] reliably, who else in your organization would need to approve it?`,
  },
  {
    id: 'one-page-executive-summary',
    title: 'One-Page Startup Executive Summary',
    category: 'Fundraising',
    format: 'Brief Template',
    summary:
      'Concise 1-page memo for warm investor introductions, grant applications, and incubator cohorts.',
    content: `# [Startup Name] — Executive Summary

**Location:** [City, State] | **Sector:** [Sector] | **Stage:** [Pre-Seed / Seed]
**Website:** [URL] | **Contact:** [Founder Name, Email]

## Problem
[2–3 sentences describing the specific customer pain and why existing solutions fall short.]

## Solution
[2–3 sentences explaining your product and measurable value proposition.]

## Traction & Milestones
- [Metric 1: e.g., active pilots / users / revenue]
- [Metric 2: e.g., retention or partner LOIs]

## Market & Business Model
[Bottom-up target market and how you price and capture revenue.]

## Founding Team
- [Founder 1 — Role, relevant background]
- [Founder 2 — Role, relevant background]

## Current Ask
[Raising ₹X / seeking pilot partners or incubator support for 12–18 month milestones.]`,
  },
  {
    id: 'founder-equity-vesting-worksheet',
    title: 'Co-Founder Equity & Vesting Worksheet',
    category: 'Team & Legal',
    format: 'Framework',
    summary:
      'Structured discussion guide for co-founder roles, 4-year vesting with 1-year cliff, and IP assignment.',
    content: `# Co-Founder Equity & Vesting Worksheet

## 1. Role & Commitment Alignment
- Full-time start date for each co-founder
- Primary ownership areas (Product/Tech, GTM/Sales, Operations/Finance)

## 2. Standard Vesting Terms to Discuss with Counsel
- Vesting schedule: 4 years total
- Cliff: 1-year cliff (25% vests after 12 months, remaining monthly/quarterly)
- Reverse vesting on founder shares if a co-founder departs early

## 3. IP & Governance Essentials
- Written IP assignment from all founders and early contractors to the company
- Decision-making tie-breaker and deadlock resolution rules`,
  },
  {
    id: 'gtm-launch-plan-template',
    title: '90-Day Go-To-Market Launch Plan',
    category: 'Growth',
    format: 'Playbook',
    summary:
      'Focused 90-day execution plan covering ICP definition, distribution channels, and weekly feedback loops.',
    content: `# 90-Day Go-To-Market Launch Plan

## Days 1–30: Narrow ICP & Messaging
- Define your Ideal Customer Profile (industry, team size, buyer role)
- Ship landing page + clear onboarding flow for first 20 design partners

## Days 31–60: Repeatable Acquisition Experiments
- Test 2 primary channels (e.g., outbound founder-led sales, ecosystem partnerships, content)
- Measure reply rate, demo-to-activation conversion, and onboarding time

## Days 61–90: Retention & Referral Loop
- Conduct structured check-ins with active users at Day 7 and Day 30
- Document case studies and refine pricing based on realized customer value`,
  },
];
