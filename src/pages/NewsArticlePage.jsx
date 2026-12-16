import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Clock, Newspaper } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';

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

export function NewsArticlePage() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setImageFailed(false);
    Promise.all([api.getPublicBlogPost(slug), api.getPublicBlog().catch(() => ({ items: [] }))])
      .then(([postRes, listRes]) => {
        if (!mounted) return;
        const item = postRes.item;
        setArticle(item ? {
          ...item,
          description: item.excerpt || '',
          image: item.cover_image_url || '',
          imageAlt: item.title || 'Blog cover',
          author: item.author_name || 'STUDLYF',
          publishedAt: formatDate(item.published_at || item.updated_at),
          readingTime: readingTime(`${item.excerpt || ''} ${item.body || ''}`),
          editorialType: item.featured ? 'Featured' : 'STUDLYF',
          sourceAttribution: 'Published on STUDLYF',
        } : null);
        const others = (listRes.items || []).filter((p) => p.slug !== slug).slice(0, 3);
        setRelated(others);
      })
      .catch(() => { if (mounted) setArticle(null); })
      .finally(() => { if (mounted) setLoading(false); });
    window.scrollTo({ top: 0, behavior: 'auto' });
    return () => { mounted = false; };
  }, [slug]);

  if (loading) {
    return <section className="studylf-section min-h-[70vh] pt-28"><div className="studylf-container max-w-2xl text-center text-sm text-[#4E5258]">Loading article…</div></section>;
  }

  if (!article) {
    return (
      <section className="studylf-section min-h-[70vh] pt-28">
        <div className="studylf-container max-w-2xl text-center">
          <span className="studylf-eyebrow">Startup News &amp; Insights</span>
          <h1 className="mt-3 font-serif text-4xl text-[#11162B]">Article not found</h1>
          <p className="mt-3 text-base text-[#4E5258]">The article you requested could not be found or is not published.</p>
          <Link to="/#news" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#11162B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4F46E5]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /><span>Back to Startup News &amp; Insights</span>
          </Link>
        </div>
      </section>
    );
  }

  const bodyParagraphs = String(article.body || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  return (
    <article className="border-b border-[var(--border)] bg-[var(--bg)] pt-26 pb-20 text-[var(--text)] sm:pt-32 sm:pb-24">
      <div className="studylf-container max-w-4xl">
        <Link to="/#news" className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#4E5258] uppercase hover:text-[#4F46E5]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /><span>Back to Startup News &amp; Insights</span>
        </Link>
        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-[#EEF2FF] px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#4338CA] uppercase">{article.category || 'News'}</span>
            <span className="rounded-full border border-[#DCDCD4] bg-white px-3 py-1 font-mono text-[11px] font-medium text-[#4E5258]">{article.editorialType}</span>
          </div>
          <h1 className="mt-4 font-serif text-[clamp(2rem,4.2vw,3.35rem)] leading-[1.1] tracking-[-0.02em] text-[#11162B]">{article.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-[#4E5258]">{article.description}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[var(--border)] py-3.5 text-xs text-[#545B62]">
            <span className="font-semibold text-[#11162B]">{article.author}</span>
            <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" aria-hidden="true" />{article.publishedAt}</span>
            <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{article.readingTime}</span>
            <span className="text-[#6B7280]">{article.sourceAttribution}</span>
          </div>
        </header>

        <div className="mt-8 overflow-hidden rounded-3xl border border-[var(--border)] bg-white">
          {article.image && !imageFailed ? (
            <img src={article.image} alt={article.imageAlt} onError={() => setImageFailed(true)} className="aspect-[16/9] w-full object-cover" />
          ) : (
            <div className="flex aspect-[16/9] w-full items-center justify-center bg-[#EEF2FF] text-[#4F46E5]"><Newspaper className="h-12 w-12" aria-hidden="true" /></div>
          )}
        </div>

        <div className="mt-10 space-y-6 rounded-3xl border border-[var(--border)] bg-white p-6 sm:p-10">
          {bodyParagraphs.length > 0 ? bodyParagraphs.map((para, idx) => (
            <p key={idx} className="text-[16px] leading-[1.75] text-[#2F3338] whitespace-pre-line">{para}</p>
          )) : (
            <p className="text-[16px] leading-[1.75] text-[#4E5258]">No article body has been published yet.</p>
          )}
        </div>

        {related.length > 0 && (
          <section className="mt-14 border-t border-[var(--border)] pt-10">
            <h2 className="font-serif text-2xl text-[#11162B]">More from Startup News &amp; Insights</h2>
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
              {related.map((rel) => (
                <Link key={rel.slug} to={`/news/${rel.slug}`} className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-5 transition hover:border-[#4F46E5]">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[#4338CA] uppercase">{rel.category || 'News'}</span>
                    <h3 className="mt-2 font-serif text-lg leading-snug text-[#11162B] group-hover:text-[#4F46E5]">{rel.title}</h3>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5]"><span>Read Article</span><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
