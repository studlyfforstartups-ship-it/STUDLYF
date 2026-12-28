import React from 'react';
import { CheckCircle2, FileCheck2, Landmark, UserCheck } from 'lucide-react';

const TIER_STYLES = {
  'Auditor certified': {
    classes: 'bg-[#E9F0ED] text-[#14463A] border-[#14463A]/25',
    Icon: CheckCircle2,
  },
  'Source connected': {
    classes: 'bg-[#E9F0ED] text-[#14463A] border-[#14463A]/25',
    Icon: Landmark,
  },
  'Document checked': {
    classes: 'bg-[#F4EFE6] text-[#7A5C24] border-[#7A5C24]/30',
    Icon: FileCheck2,
  },
  'Self-declared': {
    classes: 'bg-[#F1EFEA] text-[#545B62] border-[#E3E0D9]',
    Icon: UserCheck,
  },
};

export function ProofBadge({
  proofTier = 'Self-declared',
  sourceName = '',
  lastCheckedAt = '',
}) {
  const cfg = TIER_STYLES[proofTier] || TIER_STYLES['Self-declared'];
  const Icon = cfg.Icon;
  const titleParts = [`Proof level: ${proofTier}`];
  if (sourceName) titleParts.push(`Source: ${sourceName}`);
  if (lastCheckedAt) titleParts.push(`Checked: ${String(lastCheckedAt).slice(0, 10)}`);

  return (
    <span
      title={titleParts.join(' · ')}
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium ${cfg.classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{proofTier}</span>
      {sourceName ? <span className="opacity-75 font-normal">· {sourceName}</span> : null}
    </span>
  );
}
