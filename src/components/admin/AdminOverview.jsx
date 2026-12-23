import React from 'react';
import { ArrowUpRight, Clock3, FileText, Film, Image as ImageIcon, Layers, ShieldCheck } from 'lucide-react';

import { api } from '../../services/api';
import { EmptyState, formatDateTime } from './ui';

function Metric({ label, value, footnote }) {
  return (
    <div className="cms-metric">
      <span className="cms-eyebrow">{label}</span>
      <div className="cms-metric-value">{Number.isFinite(value) ? value : 'No data'}</div>
      <p className="cms-metric-foot">{footnote}</p>
    </div>
  );
}

export function AdminOverview({ dashboard, onNavigate }) {
  const m = dashboard?.metrics || {};

  const groups = [
    {
      title: 'Founder Stories',
      icon: Film,
      section: 'stories',
      metrics: [
        { label: 'Published', value: m.founderStoriesPublished, footnote: 'Live in homepage carousel' },
        { label: 'Draft / Unpublished', value: m.founderStoriesUnpublished, footnote: 'Not visible publicly' },
      ],
    },
    {
      title: 'Ecosystem Content',
      icon: Layers,
      section: 'opportunity',
      metrics: [
        { label: 'Funding Opportunities', value: m.opportunitiesPublished, footnote: `${m.opportunitiesUnpublished || 0} unpublished` },
        { label: 'Accelerators & Programs', value: m.acceleratorsPublished, footnote: `${m.acceleratorsUnpublished || 0} unpublished` },
        { label: 'Investors (curated)', value: m.investorsPublished, footnote: `${m.investorsUnpublished || 0} unpublished` },
        { label: 'Mentors & Experts', value: m.mentorsPublished, footnote: `${m.mentorsUnpublished || 0} unpublished` },
        { label: 'Announcements', value: m.announcementsPublished, footnote: `${m.announcementsUnpublished || 0} unpublished` },
      ],
    },
    {
      title: 'Platform Records',
      icon: FileText,
      section: 'system',
      metrics: [
        { label: 'Startups in directory', value: m.startups, footnote: 'Registered + verified public records' },
        { label: 'Registered investor accounts', value: m.registeredInvestors, footnote: 'Platform accounts (not CMS entries)' },
        { label: 'CMS media files', value: m.mediaFiles, footnote: 'Stored in MongoDB GridFS / document store' },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <div className="cms-page-header">
        <div>
          <span className="cms-eyebrow">STUDLYF Operations</span>
          <h2 className="cms-page-title">Content Overview</h2>
          <p className="cms-page-subtitle">
            Live counts from the STUDLYF database. No estimates, activity feeds or sample analytics.
          </p>
        </div>
        <button type="button" className="cms-btn" onClick={() => onNavigate('stories')}>
          Manage Founder Stories <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {groups.map((group) => {
        const Icon = group.icon;
        return (
          <section key={group.title} className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-[var(--accent-text)]" />
                <h3 className="text-[13px] font-semibold">{group.title}</h3>
              </div>
              <button
                type="button"
                className="cms-btn cms-btn-sm"
                onClick={() => onNavigate(group.section)}
              >
                Manage <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
            <div className="cms-metrics-grid">
              {group.metrics.map((metric) => (
                <Metric key={metric.label} {...metric} />
              ))}
            </div>
          </section>
        );
      })}

      <section className="cms-card">
        <div className="cms-card-header">
          <div className="flex items-center gap-2">
            <Clock3 className="h-4 w-4 text-[var(--accent-text)]" />
            <h3 className="cms-card-title">Recent content changes</h3>
          </div>
          <span className="cms-eyebrow">Audit log</span>
        </div>
        {(dashboard?.recentAudit || []).length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No content changes recorded yet"
            description="Creating, editing, publishing or deleting CMS content will be recorded here."
          />
        ) : (
          <div className="cms-table-wrap">
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Admin</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.recentAudit.map((entry) => (
                  <tr key={entry.id}>
                    <td className="font-mono text-[11px] font-semibold">{entry.action}</td>
                    <td>{entry.targetType} · <span className="text-[var(--text-muted)]">{entry.targetId.slice(0, 18)}</span></td>
                    <td>{entry.actorName}</td>
                    <td className="text-[var(--text-muted)]">{formatDateTime(entry.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function MediaLibrary() {
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    api.getMediaLibrary()
      .then((res) => { if (active) setItems(res?.items || []); })
      .catch((err) => { if (active) setError(err?.message || 'Unable to load media library.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-4">
      <div className="cms-page-header">
        <div>
          <span className="cms-eyebrow">Storage · MongoDB GridFS</span>
          <h2 className="cms-page-title">Media Library</h2>
          <p className="cms-page-subtitle">
            Uploaded Founder Story videos, thumbnails and CMS images, with their current usage references.
          </p>
        </div>
      </div>

      {error && <p role="alert" className="cms-alert">{error}</p>}

      <div className="cms-card">
        {loading ? (
          <div className="cms-empty">Loading media library…</div>
        ) : items.length === 0 ? (
          <EmptyState icon={ImageIcon} title="No media uploaded yet" description="Videos, posters and images uploaded in the CMS appear here with their usage." />
        ) : (
          <div className="cms-table-wrap">
            <table className="cms-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Storage</th>
                  <th>Used by</th>
                  <th>Uploaded</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="cms-media-preview !h-11 !w-11 !basis-11">
                          {item.mimeType.startsWith('image/') ? (
                            <img src={api.getMediaUrl(item.id, { authenticated: true })} alt="" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                              <Film className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-[220px] truncate font-semibold">{item.originalName}</p>
                          <p className="font-mono text-[10px] text-[var(--text-muted)]">{item.id.slice(0, 18)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono text-[11px]">{item.category}</td>
                    <td>{(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB</td>
                    <td>{item.storage === 'gridfs' ? 'GridFS' : 'Document store'}</td>
                    <td>
                      {item.usedBy.length === 0 ? (
                        <span className="cms-badge">Unused</span>
                      ) : (
                        <div className="space-y-1">
                          {item.usedBy.map((use, idx) => (
                            <div key={`${use.id}-${idx}`} className="text-[11.5px]">
                              <span className="font-semibold">{use.type}:</span> {use.title}
                              {use.published === false && <span className="ml-1 text-[var(--text-muted)]">(Draft)</span>}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="text-[var(--text-muted)]">{formatDateTime(item.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
