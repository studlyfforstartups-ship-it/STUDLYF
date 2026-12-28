import React, { useEffect, useState } from 'react';
import { ExternalLink, Film, Instagram } from 'lucide-react';

const EMBED_LOAD_TIMEOUT_MS = 8000;

function InstagramFallback({ story, reason }) {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] p-5 text-[#171717] shadow-[0_22px_50px_-16px_rgba(23,23,23,0.14)]">
      {story.thumbnailUrl && (
        <img
          src={story.thumbnailUrl}
          alt=""
          loading="lazy"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
      )}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-1.5">
        <span className="rounded-full border border-[#EAEAEA] bg-[#F7F7F3] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#171717] uppercase">
          {story.startupName || story.category || 'Instagram Reel'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5F0] px-2 py-0.5 text-[10px] font-semibold text-[#F16B45]">
          <Instagram className="h-3 w-3" aria-hidden="true" />
          Reel
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center text-center">
        <span className="inline-flex h-13 w-13 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F7F7F3] text-[#F16B45]">
          <Film className="h-5 w-5" aria-hidden="true" />
        </span>
        {story.founderName && (
          <p className="mt-3 text-xs font-semibold text-[#777777]">{story.founderName}</p>
        )}
        <h3 className="mt-1 font-serif text-lg leading-snug text-[#171717]">{story.title}</h3>
        {story.description && (
          <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-[#777777]">
            {story.description}
          </p>
        )}
        {reason && (
          <p className="mt-2 text-[11px] leading-relaxed text-[#777777]">
            This Reel cannot be embedded here. Watch the original on Instagram.
          </p>
        )}
      </div>

      <div className="relative z-10">
        <a
          href={story.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#F16B45] bg-[#F16B45] py-2 text-xs font-semibold text-white transition-colors hover:bg-[#D95734] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F16B45]"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          Watch on Instagram
        </a>
      </div>
    </div>
  );
}

/**
 * Renders Instagram's official iframe embed for a Reel, with a polished
 * fallback when Instagram blocks embedding. The original Instagram link is
 * always preserved as an external attribution link.
 */
export function InstagramReelEmbed({ story, variant = 'card' }) {
  const embedUrl = story.instagramEmbedUrl || `${String(story.instagramUrl).replace(/\/+$/, '')}/embed/`;
  const [embedState, setEmbedState] = useState('loading');

  useEffect(() => {
    setEmbedState('loading');
    const timer = window.setTimeout(() => {
      setEmbedState((prev) => (prev === 'loading' ? 'failed' : prev));
    }, EMBED_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [embedUrl]);

  if (!story.instagramUrl || embedState === 'failed') {
    return <InstagramFallback story={story} reason={embedState === 'failed'} />;
  }

  const isModal = variant === 'modal';

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={`relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#EAEAEA] bg-[#FFFFFF] text-[#171717] shadow-[0_22px_50px_-16px_rgba(23,23,23,0.18)] ${
        isModal ? 'p-0' : ''
      }`}
    >
      {isModal && (
        <div className="flex items-center justify-between gap-2 border-b border-[#EAEAEA] bg-[#F7F7F3] px-4 py-3 pr-14">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-[#777777]">
              {[story.founderName, story.startupName].filter(Boolean).join(' · ') || 'Founder Story'}
            </p>
            <p className="truncate font-serif text-base text-[#171717]">{story.title}</p>
          </div>
        </div>
      )}

      <div className="relative min-h-0 flex-1 bg-[#F7F7F3]">
        {embedState === 'loading' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#F7F7F3] text-center">
            {story.thumbnailUrl && (
              <img
                src={story.thumbnailUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover opacity-20"
              />
            )}
            <Instagram className="relative h-5 w-5 text-[#F16B45]" aria-hidden="true" />
            <span className="relative text-[11px] font-semibold tracking-wider text-[#777777] uppercase">
              Loading Instagram Reel…
            </span>
          </div>
        )}
        <iframe
          key={embedUrl}
          src={embedUrl}
          title={`Instagram Reel: ${story.title}`}
          onLoad={() => setEmbedState('ready')}
          onError={() => setEmbedState('failed')}
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full border-0"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2">
        <a
          href={story.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2530A8] hover:text-[#F16B45] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F16B45]"
        >
          <Instagram className="h-3 w-3" aria-hidden="true" />
          Watch on Instagram
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={() => setEmbedState('failed')}
          className="text-[10.5px] text-[#777777] underline hover:text-[#171717]"
        >
          Embed not loading?
        </button>
      </div>
    </div>
  );
}
