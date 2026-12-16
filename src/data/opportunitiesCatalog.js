/**
 * Helpers for normalizing published ecosystem opportunities from the public API.
 *
 * `opportunities.opportunities` (GET /api/opportunities) is the single source of
 * truth for curated grants, investors, accelerators, programs and other ecosystem
 * content. This module never injects fabricated, sample or fallback records —
 * when the API has no published data, consumers should render an intentional
 * empty state instead.
 */

const PUBLISHED_LIST_KEYS = ['opportunities'];

function isPublished(item) {
  if (!item || typeof item !== 'object') return false;
  if (!item.status) return true;
  return String(item.status).toUpperCase() === 'PUBLISHED';
}

export function getPublishedOpportunities(opportunities = {}) {
  if (!opportunities || typeof opportunities !== 'object') return [];
  const list = PUBLISHED_LIST_KEYS.map((key) => opportunities[key]).find((value) =>
    Array.isArray(value)
  );
  if (!list) return [];
  return list.filter(isPublished).map((item) => ({ ...item }));
}

export function normalizeOpportunity(opportunity = {}) {
  return {
    id: opportunity.id,
    title: opportunity.title || '',
    name: opportunity.title || '',
    type: opportunity.type || '',
    category: opportunity.type || '',
    organization: opportunity.organization || '',
    provider: opportunity.organization || '',
    description: opportunity.description || '',
    fundingSupport: opportunity.funding_info || opportunity.description || '',
    fundingAmount: opportunity.funding_info || '',
    eligibility: opportunity.eligibility || '',
    officialWebsite:
      opportunity.application_url || opportunity.website || opportunity.source_reference || '',
    website: opportunity.website || '',
    applicationUrl: opportunity.application_url || '',
    deadline: opportunity.deadline || '',
    location: opportunity.location || '',
    stage: opportunity.startup_stage || '',
    industry: opportunity.industry || '',
    tags: Array.isArray(opportunity.tags) ? opportunity.tags : [],
    logoUrl: opportunity.logo_url || '',
    featured: Boolean(opportunity.featured),
  };
}
