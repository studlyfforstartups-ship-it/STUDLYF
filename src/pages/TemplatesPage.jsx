import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Copy, Download, FileText, Search, X } from 'lucide-react';
import { STARTUP_TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templatesData';

export function TemplatesPage() {
  const [searchParams] = useSearchParams();
  const initialCat = searchParams.get('category');
  const validCat = TEMPLATE_CATEGORIES.includes(initialCat) ? initialCat : 'All';
  const [selectedCategory, setSelectedCategory] = useState(validCat);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const paramCat = searchParams.get('category');
    if (paramCat && TEMPLATE_CATEGORIES.includes(paramCat)) {
      setSelectedCategory(paramCat);
    } else if (!paramCat) {
      setSelectedCategory('All');
    }
  }, [searchParams]);
  const [activeTemplate, setActiveTemplate] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STARTUP_TEMPLATES.filter((tpl) => {
      const matchesCat = selectedCategory === 'All' || tpl.category === selectedCategory;
      const matchesQ =
        !q ||
        tpl.title.toLowerCase().includes(q) ||
        tpl.summary.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [selectedCategory, searchQuery]);

  const handleCopy = async (tpl) => {
    try {
      await navigator.clipboard.writeText(tpl.content);
      setCopiedId(tpl.id);
      window.setTimeout(() => setCopiedId(''), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownload = (tpl) => {
    const blob = new Blob([tpl.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tpl.id}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="min-h-[82vh] border-b border-[var(--border)] bg-[var(--bg)] pt-24 pb-20 text-[var(--text)] sm:pt-30 sm:pb-24">
      <div className="studylf-container">
        <div className="flex flex-col gap-6 border-b border-[var(--border)] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="studylf-eyebrow">Founder Templates</span>
            <h1 className="mt-3 font-serif text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-[#11162B]">
              Practical Startup Templates &amp; Frameworks.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#4E5258]">
              Copy or download structured templates for pitch decks, investor data rooms, customer
              discovery, equity planning, and go-to-market execution.
            </p>
          </div>

          <div className="relative w-full max-w-sm shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              aria-label="Search startup templates"
              className="h-11 w-full rounded-full border border-[#DCDCD4] bg-white pr-9 pl-10 text-sm text-[#11162B] placeholder:text-[#6B7280] focus:border-[#3B49DF] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear template search"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[#6B7280] hover:text-[#11162B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-7 flex flex-wrap gap-2" role="tablist" aria-label="Template categories">
          {TEMPLATE_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`min-h-[38px] rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#3B49DF] bg-[#3B49DF] text-white'
                    : 'border-[#DCDCD4] bg-white text-[#374151] hover:border-[#3B49DF] hover:text-[#3B49DF]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Templates Grid */}
        {filteredTemplates.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#DCDCD4] bg-white p-10 text-center">
            <p className="font-serif text-2xl text-[#11162B]">No matching templates</p>
            <p className="mt-1.5 text-sm text-[#4E5258]">
              Try resetting your search or selecting All categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-4 rounded-full bg-[#11162B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3B49DF]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredTemplates.map((tpl) => {
              const isCopied = copiedId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCDCD4] bg-white p-6 shadow-xs transition hover:border-[#3B49DF]/45"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#2F3CC8] uppercase">
                        {tpl.category}
                      </span>
                      <span className="font-mono text-[10.5px] text-[#6B7280]">{tpl.format}</span>
                    </div>

                    <h2 className="mt-3 font-serif text-2xl leading-snug text-[#11162B]">
                      {tpl.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#4E5258]">{tpl.summary}</p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#ECECE6] pt-4">
                    <button
                      type="button"
                      onClick={() => setActiveTemplate(tpl)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#11162B] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#3B49DF]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(tpl)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-xs font-semibold text-[#11162B] transition hover:border-[#3B49DF] hover:text-[#3B49DF]"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isCopied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(tpl)}
                      aria-label={`Download ${tpl.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-[#DCDCD4] bg-white p-2 text-[#11162B] transition hover:border-[#3B49DF] hover:text-[#3B49DF]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Template Preview Modal */}
      {activeTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeTemplate.title}
          onClick={() => setActiveTemplate(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1012]/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCDCD4] bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#ECECE6] px-6 py-4">
              <div>
                <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#2F3CC8] uppercase">
                  {activeTemplate.category} · {activeTemplate.format}
                </span>
                <h2 className="mt-1 font-serif text-2xl text-[#11162B]">
                  {activeTemplate.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                aria-label="Close template preview"
                className="rounded-full border border-[#DCDCD4] p-1.5 text-[#4E5258] hover:text-[#11162B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <pre className="flex-1 overflow-y-auto bg-[#FCFCFA] p-6 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#1F2937]">
              {activeTemplate.content}
            </pre>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#ECECE6] bg-white px-6 py-3.5">
              <button
                type="button"
                onClick={() => handleCopy(activeTemplate)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCDCD4] bg-white px-4 py-2 text-xs font-semibold text-[#11162B] hover:border-[#3B49DF]"
              >
                {copiedId === activeTemplate.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedId === activeTemplate.id ? 'Copied!' : 'Copy Template'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload(activeTemplate)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#11162B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B49DF]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download .md</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
