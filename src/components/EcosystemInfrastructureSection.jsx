import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ENTRY_PATHS } from '../data/ecosystemInfrastructureData';
import { EcosystemTopologyDiagram } from './ecosystem-infra/EcosystemTopologyDiagram';
import { InfrastructureWaveBackdrop } from './ecosystem-infra/InfrastructureWaveBackdrop';
import { IntegrationPathGraphic } from './ecosystem-infra/IntegrationPathGraphics';
import './ecosystem-infra/EcosystemInfrastructure.css';

function AnimatedChevronArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 10 8"
      fill="none"
      className="sl-arrow-cue"
    >
      <path
        d="M0 4H8.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="sl-arrow-shaft"
      />
      <path
        d="M1 1L4.5 4L1 7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="sl-arrow-head"
      />
    </svg>
  );
}

/**
 * Full-width dark architectural section positioned immediately below Startup
 * News & Insights, replicating Stripe's infrastructure visual proportions,
 * typography weights, diagram choreography, and entry cards using live STUDLYF data.
 */
export function EcosystemInfrastructureSection({
  opportunities,
  userSession,
  onOpenAuth,
  onOpenWorkspace,
}) {
  const metrics = useMemo(() => {
    const rawGrants = Array.isArray(opportunities?.grants) ? opportunities.grants : [];
    const publishedGrants = rawGrants.filter(
      (g) => (g.publish_status || 'Published') === 'Published'
    );
    const openGrants = publishedGrants.filter((g) => (g.status || 'Open') !== 'Closed');

    const investorCount = Array.isArray(opportunities?.investors)
      ? opportunities.investors.length
      : 0;
    const mentorCount = Array.isArray(opportunities?.mentors)
      ? opportunities.mentors.length
      : 0;
    const expertCount = Array.isArray(opportunities?.experts)
      ? opportunities.experts.length
      : 0;
    const networkProfiles = investorCount + mentorCount + expertCount;

    return [
      {
        id: 'published-opps',
        value: String(publishedGrants.length),
        label: 'Published grants, schemes & incubators',
        cls: 'sl-metric-1',
      },
      {
        id: 'open-programs',
        value: String(openGrants.length),
        label: 'Active open startup programs right now',
        cls: 'sl-metric-2',
      },
      {
        id: 'verified-profiles',
        value: String(networkProfiles),
        label: 'Verified investors, mentors & experts',
        cls: 'sl-metric-3',
      },
    ];
  }, [opportunities]);

  const handleOpenStudlyf = () => {
    if (userSession?.role && onOpenWorkspace) {
      onOpenWorkspace();
      return;
    }
    if (onOpenAuth) {
      onOpenAuth('founder');
    }
  };

  return (
    <section
      id="ecosystem-infrastructure"
      data-nav-surface="dark"
      aria-labelledby="studylf-infra-heading"
      className="sl-infra-band"
    >
      <div className="sl-infra-container">
        {/* ================= 1. INTRO & PRIMARY CTAS (exact Stripe 32px sans inline proportions) ================= */}
        <div className="max-w-[856px]">
          <h2
            id="studylf-infra-heading"
            className="font-sans text-[1.625rem] font-light leading-[1.1] tracking-[-0.02em] text-white md:text-[2rem]"
          >
            One ecosystem. Everything a founder needs.{' '}
            <span className="text-[#839BC8]">
              Discover opportunities, people and tools in one connected network.
            </span>
          </h2>

          <div className="mt-8 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Link
              to="/opportunities"
              className="sl-btn-hover inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#533AFD] px-6 font-sans text-[16px] font-normal text-white transition-colors duration-300 hover:bg-[#5D64FE] sm:h-[48px] sm:w-auto"
            >
              <span>Explore the ecosystem</span>
              <AnimatedChevronArrow />
            </Link>

            {userSession?.role ? (
              <button
                type="button"
                onClick={handleOpenStudlyf}
                className="inline-flex h-[43.6px] w-full cursor-pointer items-center justify-center rounded-[4px] border border-[#4834DB]/70 bg-transparent px-6 font-sans text-[16px] font-normal text-[#C3D3FF] transition-colors duration-300 hover:border-[#5D64FE] hover:text-white sm:h-[47.6px] sm:w-auto"
              >
                Open STUDLYF
              </button>
            ) : (
              <Link
                to="/signup"
                className="inline-flex h-[43.6px] w-full items-center justify-center rounded-[4px] border border-[#4834DB]/70 bg-transparent px-6 font-sans text-[16px] font-normal text-[#C3D3FF] transition-colors duration-300 hover:border-[#5D64FE] hover:text-white sm:h-[47.6px] sm:w-auto"
              >
                Open STUDLYF
              </Link>
            )}
          </div>
        </div>

        <div className="sl-infra-divider" aria-hidden="true" />

        {/* ================= 2. INTERACTIVE ECOSYSTEM TOPOLOGY ================= */}
        <div>
          <div className="max-w-[752px] md:pr-10">
            <h3 className="font-sans text-[1.45rem] font-light leading-[1.12] tracking-[-0.015em] text-white md:text-[1.625rem]">
              Connect across startup stages.{' '}
              <span className="text-[#839BC8]">
                Navigate grants, schemes, investors, incubators and mentors from one unified
                layer built for Indian founders.
              </span>
            </h3>
          </div>

          <EcosystemTopologyDiagram />
        </div>

        <div className="sl-infra-divider" aria-hidden="true" />

        {/* ================= 3. REAL LIVE DATA & DIAGONAL WAVE ================= */}
        <div className="relative">
          <div className="relative z-10 max-w-[752px] md:pr-10">
            <h3 className="font-sans text-[1.45rem] font-light leading-[1.12] tracking-[-0.015em] text-white md:text-[1.625rem]">
              Scale with confidence.{' '}
              <span className="text-[#839BC8]">
                Every opportunity, active window, and verified profile count below reflects live
                records in STUDLYF&apos;s catalog.
              </span>
            </h3>
          </div>

          <InfrastructureWaveBackdrop />

          {/* Exact 340px desktop spacing below Sub3 heading for Stripe's wave clearance, 48px mobile */}
          <div className="relative z-10 mt-12 grid grid-cols-1 gap-10 md:mt-[340px] md:grid-cols-3 md:gap-4">
            {metrics.map((m) => (
              <div key={m.id} className="flex flex-col gap-3">
                <div
                  className={`sl-metric-val font-sans text-[2rem] md:text-[3rem] ${m.cls}`}
                >
                  {m.value}
                </div>
                <p className="font-sans text-[16px] font-light leading-[1.4] text-white">
                  {m.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="sl-infra-divider" aria-hidden="true" />

        {/* ================= 4. THREE ENTRY PATHS ================= */}
        <div>
          <div className="max-w-[752px] md:pr-10">
            <h3 className="font-sans text-[1.45rem] font-light leading-[1.12] tracking-[-0.015em] text-white md:text-[1.625rem]">
              Choose where to start.{' '}
              <span className="text-[#839BC8]">
                Enter STUDLYF through opportunities, direct connections or builder resources.
              </span>
            </h3>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:mt-16 md:grid-cols-2 md:gap-x-4 md:gap-y-8 lg:grid-cols-3 lg:gap-4">
            {ENTRY_PATHS.map((entry) => (
              <article key={entry.id} className="flex flex-col gap-4">
                <IntegrationPathGraphic pathId={entry.id} />

                <div className="flex flex-1 flex-col justify-between gap-4">
                  <p className="font-sans text-[16px] font-light leading-[1.4] text-[#A3B5D6] lg:pr-8">
                    <strong className="font-normal text-white">{entry.title}</strong>{' '}
                    {entry.description}
                  </p>

                  <div>
                    <Link
                      to={entry.to}
                      className="group inline-flex items-center gap-2 font-sans text-[16px] font-normal text-[#7389FF] transition-colors duration-300 hover:text-[#A8BFFF]"
                    >
                      <span>{entry.cta}</span>
                      <AnimatedChevronArrow />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
