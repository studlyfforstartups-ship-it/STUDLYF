import React from 'react';
import {
  Award,
  Briefcase,
  Building2,
  Compass,
  FileText,
  Landmark,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';

/**
 * Miniature borderless edge-bleeding UI scenes matching Stripe's DomGraphic
 * (400/294 aspect, #122054 surface, zero outer stroke) with genuine STUDLYF flows.
 */
export function IntegrationPathGraphic({ pathId }) {
  if (pathId === 'opportunities') {
    return (
      <div
        aria-hidden="true"
        className="relative aspect-[400/294] w-full overflow-hidden rounded-[6px] bg-[#122054] select-none"
      >
        {/* Soft elevated inner sheet matching Stripe card 1 */}
        <div className="mx-auto mt-4 flex h-full w-[86%] flex-col gap-2.5 rounded-t-[10px] bg-[#2B408A] p-3.5 shadow-xl">
          {/* Founder query bubble */}
          <div className="ml-auto max-w-[82%] rounded-[10px] rounded-br-[3px] bg-[#15286A] px-3 py-2 text-[11px] leading-snug text-[#E2E8F0]">
            Pre-seed BioTech startup in India — which grants are open right now?
          </div>

          {/* Matched white program card */}
          <div className="rounded-[8px] bg-white p-3 text-[#0F172A] shadow-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] font-semibold tracking-wider text-[#533AFD] uppercase">
                Verified Match
              </span>
              <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-[#4338CA]">
                Open Window
              </span>
            </div>
            <div className="mt-1 text-[12.5px] font-semibold leading-tight text-[#0F172A]">
              BIRAC Biotechnology Ignition Grant (BIG)
            </div>
            <div className="mt-0.5 text-[10.5px] text-[#475569]">
              PoC Ignition Funding · Official DST / BIRAC Portal
            </div>
          </div>

          {/* Follow-up status bubble */}
          <div className="max-w-[78%] rounded-[10px] rounded-bl-[3px] bg-[#15286A] px-3 py-1.5 font-mono text-[10px] text-[#A5B4FC]">
            → Also matched: DST NIDHI-PRAYAS &amp; MeitY TIDE 2.0
          </div>
        </div>
      </div>
    );
  }

  if (pathId === 'network') {
    const wallTiles = [
      { label: 'Grants', icon: Award, bg: '#533AFD', fg: '#FFFFFF' },
      { label: 'Schemes', icon: Landmark, bg: '#0F766E', fg: '#ECFEFF' },
      { label: 'Investors', icon: Briefcase, bg: '#1D4ED8', fg: '#FFFFFF' },
      { label: 'Mentors', icon: Users, bg: '#6D28D9', fg: '#FFFFFF' },
      { label: 'Experts', icon: Shield, bg: '#9333EA', fg: '#FFFFFF' },
      { label: 'Incubators', icon: Building2, bg: '#0284C7', fg: '#FFFFFF' },
      { label: 'Accelerators', icon: Rocket, bg: '#4338CA', fg: '#FFFFFF' },
      { label: 'Founders', icon: Target, bg: '#059669', fg: '#FFFFFF' },
      { label: 'Mandates', icon: Compass, bg: '#D97706', fg: '#FFFFFF' },
      { label: 'Templates', icon: FileText, bg: '#334155', fg: '#FFFFFF' },
      { label: 'Playbooks', icon: Layers, bg: '#3B49DF', fg: '#FFFFFF' },
      { label: 'Signals', icon: Sparkles, bg: '#7C3AED', fg: '#FFFFFF' },
      { label: 'Grants', icon: Award, bg: '#2563EB', fg: '#FFFFFF' },
      { label: 'Schemes', icon: Landmark, bg: '#0D9488', fg: '#FFFFFF' },
      { label: 'Mentors', icon: Users, bg: '#4F46E5', fg: '#FFFFFF' },
    ];

    return (
      <div
        aria-hidden="true"
        className="relative aspect-[400/294] w-full overflow-hidden rounded-[6px] bg-[#122054] select-none"
      >
        {/* 5x3 edge-bleeding square tile matrix */}
        <div className="grid -mx-3 mt-4 grid-cols-5 gap-2.5 px-1">
          {wallTiles.map((tile, i) => {
            const Icon = tile.icon;
            return (
              <div
                key={`${tile.label}-${i}`}
                className="flex aspect-square flex-col items-center justify-center rounded-[10px] shadow-md"
                style={{ backgroundColor: tile.bg, color: tile.fg }}
              >
                <Icon className="h-5 w-5" />
                <span className="mt-1 font-mono text-[8px] font-medium opacity-90">
                  {tile.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Bottom signature Stripe fade */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
          style={{
            background:
              'linear-gradient(180deg, rgba(18,32,84,0) 0%, rgba(18,32,84,0.86) 65%, #122054 100%)',
          }}
        />
      </div>
    );
  }

  // 'build': Edge-to-edge code + workspace autocomplete + status bar + CLI footer
  return (
    <div
      aria-hidden="true"
      className="relative flex aspect-[400/294] w-full flex-col justify-between overflow-hidden rounded-[6px] bg-[#122054] font-mono text-[11px] leading-[1.65] select-none"
    >
      {/* Code body with syntax highlighting + autocomplete popup */}
      <div className="relative flex-1 px-4 pt-4 text-[#CBD5E1]">
        <div className="space-y-0.5 text-[10.5px]">
          <div>
            <span className="text-[#8095FF]">const</span>{' '}
            <span className="text-white">startup</span> ={' '}
            <span className="text-[#A8BFFF]">studlyf</span>(
            <span className="text-[#7DD3FC]">&apos;seed-stage&apos;</span>);
          </div>
          <div className="text-[#64748B]">// Prepare pitch &amp; diligence templates</div>
          <div>
            <span className="text-[#8095FF]">await</span>{' '}
            <span className="text-white">startup.resources</span>
            <span className="text-[#93C5FD]">.load</span>(
          </div>
        </div>

        {/* Inline autocomplete popover matching Stripe IDE graphic */}
        <div className="ml-8 mt-1.5 w-[210px] overflow-hidden rounded-[4px] border border-[#2C3E86] bg-[#18296B] py-1 text-[10px] shadow-xl">
          <div className="bg-[#533AFD] px-2.5 py-0.5 font-medium text-white">
            seedPitchDeck()
          </div>
          <div className="px-2.5 py-0.5 text-[#CBD5E1]">dataRoomChecklist()</div>
          <div className="px-2.5 py-0.5 text-[#CBD5E1]">founderVestingGuide()</div>
        </div>
      </div>

      {/* Status bar + CLI terminal output matching Stripe card 3 */}
      <div>
        <div className="flex items-center justify-between bg-[#101A45] pr-3 text-[9.5px] font-semibold">
          <div className="flex items-center">
            <span className="relative bg-[#7389FF] px-2.5 py-1 text-[#0D1738]">
              WORKSPACE
            </span>
            <span className="px-2.5 py-1 font-normal text-[#A5B4FC]">
              founder-readiness.json
            </span>
          </div>
          <span className="text-[#6366F1]">UTF-8</span>
        </div>

        <div className="bg-[#171055] px-4 py-3 text-[10.5px] text-[#E2E8F0]">
          <div>
            <span className="text-[#7389FF]">$</span> studlyf templates --export-ready
          </div>
          <div className="text-[#34D399]">
            &gt; Ready! 6 free founder playbooks available.
          </div>
        </div>
      </div>
    </div>
  );
}
