import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';

export function parseJsonArr(v) {
  if (Array.isArray(v)) return v;
  try {
    const parsed = JSON.parse(v || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizeOpportunity(g) {
  const sectors = parseJsonArr(g.sectors_json);
  const stages = parseJsonArr(g.stages_json);
  const isIncubator = g.category === 'Incubator' || g.grant_type === 'Incubation';
  const isAccelerator = g.category === 'Accelerator';
  const isScheme =
    g.category === 'Government Scheme' ||
    (!isIncubator && !isAccelerator && g.grant_type === 'Government Grant');
  const isGrant =
    !isIncubator &&
    !isAccelerator &&
    (g.category === 'Grant' || (g.grant_type || '').toLowerCase().includes('grant'));

  return {
    id: g.id,
    title: g.title || 'Untitled Program',
    provider: g.provider || '',
    category: g.category || 'Grant',
    grantType: g.grant_type || g.category || 'Grant',
    description: g.description || g.support_summary || '',
    supportSummary: g.support_summary || '',
    support: g.funding_amount || g.offer_text || g.support_summary || '',
    eligibility: g.eligibility || '',
    deadline: g.deadline || '',
    openingDate: g.opening_date || '',
    location: g.location_restriction || 'India',
    sector: g.industry || sectors[0] || '',
    sectors,
    stage: g.startup_stage || stages[0] || '',
    stages,
    status: g.status || 'Open',
    verificationStatus: g.verification_status || '',
    officialWebsite: g.application_url || g.source_url || g.website || '',
    detailRoute: `/opportunities/${encodeURIComponent(g.id)}`,
    isIncubator,
    isAccelerator,
    isScheme,
    isGrant,
  };
}

export function useEcosystemData(initialOpportunities) {
  const [raw, setRaw] = useState(
    initialOpportunities || { grants: [], investors: [], mentors: [], experts: [], dataSources: [] }
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(() => {
    setLoading(true);
    setError(false);
    api
      .getOpportunities({ includeClosed: true })
      .then((res) => {
        if (res) setRaw(res);
      })
      .catch(() => {
        setError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const normalized = useMemo(() => {
    const publishedOps = (raw?.grants || [])
      .filter((g) => (g.publish_status || 'Published') === 'Published')
      .map(normalizeOpportunity);

    return {
      grants: publishedOps.filter((o) => o.isGrant),
      schemes: publishedOps.filter((o) => o.isScheme),
      incubators: publishedOps.filter((o) => o.isIncubator),
      accelerators: publishedOps.filter((o) => o.isAccelerator),
      investors: Array.isArray(raw?.investors) ? raw.investors : [],
      mentors: Array.isArray(raw?.mentors) ? raw.mentors : [],
      experts: Array.isArray(raw?.experts) ? raw.experts : [],
      dataSources: Array.isArray(raw?.dataSources) ? raw.dataSources : [],
    };
  }, [raw]);

  return { ...normalized, loading, error, reload };
}
