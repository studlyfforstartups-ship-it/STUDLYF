import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { ErrorNote, LoadingNote, PanelHeader, StatusPill } from './WorkspaceBits';

const TILES = [
  { key: 'totalUsers', label: 'Total users', tab: 'approvals' },
  { key: 'founders', label: 'Founders', tab: 'approvals' },
  { key: 'investors', label: 'Investors', tab: 'approvals' },
  { key: 'mentors', label: 'Mentors', tab: 'approvals' },
  { key: 'experts', label: 'Experts', tab: 'approvals' },
  { key: 'publishedOpportunities', label: 'Published opportunities', tab: 'opportunities' },
  { key: 'draftOpportunities', label: 'Draft opportunities', tab: 'opportunities' },
  { key: 'applications', label: 'Applications', tab: 'applications' },
  { key: 'meetings', label: 'Meetings', tab: 'overview' },
  { key: 'messages', label: 'Messages', tab: 'overview' },
  { key: 'founderStories', label: 'Founder stories', tab: 'stories' },
  { key: 'pendingApprovals', label: 'Pending approvals', tab: 'approvals' },
];

export default function AdminDashboardPanel({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminStats();
      setStats(res);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load dashboard statistics.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Admin Portal"
        title="Platform Overview"
        description="Live counts computed directly from the STUDYLF database. No sample or placeholder statistics."
        right={stats ? <StatusPill status={`${stats.adminAccounts} admin account`} /> : null}
      />
      <ErrorNote message={error} onRetry={load} />
      {loading ? <LoadingNote label="Loading live platform statistics…" /> : stats ? (
        <>
          <div className="sw-stats">
            {TILES.map((tile) => (
              <button
                key={tile.key}
                type="button"
                onClick={() => onNavigate?.(tile.tab)}
                className="sw-card p-4 text-left transition-colors hover:border-[var(--accent)]"
              >
                <span className="sw-eyebrow block">{tile.label}</span>
                <span className="mt-2 block font-serif text-[30px] leading-none tabular-nums">{stats[tile.key] ?? 0}</span>
                <span className="mt-2 block text-[11px]" style={{ color: 'var(--accent-text)' }}>Manage →</span>
              </button>
            ))}
          </div>
          <div className="sw-grid-2 mt-5">
            <div className="sw-card p-4 sm:p-5">
              <h3 className="mb-2 font-serif text-xl">Direct management</h3>
              <p className="mb-3 text-[12.5px]" style={{ color: 'var(--text-muted)' }}>Open any CMS section to create, edit, publish, or moderate records.</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ['Opportunities CMS', 'opportunities'],
                  ['Applications', 'applications'],
                  ['Approvals & Users', 'approvals'],
                  ['Founder Stories', 'stories'],
                  ['Existing Operations', 'overview'],
                ].map(([label, tab]) => (
                  <button key={tab} type="button" className="sw-btn sw-btn-sm sw-btn-primary" onClick={() => onNavigate?.(tab)}>{label}</button>
                ))}
              </div>
            </div>
            <div className="sw-card p-4 sm:p-5">
              <h3 className="mb-2 font-serif text-xl">Content status</h3>
              <div className="space-y-1.5 text-[12.5px]">
                <p>Published opportunities: <strong>{stats.publishedOpportunities}</strong></p>
                <p>Draft opportunities: <strong>{stats.draftOpportunities}</strong></p>
                <p>Archived opportunities: <strong>{stats.archivedOpportunities}</strong></p>
                <p>Published founder stories: <strong>{stats.publishedStories}</strong> of {stats.founderStories}</p>
                <p>Conversations: <strong>{stats.conversations}</strong> · Messages: <strong>{stats.messages}</strong></p>
                <p>Admin accounts: <strong>{stats.adminAccounts}</strong> (single configured admin)</p>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
