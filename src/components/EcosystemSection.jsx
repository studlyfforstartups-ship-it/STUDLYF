import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Compass,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const CONNECTED_NODES = [
  {
    id: 'founders',
    label: 'Founders',
    route: '/founders',
    icon: Users,
    positionClass: 'top-4 left-3 sm:top-6 sm:left-6',
  },
  {
    id: 'investors',
    label: 'Investors & Capital',
    route: '/investors',
    icon: Briefcase,
    positionClass: 'top-4 right-3 sm:top-6 sm:right-6',
  },
  {
    id: 'mentors',
    label: 'Talent & Mentors',
    route: '/mentors',
    icon: Award,
    positionClass: 'bottom-4 left-3 sm:bottom-6 sm:left-6',
  },
  {
    id: 'opportunities',
    label: 'Opportunities',
    route: '/opportunities',
    icon: Compass,
    positionClass: 'bottom-4 right-3 sm:bottom-6 sm:right-6',
  },
];

function NetworkVisualization({ onNavigate }) {
  return (
    <div className="relative flex min-h-[290px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#E5E6F0] bg-gradient-to-br from-[#F8F9FE] via-[#FFFFFF] to-[#F3F2FC] p-4 sm:min-h-[340px] sm:p-6">
      {/* Subtle architectural dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage: 'radial-gradient(#D5D7E6 1.1px, transparent 1.1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Connecting SVG Lines */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="cn-line-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#4F46E5" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <line x1="85" y1="52" x2="200" y2="130" stroke="url(#cn-line-grad)" strokeWidth="1.6" />
        <line x1="315" y1="52" x2="200" y2="130" stroke="url(#cn-line-grad)" strokeWidth="1.6" />
        <line x1="85" y1="208" x2="200" y2="130" stroke="url(#cn-line-grad)" strokeWidth="1.6" />
        <line x1="315" y1="208" x2="200" y2="130" stroke="url(#cn-line-grad)" strokeWidth="1.6" />
        <circle cx="200" cy="130" r="46" fill="none" stroke="#818CF8" strokeOpacity="0.24" strokeDasharray="4 4" />
      </svg>

      {/* 4 Surrounding Interactive Nodes */}
      {CONNECTED_NODES.map((node) => {
        const Icon = node.icon;
        return (
          <button
            key={node.id}
            type="button"
            onClick={() => onNavigate(node.route)}
            className={`group absolute z-10 inline-flex items-center gap-2 rounded-full border border-[#E2E4F0] bg-white px-3 py-2 text-xs font-semibold text-[#11162B] shadow-[0_10px_24px_-14px_rgba(17,22,43,0.22)] transition duration-200 hover:-translate-y-0.5 hover:border-[#4F46E5] hover:text-[#4F46E5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] sm:px-3.5 sm:py-2.5 sm:text-[13px] ${node.positionClass}`}
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4F46E5] transition-colors group-hover:bg-[#4F46E5] group-hover:text-white">
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="whitespace-nowrap">{node.label}</span>
          </button>
        );
      })}

      {/* Central Highlighted Startups Node */}
      <button
        type="button"
        onClick={() => onNavigate('/investors')}
        className="group relative z-20 flex flex-col items-center justify-center rounded-2xl border border-[#4F46E5]/35 bg-gradient-to-br from-[#3B49DF] via-[#4F46E5] to-[#6D28D9] px-5 py-3.5 text-white shadow-[0_20px_40px_-16px_rgba(79,70,229,0.55)] ring-4 ring-[#4F46E5]/12 transition duration-200 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] sm:px-6 sm:py-4"
      >
        <Building2 className="h-5 w-5 text-white/95" aria-hidden="true" />
        <span className="mt-1.5 font-sans text-sm font-bold tracking-tight sm:text-base">
          Startups
        </span>
        <span className="font-mono text-[10px] tracking-[0.12em] text-white/80 uppercase">
          Core Hub
        </span>
      </button>
    </div>
  );
}

function ProgressRow({ label, count, unit, maxCount, delay, reduceMotion }) {
  const pct = Math.max(8, Math.round((count / maxCount) * 100));
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
        <span className="font-medium text-[#11162B]">{label}</span>
        <span className="font-mono text-xs text-[#4E5258] tabular-nums">
          {count} {unit}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFEFF5]">
        <motion.div
          initial={reduceMotion ? { width: `${pct}%` } : { width: 0 }}
          whileInView={reduceMotion ? undefined : { width: `${pct}%` }}
          viewport={{ once: true, amount: 0.3 }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }
          }
          className="h-full rounded-full bg-gradient-to-r from-[#3B49DF] via-[#4F46E5] to-[#7C3AED]"
        />
      </div>
    </div>
  );
}

export function EcosystemSection({ stats = null }) {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  // Only database-derived aggregates from GET /api/public/stats are rendered.
  const startupsBySector = Array.isArray(stats?.startupsBySector) ? stats.startupsBySector : [];
  const opportunitiesByType = Array.isArray(stats?.opportunitiesByType) ? stats.opportunitiesByType : [];
  const startupTotal = Number(stats?.stats?.startups) || 0;
  const opportunityTotal = Number(stats?.stats?.opportunities) || 0;
  const maxSectorCount = Math.max(1, ...startupsBySector.map((s) => s.count || 0));
  const maxTrackCount = Math.max(1, ...opportunitiesByType.map((t) => t.count || 0));

  return (
    <section
      id="ecosystem"
      data-nav-section="ecosystem"
      aria-labelledby="connected-network-heading"
      className="studylf-section overflow-x-clip bg-white"
    >
      <div className="studylf-container">
        {/* Section Header */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-2xl"
        >
          <span className="studylf-eyebrow">Connected Network</span>
          <h2
            id="connected-network-heading"
            className="mt-3 font-serif text-[clamp(2rem,3.8vw,3.1rem)] leading-[1.08] tracking-[-0.02em] text-[#11162B]"
          >
            How STUDLYF connects the ecosystem
          </h2>
        </motion.div>

        {/* Top Main Container: 2 Columns */}
        <div className="mt-8 rounded-3xl border border-[#E4E4EC] bg-white p-5 shadow-[0_20px_50px_-34px_rgba(17,22,43,0.16)] sm:p-7 lg:p-8">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            {/* LEFT SIDE — Ecosystem Network Diagram */}
            <div className="lg:col-span-7">
              <NetworkVisualization onNavigate={(route) => navigate(route)} />
            </div>

            {/* RIGHT SIDE — Startup Information Card */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#E7E7EE] bg-[#FCFCFE] p-6 lg:col-span-5 lg:p-7">
              <div>
                <span className="inline-flex items-center rounded-full bg-[#EEF2FF] px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#4338CA] uppercase">
                  {stats ? `${startupTotal} Startups` : 'Startup Network'}
                </span>
                <h3 className="mt-3.5 font-serif text-3xl leading-tight text-[#11162B]">
                  Startups
                </h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#4E5258]">
                  Early-stage, bootstrapped, and growth-stage ventures mapped by product, city, and
                  sector.
                </p>

                <div className="mt-5 border-t border-[#EAEAF0] pt-4">
                  <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#545B62] uppercase">
                    Connected directly to
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {CONNECTED_NODES.map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => navigate(node.route)}
                        className="rounded-full border border-[#DCDCE6] bg-white px-3 py-1 text-xs font-medium text-[#11162B] transition hover:border-[#4F46E5] hover:text-[#4F46E5]"
                      >
                        {node.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => navigate('/investors')}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#11162B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4F46E5] sm:w-auto"
                >
                  <span>Explore Startups</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Information Cards */}
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* LEFT CARD — Verified Directory Data */}
          <div className="rounded-2xl border border-[#E4E4EC] bg-white p-6 shadow-xs transition hover:border-[#4F46E5]/35">
            <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4338CA] uppercase">
              Verified Directory Data
            </span>
            <h3 className="mt-2 font-serif text-2xl text-[#11162B]">Startups by Sector</h3>

            {startupsBySector.length === 0 ? (
              <p className="mt-5 text-sm text-[#4E5258]">
                No startups have been listed yet. Sector breakdown appears as profiles are published.
              </p>
            ) : (
              <div className="mt-5 space-y-3.5">
                {startupsBySector.map((item, idx) => (
                  <ProgressRow
                    key={item.label}
                    label={item.label}
                    count={item.count}
                    unit={item.count === 1 ? 'startup' : 'startups'}
                    maxCount={maxSectorCount}
                    delay={idx * 0.04}
                    reduceMotion={shouldReduceMotion}
                  />
                ))}
              </div>
            )}
          </div>

          {/* RIGHT CARD — Capital & Grants */}
          <div className="rounded-2xl border border-[#E4E4EC] bg-white p-6 shadow-xs transition hover:border-[#4F46E5]/35">
            <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#6D28D9] uppercase">
              Capital &amp; Grants
            </span>
            <h3 className="mt-2 font-serif text-2xl text-[#11162B]">
              {opportunityTotal > 0 ? `Published Opportunities (${opportunityTotal})` : 'Published Opportunities'}
            </h3>

            {opportunitiesByType.length === 0 ? (
              <p className="mt-5 text-sm text-[#4E5258]">
                No opportunities are published yet. This breakdown appears as administrators publish records.
              </p>
            ) : (
              <div className="mt-5 space-y-3.5">
                {opportunitiesByType.map((item, idx) => (
                  <ProgressRow
                    key={item.label}
                    label={item.label.replace(/_/g, ' ')}
                    count={item.count}
                    unit={item.count === 1 ? 'opportunity' : 'opportunities'}
                    maxCount={maxTrackCount}
                    delay={idx * 0.04}
                    reduceMotion={shouldReduceMotion}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
