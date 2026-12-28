import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Newspaper,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  FEATURED_ARTICLE,
  NEWS_CATEGORIES,
  STARTUP_NEWS_ARTICLES,
} from '../data/startupNewsData';
import './StartupNewsSection.css';

const INITIAL_VISIBLE = 3;
const LOAD_STEP = 3;

function articleMatchesQuery(article, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (
    article.title.toLowerCase().includes(q) ||
    article.description.toLowerCase().includes(q) ||
    article.category.toLowerCase().includes(q) ||
    article.author.toLowerCase().includes(q)
  ) {
    return true;
  }
  return (article.sections || []).some(
    (sec) =>
      sec.heading.toLowerCase().includes(q) ||
      sec.paragraphs.some((p) => p.toLowerCase().includes(q))
  );
}

export function StartupNewsSection() {
  const shouldReduceMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState('All Stories');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [failedImages, setFailedImages] = useState({});

  const filteredArticles = useMemo(() => {
    return STARTUP_NEWS_ARTICLES.filter((article) => {
      const matchesCategory =
        selectedCategory === 'All Stories' || article.category === selectedCategory;
      return matchesCategory && articleMatchesQuery(article, searchQuery);
    });
  }, [selectedCategory, searchQuery]);

  const showFeatured =
    (selectedCategory === 'All Stories' || selectedCategory === FEATURED_ARTICLE.category) &&
    articleMatchesQuery(FEATURED_ARTICLE, searchQuery);

  const visibleArticles = useMemo(
    () => filteredArticles.slice(0, visibleCount),
    [filteredArticles, visibleCount]
  );

  const hasMore = visibleCount < filteredArticles.length;
  const canShowLess = visibleCount > INITIAL_VISIBLE && filteredArticles.length > INITIAL_VISIBLE;

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setVisibleCount(INITIAL_VISIBLE);
  };

  const resetFilters = () => {
    setSelectedCategory('All Stories');
    setSearchQuery('');
    setVisibleCount(INITIAL_VISIBLE);
  };

  return (
    <section
      id="news"
      data-nav-section="news"
      aria-labelledby="startup-news-heading"
      className="sns-section studylf-section-anchor"
    >
      <div className="studylf-container">
        {/* 1. Section Introduction */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-6 border-b border-[var(--border)] pb-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="max-w-3xl">
            <span className="studylf-eyebrow">Startup News &amp; Insights</span>
            <h2
              id="startup-news-heading"
              className="mt-3 font-serif text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] tracking-[-0.02em] text-[#11162B]"
            >
              Stories, Ideas &amp; Updates Shaping India&apos;s Startup Ecosystem.
            </h2>
            <p className="mt-3.5 text-base leading-relaxed text-[#4E5258] sm:text-[17px]">
              Discover the latest startup developments, founder journeys, funding insights,
              emerging technologies, and practical knowledge to help India&apos;s next generation
              of entrepreneurs.
            </p>
          </div>

          {/* Search Input */}
          <div className="relative w-full max-w-sm shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(INITIAL_VISIBLE);
              }}
              placeholder="Search articles, topics, or guides..."
              aria-label="Search startup news and insights"
              className="h-11 w-full rounded-full border border-[#DCDCD4] bg-white pr-9 pl-10 text-sm text-[#11162B] placeholder:text-[#6B7280] focus:border-[#4F46E5] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear article search"
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[#6B7280] hover:text-[#11162B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </motion.div>

        {/* 2. Featured Editorial Story */}
        {showFeatured && (
          <motion.article
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="sns-featured-card mt-8 overflow-hidden rounded-3xl"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EAEAE4] lg:col-span-6 lg:aspect-auto lg:min-h-[360px]">
                {!failedImages[FEATURED_ARTICLE.slug] ? (
                  <img
                    src={FEATURED_ARTICLE.image}
                    alt={FEATURED_ARTICLE.imageAlt}
                    loading="lazy"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [FEATURED_ARTICLE.slug]: true,
                      }))
                    }
                    className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full min-h-[240px] w-full items-center justify-center bg-[#EEF2FF] text-[#4F46E5]">
                    <Newspaper className="h-10 w-10" aria-hidden="true" />
                  </div>
                )}
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-[#11162B]/88 px-3 py-1 font-mono text-[10.5px] font-semibold tracking-[0.12em] text-white uppercase backdrop-blur-xs">
                  <Sparkles className="h-3 w-3 text-[#818CF8]" aria-hidden="true" />
                  Featured Story
                </span>
              </div>

              <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-10">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#EEF2FF] px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#4338CA] uppercase">
                      {FEATURED_ARTICLE.category}
                    </span>
                    <span className="rounded-full border border-[#E5E5DF] bg-[#FCFCFA] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#4E5258]">
                      {FEATURED_ARTICLE.editorialType}
                    </span>
                  </div>

                  <h3 className="mt-4 font-serif text-[clamp(1.65rem,2.8vw,2.35rem)] leading-[1.15] tracking-[-0.015em] text-[#11162B]">
                    <Link
                      to={`/news/${FEATURED_ARTICLE.slug}`}
                      className="hover:text-[#4F46E5] focus-visible:underline"
                    >
                      {FEATURED_ARTICLE.title}
                    </Link>
                  </h3>

                  <p className="mt-3 text-[15.5px] leading-relaxed text-[#4E5258]">
                    {FEATURED_ARTICLE.description}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#ECECE6] pt-5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#545B62]">
                    <span className="font-semibold text-[#11162B]">
                      {FEATURED_ARTICLE.author}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {FEATURED_ARTICLE.publishedAt}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {FEATURED_ARTICLE.readingTime}
                    </span>
                  </div>

                  <Link
                    to={`/news/${FEATURED_ARTICLE.slug}`}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#11162B] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#4F46E5]"
                  >
                    <span>Read Full Story</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.article>
        )}

        {/* 3. Category Filter Navigation */}
        <div className="mt-9">
          <div
            role="tablist"
            aria-label="Filter articles by category"
            className="sns-category-scroll flex gap-2 overflow-x-auto pb-2"
          >
            {NEWS_CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleCategorySelect(category)}
                  className={`min-h-[40px] shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] ${
                    isSelected
                      ? 'border-[#4F46E5] bg-[#4F46E5] text-white shadow-xs'
                      : 'border-[#DCDCD4] bg-white text-[#374151] hover:border-[#4F46E5] hover:text-[#4F46E5]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Three-Column Editorial Article Grid */}
        {visibleArticles.length === 0 && !showFeatured ? (
          <div className="mt-8 rounded-2xl border border-[#DCDCD4] bg-white px-6 py-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-[#6B7280]" aria-hidden="true" />
            <h3 className="mt-3 font-serif text-2xl text-[#11162B]">No matching stories found</h3>
            <p className="mt-1.5 text-sm text-[#4E5258]">
              Try clearing your search term or switching back to All Stories.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4F46E5]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            {visibleArticles.length > 0 && (
              <AnimatePresence mode="popLayout">
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {visibleArticles.map((article, idx) => (
                    <motion.article
                      key={article.slug}
                      layout={!shouldReduceMotion}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }
                      }
                      className="sns-article-card flex h-full flex-col overflow-hidden rounded-2xl"
                    >
                      <Link
                        to={`/news/${article.slug}`}
                        className="relative block aspect-[16/10] w-full overflow-hidden bg-[#EAEAE4]"
                      >
                        {!failedImages[article.slug] ? (
                          <img
                            src={article.image}
                            alt={article.imageAlt}
                            loading="lazy"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [article.slug]: true,
                              }))
                            }
                            className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-[#EEF2FF] text-[#4F46E5]">
                            <Newspaper className="h-8 w-8" aria-hidden="true" />
                          </div>
                        )}
                      </Link>

                      <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#4338CA] uppercase">
                              {article.category}
                            </span>
                            <span className="font-mono text-[10.5px] text-[#6B7280]">
                              {article.editorialType}
                            </span>
                          </div>

                          <h3 className="mt-3 font-serif text-xl leading-snug text-[#11162B]">
                            <Link
                              to={`/news/${article.slug}`}
                              className="hover:text-[#4F46E5] focus-visible:underline"
                            >
                              {article.title}
                            </Link>
                          </h3>

                          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#4E5258]">
                            {article.description}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-[#ECECE6] pt-4 text-xs text-[#545B62]">
                          <div className="flex items-center gap-3">
                            <span>{article.publishedAt}</span>
                            <span aria-hidden="true">·</span>
                            <span>{article.readingTime}</span>
                          </div>

                          <Link
                            to={`/news/${article.slug}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#4F46E5] hover:text-[#3B49DF]"
                          >
                            <span>Read Article</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              </AnimatePresence>
            )}

            {/* Pagination / Load More */}
            {(hasMore || canShowLess) && (
              <div className="mt-8 flex justify-center gap-3">
                {hasMore && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DCDCD4] bg-white px-6 py-2.5 text-sm font-semibold text-[#11162B] shadow-xs transition hover:border-[#4F46E5] hover:text-[#4F46E5]"
                  >
                    <span>Load More Articles</span>
                    <span className="font-mono text-xs text-[#6B7280]">
                      ({filteredArticles.length - visibleCount} more)
                    </span>
                  </button>
                )}
                {canShowLess && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(INITIAL_VISIBLE)}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-transparent px-4 py-2.5 text-sm font-medium text-[#545B62] hover:text-[#11162B]"
                  >
                    Show Fewer
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
