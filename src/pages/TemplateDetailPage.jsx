import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Share2,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { applyTemplateVersion } from '../../shared/templateContent';
import { TemplateDocumentPreview } from '../components/templates/TemplateDocumentPreview';

export function TemplateDetailPage() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [template, setTemplate] = useState(null);
  const [related, setRelated] = useState([]);
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setShareOpen(false);

    api
      .getTemplateBySlug(slug)
      .then((res) => {
        if (cancelled) return;
        const tpl = res?.template || null;
        setTemplate(tpl);
        setRelated(Array.isArray(res?.related) ? res.related : []);
        const firstVer =
          Array.isArray(tpl?.versions) && tpl.versions[0]?.id ? tpl.versions[0].id : '';
        setSelectedVersionId(firstVer);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'Template not found.');
        setTemplate(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const versions = useMemo(
    () => (Array.isArray(template?.versions) ? template.versions : []),
    [template]
  );

  const activeVersion = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) || versions[0] || null,
    [versions, selectedVersionId]
  );

  const renderedMarkdown = useMemo(
    () => applyTemplateVersion(template?.markdownContent || '', activeVersion, template),
    [template, activeVersion]
  );

  const downloadUrl = template
    ? api.getTemplateDownloadUrl(template.slug, activeVersion?.id)
    : '#';

  const previewUrl =
    template && activeVersion?.documentId
      ? api.getTemplatePreviewUrl(template.slug, activeVersion.id)
      : '';

  const handleCopyMarkdown = async () => {
    if (!renderedMarkdown) return;
    try {
      await navigator.clipboard.writeText(renderedMarkdown);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share && template) {
      try {
        await navigator.share({
          title: `${template.title} — STUDLYF Templates`,
          text: template.summary || template.title,
          url: window.location.href,
        });
        return;
      } catch {
        // fall through to popover
      }
    }
    setShareOpen((prev) => !prev);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F6F3] pb-32 pt-12">
        <div className="mx-auto max-w-[1220px] px-4 sm:px-6">
          <div className="h-6 w-56 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-6 h-12 w-2/3 animate-pulse rounded bg-[#E2E8F0]" />
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="h-[620px] animate-pulse rounded-2xl border border-[#E5E7EB] bg-white lg:col-span-8" />
            <div className="h-[420px] animate-pulse rounded-2xl border border-[#E5E7EB] bg-white lg:col-span-4" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="min-h-screen bg-[#F6F6F3] pb-32 pt-14 text-[#0F172A]">
        <div className="mx-auto max-w-[720px] px-4 text-center">
          <FileText size={32} className="mx-auto text-[#94A3B8]" />
          <h1 className="mt-4 font-serif text-3xl text-[#0F172A]">Template not available</h1>
          <p className="mt-2 text-sm text-[#4E5258]">
            {error || 'This template could not be found or is no longer published.'}
          </p>
          <Link
            to="/templates"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1E293B]"
          >
            <ArrowLeft size={14} />
            Back to all templates
          </Link>
        </div>
      </div>
    );
  }

  const pageUrlEncoded = encodeURIComponent(
    typeof window !== 'undefined' ? window.location.href : ''
  );
  const titleEncoded = encodeURIComponent(`${template.title} — Free STUDLYF Template`);

  return (
    <div className="min-h-screen bg-[#F6F6F3] pb-32 pt-8 text-[#0F172A] sm:pt-10">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]"
        >
          <Link to="/" className="hover:text-[#0F172A]">
            Home
          </Link>
          <ChevronRight size={13} />
          <Link to="/templates" className="hover:text-[#0F172A]">
            Templates
          </Link>
          <ChevronRight size={13} />
          <Link
            to={`/templates?category=${encodeURIComponent(template.category)}`}
            className="hover:text-[#0F172A]"
          >
            {template.category}
          </Link>
          <ChevronRight size={13} />
          <span className="font-medium text-[#0F172A]">{template.title}</span>
        </nav>

        {/* Compact Top Header */}
        <header className="mt-5 border-b border-[#E5E7EB] pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#EEF2FF] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#3B49DF]">
              {template.category}
            </span>
            {template.isPopular && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-white">
                <Sparkles size={11} />
                Most Popular
              </span>
            )}
            <span className="rounded-md border border-[#D8DCE3] bg-white px-2.5 py-1 font-mono text-[11px] text-[#334155]">
              Free · {activeVersion?.format || template.primaryFormat || 'MD'}
            </span>
          </div>

          <h1 className="mt-3 font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-[#0F172A] sm:text-5xl">
            {template.title}
          </h1>
          {template.summary && (
            <p className="mt-2.5 max-w-3xl text-[15px] leading-relaxed text-[#4E5258] sm:text-base">
              {template.summary}
            </p>
          )}
        </header>

        {/* Primary Two-Column Workspace: Left Dominant Preview (8 cols) + Right Action/Guide Rail (4 cols) */}
        <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* LEFT / MAIN: Document or Pitch Deck Preview */}
          <main className="lg:col-span-8">
            <TemplateDocumentPreview
              template={template}
              renderedMarkdown={renderedMarkdown}
              activeVersion={activeVersion}
              previewUrl={previewUrl}
              downloadUrl={downloadUrl}
            />
          </main>

          {/* RIGHT RAIL: Version Selector, Download, Copy, Share, Disclaimer, How-to */}
          <aside className="space-y-5 lg:sticky lg:top-8 lg:col-span-4">
            {/* Actions Card */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              {versions.length > 1 && (
                <div className="mb-5 border-b border-[#F1F5F9] pb-4">
                  <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                    Select Version ({versions.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {versions.map((ver) => {
                      const active = ver.id === activeVersion?.id;
                      return (
                        <button
                          key={ver.id}
                          type="button"
                          onClick={() => setSelectedVersionId(ver.id)}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#3B49DF] bg-[#EEF2FF] text-[#3B49DF]'
                              : 'border-[#D8DCE3] bg-white text-[#334155] hover:border-[#0F172A]'
                          }`}
                        >
                          {ver.versionLabel}
                          {ver.format ? ` · ${ver.format}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Primary CTA */}
              <div className="space-y-2.5">
                <a
                  href={downloadUrl}
                  download
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3B49DF] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2E3AC7]"
                >
                  <Download size={16} />
                  Download Free
                  {activeVersion?.versionLabel ? ` (${activeVersion.versionLabel})` : ''}
                </a>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    disabled={!renderedMarkdown}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D8DCE3] bg-white px-3 py-2.5 text-xs font-semibold text-[#0F172A] hover:border-[#0F172A] disabled:opacity-50"
                  >
                    {copiedText ? (
                      <Check size={14} className="text-[#16A34A]" />
                    ) : (
                      <Copy size={14} />
                    )}
                    {copiedText ? 'Copied' : 'Copy text'}
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      aria-expanded={shareOpen}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8DCE3] bg-white px-3 py-2.5 text-xs font-semibold text-[#0F172A] hover:border-[#0F172A]"
                    >
                      <Share2 size={14} />
                      Share
                    </button>

                    {shareOpen && (
                      <div className="absolute right-0 z-20 mt-2 w-48 rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-lg">
                        <button
                          type="button"
                          onClick={handleCopyShareLink}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          <span>{copiedLink ? 'Link copied!' : 'Copy link'}</span>
                          {copiedLink ? (
                            <Check size={13} className="text-[#16A34A]" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                        <a
                          href={`https://www.linkedin.com/sharing/share-offsite/?url=${pageUrlEncoded}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-lg px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          Share on LinkedIn
                        </a>
                        <a
                          href={`https://twitter.com/intent/tweet?text=${titleEncoded}&url=${pageUrlEncoded}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-lg px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          Share on X / Twitter
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Metadata Pills */}
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F1F5F9] pt-4 text-[11px] text-[#4E5258]">
                {Array.isArray(template.entityTypes) &&
                  template.entityTypes.map((ent) => (
                    <span
                      key={ent}
                      className="rounded-md bg-[#F8FAFC] px-2 py-1 border border-[#E2E8F0]"
                    >
                      {ent}
                    </span>
                  ))}
                {Array.isArray(template.startupStages) &&
                  template.startupStages.map((st) => (
                    <span
                      key={st}
                      className="rounded-md bg-[#F8FAFC] px-2 py-1 border border-[#E2E8F0]"
                    >
                      {st}
                    </span>
                  ))}
                {Number(template.downloadCount || 0) > 0 && (
                  <span className="rounded-md bg-[#F8FAFC] px-2 py-1 font-mono border border-[#E2E8F0]">
                    {template.downloadCount} downloads
                  </span>
                )}
              </div>
            </div>

            {/* Legal Disclaimer */}
            {template.legalDisclaimer && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E]">
                <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#D97706]" />
                <span>{template.legalDisclaimer}</span>
              </div>
            )}

            {/* How to use this template */}
            {Array.isArray(template.howToUse) && template.howToUse.length > 0 && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  How to use this template
                </h2>
                <ol className="mt-3.5 space-y-2.5">
                  {template.howToUse.map((step, index) => (
                    <li
                      key={index}
                      className="flex gap-3 text-[13px] leading-relaxed text-[#334155]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] font-mono text-[11px] font-semibold text-[#3B49DF]">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* About */}
            {template.description && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5">
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  About this template
                </h2>
                <p className="mt-2.5 text-[13px] leading-relaxed text-[#334155]">
                  {template.description}
                </p>
              </div>
            )}

            <Link
              to="/templates"
              className="flex items-center justify-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A]"
            >
              <ArrowLeft size={14} />
              Browse all templates
            </Link>
          </aside>
        </div>

        {/* Related Templates */}
        {related.length > 0 && (
          <section aria-label="Related templates" className="mt-12 border-t border-[#E5E7EB] pt-8">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#0F172A]">More like this</h2>
              <Link
                to={`/templates?category=${encodeURIComponent(template.category)}`}
                className="text-xs font-medium text-[#3B49DF] hover:underline"
              >
                View all in {template.category} →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item.id || item.slug}
                  to={`/templates/${encodeURIComponent(item.slug)}`}
                  className="group rounded-2xl border border-[#E5E7EB] bg-white p-5 transition-colors hover:border-[#3B49DF]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#3B49DF]">
                      {item.primaryFormat || 'Template'}
                    </span>
                    <ChevronRight
                      size={15}
                      className="text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3B49DF]"
                    />
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-[#0F172A] group-hover:text-[#3B49DF]">
                    {item.title}
                  </h3>
                  {item.summary && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#4E5258]">
                      {item.summary}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
