import React from 'react';
import { ArrowRight, Briefcase, FileLock2, Rocket, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { ProofBadge } from './ProofBadge';

export function AboutSection({ onJoinFounder, onJoinInvestor }) {
  return (
    <section
      data-nav-section="about"
      className="studylf-section bg-[var(--bg)]"
    >
      <div className="studylf-container">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <span
              id="about"
              className="studylf-section-anchor studylf-eyebrow"
            >
              About STUDYLF
            </span>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.12] text-[var(--text)]">
              Connecting India&apos;s Ideas With India&apos;s Investors.
            </h2>
            <div className="mt-6">
              <BrandLogo size="lg" showTag />
            </div>
          </div>

          <div className="space-y-5 text-[16px] leading-[1.72] text-[#0E1012]/85 lg:col-span-7">
            <p className="text-[18px] font-medium leading-[1.6] text-[#0E1012]">
              STUDYLF exists to help ambitious Indian founders discover opportunities and connect
              with aligned angel investors and venture capitalists across every innovation hub in
              India.
            </p>
            <p className="text-[#737373]">
              Discovering early-stage startups outside closed metro networks should never rely on
              chance. By bringing together structured startup profiles, sector-level discovery, and
              regional hub context, STUDYLF bridges builders and capital partners from Bengaluru and
              Mumbai to Ahmedabad, Pune, Hyderabad, Chennai, Kochi, Kolkata, and Delhi NCR.
            </p>

            <div className="mt-6 rounded-xl border border-[#E3E0D9] bg-[#FFFFFF] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E3E0D9] pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-[#14463A] uppercase">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Evidence &amp; Data Provenance</span>
                </div>
                <span className="flex items-center gap-1.5 text-[11px] font-mono text-[#7A5C24]">
                  <FileLock2 className="h-3.5 w-3.5" />
                  Founder-Controlled Privacy
                </span>
              </div>
              <p className="text-[13.5px] leading-relaxed text-[#545B62]">
                Every key startup metric and funding programme on STUDLYF carries an explicit proof
                level and source record—never a single vague verification badge. Private pitch
                decks and financials remain locked unless explicitly shared by the founder.
              </p>
              <div className="flex flex-wrap gap-2">
                <ProofBadge proofTier="Self-declared" />
                <ProofBadge proofTier="Document checked" />
                <ProofBadge proofTier="Source connected" />
                <ProofBadge proofTier="Auditor certified" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E3E0D9] bg-white p-5">
                <div className="h-1 w-8 rounded-full bg-[#E87048]" />
                <h3 className="mt-3 font-sans text-[15px] font-bold text-[#15181B]">
                  Clarity First
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#545B62]">
                  Standardized company profiles built around problem, product, stage, and thesis.
                </p>
              </div>
              <div className="rounded-xl border border-[#E3E0D9] bg-white p-5">
                <div className="h-1 w-8 rounded-full bg-[#15181B]" />
                <h3 className="mt-3 font-sans text-[15px] font-bold text-[#15181B]">
                  Pan-India Reach
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#545B62]">
                  Elevating founders building across established metros and emerging hubs alike.
                </p>
              </div>
              <div className="rounded-xl border border-[#E3E0D9] bg-white p-5">
                <div className="h-1 w-8 rounded-full bg-[#14463A]" />
                <h3 className="mt-3 font-sans text-[15px] font-bold text-[#15181B]">
                  Permissioned Access
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#545B62]">
                  Turning high-signal discovery into purposeful, founder-authorized conversations.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Closing Ecosystem Call to Action */}
        <div className="mt-16 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center sm:px-12 sm:py-14">
          <h3 className="mx-auto max-w-2xl font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.12] text-[var(--text)]">
            Building India&apos;s Future Starts With One Connection.
          </h3>
          <p className="mx-auto mt-4 max-w-2xl font-sans text-[15.5px] leading-[1.66] text-[var(--text-muted)] sm:text-[16.5px]">
            Whether you&apos;re building the next big startup or looking for your next investment,
            STUDYLF brings opportunities closer.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <button
              type="button"
              onClick={onJoinFounder}
              className="studylf-btn-primary group inline-flex w-full items-center justify-center gap-2.5 rounded-lg px-7 py-3.5 text-[15px] font-semibold sm:w-auto"
            >
              <Rocket className="h-4.5 w-4.5 text-[var(--accent)]" />
              <span>Join as a Founder</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={onJoinInvestor}
              className="studylf-btn-secondary inline-flex w-full items-center justify-center gap-2.5 rounded-lg px-7 py-3.5 text-[15px] font-semibold sm:w-auto"
            >
              <Briefcase className="h-4.5 w-4.5 text-[var(--accent)]" />
              <span>Discover Investment Opportunities</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
