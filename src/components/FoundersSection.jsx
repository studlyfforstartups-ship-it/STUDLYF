import React from 'react';
import {
  ArrowRight,
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  Globe,
  Handshake,
  Layers,
  Users,
} from 'lucide-react';

const FOUNDER_FEATURES = [
  {
    icon: Building2,
    title: 'Register a startup',
    description:
      'Establish a structured, credible presence on India’s curated startup discovery network in minutes.',
  },
  {
    icon: Layers,
    title: 'Build a company profile',
    description:
      'Present your founding team, problem thesis, city hub, and sector focus with editorial clarity.',
  },
  {
    icon: Globe,
    title: 'Showcase products and services',
    description:
      'Communicate your solution architecture, customer value, and technical differentiation cleanly.',
  },
  {
    icon: BadgeIndianRupee,
    title: 'Share funding requirements',
    description:
      'State your target funding stage and capital requirements transparently for aligned capital partners.',
  },
  {
    icon: Users,
    title: 'Discover potential investors',
    description:
      'Reach angel investors, syndicates, and venture funds actively exploring your sector and stage.',
  },
  {
    icon: Handshake,
    title: 'Connect with investment partners',
    description:
      'Move directly from discovery to thoughtful, structured founder-investor conversations.',
  },
];

export function FoundersSection({ onBringStartup }) {
  return (
    <section
      data-nav-section="founders"
      className="studylf-section bg-[var(--surface)]"
    >
      <div className="studylf-container">
        {/* Alternating Split Row 3: Image LEFT, Narrative RIGHT */}
        <div className="studylf-split mb-12">
          <div className="studylf-image-frame lg:col-span-6">
            {/* PLACEHOLDER IMAGE: Replace with startup founder product engineering / studio desk photography */}
            <img
              src="https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=80"
              srcSet="https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=600&q=75 600w, https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=80 1200w"
              sizes="(max-width: 1024px) 100vw, 50vw"
              alt="Founders building product prototypes and preparing investor company profiles"
              loading="lazy"
              className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
            />
          </div>

          <div className="lg:col-span-6">
            <span
              id="founders"
              className="studylf-section-anchor studylf-eyebrow"
            >
              For Founders
            </span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.12] text-[var(--text)]">
              Raise With Clarity. Build With Conviction.
            </h2>
            <p className="mt-4 font-sans text-[16px] leading-[1.68] text-[var(--text-muted)]">
              Whether you are shipping your first prototype in Pune or scaling enterprise software
              in Bengaluru, STUDYLF puts your company in front of investors who understand Indian
              markets.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left 6-Feature Grid */}
          <div className="order-2 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:order-1 lg:col-span-7">
            {FOUNDER_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 transition-colors hover:border-[var(--accent)]/45"
                >
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--accent)]/20 bg-[#FFF5F0] text-[var(--accent)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-sans text-[16px] font-bold text-[var(--text)]">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.6] text-[var(--text-muted)]">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Right Blueprint + CTA */}
          <div className="order-1 lg:order-2 lg:col-span-5">
            {/* Profile Blueprint */}
            <div className="mt-7 rounded-xl border border-[#EAEAEA] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px] font-semibold tracking-wider text-[#737373] uppercase">
                  Founder Profile Blueprint
                </span>
                <span className="rounded-full bg-[#138808]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#138808]">
                  Investor-Ready
                </span>
              </div>

              <div className="mt-4 space-y-2.5 text-[13.5px] text-[#16140F]">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#138808]" />
                  <span>Structured 1-line thesis &amp; market problem statement</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#138808]" />
                  <span>Clear stage, Indian city hub &amp; funding requirements</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#138808]" />
                  <span>Direct founder-to-investor connection requests</span>
                </div>
              </div>
            </div>

            <div className="mt-7">
              <button
                type="button"
                onClick={onBringStartup}
                className="studylf-btn-primary group inline-flex items-center gap-2.5 rounded-lg px-6 py-3.5 text-[15px] font-semibold"
              >
                <span>Join as a Founder</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
