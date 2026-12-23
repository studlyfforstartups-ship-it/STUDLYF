import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Link2,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api, resolveApiUrl } from '../../services/api';
import {
  ConfirmDialog,
  EmptyState,
  MediaTypeBadge,
  Pagination,
  StoryPreviewDialog,
  StatusBadge,
  FeaturedBadge,
  formatDateTime,
} from '../admin/ui';

const EMPTY_DRAFT = {
  id: null,
  mediaType: 'upload',
  title: '',
  founderName: '',
  startupName: '',
  category: 'Founder Story',
  description: '',
  tagsText: '',
  externalUrl: '',
  videoDocId: '',
  videoName: '',
  thumbnailDocId: '',
  thumbnailName: '',
  displayOrder: 0,
  isFeatured: false,
  isPublished: false,
};

function toDraft(story, order) {
  return {
    id: story.id,
    mediaType: story.mediaType || 'upload',
    title: story.title || '',
    founderName: story.founderName || '',
    startupName: story.startupName || '',
    category: story.category || 'Founder Story',
    description: story.description || '',
    tagsText: (story.tags || []).join(', '),
    externalUrl: story.externalUrl || '',
    videoDocId: story.videoDocId || '',
    videoName: '',
    thumbnailDocId: story.thumbnailDocId || '',
    thumbnailName: '',
    displayOrder: Number(story.displayOrder) || order,
    isFeatured: Boolean(story.isFeatured),
    isPublished: Boolean(story.isPublished),
  };
}

function toPayload(draft) {
  return {
    mediaType: draft.mediaType,
    title: draft.title,
    founderName: draft.founderName,
    startupName: draft.startupName,
    category: draft.category,
    description: draft.description,
    tags: draft.tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
    externalUrl: draft.mediaType === 'upload' ? null : draft.externalUrl.trim(),
    videoDocId: draft.mediaType === 'upload' ? draft.videoDocId || null : null,
    thumbnailDocId: draft.thumbnailDocId || null,
    displayOrder: Number.isFinite(Number(draft.displayOrder)) ? Number(draft.displayOrder) : 0,
    isFeatured: Boolean(draft.isFeatured),
    isPublished: Boolean(draft.isPublished),
  };
}

function analyzeExternalUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return { ok: false, error: 'Enter a URL.' };
  let u;
  try {
    u = new URL(value);
  } catch {
    return { ok: false, error: 'Enter a valid URL starting with https://' };
  }
  if (u.protocol !== 'https:') return { ok: false, error: 'Use an https:// URL.' };
  const host = u.hostname.toLowerCase();
  if (['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(host)) {
    const match = /^\/(reel|p|tv)\/([A-Za-z0-9_-]{5,30})(?:\/|$)/.exec(u.pathname);
    if (!match) {
      return { ok: false, error: 'Instagram URL must point to a reel (/reel/), post (/p/), or video (/tv/).' };
    }
    return {
      ok: true,
      mediaType: 'instagram',
      embedUrl: `https://www.instagram.com/${match[1]}/${match[2]}/embed/`,
    };
  }
  if (/\.(mp4|webm|m4v)$/i.test(u.pathname)) {
    return { ok: true, mediaType: 'external' };
  }
  return {
    ok: false,
    error: 'Use an Instagram Reel URL or a direct .mp4/.webm/.m4v video URL.',
  };
}

function storyMediaUrl(docId, kind = 'founder_story_video') {
  if (!docId) return '';
  const base = kind === 'founder_story_video'
    ? `/api/founder-stories/media/${encodeURIComponent(docId)}`
    : `/api/media/${encodeURIComponent(docId)}`;
  const token = typeof window !== 'undefined' ? window.localStorage.getItem('studylf_auth_token') || '' : '';
  return resolveApiUrl(`${base}${token ? `?token=${encodeURIComponent(token)}` : ''}`);
}

const PAGE_SIZE = 8;

export function FounderStoriesManager({ onNotify }) {
  const [stories, setStories] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [mediaFilter, setMediaFilter] = useState('all');
  const [sort, setSort] = useState('order');
  const [draft, setDraft] = useState(null);
  const [previewStory, setPreviewStory] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState({ video: false, thumbnail: false });
  const [error, setError] = useState('');

  const notify = onNotify || (() => {});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getFounderStoriesAdmin({
        q: query,
        status,
        mediaType: mediaFilter,
        sort,
        page,
        pageSize: PAGE_SIZE,
      });
      setStories(res?.stories || []);
      setTotal(Number(res?.total) || 0);
      setTotalPages(Number(res?.totalPages) || 1);
    } catch (err) {
      setError(err?.message || 'Unable to load founder stories.');
    } finally {
      setLoading(false);
    }
  }, [query, status, mediaFilter, sort, page]);

  useEffect(() => {
    load();
  }, [load]);

  const urlCheck = useMemo(
    () => (draft?.externalUrl ? analyzeExternalUrl(draft.externalUrl) : null),
    [draft?.externalUrl]
  );

  const updateDraft = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));

  const handleUpload = async (event, kind) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;
    setError('');
    setUploading((prev) => ({ ...prev, [kind]: true }));
    try {
      const res = await api.uploadFounderStoryMedia(file, kind);
      if (kind === 'video') {
        setDraft((prev) => ({
          ...prev,
          mediaType: 'upload',
          externalUrl: '',
          videoDocId: res.id,
          videoName: res.originalName,
        }));
      } else {
        setDraft((prev) => ({
          ...prev,
          thumbnailDocId: res.id,
          thumbnailName: res.originalName,
        }));
      }
      notify(`${kind === 'video' ? 'Video' : 'Thumbnail'} uploaded.`);
    } catch (err) {
      setError(err?.message || 'Upload failed.');
    } finally {
      setUploading((prev) => ({ ...prev, [kind]: false }));
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      setError('A story title is required.');
      return;
    }
    if (draft.mediaType !== 'upload') {
      const check = analyzeExternalUrl(draft.externalUrl);
      if (!check.ok) {
        setError(check.error);
        return;
      }
    } else if (draft.isPublished && !draft.videoDocId) {
      setError('Upload a video before publishing an uploaded-video story.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = toPayload(draft);
      const res = draft.id
        ? await api.updateFounderStory(draft.id, payload)
        : await api.createFounderStory(payload);
      setDraft(null);
      notify(draft.isPublished ? 'Story saved and published.' : 'Draft saved.');
      await load();
      return res;
    } catch (err) {
      setError(err?.message || 'Unable to save the story.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (story) => {
    setError('');
    try {
      const res = await api.updateFounderStory(story.id, { isPublished: !story.isPublished });
      setStories((prev) => prev.map((item) => (item.id === story.id ? res.story : item)));
      notify(res.story.isPublished ? 'Story published to the landing page.' : 'Story unpublished.');
    } catch (err) {
      setError(err?.message || 'Unable to change publish state.');
    }
  };

  const toggleFeatured = async (story) => {
    setError('');
    try {
      const res = await api.updateFounderStory(story.id, { isFeatured: !story.isFeatured });
      setStories((prev) => prev.map((item) => (item.id === story.id ? res.story : item)));
      notify(res.story.isFeatured ? 'Story marked as featured.' : 'Featured flag removed.');
    } catch (err) {
      setError(err?.message || 'Unable to update featured state.');
    }
  };

  const move = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= stories.length) return;
    const next = [...stories];
    [next[index], next[target]] = [next[target], next[index]];
    setError('');
    try {
      await api.reorderFounderStories(next.map((story) => story.id));
      setStories(next.map((story, idx) => ({ ...story, displayOrder: idx })));
      notify('Story order updated.');
    } catch (err) {
      setError(err?.message || 'Unable to reorder stories.');
      load();
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setError('');
    try {
      await api.deleteFounderStory(pendingDelete.id);
      setPendingDelete(null);
      notify('Story deleted and associated media cleaned up.');
      await load();
    } catch (err) {
      setError(err?.message || 'Unable to delete the story.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="cms-page-header">
        <div>
          <span className="cms-eyebrow">Public Website · Founder Stories</span>
          <h2 className="cms-page-title">Founder Stories &amp; Short Videos</h2>
          <p className="cms-page-subtitle">
            Manage uploaded videos, Instagram Reels and external video links shown in the homepage carousel.
          </p>
        </div>
        <button
          type="button"
          className="cms-btn cms-btn-primary"
          onClick={() => {
            setDraft({ ...EMPTY_DRAFT, displayOrder: total });
            setError('');
          }}
        >
          <Plus className="h-3.5 w-3.5" /> New story
        </button>
      </div>

      {error && <p role="alert" className="cms-alert">{error}</p>}

      {draft && (
        <form onSubmit={handleSave} className="cms-form-panel">
          <div className="cms-form-header">
            <h3 className="text-[14px] font-semibold">{draft.id ? 'Edit founder story' : 'New founder story'}</h3>
            <button
              type="button"
              className="cms-btn cms-btn-sm cms-btn-icon"
              onClick={() => setDraft(null)}
              aria-label="Close editor"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="cms-form-body space-y-4">
            <div>
              <span className="cms-field-label">Video source</span>
              <div className="cms-segmented" role="group" aria-label="Video source type">
                {[
                  { id: 'upload', label: 'Upload video' },
                  { id: 'instagram', label: 'Instagram Reel URL' },
                  { id: 'external', label: 'External video URL' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={draft.mediaType === opt.id ? 'is-active' : ''}
                    onClick={() => updateDraft('mediaType', opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cms-form-grid">
              <div className="cms-field sm:col-span-2">
                <label className="cms-field-label cms-required" htmlFor="fs-title">Story title</label>
                <input
                  id="fs-title"
                  className="cms-input"
                  value={draft.title}
                  onChange={(e) => updateDraft('title', e.target.value)}
                  placeholder="Idea to first traction"
                  maxLength={240}
                  required
                />
              </div>
              <div className="cms-field">
                <label className="cms-field-label" htmlFor="fs-founder">Founder name</label>
                <input
                  id="fs-founder"
                  className="cms-input"
                  value={draft.founderName}
                  onChange={(e) => updateDraft('founderName', e.target.value)}
                  maxLength={160}
                />
              </div>
              <div className="cms-field">
                <label className="cms-field-label" htmlFor="fs-startup">Startup / company</label>
                <input
                  id="fs-startup"
                  className="cms-input"
                  value={draft.startupName}
                  onChange={(e) => updateDraft('startupName', e.target.value)}
                  maxLength={160}
                />
              </div>
              <div className="cms-field">
                <label className="cms-field-label" htmlFor="fs-category">Category</label>
                <input
                  id="fs-category"
                  className="cms-input"
                  value={draft.category}
                  onChange={(e) => updateDraft('category', e.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="cms-field">
                <label className="cms-field-label" htmlFor="fs-tags">Tags</label>
                <input
                  id="fs-tags"
                  className="cms-input"
                  value={draft.tagsText}
                  onChange={(e) => updateDraft('tagsText', e.target.value)}
                  placeholder="Traction, DeepTech"
                />
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">Comma separated.</p>
              </div>
              <div className="cms-field sm:col-span-2">
                <label className="cms-field-label" htmlFor="fs-description">Description</label>
                <textarea
                  id="fs-description"
                  className="cms-textarea"
                  value={draft.description}
                  onChange={(e) => updateDraft('description', e.target.value)}
                  maxLength={4000}
                />
              </div>

              {draft.mediaType === 'upload' ? (
                <div className="cms-field sm:col-span-2">
                  <span className="cms-field-label">Video file</span>
                  <div className="cms-media-drop">
                    <div className="flex h-11 w-14 items-center justify-center rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]">
                      <Film className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="cms-btn cms-btn-sm cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          {uploading.video ? 'Uploading…' : draft.videoDocId ? 'Replace video' : 'Choose video'}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            className="sr-only"
                            onChange={(e) => handleUpload(e, 'video')}
                            disabled={uploading.video}
                          />
                        </label>
                        {draft.videoDocId && (
                          <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--accent-text)]">
                            <Check className="h-3.5 w-3.5" />
                            <span className="max-w-[220px] truncate">{draft.videoName || 'Video ready'}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        MP4, WebM, MOV or M4V · up to 100 MB · stored in MongoDB GridFS with byte-range playback.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="cms-field sm:col-span-2">
                  <label className="cms-field-label cms-required" htmlFor="fs-external">
                    {draft.mediaType === 'instagram' ? 'Instagram Reel / post URL' : 'Direct external video URL'}
                  </label>
                  <input
                    id="fs-external"
                    className="cms-input"
                    value={draft.externalUrl}
                    onChange={(e) => updateDraft('externalUrl', e.target.value)}
                    placeholder={
                      draft.mediaType === 'instagram'
                        ? 'https://www.instagram.com/reel/...'
                        : 'https://cdn.example.com/story.mp4'
                    }
                  />
                  {urlCheck && (
                    <p className={`mt-1.5 text-[11.5px] ${urlCheck.ok ? 'text-[#146B3A]' : 'text-[#A32C28]'}`}>
                      {urlCheck.ok
                        ? draft.mediaType === 'instagram'
                          ? 'Valid Instagram URL. Stored as original URL and shown with the official embed & "View on Instagram" action.'
                          : 'Valid direct video URL.'
                        : urlCheck.error}
                    </p>
                  )}
                </div>
              )}

              <div className="cms-field sm:col-span-2">
                <span className="cms-field-label">Thumbnail / poster image</span>
                <div className="cms-media-drop">
                  <div className="cms-media-preview">
                    {draft.thumbnailDocId ? (
                      <img src={storyMediaUrl(draft.thumbnailDocId, 'cms_image')} alt="Thumbnail preview" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        <ImageIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="cms-btn cms-btn-sm cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading.thumbnail ? 'Uploading…' : 'Upload thumbnail'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => handleUpload(e, 'thumbnail')}
                        disabled={uploading.thumbnail}
                      />
                    </label>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">JPG, PNG or WEBP · up to 10 MB.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="cms-form-footer">
              <div className="cms-checkbox-row">
                <label className="cms-checkbox">
                  <input
                    type="checkbox"
                    checked={draft.isFeatured}
                    onChange={(e) => updateDraft('isFeatured', e.target.checked)}
                  />
                  Featured
                </label>
                <label className="cms-checkbox">
                  <input
                    type="checkbox"
                    checked={draft.isPublished}
                    onChange={(e) => updateDraft('isPublished', e.target.checked)}
                  />
                  Published
                </label>
                <label className="inline-flex items-center gap-2 text-[12px] font-semibold">
                  Display order
                  <input
                    type="number"
                    min="0"
                    max="9999"
                    className="cms-input !w-20"
                    value={draft.displayOrder}
                    onChange={(e) => updateDraft('displayOrder', e.target.value)}
                  />
                </label>
              </div>
              <button
                type="button"
                className="cms-btn"
                onClick={() =>
                  setPreviewStory({
                    ...draft,
                    tags: draft.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
                    instagramEmbedUrl: urlCheck?.ok && urlCheck.mediaType === 'instagram' ? urlCheck.embedUrl : null,
                    thumbnailUrl: draft.thumbnailDocId ? storyMediaUrl(draft.thumbnailDocId, 'cms_image') : null,
                  })
                }
              >
                <Eye className="h-3.5 w-3.5" /> Preview
              </button>
              <button type="button" className="cms-btn" onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button
                type="submit"
                className="cms-btn cms-btn-primary"
                disabled={saving || uploading.video || uploading.thumbnail}
              >
                {saving ? 'Saving…' : 'Save story'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="cms-card">
        <div className="cms-toolbar">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              className="cms-input !pl-9"
              placeholder="Search title, founder, startup, tag…"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            />
          </div>
          <select
            className="cms-select !w-auto"
            aria-label="Filter by status"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="unpublished">Draft / Unpublished</option>
          </select>
          <select
            className="cms-select !w-auto"
            aria-label="Filter by media type"
            value={mediaFilter}
            onChange={(e) => { setMediaFilter(e.target.value); setPage(1); }}
          >
            <option value="all">All media types</option>
            <option value="upload">Uploaded video</option>
            <option value="instagram">Instagram Reel</option>
            <option value="external">External video</option>
          </select>
          <select
            className="cms-select !w-auto"
            aria-label="Sort stories"
            value={sort}
            onChange={(e) => { setSort(e.target.value); setPage(1); }}
          >
            <option value="order">Display order</option>
            <option value="newest">Newest</option>
            <option value="updated">Recently updated</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>

        {loading ? (
          <div className="cms-empty">Loading founder stories…</div>
        ) : stories.length === 0 ? (
          <EmptyState
            icon={Film}
            title={total === 0 ? 'No founder stories yet' : 'No matching stories'}
            description={
              total === 0
                ? 'Upload a video or add an Instagram Reel URL, then publish it to show it on the homepage.'
                : 'Adjust the search or filters to find stories.'
            }
          />
        ) : (
          <div className="cms-list">
            {stories.map((story, index) => (
              <div key={story.id} className="cms-row">
                <span className="cms-row-index">{String((page - 1) * PAGE_SIZE + index + 1).padStart(2, '0')}</span>
                <div className="cms-row-thumb">
                  {story.thumbnailUrl ? (
                    <img src={story.thumbnailUrl} alt="" />
                  ) : (
                    <Film className="h-4 w-4" />
                  )}
                </div>
                <div className="cms-row-body">
                  <div className="cms-row-title">
                    <span>{story.title}</span>
                    <StatusBadge published={story.isPublished} />
                    <FeaturedBadge featured={story.isFeatured} />
                    <MediaTypeBadge mediaType={story.mediaType} />
                  </div>
                  <p className="cms-row-meta">
                    {[story.founderName, story.startupName, story.category].filter(Boolean).join(' · ') || 'No founder details'}
                  </p>
                  <p className="cms-row-submeta">
                    Order {story.displayOrder} · Updated {formatDateTime(story.updatedAt)}
                    {story.createdBy ? ` · Created by ${story.createdBy.slice(0, 12)}` : ''}
                  </p>
                </div>
                <div className="cms-row-actions">
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-icon"
                    disabled={index === 0 || sort !== 'order'}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${story.title} earlier`}
                    title="Move earlier"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-icon"
                    disabled={index === stories.length - 1 || sort !== 'order'}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${story.title} later`}
                    title="Move later"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={() =>
                      setPreviewStory({
                        ...story,
                        thumbnailUrl: story.thumbnailDocId
                          ? storyMediaUrl(story.thumbnailDocId, 'cms_image')
                          : story.thumbnailUrl,
                      })
                    }
                    title="Preview story"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={() => toggleFeatured(story)}
                    title="Toggle featured"
                  >
                    <Star className={`h-3.5 w-3.5 ${story.isFeatured ? 'fill-current text-[var(--accent-text)]' : ''}`} />
                  </button>
                  <button type="button" className="cms-btn cms-btn-sm" onClick={() => togglePublish(story)}>
                    {story.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {story.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm"
                    onClick={() => { setDraft(toDraft(story, story.displayOrder)); setError(''); }}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    className="cms-btn cms-btn-sm cms-btn-danger cms-btn-icon"
                    onClick={() => setPendingDelete(story)}
                    aria-label={`Delete ${story.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} onPage={setPage} />
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Are you sure you want to delete this?"
          message={`Delete "${pendingDelete.title}"? Its uploaded media will also be removed if no other story uses it.`}
          onConfirm={remove}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {previewStory && (
        <StoryPreviewDialog
          story={previewStory}
          mediaUrl={(docId, kind) => storyMediaUrl(docId, kind)}
          onClose={() => setPreviewStory(null)}
        />
      )}
    </div>
  );
}
