import React from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Film, Inbox, Star, X } from 'lucide-react';

export function StatusBadge({ published }) {
  return (
    <span className={`cms-badge ${published ? 'cms-badge-published' : 'cms-badge-draft'}`}>
      {published ? 'Published' : 'Draft'}
    </span>
  );
}

export function FeaturedBadge({ featured }) {
  if (!featured) return null;
  return (
    <span className="cms-badge cms-badge-featured">
      <Star className="h-2.5 w-2.5" /> Featured
    </span>
  );
}

export function MediaTypeBadge({ mediaType }) {
  if (mediaType === 'instagram') {
    return <span className="cms-badge cms-badge-instagram">Instagram Reel</span>;
  }
  if (mediaType === 'external') {
    return <span className="cms-badge cms-badge-external">External Video</span>;
  }
  return <span className="cms-badge">Uploaded Video</span>;
}

export function EmptyState({ title, description, icon: Icon = Inbox }) {
  return (
    <div className="cms-empty">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)]">
        <Icon className="h-4.5 w-4.5" />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export function Pagination({ page, totalPages, total, pageSize, onPage }) {
  if (total === 0) return null;
  return (
    <div className="cms-pagination">
      <span>
        Showing page <strong>{page}</strong> of <strong>{totalPages}</strong> · {total} item{total === 1 ? '' : 's'}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="cms-btn cms-btn-sm cms-btn-icon"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className="cms-btn cms-btn-sm cms-btn-icon"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  return (
    <div className="cms-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="cms-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cms-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-12">
          <h3 id="cms-confirm-title">{title || 'Are you sure you want to delete this?'}</h3>
          <button
            type="button"
            className="cms-btn cms-btn-sm cms-btn-icon"
            onClick={onCancel}
            aria-label="Cancel"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="mt-1">{message || 'Are you sure you want to delete this? This action cannot be undone.'}</p>
        <div className="cms-modal-actions">
          <button type="button" className="cms-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="cms-btn cms-btn-danger" onClick={onConfirm}>
            <AlertTriangle className="h-3.5 w-3.5" />
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StoryPreviewDialog({ story, mediaUrl, onClose }) {
  const isInstagram = story.mediaType === 'instagram';
  return (
    <div className="cms-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="cms-modal cms-modal-wide"
        role="dialog"
        aria-modal="true"
        aria-label={`Preview: ${story.title}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-12">
          <div>
            <span className="cms-eyebrow">Preview before publishing</span>
            <h3 className="mt-1">{story.title}</h3>
          </div>
          <button type="button" className="cms-btn cms-btn-sm cms-btn-icon" onClick={onClose} aria-label="Close preview">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 grid gap-16 sm:grid-cols-[240px,minmax(0,1fr)]">
          <div className="flex aspect-[9/14] w-full max-w-[240px] flex-col justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
            {story.thumbnailUrl ? (
              <img src={story.thumbnailUrl} alt="" className="h-full w-full object-cover" />
            ) : story.mediaType === 'upload' && story.videoDocId ? (
              <video
                src={mediaUrl(story.videoDocId, 'founder_story_video')}
                controls
                preload="metadata"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-[var(--text-muted)]">
                <Film className="h-6 w-6" />
                <span className="text-xs">{isInstagram ? 'Instagram Reel' : 'External video'}</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge published={story.isPublished} />
              <MediaTypeBadge mediaType={story.mediaType} />
              <FeaturedBadge featured={story.isFeatured} />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {[story.founderName, story.startupName, story.category].filter(Boolean).join(' · ')}
            </p>
            {story.description && <p className="text-[13px] leading-relaxed">{story.description}</p>}
            {(story.tags || []).length > 0 && (
              <p className="text-[11.5px] text-[var(--text-muted)]">Tags: {story.tags.join(', ')}</p>
            )}
            {isInstagram && (
              <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                <p className="font-semibold">Instagram embed (official)</p>
                <p className="break-all text-[var(--text-muted)]">{story.externalUrl}</p>
                {story.instagramEmbedUrl && (
                  <iframe
                    title={`Instagram embed for ${story.title}`}
                    src={story.instagramEmbedUrl}
                    className="h-72 w-full rounded border border-[var(--border)] bg-white"
                    loading="lazy"
                    allowFullScreen
                  />
                )}
                <a
                  href={story.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cms-btn cms-btn-sm"
                >
                  View on Instagram
                </a>
              </div>
            )}
            {story.mediaType === 'upload' && story.videoDocId && (
              <video
                src={mediaUrl(story.videoDocId, 'founder_story_video')}
                poster={story.thumbnailUrl || undefined}
                controls
                preload="metadata"
                className="w-full rounded-lg border border-[var(--border)] bg-black"
              />
            )}
            {story.mediaType === 'external' && story.externalUrl && (
              <video
                src={story.externalUrl}
                poster={story.thumbnailUrl || undefined}
                controls
                preload="metadata"
                className="w-full rounded-lg border border-[var(--border)] bg-black"
              />
            )}
          </div>
        </div>

        <div className="cms-modal-actions">
          <button type="button" className="cms-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
