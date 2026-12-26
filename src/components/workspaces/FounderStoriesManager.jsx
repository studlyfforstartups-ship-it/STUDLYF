import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Instagram,
  Pencil,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { normalizeExternalMediaUrl, parseInstagramUrl } from '../../lib/instagramUrl';

const EMPTY_DRAFT = {
  id: null,
  title: '',
  founderName: '',
  startupName: '',
  category: 'Founder Story',
  description: '',
  tagsText: '',
  videoDocId: '',
  videoName: '',
  instagramUrl: '',
  externalVideoUrl: '',
  thumbnailDocId: '',
  thumbnailName: '',
  posterUrl: '',
  displayOrder: 0,
  isFeatured: false,
  isPublished: false,
};

function toDraft(story, order) {
  return {
    id: story.id,
    title: story.title || '',
    founderName: story.founderName || '',
    startupName: story.startupName || '',
    category: story.category || 'Founder Story',
    description: story.description || '',
    tagsText: (story.tags || []).join(', '),
    videoDocId: story.videoDocId || '',
    videoName: '',
    instagramUrl: story.instagramUrl || '',
    externalVideoUrl: story.externalVideoUrl || '',
    thumbnailDocId: story.thumbnailDocId || '',
    thumbnailName: '',
    posterUrl: story.posterUrl || '',
    displayOrder: Number(story.displayOrder) || order,
    isFeatured: Boolean(story.isFeatured),
    isPublished: Boolean(story.isPublished),
  };
}

function toPayload(draft) {
  const rawInstagram = (draft.instagramUrl || '').trim();
  const parsedInstagram = parseInstagramUrl(rawInstagram);
  const rawExternal = (draft.externalVideoUrl || '').trim();
  const normalizedExternal = normalizeExternalMediaUrl(rawExternal);
  const rawPoster = (draft.posterUrl || '').trim();
  const normalizedPoster = normalizeExternalMediaUrl(rawPoster);

  return {
    title: draft.title,
    founderName: draft.founderName,
    startupName: draft.startupName,
    category: draft.category,
    description: draft.description,
    tags: draft.tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    videoDocId: draft.videoDocId || null,
    instagramUrl: parsedInstagram ? parsedInstagram.canonicalUrl : rawInstagram,
    externalVideoUrl: normalizedExternal || rawExternal,
    thumbnailDocId: draft.thumbnailDocId || null,
    posterUrl: normalizedPoster || rawPoster,
    displayOrder: Number.isFinite(Number(draft.displayOrder)) ? Number(draft.displayOrder) : 0,
    isFeatured: Boolean(draft.isFeatured),
    isPublished: Boolean(draft.isPublished),
  };
}

const inputClass =
  'mt-1.5 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm text-[#0E1012] outline-none focus:border-[#2F3CC8] focus:ring-1 focus:ring-[#2F3CC8]/25';
const labelClass = 'block font-mono text-[10.5px] font-semibold tracking-[0.1em] text-[#4E5258] uppercase';
const smallBtn =
  'inline-flex items-center gap-1 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 text-xs font-semibold text-[#2530A8] hover:border-[#2F3CC8]/50 hover:bg-[#2F3CC8]/5 disabled:cursor-not-allowed disabled:opacity-40';

export function FounderStoriesManager({ onNotify }) {
  const [stories, setStories] = useState([]);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState({ video: false, thumbnail: false });
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);

  const notify = onNotify || (() => {});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getFounderStoriesAdmin();
      setStories(res?.stories || []);
    } catch (err) {
      setError(err?.message || 'Unable to load founder stories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateDraft = (field, value) => setDraft((prev) => ({ ...prev, [field]: value }));

  const handleUpload = async (event, kind) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !draft) return;
    setError('');
    setUploading((prev) => ({ ...prev, [kind]: true }));
    try {
      const res = await api.uploadFounderStoryMedia(file, kind);
      setDraft((prev) => ({
        ...prev,
        [kind === 'video' ? 'videoDocId' : 'thumbnailDocId']: res.id,
        [kind === 'video' ? 'videoName' : 'thumbnailName']: res.originalName,
      }));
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
    if ((draft.instagramUrl || '').trim() && !parseInstagramUrl(draft.instagramUrl)) {
      setError('Enter a valid Instagram Reel URL (e.g. https://www.instagram.com/reel/REEL_ID/).');
      return;
    }
    if (
      (draft.externalVideoUrl || '').trim() &&
      normalizeExternalMediaUrl(draft.externalVideoUrl) === null
    ) {
      setError('Enter a valid direct video URL (http/https). Use the Instagram field for Reels.');
      return;
    }
    if ((draft.posterUrl || '').trim() && normalizeExternalMediaUrl(draft.posterUrl) === null) {
      setError('Enter a valid thumbnail/poster URL (http/https).');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = toPayload(draft);
      const res = draft.id
        ? await api.updateFounderStory(draft.id, payload)
        : await api.createFounderStory(payload);
      const saved = res.story;
      setStories((prev) => {
        const exists = prev.some((story) => story.id === saved.id);
        const next = exists
          ? prev.map((story) => (story.id === saved.id ? saved : story))
          : [...prev, saved];
        return next.sort(
          (a, b) => a.displayOrder - b.displayOrder || a.createdAt.localeCompare(b.createdAt)
        );
      });
      setDraft(null);
      notify(draft.isPublished ? 'Story saved and published.' : 'Draft saved.');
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

  const move = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= stories.length) return;
    const next = [...stories];
    [next[index], next[target]] = [next[target], next[index]];
    setStories(next.map((story, idx) => ({ ...story, displayOrder: idx })));
    setError('');
    try {
      const res = await api.reorderFounderStories(next.map((story) => story.id));
      setStories(res.stories || next);
      notify('Story order updated.');
    } catch (err) {
      setError(err?.message || 'Unable to reorder stories.');
      load();
    }
  };

  const remove = async (story) => {
    setError('');
    try {
      await api.deleteFounderStory(story.id);
      setStories((prev) => prev.filter((item) => item.id !== story.id));
      if (draft?.id === story.id) setDraft(null);
      setPendingDelete(null);
      notify('Story deleted.');
    } catch (err) {
      setError(err?.message || 'Unable to delete the story.');
    }
  };

  const availableThumbnails = stories
    .map((story) => story.thumbnailDocId)
    .filter(Boolean)
    .filter((id, idx, arr) => arr.indexOf(id) === idx);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl">Founder Stories</h2>
          <p className="mt-1 text-xs text-[#4E5258]">
            Add an Instagram Reel, direct video URL, or uploaded GridFS video. Only published stories appear on the landing page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraft({ ...EMPTY_DRAFT, displayOrder: stories.length });
            setError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F3CC8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2530A8]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New story</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {draft && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-[#2F3CC8]/30 bg-[#FCFCFB] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg">{draft.id ? 'Edit story' : 'New founder story'}</h3>
            <button
              type="button"
              onClick={() => setDraft(null)}
              aria-label="Close story editor"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#DCDCD4] text-[#4E5258] hover:text-[#0E1012]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="fs-title">Title *</label>
              <input
                id="fs-title"
                className={inputClass}
                value={draft.title}
                onChange={(e) => updateDraft('title', e.target.value)}
                placeholder="Idea to first traction"
                maxLength={240}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="fs-founder">Founder name</label>
              <input
                id="fs-founder"
                className={inputClass}
                value={draft.founderName}
                onChange={(e) => updateDraft('founderName', e.target.value)}
                placeholder="Founder full name"
                maxLength={160}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="fs-startup">Startup / company</label>
              <input
                id="fs-startup"
                className={inputClass}
                value={draft.startupName}
                onChange={(e) => updateDraft('startupName', e.target.value)}
                placeholder="Startup or company name"
                maxLength={160}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="fs-category">Category</label>
              <input
                id="fs-category"
                className={inputClass}
                value={draft.category}
                onChange={(e) => updateDraft('category', e.target.value)}
                placeholder="Founder Story"
                maxLength={80}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="fs-tags">Tags</label>
              <input
                id="fs-tags"
                className={inputClass}
                value={draft.tagsText}
                onChange={(e) => updateDraft('tagsText', e.target.value)}
                placeholder="Traction, DeepTech"
              />
              <p className="mt-1 text-[11px] text-[#6B7280]">Comma separated.</p>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="fs-description">Description</label>
              <textarea
                id="fs-description"
                rows={3}
                className={inputClass}
                value={draft.description}
                onChange={(e) => updateDraft('description', e.target.value)}
                placeholder="What the founder built, and the lesson for other builders."
                maxLength={4000}
              />
            </div>

            <div className="rounded-lg border border-[#DCDCD4] bg-white p-3 sm:col-span-2">
              <label className={labelClass} htmlFor="fs-instagram">
                Instagram Reel URL
              </label>
              <div className="mt-1.5 flex min-w-0 items-center gap-2">
                <Instagram className="h-4 w-4 shrink-0 text-[#F16B45]" aria-hidden="true" />
                <input
                  id="fs-instagram"
                  className={inputClass + ' mt-0'}
                  value={draft.instagramUrl}
                  onChange={(e) => updateDraft('instagramUrl', e.target.value)}
                  onBlur={(e) => {
                    const parsed = parseInstagramUrl(e.target.value);
                    if (parsed && parsed.canonicalUrl !== e.target.value.trim()) {
                      updateDraft('instagramUrl', parsed.canonicalUrl);
                    }
                  }}
                  placeholder="https://www.instagram.com/reel/REEL_ID/"
                  maxLength={500}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#6B7280]">
                Uses Instagram&apos;s official embed in the public feed. The Reel stays on Instagram;
                nothing is downloaded or rehosted. Takes precedence over uploaded/external video.
              </p>
              {draft.instagramUrl.trim() && !parseInstagramUrl(draft.instagramUrl) && (
                <p className="mt-1 text-[11px] font-semibold text-red-600">
                  Enter a valid Instagram Reel URL (e.g. https://www.instagram.com/reel/REEL_ID/).
                </p>
              )}
            </div>

            <div className="rounded-lg border border-[#DCDCD4] bg-white p-3">
              <label className={labelClass} htmlFor="fs-external-video">
                Direct external video URL
              </label>
              <input
                id="fs-external-video"
                className={inputClass}
                value={draft.externalVideoUrl}
                onChange={(e) => updateDraft('externalVideoUrl', e.target.value)}
                placeholder="https://example.com/founder-story.mp4"
                maxLength={2048}
              />
              <p className="mt-1.5 text-[11px] text-[#6B7280]">
                Direct MP4/WebM link, not an Instagram page.
              </p>
            </div>

            <div className="rounded-lg border border-[#DCDCD4] bg-white p-3">
              <p className={labelClass}>Uploaded video (GridFS)</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 text-xs font-semibold hover:border-[#2F3CC8]/50">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading.video ? 'Uploading…' : draft.videoDocId ? 'Replace video' : 'Upload video'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="sr-only"
                    onChange={(e) => handleUpload(e, 'video')}
                    disabled={uploading.video}
                  />
                </label>
                {draft.videoDocId && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#2530A8]">
                    <Film className="h-3.5 w-3.5" />
                    <span className="max-w-[180px] truncate">{draft.videoName || 'Video ready'}</span>
                    <button
                      type="button"
                      onClick={() => updateDraft('videoDocId', '')}
                      aria-label="Remove uploaded video"
                      className="ml-0.5 text-[#6B7280] hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-[#6B7280]">MP4 or WebM, up to 100 MB.</p>
            </div>

            <div className="rounded-lg border border-[#DCDCD4] bg-white p-3">
              <p className={labelClass}>Thumbnail</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCDCD4] px-2.5 py-1.5 text-xs font-semibold hover:border-[#2F3CC8]/50">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{uploading.thumbnail ? 'Uploading…' : 'Upload thumbnail'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => handleUpload(e, 'thumbnail')}
                    disabled={uploading.thumbnail}
                  />
                </label>
                {draft.thumbnailDocId && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#2530A8]">
                    <Check className="h-3.5 w-3.5" />
                    <span className="max-w-[160px] truncate">{draft.thumbnailName || 'Thumbnail ready'}</span>
                    <button
                      type="button"
                      onClick={() => updateDraft('thumbnailDocId', '')}
                      aria-label="Remove uploaded thumbnail"
                      className="ml-0.5 text-[#6B7280] hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
              {availableThumbnails.length > 0 && (
                <select
                  aria-label="Select an existing thumbnail"
                  className="mt-2 w-full rounded-lg border border-[#DCDCD4] bg-white px-2 py-1.5 text-xs"
                  value={draft.thumbnailDocId || ''}
                  onChange={(e) => updateDraft('thumbnailDocId', e.target.value)}
                >
                  <option value="">Choose an uploaded thumbnail…</option>
                  {availableThumbnails.map((docId) => (
                    <option key={docId} value={docId}>
                      {stories.find((story) => story.thumbnailDocId === docId)?.title || docId}
                    </option>
                  ))}
                </select>
              )}
              <label className={labelClass + ' mt-2'} htmlFor="fs-poster">
                Or external poster / thumbnail URL
              </label>
              <input
                id="fs-poster"
                className={inputClass}
                value={draft.posterUrl}
                onChange={(e) => updateDraft('posterUrl', e.target.value)}
                placeholder="https://example.com/poster.jpg"
                maxLength={2048}
              />
              <p className="mt-1.5 text-[11px] text-[#6B7280]">
                JPG, PNG or WEBP. Used as the video poster and Instagram fallback image.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-[#DCDCD4] pt-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={draft.isFeatured}
                onChange={(e) => updateDraft('isFeatured', e.target.checked)}
                className="h-4 w-4 accent-[#2F3CC8]"
              />
              Featured
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={draft.isPublished}
                onChange={(e) => updateDraft('isPublished', e.target.checked)}
                className="h-4 w-4 accent-[#2F3CC8]"
              />
              Published
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              Display order
              <input
                type="number"
                min="0"
                max="9999"
                value={draft.displayOrder}
                onChange={(e) => updateDraft('displayOrder', e.target.value)}
                className="w-20 rounded-lg border border-[#DCDCD4] px-2 py-1 text-xs"
              />
            </label>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="rounded-lg border border-[#DCDCD4] px-3 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading.video || uploading.thumbnail}
                className="rounded-lg bg-[#2F3CC8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2530A8] disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save story'}
              </button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[#4E5258]">Loading founder stories…</p>
      ) : stories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#DCDCD4] bg-white p-8 text-center">
          <p className="font-serif text-lg">No founder stories yet</p>
          <p className="mt-1 text-xs text-[#4E5258]">
            Add an Instagram Reel or video and publish a story to feature it on the landing page.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {stories.map((story, index) => (
            <div
              key={story.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-[#DCDCD4] bg-white p-3.5"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] font-mono text-xs font-semibold text-[#4E5258]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-[#0E1012]">{story.title}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      story.isPublished
                        ? 'bg-[#138808]/10 text-[#138808]'
                        : 'bg-[#F1F1EC] text-[#4E5258]'
                    }`}
                  >
                    {story.isPublished ? 'Published' : 'Draft'}
                  </span>
                  {story.isFeatured && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2F3CC8]/10 px-2 py-0.5 text-[10px] font-semibold text-[#2530A8]">
                      <Star className="h-2.5 w-2.5" /> Featured
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#4E5258]">
                  {[story.founderName, story.startupName, story.category].filter(Boolean).join(' · ')}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280]">
                  {story.instagramUrl ? (
                    <span className="inline-flex items-center gap-1 text-[#F16B45]">
                      <Instagram className="h-3 w-3" /> Instagram Reel
                    </span>
                  ) : story.videoUrl || story.externalVideoUrl ? (
                    <span className="inline-flex items-center gap-1">
                      <Film className="h-3 w-3" /> {story.videoUrl ? 'GridFS video' : 'External video'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Film className="h-3 w-3" /> No video
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <ImageIcon className="h-3 w-3" /> {story.thumbnailUrl ? 'Thumbnail' : 'No thumbnail'}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className={smallBtn}
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${story.title} earlier`}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className={smallBtn}
                  onClick={() => move(index, 1)}
                  disabled={index === stories.length - 1}
                  aria-label={`Move ${story.title} later`}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className={smallBtn}
                  onClick={() => togglePublish(story)}
                >
                  {story.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{story.isPublished ? 'Unpublish' : 'Publish'}</span>
                </button>
                <button
                  type="button"
                  className={smallBtn}
                  onClick={() => {
                    setDraft(toDraft(story, index));
                    setError('');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                {pendingDelete === story.id ? (
                  <button
                    type="button"
                    onClick={() => remove(story)}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> Confirm
                  </button>
                ) : (
                  <button
                    type="button"
                    className={smallBtn}
                    onClick={() => setPendingDelete(story.id)}
                    aria-label={`Delete ${story.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
