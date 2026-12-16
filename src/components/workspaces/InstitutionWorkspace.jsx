import React from 'react';
import { Building2, Info } from 'lucide-react';

/**
 * The institutional workspace is not implemented. It is shown as unavailable
 * rather than presenting unfinished or placeholder functionality as real.
 */
export function InstitutionWorkspace({ userSession, onClose }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#DCDCD4] pb-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-[#4E5258]">
            Institutional Account
          </p>
          <h1 className="font-serif text-3xl font-medium text-[#0E1012]">
            {userSession?.full_name || 'Institution'}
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

      <div className="rounded-2xl border border-dashed border-[#DCDCD4] bg-white px-6 py-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF0FC] text-[#3B49DF]">
          <Building2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-serif text-2xl text-[#11162B]">
          Institutional workspace is not available yet
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#4E5258]">
          Cohort management, milestone tracking and institutional reporting are not enabled on this
          account. Your institution profile is saved, but there is no workspace functionality to
          display here.
        </p>
        <p className="mx-auto mt-4 inline-flex items-center gap-1.5 text-xs text-[#6B7280]">
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          Choose a founder, investor or mentor role to use the available workspaces.
        </p>
      </div>
    </div>
  );
}
