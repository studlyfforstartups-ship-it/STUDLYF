import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

/**
 * Renders inline **bold** segments and [Fillable Placeholders] cleanly.
 */
function InlineFormatted({ text }) {
  const str = String(text || '');
  // Split on **bold** or [Placeholder]
  const tokens = str.split(/(\*\*[^*]+\*\*|\[[^\]]+\])/g);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
          return (
            <strong key={i} className="font-semibold text-[#0F172A]">
              <InlineFormatted text={tok.slice(2, -2)} />
            </strong>
          );
        }
        if (tok.startsWith('[') && tok.endsWith(']') && tok.length > 2) {
          return (
            <span
              key={i}
              className="inline-block rounded bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[0.88em] font-medium text-[#2E3AC7]"
            >
              {tok}
            </span>
          );
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
      })}
    </>
  );
}

/**
 * Parses Markdown into structured blocks: h1, h2, h3, quote, hr, table, ul, ol, p.
 */
function parseMarkdownBlocks(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push({ type: 'quote', text: quoteLines.join(' ') });
      continue;
    }

    if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'h1', text: trimmed.slice(2).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() });
      i += 1;
      continue;
    }

    // Markdown table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (rowStr) =>
        rowStr
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      const alignments = parseRow(lines[i + 1]).map((cell) => {
        if (cell.endsWith(':') && !cell.startsWith(':')) return 'right';
        if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
        return 'left';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Unordered list
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const items = [];
      while (
        i < lines.length &&
        (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))
      ) {
        items.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const m = lines[i].trim().match(/^(\d+\.)\s+(.*)$/);
        items.push({ num: m?.[1] || '1.', text: m?.[2] || '' });
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (group consecutive plain lines)
    const pLines = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next === '---' ||
        next.startsWith('#') ||
        next.startsWith('> ') ||
        next.startsWith('|') ||
        next.startsWith('- ') ||
        next.startsWith('* ') ||
        /^\d+\.\s+/.test(next)
      ) {
        break;
      }
      pLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'p', text: pLines.join('\n') });
  }

  return blocks;
}

/**
 * Renders parsed blocks inside a document page or slide.
 */
function RenderBlocks({ blocks, compact = false }) {
  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {blocks.map((block, idx) => {
        if (block.type === 'hr') {
          return <hr key={idx} className="my-3 border-[#E2E8F0]" />;
        }

        if (block.type === 'quote') {
          return (
            <div
              key={idx}
              className="rounded-lg border-l-4 border-[#D97706] bg-[#FFFBEB] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#92400E]"
            >
              <InlineFormatted text={block.text} />
            </div>
          );
        }

        if (block.type === 'h1') {
          return (
            <div key={idx} className="border-b-2 border-[#0F172A] pb-3 pt-1 text-center">
              <h2 className="font-serif text-2xl tracking-[-0.01em] text-[#0F172A] sm:text-[26px]">
                <InlineFormatted text={block.text} />
              </h2>
            </div>
          );
        }

        if (block.type === 'h2') {
          return (
            <h3
              key={idx}
              className="border-b border-[#E2E8F0] pb-1 pt-3 text-[14px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
            >
              <InlineFormatted text={block.text} />
            </h3>
          );
        }

        if (block.type === 'h3') {
          return (
            <h4 key={idx} className="pt-2 text-[14px] font-semibold text-[#1E293B]">
              <InlineFormatted text={block.text} />
            </h4>
          );
        }

        if (block.type === 'table') {
          return (
            <div key={idx} className="my-3 overflow-x-auto rounded-lg border border-[#CBD5E1]">
              <table className="w-full min-w-[420px] border-collapse text-left text-[12px]">
                <thead className="bg-[#F1F5F9] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#334155]">
                  <tr>
                    {block.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        style={{ textAlign: block.alignments[hIdx] || 'left' }}
                        className="border-b border-[#CBD5E1] px-3 py-2"
                      >
                        <InlineFormatted text={h} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white text-[#1E293B]">
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="even:bg-[#FAFBFD]">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{ textAlign: block.alignments[cIdx] || 'left' }}
                          className="px-3 py-2 align-top"
                        >
                          <InlineFormatted text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={idx} className="space-y-1.5 pl-1 text-[13px] leading-relaxed text-[#334155]">
              {block.items.map((item, iIdx) => (
                <li key={iIdx} className="flex items-start gap-2.5">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3B49DF]" />
                  <span>
                    <InlineFormatted text={item} />
                  </span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={idx} className="space-y-1.5 pl-1 text-[13px] leading-relaxed text-[#334155]">
              {block.items.map((item, iIdx) => (
                <li key={iIdx} className="flex items-start gap-2.5">
                  <span className="shrink-0 font-mono text-[12px] font-semibold text-[#3B49DF]">
                    {item.num}
                  </span>
                  <span>
                    <InlineFormatted text={item.text} />
                  </span>
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p
            key={idx}
            className="whitespace-pre-line text-[13px] leading-[1.65] text-[#334155]"
          >
            <InlineFormatted text={block.text} />
          </p>
        );
      })}
    </div>
  );
}

/**
 * Splits document blocks into realistic multi-page A4 paper sheets.
 */
function paginateDocumentBlocks(blocks) {
  if (!blocks.length) return [[]];
  const pages = [];
  let current = [];
  let weight = 0;

  for (const block of blocks) {
    const blockWeight =
      block.type === 'table'
        ? 6 + (block.rows?.length || 1)
        : block.type === 'ul' || block.type === 'ol'
          ? 2 + (block.items?.length || 1) * 1.2
          : block.type === 'h1'
            ? 3
            : block.type === 'h2'
              ? 2
              : 1.5;

    // Break cleanly before major H2 sections once page has sufficient content
    if (
      current.length >= 6 &&
      ((block.type === 'h2' && weight >= 15) || weight + blockWeight > 24)
    ) {
      pages.push(current);
      current = [];
      weight = 0;
    }

    current.push(block);
    weight += blockWeight;
  }

  if (current.length > 0) pages.push(current);
  return pages;
}

/**
 * Parses Pitch Deck Markdown into cover + structured slides.
 */
function parsePitchDeckSlides(markdown, template) {
  const blocks = parseMarkdownBlocks(markdown);
  const slides = [];
  let introBlocks = [];
  let currentSlide = null;

  for (const block of blocks) {
    if (block.type === 'h2' && /^slide\s+\d+/i.test(block.text)) {
      if (currentSlide) slides.push(currentSlide);
      currentSlide = { title: block.text, blocks: [] };
    } else if (currentSlide) {
      currentSlide.blocks.push(block);
    } else if (block.type !== 'hr') {
      introBlocks.push(block);
    }
  }
  if (currentSlide) slides.push(currentSlide);

  if (slides.length === 0) return null;

  return {
    introBlocks,
    slides: slides.map((s, idx) => ({
      index: idx + 1,
      title: s.title,
      blocks: s.blocks,
      isCover: idx === 0,
    })),
    sector: template?.category || 'Startup Pitch Decks',
  };
}

export function TemplateDocumentPreview({
  template,
  renderedMarkdown,
  activeVersion,
  previewUrl,
  downloadUrl,
}) {
  const [zoom, setZoom] = useState(100);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [deckViewMode, setDeckViewMode] = useState('all'); // 'all' | 'single'

  useEffect(() => {
    setActiveSlideIdx(0);
    setZoom(100);
  }, [template?.slug, activeVersion?.id]);

  const activeMime = String(activeVersion?.mimeType || '').toLowerCase();
  const isPdfPreview = Boolean(previewUrl && activeMime.includes('pdf'));
  const isImagePreview = Boolean(previewUrl && activeMime.startsWith('image/'));
  const isPptxExternalPreview = Boolean(
    activeVersion?.externalPreviewUrl &&
      (activeVersion?.format === 'PPTX' ||
        activeVersion?.format === 'PPT' ||
        activeMime.includes('presentation') ||
        activeMime.includes('powerpoint'))
  );

  const isPitchDeck = template?.category === 'Startup Pitch Decks';

  const blocks = useMemo(
    () => parseMarkdownBlocks(renderedMarkdown),
    [renderedMarkdown]
  );

  const deckData = useMemo(
    () => (isPitchDeck ? parsePitchDeckSlides(renderedMarkdown, template) : null),
    [isPitchDeck, renderedMarkdown, template]
  );

  const docPages = useMemo(() => paginateDocumentBlocks(blocks), [blocks]);

  const adjustZoom = (delta) => {
    setZoom((prev) => Math.min(130, Math.max(80, prev + delta)));
  };

  if (isPdfPreview) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#1E2430] shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151A23] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <FileText size={15} className="text-[#93C5FD]" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
              PDF Document Preview
              {activeVersion?.versionLabel ? ` — ${activeVersion.versionLabel}` : ''}
            </span>
          </div>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20"
          >
            <Maximize2 size={12} />
            Open Full PDF
          </a>
        </div>
        <div className="p-2 sm:p-4">
          <iframe
            src={`${previewUrl}#toolbar=1&view=FitH`}
            title={`${template?.title || 'Template'} PDF Preview`}
            className="h-[540px] w-full rounded-xl bg-white sm:h-[740px]"
          />
        </div>
      </div>
    );
  }

  if (isPptxExternalPreview) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#1E2430] shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151A23] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Layers size={15} className="text-[#93C5FD]" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
              Pitch Deck Presentation Preview
              {activeVersion?.versionLabel ? ` — ${activeVersion.versionLabel}` : ''}
            </span>
          </div>
          <a
            href={downloadUrl}
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B49DF] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#2E3AC7]"
          >
            <Download size={12} />
            Download PPTX
          </a>
        </div>
        <div className="p-2 sm:p-4">
          <iframe
            src={activeVersion.externalPreviewUrl}
            title={`${template?.title || 'Pitch Deck'} Presentation Preview`}
            allow="autoplay"
            className="h-[440px] w-full rounded-xl bg-[#1E2430] sm:h-[680px]"
          />
        </div>
      </div>
    );
  }

  if (isImagePreview) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#1E2430] shadow-lg">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#151A23] px-4 py-3 text-white">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
            Visual Preview
            {activeVersion?.versionLabel ? ` — ${activeVersion.versionLabel}` : ''}
          </span>
        </div>
        <div className="flex justify-center p-4 sm:p-6">
          <img
            src={previewUrl}
            alt={`${template?.title || 'Template'} preview`}
            className="max-h-[700px] rounded-xl bg-white object-contain shadow-xl"
          />
        </div>
      </div>
    );
  }

  if (!renderedMarkdown) {
    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center text-sm text-[#4E5258]">
        <p>{template?.description || template?.summary}</p>
        <a
          href={downloadUrl}
          download
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#3B49DF] px-4 py-2 text-xs font-medium text-white"
        >
          <Download size={14} />
          Download Template
        </a>
      </div>
    );
  }

  // Pitch Deck 16:9 Presentation Preview
  if (deckData && deckData.slides.length > 0) {
    const visibleSlides =
      deckViewMode === 'single'
        ? [deckData.slides[Math.min(activeSlideIdx, deckData.slides.length - 1)]]
        : deckData.slides;

    return (
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#1E2430] shadow-lg">
        {/* Top Viewer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151A23] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Layers size={15} className="text-[#93C5FD]" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
              Pitch Deck Preview · {deckData.slides.length} Slides
              {activeVersion?.versionLabel ? ` — ${activeVersion.versionLabel}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDeckViewMode((m) => (m === 'all' ? 'single' : 'all'))}
              className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-[11px] text-white hover:bg-white/20"
            >
              {deckViewMode === 'all' ? 'Single Slide' : 'All Slides'}
            </button>
          </div>
        </div>

        {/* Slide Canvas */}
        <div className="space-y-5 p-3 sm:p-6">
          {deckData.introBlocks.length > 0 && deckViewMode === 'all' && (
            <div className="mx-auto max-w-[760px] rounded-xl border border-white/10 bg-white/95 px-5 py-4 text-xs text-[#334155]">
              <RenderBlocks blocks={deckData.introBlocks} compact />
            </div>
          )}

          {visibleSlides.map((slide) => (
            <div
              key={slide.index}
              style={{ fontSize: `${zoom}%` }}
              className={`mx-auto max-w-[760px] overflow-hidden rounded-xl shadow-2xl transition-all sm:aspect-[16/9] ${
                slide.isCover
                  ? 'border border-[#3B49DF]/40 bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E1B4B] text-white'
                  : 'border border-[#CBD5E1] bg-white text-[#0F172A]'
              }`}
            >
              <div className="flex h-full flex-col justify-between p-5 sm:p-8">
                {/* Slide Top Header */}
                <div className="flex items-center justify-between gap-2 border-b border-current/10 pb-3">
                  <span
                    className={`font-mono text-[10px] font-semibold uppercase tracking-[0.16em] ${
                      slide.isCover ? 'text-[#93C5FD]' : 'text-[#3B49DF]'
                    }`}
                  >
                    STUDLYF DECK · SLIDE {String(slide.index).padStart(2, '0')} /{' '}
                    {String(deckData.slides.length).padStart(2, '0')}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.1em] ${
                      slide.isCover ? 'text-white/60' : 'text-[#64748B]'
                    }`}
                  >
                    {template?.title}
                  </span>
                </div>

                {/* Slide Body */}
                <div className="my-auto py-4">
                  <h3
                    className={`font-serif text-xl sm:text-2xl ${
                      slide.isCover ? 'text-white sm:text-3xl' : 'text-[#0F172A]'
                    }`}
                  >
                    {slide.title}
                  </h3>
                  <div
                    className={`mt-4 ${
                      slide.isCover ? '[&_li]:text-white/90 [&_p]:text-white/85 [&_strong]:text-white' : ''
                    }`}
                  >
                    <RenderBlocks blocks={slide.blocks} compact />
                  </div>
                </div>

                {/* Slide Footer */}
                <div
                  className={`flex items-center justify-between border-t border-current/10 pt-2.5 font-mono text-[10px] ${
                    slide.isCover ? 'text-white/50' : 'text-[#94A3B8]'
                  }`}
                >
                  <span>{activeVersion?.versionLabel || 'Standard Deck'}</span>
                  <span>Confidential · Startup Presentation</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Floating Bottom Pill Toolbar */}
        <div className="flex justify-center border-t border-white/10 bg-[#151A23] px-4 py-3">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-[#0F172A] px-3.5 py-1.5 text-xs text-white shadow-md">
            {deckViewMode === 'single' && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                  disabled={activeSlideIdx === 0}
                  aria-label="Previous slide"
                  className="rounded-full p-1 hover:bg-white/10 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="font-mono text-[11px]">
                  Slide {activeSlideIdx + 1} / {deckData.slides.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlideIdx((i) => Math.min(deckData.slides.length - 1, i + 1))
                  }
                  disabled={activeSlideIdx >= deckData.slides.length - 1}
                  aria-label="Next slide"
                  className="rounded-full p-1 hover:bg-white/10 disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                </button>
                <span className="h-3.5 w-px bg-white/20" />
              </>
            )}
            <button
              type="button"
              onClick={() => adjustZoom(-10)}
              aria-label="Zoom out"
              className="rounded-full p-1 hover:bg-white/10"
            >
              <ZoomOut size={14} />
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              className="font-mono text-[11px] hover:text-[#93C5FD]"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(10)}
              aria-label="Zoom in"
              className="rounded-full p-1 hover:bg-white/10"
            >
              <ZoomIn size={14} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Multi-Page A4 Paper Document Preview (HR, Legal, Company Structure, Sales)
  return (
    <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#1E2430] shadow-lg">
      {/* Top Viewer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#151A23] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <FileText size={15} className="text-[#93C5FD]" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
            Document Preview
            {activeVersion?.versionLabel ? ` — ${activeVersion.versionLabel}` : ''}
          </span>
        </div>
        <span className="font-mono text-[11px] text-white/70">
          {docPages.length} {docPages.length === 1 ? 'Page' : 'Pages'} ·{' '}
          {activeVersion?.format || template?.primaryFormat || 'Markdown'}
        </span>
      </div>

      {/* Paper Pages Container */}
      <div className="space-y-5 p-3 sm:p-6">
        {docPages.map((pageBlocks, pageIndex) => (
          <article
            key={pageIndex}
            style={{ fontSize: `${zoom}%` }}
            className="mx-auto flex min-h-[420px] max-w-[740px] flex-col justify-between rounded-sm border border-[#CBD5E1] bg-white p-5 shadow-2xl sm:p-10"
          >
            <div>
              {pageIndex === 0 && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748B]">
                  <span>{template?.category || 'Document'}</span>
                  <span>
                    {activeVersion?.versionLabel
                      ? `Version: ${activeVersion.versionLabel}`
                      : 'STUDLYF Standard Template'}
                  </span>
                </div>
              )}
              <RenderBlocks blocks={pageBlocks} />
            </div>

            <footer className="mt-8 flex items-center justify-between border-t border-[#E2E8F0] pt-3 font-mono text-[10px] text-[#94A3B8]">
              <span>{template?.title}</span>
              <span>
                Page {pageIndex + 1} of {docPages.length}
              </span>
            </footer>
          </article>
        ))}
      </div>

      {/* Floating Bottom Pill Toolbar */}
      <div className="flex justify-center border-t border-white/10 bg-[#151A23] px-4 py-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0F172A] px-3.5 py-1.5 text-xs text-white shadow-md">
          <span className="font-mono text-[11px] text-white/80">
            {docPages.length} {docPages.length === 1 ? 'Page' : 'Pages'}
          </span>
          <span className="h-3.5 w-px bg-white/20" />
          <button
            type="button"
            onClick={() => adjustZoom(-10)}
            aria-label="Zoom out"
            className="rounded-full p-1 hover:bg-white/10"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            className="font-mono text-[11px] hover:text-[#93C5FD]"
          >
            {zoom}%
          </button>
          <button
            type="button"
            onClick={() => adjustZoom(10)}
            aria-label="Zoom in"
            className="rounded-full p-1 hover:bg-white/10"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
