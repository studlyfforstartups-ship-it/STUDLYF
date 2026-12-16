import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, Calendar, Clock, Newspaper, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import './StartupNewsSection.css';

const NEWS_CATEGORIES = ['All Stories', 'Startup News', 'Funding & Investment', 'Founder Stories', 'Technology & AI', 'Startup Guides', 'Market Insights'];
const INITIAL_VISIBLE = 6;
const LOAD_STEP = 6;

function formatDate(value) {
  if (!value) return 'Unpublished';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function readingTime(text = '') {
  const words = String(text).trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 220))} min read`;
}

function normalizePost(post) {
  return {
    slug: post.slug,
    title: post.title,
    description: post.excerpt || '',
    image: post.cover_image_url || '',
    imageAlt: post.title || 'Blog cover',
    category: post.category || 'Startup News',
    author: post.author_name || 'STUDLYF',
    publishedAt: formatDate(post.published_at || post.updated_at),
    readingTime: readingTime(`${post.excerpt || ''} ${post.body || ''}`),
    editorialType: post.featured ? 'Featured' : 'STUDLYF',
    body: post.body || '',
  };
}

function matchesQuery(article, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return [article.title, article.description, article.category, article.author, article.body].some((v) => String(v || '').toLowerCase().includes(q));
}

export function StartupNewsSection() {
  const shouldReduceMotion = useReducedMotion();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Stories');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [failedImages, setFailedImages] = useState({});

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.getPublicBlog()
      .then((data) => { if (mounted) setArticles((data.items || []).map(normalizePost)); })
      .catch((err) => { if (mounted) setError(err.message || 'Unable to load articles.'); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const filteredArticles = useMemo(() => articles.filter((article) => {
    const matchesCategory = selectedCategory === 'All Stories' || article.category === selectedCategory;
    return matchesCategory && matchesQuery(article, searchQuery);
  }), [articles, selectedCategory, searchQuery]);

  const visibleArticles = filteredArticles.slice(0, visibleCount);
  const hasMore = visibleCount < filteredArticles.length;
  const canShowLess = visibleCount > INITIAL_VISIBLE && filteredArticles.length > INITIAL_VISIBLE;
  const resetFilters = () => { setSelectedCategory('All Stories'); setSearchQuery(''); setVisibleCount(INITIAL_VISIBLE); };

  return (
    <section id="news" data-nav-section="news" aria-labelledby="startup-news-heading" className="sns-section studylf-section-anchor">
      <div className="studylf-container">
        <motion.div initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }} whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="flex flex-col gap-6 border-b border-[var(--border)] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <span className="studylf-eyebrow">Startup News &amp; Insights</span>
            <h2 id="startup-news-heading" className="mt-3 font-serif text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-[#11162B]">
              Stories, Ideas &amp; Updates Shaping India&apos;s Startup Ecosystem.
            </h2>
            <p className="mt-3.5 text-base leading-relaxed text-[#4E5258] sm:text-[17px]">
              Real stories and practical guidance published by the STUDLYF team. No filler content.
            </p>
          </div>
          <div className="relative w-full max-w-sm shrink-0">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" aria-hidden="true" />
            <input type="search" value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(INITIAL_VISIBLE); }} placeholder="Search articles..." aria-label="Search startup news and insights" className="h-11 w-full rounded-full border border-[#DCDCD4] bg-white pr-9 pl-10 text-sm text-[#11162B] placeholder:text-[#6B7280] focus:border-[#4F46E5] focus:outline-none" />
            {searchQuery && <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear article search" className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[#6B7280] hover:text-[#11162B]"><X className="h-3.5 w-3.5" /></button>}
          </div>
        </motion.div>

        <div className="mt-9">
          <div role="tablist" aria-label="Filter articles by category" className="sns-category-scroll flex gap-2 overflow-x-auto pb-2">
            {NEWS_CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button key={category} type="button" role="tab" aria-selected={isSelected} onClick={() => { setSelectedCategory(category); setVisibleCount(INITIAL_VISIBLE); }} className={`min-h-[40px] shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${isSelected ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs' : 'border-[#DCDCD4] bg-white text-[#374151] hover:border-[#4F46E5] hover:text-[#4F46E5]'}`}>
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="mt-8 rounded-2xl border border-[#DCDCD4] bg-white px-6 py-12 text-center text-sm text-[#4E5258]">Loading published articles…</div>
        ) : error ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center text-sm text-red-700">{error}</div>
        ) : visibleArticles.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-[#DCDCD4] bg-white px-6 py-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-[#6B7280]" aria-hidden="true" />
            <h3 className="mt-3 font-serif text-2xl text-[#11162B]">{articles.length === 0 ? 'No articles published yet' : 'No matching stories found'}</h3>
            <p className="mt-1.5 text-sm text-[#4E5258]">
              {articles.length === 0 ? 'When STUDLYF publishes stories, guides, and ecosystem updates, they will appear here.' : 'Try clearing your search term or switching back to All Stories.'}
            </p>
            {(searchQuery || selectedCategory !== 'All Stories') && <button type="button" onClick={resetFilters} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4F46E5]">Reset Filters</button>}
          </div>
        ) : (
          <>
            <AnimatePresence mode="popLayout">
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {visibleArticles.map((article, idx) => (
                  <motion.article key={article.slug} layout={!shouldReduceMotion} initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }} animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }} exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }} transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }} className="sns-article-card flex h-full flex-col overflow-hidden rounded-2xl">
                    <Link to={`/news/${article.slug}`} className="relative block aspect-[16/10] w-full overflow-hidden bg-[#EAEAE4]">
                      {article.image && !failedImages[article.slug] ? (
                        <img src={article.image} alt={article.imageAlt} loading="lazy" onError={() => setFailedImages((prev) => ({ ...prev, [article.slug]: true }))} className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#EEF2FF] text-[#4F46E5]"><Newspaper className="h-8 w-8" aria-hidden="true" /></div>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#4338CA] uppercase">{article.category}</span>
                          <span className="font-mono text-[10.5px] text-[#6B7280]">{article.editorialType}</span>
                        </div>
                        <h3 className="mt-3 font-serif text-xl leading-snug text-[#11162B]">
                          <Link to={`/news/${article.slug}`} className="hover:text-[#4F46E5] focus-visible:underline">{article.title}</Link>
                        </h3>
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#4E5258]">{article.description}</p>
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-[#ECECE6] pt-4 text-xs text-[#545B62]">
                        <div className="flex items-center gap-3"><span>{article.publishedAt}</span><span aria-hidden="true">·</span><span>{article.readingTime}</span></div>
                        <Link to={`/news/${article.slug}`} className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:text-[#3B49DF]"><span>Read Article</span><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            </AnimatePresence>
            {(hasMore || canShowLess) && (
              <div className="mt-8 flex justify-center gap-3">
                {hasMore && <button type="button" onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DCDCD4] bg-white px-6 py-2.5 text-sm font-semibold text-[#11162B] shadow-xs transition hover:border-[#4F46E5] hover:text-[#4F46E5]"><span>Load More Articles</span><span className="font-mono text-xs text-[#6B7280]">({filteredArticles.length - visibleCount} more)</span></button>}
                {canShowLess && <button type="button" onClick={() => setVisibleCount(INITIAL_VISIBLE)} className="inline-flex min-h-[44px] items-center rounded-full border border-transparent px-4 py-2.5 text-sm font-medium text-[#545B62] hover:text-[#11162B]">Show Fewer</button>}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
