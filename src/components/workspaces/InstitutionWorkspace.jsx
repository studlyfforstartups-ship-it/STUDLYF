import React from 'react';
import { Building2, ShieldCheck } from 'lucide-react';

export function InstitutionWorkspace({ userSession, onClose }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#DCDCD4] pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#4E5258]">
            Institutional Workspace
          </p>
          <h1 className="font-serif text-3xl font-medium text-[#0E1012]">
            {userSession?.full_name || 'IIT / IIM / Incubator Portal'}
          </h1>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-[#DCDCD4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0E1012] hover:border-[#2F3CC8]"
          >
            Back to Ecosystem
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-md border border-[#DCDCD4] bg-white p-6 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[#2F3CC8]">
            <Building2 className="h-4 w-4" />
            <span>Cohort &amp; Incubator Infrastructure</span>
          </div>
          <p className="text-xs leading-relaxed text-[#4E5258]">
            Phase 1 foundation active. Cohort management, startup milestone tracking, and
            institutional reporting will activate on this connected SQLite/Express data layer in
            Phase 6.
          </p>
        </div>

        <div className="rounded-md border border-[#DCDCD4] bg-white p-6 space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-[#4E5258]">
            <ShieldCheck className="h-4 w-4" />
            <span>Provenance &amp; DPDPA Governance</span>
          </div>
          <p className="text-xs leading-relaxed text-[#4E5258]">
            All institutional records use field-level Proof Ladder provenance and explicit founder
            disclosure consent.
          </p>
        </div>
      </div>
    </div>
  );
}
