import React, { useEffect, useState } from 'react';
import indiaMap from '@svg-maps/india';
import {
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  MapPin,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { STARTUP_CATEGORIES } from '../data/ecosystemData';
import { StartupLogo } from './StartupLogo';
import { api, getStoredToken, setStoredToken } from '../services/api';

function ModalShell({ open, onClose, title, maxWidth = 'max-w-2xl', children }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1012]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-[#DCDCD4] bg-[#F4F4F0] p-6 shadow-xl sm:p-8`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-5 right-5 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCDCD4] bg-white text-[#4E5258] transition-colors hover:border-[#0E1012] hover:text-[#0E1012]"
        >
          <X className="h-4.5 w-4.5" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function StartupDetailModal({
  startup,
  isSaved,
  onToggleSave,
  onClose,
  userSession,
  onOpenAuth,
}) {
  const [showConnectForm, setShowConnectForm] = useState(false);
  const [connectSent, setConnectSent] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    setShowConnectForm(false);
    setConnectSent(false);
    setNote('');
  }, [startup?.id]);

  if (!startup) return null;

  return (
    <ModalShell open={Boolean(startup)} onClose={onClose} title={`${startup.name} details`}>
      <div className="pr-10">
        <div className="flex flex-wrap items-center gap-3.5">
          <StartupLogo startup={startup} size="lg" />
          <div>
            <h3 className="font-serif text-2xl text-[#0E1012] sm:text-3xl">{startup.name}</h3>
            <p className="mt-0.5 text-sm font-medium text-[#4E5258]">
              {startup.category} · {startup.stage} · {startup.location}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-[#DCDCD4] bg-white p-4 sm:grid-cols-3">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-[#4E5258] uppercase">
            Official Website
          </span>
          {startup.website ? (
            <a
              href={startup.website}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0E1012] hover:text-[#2F3CC8] hover:underline"
            >
              <Globe className="h-3.5 w-3.5 text-[#2F3CC8]" />
              <span>{startup.website.replace(/^https?:\/\/(www\.)?/, '')}</span>
            </a>
          ) : (
            <p className="mt-0.5 text-sm font-semibold text-[#0E1012]">Not provided</p>
          )}
        </div>
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-[#4E5258] uppercase">
            Founders
          </span>
          <p className="mt-0.5 text-sm font-semibold text-[#0E1012]">{startup.founders}</p>
        </div>
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-[#4E5258] uppercase">
            Headquarters
          </span>
          <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-[#0E1012]">
            <MapPin className="h-3.5 w-3.5 text-[#3B49DF]" />
            {startup.location}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
          <h4 className="text-xs font-semibold tracking-wider text-[#4E5258] uppercase">
            Overview
          </h4>
          <p className="mt-1.5 text-[15px] leading-relaxed text-[#0E1012]">
            {startup.shortDescription}
          </p>
        </div>

        {(startup.businessModel || startup.fundingRequirements) && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
              <h4 className="text-xs font-semibold tracking-wider text-[#2F3CC8] uppercase">
                Business Model
              </h4>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#4E5258]">
                {startup.businessModel || 'Platform & Enterprise Operations'}
              </p>
            </div>
            <div className="rounded-xl border border-[#DCDCD4] bg-white p-5">
              <h4 className="text-xs font-semibold tracking-wider text-[#2F3CC8] uppercase">
                Funding Stage &amp; Requirements
              </h4>
              <p className="mt-1.5 text-[14px] leading-relaxed text-[#4E5258]">
                {startup.stage}
                {startup.fundingRequirements ? ` — ${startup.fundingRequirements}` : ''}
              </p>
            </div>
          </div>
        )}
      </div>

      {showConnectForm ? (
        <div className="mt-6 rounded-xl border border-[#DCDCD4] bg-white p-5">
          {connectSent ? (
            <div className="py-3 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#2F3CC8]" />
              <h4 className="mt-2 font-serif text-xl text-[#0E1012]">
                Added to Shortlist &amp; Workspace
              </h4>
              <p className="mt-1 text-sm text-[#4E5258]">
                Use your Investor Workspace to manage shortlists, assignments, meetings, and offer
                letters.
              </p>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isSaved) onToggleSave(startup.id);
                try {
                  const key = 'studylf_startup_notes';
                  const existing = JSON.parse(localStorage.getItem(key) || '{}');
                  existing[startup.id] = { note: note.trim(), updatedAt: new Date().toISOString() };
                  localStorage.setItem(key, JSON.stringify(existing));
                } catch {
                  // Ignore storage errors
                }
                if (userSession?.role === 'investor' && getStoredToken()) {
                  try {
                    const ws = await api.getInvestorWorkspace();
                    let listId = ws?.shortlists?.[0]?.id;
                    if (!listId) {
                      const created = await api.createShortlist('Saved Startups');
                      listId = created?.id || created?.shortlist?.id;
                    }
                    if (listId) {
                      await api.addShortlistItems(listId, {
                        items: [{ startupId: startup.id, privateNotes: note.trim() }],
                      });
                    }
                  } catch {
                    // Non-blocking: local shortlist and note already saved
                  }
                }
                setConnectSent(true);
              }}
              className="space-y-3"
            >
              <h4 className="text-sm font-bold text-[#0E1012]">
                Save &amp; Record Note for {startup.name}
              </h4>
              <textarea
                rows={3}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={`Record thesis notes or outreach focus for ${startup.name}...`}
                className="w-full rounded-lg border border-[#DCDCD4] bg-[#F4F4F0] px-3.5 py-2 text-sm text-[#0E1012]"
              />
              <button
                type="submit"
                className="studylf-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold"
              >
                <Send className="h-4 w-4" />
                <span>Save to Shortlist</span>
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCDCD4] pt-5">
          <button
            type="button"
            onClick={() => onToggleSave(startup.id)}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors ${
              isSaved
                ? 'border-[#3B49DF]/40 bg-[#EEF0FC] text-[#3B49DF]'
                : 'border-[#DCDCD4] bg-white text-[#0E1012] hover:border-[#2F3CC8]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-[#3B49DF]' : ''}`} />
            <span>{isSaved ? 'Saved in Shortlist' : 'Save Startup'}</span>
          </button>

          {userSession ? (
            <button
              type="button"
              onClick={() => setShowConnectForm(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2F3CC8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3B49DF]"
            >
              <Send className="h-4 w-4 text-white" />
              <span>Shortlist / Connect</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth('investor');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E1012] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-black"
            >
              <span>Login as Investor to Connect</span>
            </button>
          )}
        </div>
      )}
    </ModalShell>
  );
}

export function AuthJoinModal({ mode, onClose, onAuthSuccess }) {
  const [activeTab, setActiveTab] = useState(
    mode === 'signin' || mode === 'login' ? 'signin' : mode || 'founder'
  );
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Shared credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Founder fields
  const [startupName, setStartupName] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState(STARTUP_CATEGORIES[0]);
  const [stateId, setStateId] = useState('ka');
  const [headquarters, setHeadquarters] = useState('');
  const [foundingYear, setFoundingYear] = useState('2025');
  const [fundingStage, setFundingStage] = useState('Pre-Seed');
  const [fundingRequirements, setFundingRequirements] = useState('');
  const [startupDescription, setStartupDescription] = useState('');
  const [pitchDeckDocId, setPitchDeckDocId] = useState(null);
  const [pitchDeckName, setPitchDeckName] = useState('');
  const [pendingPitchDeckFile, setPendingPitchDeckFile] = useState(null);

  // Investor fields
  const [organization, setOrganization] = useState('');
  const [investorType, setInvestorType] = useState('Angel Investor');
  const [investorLocation, setInvestorLocation] = useState('');
  const [preferredIndustries, setPreferredIndustries] = useState(['AI', 'FinTech']);
  const [investmentStages, setInvestmentStages] = useState(['Pre-Seed', 'Seed']);
  const [investmentRange, setInvestmentRange] = useState('');
  const [portfolioInfo, setPortfolioInfo] = useState('');
  const [investmentPreferences, setInvestmentPreferences] = useState('');

  // Mentor / Expert fields
  const [networkRole, setNetworkRole] = useState('mentor');
  const [experienceYears, setExperienceYears] = useState('');
  const [expertise, setExpertise] = useState('');
  const [expertCategory, setExpertCategory] = useState('Legal');
  const [profileDescription, setProfileDescription] = useState('');
  const [availability, setAvailability] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [resetMode, setResetMode] = useState('none'); // 'none' | 'forgot' | 'reset'
  const [resetToken, setResetToken] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');

  useEffect(() => {
    setError('');
    setSuccessMsg('');
    setPendingPitchDeckFile(null);
    setResetMode(mode === 'recovery' ? 'reset' : 'none');
    if (mode === 'signin' || mode === 'login' || mode === 'recovery') setActiveTab('signin');
    else if (mode === 'investor') setActiveTab('investor');
    else if (mode === 'mentor' || mode === 'expert') {
      setActiveTab('mentor');
      setNetworkRole(mode === 'expert' ? 'expert' : 'mentor');
    } else setActiveTab('founder');
  }, [mode]);

  if (!mode) return null;

  const toggleArr = (arr, setArr, val) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!email.trim() || !password) {
      setError('Enter your email/username and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.login({ identifier: email.trim(), password });
      onAuthSuccess(res.token, res.user, rememberMe);
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to log in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const role = activeTab === 'mentor' ? networkRole : activeTab;
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setError('Full name, valid email, and a password of at least 6 characters are required.');
      return;
    }
    setSubmitting(true);
    try {
      const selectedState = INDIA_STATES_DATA.locations.find((s) => s.id === stateId);
      const payload = {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
      };
      if (role === 'founder') {
        Object.assign(payload, {
          startupName: startupName.trim(),
          website: website.trim(),
          industry,
          stateId,
          stateName: selectedState?.name || stateId,
          headquarters: headquarters.trim(),
          foundingYear: foundingYear ? Number(foundingYear) : undefined,
          fundingStage,
          fundingRequirements: fundingRequirements.trim(),
          startupDescription: startupDescription.trim(),
          pitchDeckDocId: pitchDeckDocId || undefined,
        });
      } else if (role === 'investor') {
        Object.assign(payload, {
          organization: organization.trim(),
          investorType,
          website: website.trim(),
          location: investorLocation.trim(),
          investmentRange: investmentRange.trim(),
          portfolioInfo: portfolioInfo.trim(),
          preferredIndustries,
          investmentStages,
          investmentPreferences: investmentPreferences.trim(),
        });
      } else {
        Object.assign(payload, {
          organization: organization.trim(),
          experienceYears: experienceYears.trim(),
          expertise: expertise.trim(),
          industry: role === 'expert' ? expertCategory : industry,
          availability: availability.trim(),
          linkedin: linkedin.trim(),
          bio: profileDescription.trim(),
        });
      }

      const res = await api.register(payload);
      if (pendingPitchDeckFile && res?.token && role === 'founder') {
        setStoredToken(res.token, true);
        try {
          const uploaded = await api.uploadDocument(pendingPitchDeckFile, 'pitch_deck');
          if (uploaded?.id) {
            await api.saveFounderStartup({
              name: startupName.trim(),
              description: startupDescription.trim(),
              website: website.trim(),
              industry,
              stateId,
              stateName: selectedState?.name || stateId,
              headquarters: headquarters.trim(),
              foundingYear: foundingYear ? Number(foundingYear) : undefined,
              fundingStage,
              fundingRequirements: fundingRequirements.trim(),
              pitchDeckDocId: uploaded.id,
            });
          }
        } catch {
          // Non-blocking: account was created; founder can upload in workspace
        }
      }

      onAuthSuccess(res.token, res.user, true);
      setSuccessMsg('Account created successfully! Welcome to STUDLYF.');
      setTimeout(() => onClose(), 500);
    } catch (err) {
      setError(err?.message || 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={Boolean(mode)}
      onClose={onClose}
      title="STUDLYF Account & Registration"
      maxWidth="max-w-2xl"
    >
      <div className="pr-8">
        <span className="text-xs font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
          STUDLYF Platform Access
        </span>
        <h3 className="mt-1 font-serif text-3xl text-[#0E1012]">
          {activeTab === 'signin'
            ? 'Login to Your Workspace'
            : activeTab === 'investor'
              ? 'Investor Registration'
              : activeTab === 'mentor'
                ? 'Mentor & Expert Registration'
                : 'Founder Registration'}
        </h3>
      </div>

      {/* Role Tabs */}
      <div className="mt-5 grid grid-cols-4 gap-1.5 rounded-xl border border-[#DCDCD4] bg-white p-1">
        {[
          { id: 'founder', label: 'Founder' },
          { id: 'investor', label: 'Investor' },
          { id: 'mentor', label: 'Mentor / Expert' },
          { id: 'signin', label: 'Login' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-colors sm:text-[13px] ${activeTab === tab.id
              ? 'bg-[#0E1012] text-white'
              : 'text-[#4E5258] hover:text-[#0E1012]'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="mt-4 rounded-lg border border-[#2F3CC8]/30 bg-[#2F3CC8]/10 p-3 text-xs font-medium text-[#2530A8]">
          {successMsg}
        </div>
      )}

      {activeTab === 'signin' ? (
        resetMode !== 'none' ? (
          <div className="mt-6 space-y-4">
            {resetMode === 'forgot' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  setSuccessMsg('');
                  setSubmitting(true);
                  try {
                    const res = await api.forgotPassword(email.trim());
                    setSuccessMsg(
                      res?.message ||
                        'If an account exists for this email, reset instructions have been sent.'
                    );
                    setResetMode('reset');
                  } catch (err) {
                    setError(err?.message || 'Unable to send reset instructions.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="space-y-3"
              >
                <p className="text-xs text-[#4E5258]">
                  Enter your account email. Requires configured SMTP or Resend delivery on the
                  server to dispatch reset tokens.
                </p>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Account email"
                  className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2.5 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 rounded-lg bg-[#0E1012] py-2.5 text-sm font-semibold text-white"
                  >
                    {submitting ? 'Sending...' : 'Send Reset Token'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetMode('reset')}
                    className="rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-xs font-semibold"
                  >
                    Have Token?
                  </button>
                </div>
              </form>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setError('');
                  setSuccessMsg('');
                  setSubmitting(true);
                  try {
                    await api.resetPassword({
                      email: email.trim(),
                      token: resetToken.trim(),
                      newPassword: newResetPassword,
                    });
                    setSuccessMsg('Password updated! You can log in now.');
                    setResetMode('none');
                    setResetToken('');
                    setNewResetPassword('');
                  } catch (err) {
                    setError(err?.message || 'Unable to reset password.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Account email"
                  className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Reset token from email"
                  className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#0E1012] py-2.5 text-sm font-semibold text-white"
                >
                  {submitting ? 'Updating...' : 'Reset Password'}
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => {
                setResetMode('none');
                setError('');
              }}
              className="text-xs font-semibold text-[#2F3CC8] hover:text-[#3B49DF]"
            >
              Back to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="studylf-login-email"
                className="block text-xs font-semibold text-[#4E5258] uppercase"
              >
                Email or Username
              </label>
              <input
                id="studylf-login-email"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com or username"
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="studylf-login-password"
                  className="block text-xs font-semibold text-[#4E5258] uppercase"
                >
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode('forgot');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="text-xs font-semibold text-[#2F3CC8] hover:text-[#3B49DF] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative mt-1">
                <input
                  id="studylf-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#DCDCD4] bg-white py-2.5 pr-10 pl-3.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#4E5258] hover:text-[#0E1012]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4E5258]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#DCDCD4] accent-[#0E1012]"
                />
                <span>Remember me</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0E1012] py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
            >
              {submitting ? 'Logging In...' : 'Login'}
            </button>

            <p className="pt-1 text-center text-xs text-[#4E5258]">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('founder');
                  setError('');
                  setSuccessMsg('');
                }}
                className="font-semibold text-[#2F3CC8] hover:text-[#3B49DF] hover:underline"
              >
                Register / Create Account
              </button>
            </p>
          </form>
        )
      ) : (
        <form onSubmit={handleRegister} noValidate className="mt-5 space-y-3.5">
          {activeTab === 'mentor' && (
            <div className="flex gap-2">
              {['mentor', 'expert'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setNetworkRole(r)}
                  className={`flex-1 rounded-lg border py-2 text-xs font-semibold capitalize ${networkRole === r
                    ? 'border-[#0E1012] bg-[#0E1012] text-white'
                    : 'border-[#DCDCD4] bg-white text-[#0E1012]'
                    }`}
                >
                  Register as {r}
                </button>
              ))}
            </div>
          )}

          {/* Core Auth Fields */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                Phone Number {activeTab !== 'mentor' ? '*' : ''}
              </label>
              <input
                type="tel"
                required={activeTab !== 'mentor'}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91"
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                Password (min 6 chars) *
              </label>
              <input
                type="password"
                minLength={6}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {activeTab === 'founder' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Startup Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={startupName}
                    onChange={(e) => setStartupName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Website
                  </label>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourstartup.in"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Industry *
                  </label>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  >
                    {STARTUP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    State *
                  </label>
                  <select
                    value={stateId}
                    onChange={(e) => setStateId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  >
                    {indiaMap.locations
                      .slice()
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Headquarters City *
                  </label>
                  <input
                    type="text"
                    required
                    value={headquarters}
                    onChange={(e) => setHeadquarters(e.target.value)}
                    placeholder="e.g., Bengaluru"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Founding Year *
                  </label>
                  <input
                    type="number"
                    required
                    value={foundingYear}
                    onChange={(e) => setFoundingYear(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Funding Stage *
                  </label>
                  <select
                    value={fundingStage}
                    onChange={(e) => setFundingStage(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  >
                    <option value="Pre-Seed">Pre-Seed</option>
                    <option value="Seed">Seed</option>
                    <option value="Series A">Series A</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Funding Requirements *
                  </label>
                  <input
                    type="text"
                    required
                    value={fundingRequirements}
                    onChange={(e) => setFundingRequirements(e.target.value)}
                    placeholder="e.g., Pre-Seed capital for MVP & pilots"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                  Startup Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={startupDescription}
                  onChange={(e) => setStartupDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                  Pitch Deck Upload (PDF)
                </label>
                <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#DCDCD4] bg-white px-3.5 py-2.5 text-xs text-[#4E5258] hover:border-[#2F3CC8]">
                  <Upload className="h-4 w-4 text-[#3B49DF]" />
                  <span>{pitchDeckName || 'Select PDF pitch deck (max 10 MB)'}</span>
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (!getStoredToken()) {
                        setPendingPitchDeckFile(f);
                        setPitchDeckName(f.name);
                        return;
                      }
                      try {
                        const up = await api.uploadDocument(f, 'pitch_deck');
                        setPitchDeckDocId(up.id);
                        setPitchDeckName(up.originalName || f.name);
                      } catch (err) {
                        setError(err.message);
                      }
                    }}
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'investor' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Organization / Fund Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Investor Type *
                  </label>
                  <select
                    value={investorType}
                    onChange={(e) => setInvestorType(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  >
                    <option>Angel Investor</option>
                    <option>Venture Capital</option>
                    <option>Institutional Investor</option>
                    <option>Angel Syndicate</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Website
                  </label>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={investorLocation}
                    onChange={(e) => setInvestorLocation(e.target.value)}
                    placeholder="Mumbai, Maharashtra"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Investment Range
                  </label>
                  <input
                    type="text"
                    value={investmentRange}
                    onChange={(e) => setInvestmentRange(e.target.value)}
                    placeholder="e.g., Pre-Seed to Seed"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Portfolio Info
                  </label>
                  <input
                    type="text"
                    value={portfolioInfo}
                    onChange={(e) => setPortfolioInfo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                  Preferred Industries
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {STARTUP_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleArr(preferredIndustries, setPreferredIndustries, c)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${preferredIndustries.includes(c)
                        ? 'bg-[#0E1012] text-white'
                        : 'border border-[#DCDCD4] bg-white text-[#0E1012]'
                        }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                  Investment Stages
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {['Pre-Seed', 'Seed', 'Series A', 'Growth / Public'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleArr(investmentStages, setInvestmentStages, st)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        investmentStages.includes(st)
                          ? 'studylf-gradient-bg text-white'
                          : 'border border-[#DCDCD4] bg-white text-[#0E1012]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                  Investment Preferences *
                </label>
                <textarea
                  rows={2}
                  required
                  value={investmentPreferences}
                  onChange={(e) => setInvestmentPreferences(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          {activeTab === 'mentor' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Professional Experience *
                  </label>
                  <input
                    type="text"
                    required
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    placeholder="e.g., 12 years"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Organization *
                  </label>
                  <input
                    type="text"
                    required
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Expertise *
                  </label>
                  <input
                    type="text"
                    required
                    value={expertise}
                    onChange={(e) => setExpertise(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    {networkRole === 'expert' ? 'Expert Category *' : 'Industry *'}
                  </label>
                  {networkRole === 'expert' ? (
                    <select
                      value={expertCategory}
                      onChange={(e) => setExpertCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                    >
                      {[
                        'Legal',
                        'Financial',
                        'Marketing',
                        'Technology',
                        'Business Development',
                        'Startup Compliance',
                      ].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                    >
                      {STARTUP_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    Availability *
                  </label>
                  <input
                    type="text"
                    required
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    placeholder="e.g., Weekdays 5–7 PM IST"
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                    LinkedIn Profile
                  </label>
                  <input
                    type="url"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4E5258] uppercase">
                  Profile Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={profileDescription}
                  onChange={(e) => setProfileDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#DCDCD4] bg-white px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="studylf-btn-primary w-full rounded-lg py-3 text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? 'Creating Account...' : 'Create STUDLYF Account'}
          </button>
        </form>
      )}
    </ModalShell>
  );
}

export function LegalInfoModal({ infoType, onClose }) {
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    setContactSent(false);
  }, [infoType]);

  if (!infoType) return null;

  const titles = {
    contact: 'Contact STUDLYF',
    privacy: 'Privacy Policy',
    terms: 'Terms & Conditions',
  };

  return (
    <ModalShell
      open={Boolean(infoType)}
      onClose={onClose}
      title={titles[infoType] || 'Information'}
      maxWidth="max-w-lg"
    >
      <div className="pr-8">
        <span className="text-xs font-semibold tracking-[0.14em] text-[#4E5258] uppercase">
          STUDLYF
        </span>
        <h3 className="mt-1 font-serif text-2xl text-[#0E1012]">{titles[infoType]}</h3>
      </div>

      {infoType === 'contact' && (
        <div className="mt-5">
          {contactSent ? (
            <div className="rounded-xl border border-[#DCDCD4] bg-white p-6 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#2F3CC8]" />
              <p className="mt-2 font-semibold text-[#0E1012]">Message Received</p>
              <p className="mt-1 text-sm text-[#4E5258]">
                Thank you for reaching out to the STUDLYF ecosystem team.
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setContactSent(true);
              }}
              className="space-y-3.5"
            >
              <p className="text-sm text-[#4E5258]">
                Questions about ecosystem partnerships, founder onboarding, or investor verification?
              </p>
              <input
                type="text"
                required
                placeholder="Your Name"
                className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2.5 text-sm"
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2.5 text-sm"
              />
              <textarea
                rows={3}
                required
                placeholder="How can we help?"
                className="w-full rounded-lg border border-[#DCDCD4] bg-white px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[#0E1012] py-2.5 text-sm font-semibold text-white hover:bg-black"
              >
                Send Inquiry
              </button>
            </form>
          )}
        </div>
      )}

      {infoType === 'privacy' && (
        <div className="mt-5 space-y-3 text-sm leading-relaxed text-[#4E5258]">
          <p>
            STUDLYF protects founder pitch decks, private investor notes, and application materials
            with role-based access controls so private records are visible only to authorized
            parties.
          </p>
        </div>
      )}

      {infoType === 'terms' && (
        <div className="mt-5 space-y-3 text-sm leading-relaxed text-[#4E5258]">
          <p>
            STUDLYF provides discovery, diligence, and workspace tooling for India&apos;s startup
            and investor ecosystem. Offer letters generated on the platform are non-binding
            proposals unless formally executed by authorized signatories.
          </p>
        </div>
      )}
    </ModalShell>
  );
}
