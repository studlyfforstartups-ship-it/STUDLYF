import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, FileDown } from 'lucide-react';
import { api } from '../../services/api';
import { EmptyNote, ErrorNote, Field, LoadingNote, PanelHeader, StatusPill, formatDate } from './WorkspaceBits';

const STAGES = ['Proposal', 'Accepted Proposal', 'Due Diligence', 'Agreement Pending', 'External Execution Pending'];
const DISCLAIMER = 'STUDLYF tracks non-binding interest and proposal stages. It does not execute legally binding agreements, hold funds, or transfer money. Legal documentation and settlement happen independently with qualified professionals.';

export default function InvestmentWorkflowPanel({ user, offers = [], onRefresh }) {
  const isInvestor = user?.role === 'investor';
  const [interests, setInterests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [stageTarget, setStageTarget] = useState(null);
  const [stageValue, setStageValue] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [ack, setAck] = useState(false);
  const [respondTarget, setRespondTarget] = useState(null);
  const [respondStatus, setRespondStatus] = useState('Responded');
  const [respondNote, setRespondNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getInterests();
      setInterests(res?.interests || []);
      onRefresh?.();
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load investment workflow.');
    } finally { setLoading(false); }
  }, [onRefresh]);

  useEffect(() => { load(); }, [load]);

  const respondInterest = async (e) => {
    e.preventDefault();
    if (!respondTarget) return;
    setBusy(true);
    try {
      await api.respondInterest(respondTarget.id, { status: respondStatus, founderResponse: respondNote });
      setRespondTarget(null); setRespondNote('');
      setSuccess('Interest response saved.');
      await load();
    } catch (err) { setError(err.message || 'Could not respond to interest.'); } finally { setBusy(false); }
  };

  const respondOffer = async (offer, action) => {
    setBusy(true);
    try {
      const payload = { action, responseNote: respondNote };
      if (action === 'accept') payload.founderSignatureName = user.full_name;
      await api.respondOfferFounder(offer.id, payload);
      setSuccess(action === 'accept' ? 'Proposal accepted (non-binding). Due diligence and legal documentation follow outside STUDLYF.' : action === 'decline' ? 'Proposal declined.' : 'Clarification request recorded.');
      setRespondNote('');
      await load();
    } catch (err) { setError(err.message || 'Could not respond to proposal.'); } finally { setBusy(false); }
  };

  const advanceStage = async (e) => {
    e.preventDefault();
    if (!stageTarget) return;
    setBusy(true);
    try {
      await api.advanceOfferStage(stageTarget.id, {
        stage: stageValue,
        note: stageNote,
        acknowledgeExternal: ack,
      });
      setStageTarget(null); setStageNote(''); setAck(false);
      setSuccess('Workflow stage updated.');
      await load();
    } catch (err) { setError(err.message || 'Could not update stage.'); } finally { setBusy(false); }
  };

  const activeOffers = (offers || []).filter((o) => o.status !== 'Draft');

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Investment Pipeline"
        title="Interests & Proposals"
        description="Distinct, persisted stages from non-binding interest through proposal, acceptance, due diligence, and external agreement execution."
      />
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[12.5px]" style={{ borderColor: '#e8cf9a', background: '#fff8e8', color: '#7a5410' }}>
        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
        <p className="sw-wrap">{DISCLAIMER}</p>
      </div>
      <ErrorNote message={error} onRetry={load} />
      {success && <div className="mb-3 rounded-lg border px-3 py-2 text-[12.5px]" style={{ borderColor: '#a7d7bf', background: '#ecf9f2', color: '#11623e' }}>{success}</div>}
      {loading ? <LoadingNote label="Loading pipeline…" /> : (
        <div className="space-y-5">
          <section className="sw-card p-4 sm:p-5">
            <h3 className="mb-3 font-serif text-xl">Expressions of interest ({interests.length})</h3>
            {interests.length === 0 ? (
              <EmptyNote title="No expressions of interest" description={isInvestor ? 'Express interest in a startup from Startup Discovery to start here.' : 'Investor interest in your startup will appear here.'} />
            ) : (
              <div className="space-y-2.5">
                {interests.map((i) => (
                  <div key={i.id} className="rounded-xl border p-3.5" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13.5px] font-semibold">{i.startup_name} · {i.investor_name}</p>
                      <StatusPill status={i.status} />
                      <span className="ml-auto text-[11px]" style={{ color: 'var(--text-muted)' }}>{formatDate(i.created_at)}</span>
                    </div>
                    {i.message && <p className="mt-1.5 text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>{i.message}</p>}
                    {i.founder_response && <p className="mt-1 text-[12.5px] sw-wrap">Founder response: {i.founder_response}</p>}
                    {!isInvestor && ['Expressed', 'Responded'].includes(i.status) && (
                      <button type="button" className="sw-btn sw-btn-sm mt-2" onClick={() => { setRespondTarget(i); setRespondStatus('Responded'); setRespondNote(''); }}>Respond</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="sw-card p-4 sm:p-5">
            <h3 className="mb-3 font-serif text-xl">Investment proposals ({activeOffers.length})</h3>
            {activeOffers.length === 0 ? (
              <EmptyNote title="No proposals yet" description="Issued proposals and founder responses will be tracked here with full status history." />
            ) : (
              <div className="space-y-3">
                {activeOffers.map((o) => {
                  const idx = STAGES.indexOf(o.workflow_stage || 'Proposal');
                  const nextStage = STAGES[idx + 1];
                  return (
                    <div key={o.id} className="rounded-xl border p-4" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[14px] font-semibold">{o.currency || 'INR'} {o.proposed_amount}</p>
                            <StatusPill status={o.status} />
                            <StatusPill status={o.workflow_stage || 'Proposal'} />
                          </div>
                          <p className="mt-1 text-[12px]" style={{ color: 'var(--text-muted)' }}>
                            {o.startup_name || 'Startup'} · {o.investor_name || 'Investor'} · {o.instrument_type || 'CCPS'} · Expires {o.expiry_date}
                          </p>
                          {o.valuation && <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>Valuation: {o.valuation}</p>}
                        </div>
                        <a className="sw-btn sw-btn-sm" href={api.getOfferPdfUrl(o.id)} target="_blank" rel="noreferrer">
                          <FileDown size={13} /> PDF
                        </a>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {STAGES.map((s, i) => (
                          <span key={s} className={`sw-badge ${i <= idx ? (i === idx ? 'sw-badge-accent' : 'sw-badge-success') : ''}`}>{s}</span>
                        ))}
                      </div>

                      {o.terms_and_conditions && <p className="mt-2.5 whitespace-pre-wrap text-[12.5px] sw-wrap" style={{ color: 'var(--text-muted)' }}>{o.terms_and_conditions}</p>}
                      {o.founder_response_note && <p className="mt-1.5 text-[12.5px] sw-wrap">Founder note: {o.founder_response_note}</p>}

                      <div className="mt-3 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                        {!isInvestor && ['Sent', 'Delivered', 'Viewed'].includes(o.status) && (
                          <>
                            <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={() => { setRespondNote(''); respondOffer(o, 'accept'); }} disabled={busy}>Accept proposal</button>
                            <button type="button" className="sw-btn sw-btn-sm" onClick={() => { setRespondNote(''); respondOffer(o, 'decline'); }} disabled={busy}>Reject</button>
                            <button type="button" className="sw-btn sw-btn-sm" onClick={() => { setRespondNote(''); respondOffer(o, 'clarify'); }} disabled={busy}>Request changes</button>
                          </>
                        )}
                        {o.status === 'Accepted' && nextStage && (
                          <button type="button" className="sw-btn sw-btn-sm sw-btn-primary" onClick={() => { setStageTarget(o); setStageValue(nextStage); setStageNote(''); setAck(false); }}>
                            Advance to {nextStage}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {respondTarget && (
        <div className="sw-modal-backdrop" onClick={() => setRespondTarget(null)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-serif text-xl">Respond to interest</h3>
              <button type="button" className="sw-btn sw-btn-sm" onClick={() => setRespondTarget(null)}>Close</button>
            </div>
            <form onSubmit={respondInterest} className="sw-modal-body space-y-3">
              <Field label="Status">
                <select className="sw-select" value={respondStatus} onChange={(e) => setRespondStatus(e.target.value)}>
                  <option value="Responded">Responded</option>
                  <option value="Closed">Closed</option>
                </select>
              </Field>
              <Field label="Response message"><textarea className="sw-textarea" value={respondNote} onChange={(e) => setRespondNote(e.target.value)} required /></Field>
              <div className="flex justify-end gap-2"><button type="button" className="sw-btn" onClick={() => setRespondTarget(null)}>Cancel</button><button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>Send response</button></div>
            </form>
          </div>
        </div>
      )}

      {stageTarget && (
        <div className="sw-modal-backdrop" onClick={() => setStageTarget(null)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-serif text-xl">Advance workflow stage</h3>
              <button type="button" className="sw-btn sw-btn-sm" onClick={() => setStageTarget(null)}>Close</button>
            </div>
            <form onSubmit={advanceStage} className="sw-modal-body space-y-3">
              <Field label="Next stage">
                <select className="sw-select" value={stageValue} onChange={(e) => setStageValue(e.target.value)}>
                  {STAGES.filter((s) => STAGES.indexOf(s) > STAGES.indexOf(stageTarget.workflow_stage || 'Proposal')).map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Stage note (optional)"><textarea className="sw-textarea" value={stageNote} onChange={(e) => setStageNote(e.target.value)} /></Field>
              {stageValue === 'External Execution Pending' && (
                <label className="flex items-start gap-2 rounded-lg border p-3 text-[12.5px]" style={{ borderColor: '#e8cf9a', background: '#fff8e8' }}>
                  <input type="checkbox" className="mt-0.5" checked={ack} onChange={(e) => setAck(e.target.checked)} required />
                  <span>I acknowledge that no legally binding agreement has been executed and no funds have been transferred by STUDLYF.</span>
                </label>
              )}
              <div className="flex justify-end gap-2"><button type="button" className="sw-btn" onClick={() => setStageTarget(null)}>Cancel</button><button type="submit" className="sw-btn sw-btn-accent" disabled={busy}>Update stage</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
