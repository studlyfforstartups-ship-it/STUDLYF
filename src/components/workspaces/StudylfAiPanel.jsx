import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Info,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api, getStoredToken } from '../../services/api';

const FOUNDER_SUGGESTED_PROMPTS = [
  'How can I find investors?',
  'Which grants match my startup?',
  'Help me improve my pitch deck.',
  'How can I prepare for a funding round?',
  'What are my next startup milestones?',
];

const INVESTOR_SUGGESTED_PROMPTS = [
  'Find AI startups seeking seed funding.',
  'Show FinTech startups headquartered in Bengaluru.',
  'Compare the startups in my shortlist.',
  'Summarize my pending applications.',
  'Prepare due diligence questions for this startup.',
];

function buildDemoPreviewGuidance(question, startup) {
  const name = startup?.name || 'Kinetix AI Labs';
  const sector = startup?.industry || 'AI';
  const stage = startup?.fundingStage || 'Seed';
  const q = question.toLowerCase();

  if (q.includes('grant')) {
    return {
      text: `Sample Startup Guidance for ${name} (${sector} · ${stage}):`,
      highlights: [
        'Startup India Seed Fund Scheme (SISFS) — check approved incubator portals for future cycles.',
        'NIDHI-PRAYAS (DST) — prototype development support through accredited TBIs.',
        'Ensure your DPIIT recognition certificate and problem statement are uploaded in Documents.',
      ],
    };
  }
  if (q.includes('pitch') || q.includes('deck')) {
    return {
      text: `Sample Pitch Deck Checklist for ${name}:`,
      highlights: [
        'Lead with the quantified problem and 90-day pilot retention metrics.',
        'Show clear unit economics, target customer segment, and 18-month capital milestones.',
        'Include a concise competitive wedge slide explaining why your team wins.',
      ],
    };
  }
  if (q.includes('investor') || q.includes('funding')) {
    return {
      text: `Sample Fundraising Guidance for ${name} (${stage}):`,
      highlights: [
        'Filter the Investors tab by your current stage and sector thesis before reaching out.',
        'Attach a 1-page executive summary and updated data-room checklist.',
        'Track outreach and follow-up tasks directly in Applications and Assignments.',
      ],
    };
  }
  return {
    text: `Sample Milestone Guidance for ${name} (${sector} · ${stage}):`,
    highlights: [
      'Complete 100% of your Startup Profile so investors and grant reviewers see verified context.',
      'Shortlist 3–5 aligned angel syndicates or seed funds in the Investors tab.',
      'Upload your latest pitch deck and financials in the Documents vault.',
    ],
  };
}

export function StudylfAiPanel({
  userRole = 'founder',
  startups = [],
  applications = [],
  shortlists = [],
  initialStartupId = '',
  initialApplicationId = '',
  onRefreshWorkspace,
}) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedStartupId, setSelectedStartupId] = useState(
    initialStartupId || startups[0]?.id || ''
  );
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [liveAiStatus, setLiveAiStatus] = useState({ checked: false, configured: false });
  const [inlineNotice, setInlineNotice] = useState('');
  const messagesEndRef = useRef(null);

  const suggestedPrompts =
    userRole === 'investor' ? INVESTOR_SUGGESTED_PROMPTS : FOUNDER_SUGGESTED_PROMPTS;

  const selectedStartup =
    startups.find((s) => s.id === selectedStartupId) || startups[0] || null;

  useEffect(() => {
    let active = true;
    api
      .health()
      .then((res) => {
        if (!active) return;
        setLiveAiStatus({
          checked: true,
          configured: Boolean(res?.ai?.configured && getStoredToken()),
        });
      })
      .catch(() => {
        if (!active) return;
        setLiveAiStatus({ checked: true, configured: false });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: shouldReduceMotion ? 'auto' : 'smooth',
      block: 'end',
    });
  }, [messages, loading, shouldReduceMotion]);

  const sendMessage = async (text) => {
    const clean = (text || prompt).trim();
    if (!clean || loading) return;

    const userMsg = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setInlineNotice('');
    setLoading(true);

    if (!getStoredToken() || !liveAiStatus.configured) {
      window.setTimeout(() => {
        const demo = buildDemoPreviewGuidance(clean, selectedStartup);
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-a-${Date.now()}`,
            role: 'assistant',
            isDemoPreview: true,
            text: demo.text,
            highlights: demo.highlights,
            provider: 'Demo Preview (Not Live AI)',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setLoading(false);
      }, shouldReduceMotion ? 0 : 280);
      return;
    }

    try {
      const data = await api.runAiAssist({
        taskType: 'chat',
        prompt: clean,
        startupId: selectedStartupId || null,
        applicationId: initialApplicationId || applications[0]?.id || null,
        shortlistId: shortlists[0]?.id || null,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          isDemoPreview: false,
          text: data.summary || data.answer || 'Analysis completed.',
          highlights: data.highlights || [],
          provider: data.provider || 'STUDYLF AI',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      await onRefreshWorkspace?.();
    } catch (err) {
      setInlineNotice(
        err?.message || 'Live AI request could not be completed. Showing demo preview mode.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(prompt);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* 3. AI Workspace Header */}
      <div className="flex flex-col gap-4 border-b border-[#E5E5DF] pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#3B49DF] uppercase">
            AI Workspace Assistant
          </span>
          <h1 className="mt-1 font-serif text-[28px] leading-tight text-[#0E1012] sm:text-[32px]">
            STUDYLF AI
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#4E5258] sm:text-[15px]">
            Your AI-powered startup assistant for investor readiness, grant discovery, pitch decks
            and business growth.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {startups.length > 0 && (
            <select
              value={selectedStartupId}
              onChange={(e) => setSelectedStartupId(e.target.value)}
              aria-label="Select startup context"
              className="h-10 rounded-xl border border-[#DCDCD4] bg-white px-3.5 text-xs font-semibold text-[#0E1012]"
            >
              {startups.map((s) => (
                <option key={s.id} value={s.id}>
                  Context: {s.name}
                </option>
              ))}
            </select>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setInlineNotice('');
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCDCD4] bg-white px-3.5 text-xs font-semibold text-[#4E5258] transition hover:border-[#0E1012] hover:text-[#0E1012]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Chat</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Single Informational Alert (when live AI key/session isn't active) */}
      {liveAiStatus.checked && !liveAiStatus.configured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3B49DF]/20 bg-[#EEF0FC]/70 px-4 py-2.5 text-xs text-[#2530A8]">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-[#3B49DF]" aria-hidden="true" />
            <span>
              <strong>Demo Preview Mode:</strong> Interactive sample guidance is active. Configure{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                GEMINI_API_KEY
              </code>{' '}
              or{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
                OPENAI_API_KEY
              </code>{' '}
              on the server for live AI responses.
            </span>
          </div>
        </div>
      )}

      {inlineNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          <Info className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{inlineNotice}</span>
        </div>
      )}

      {/* 4. Suggested Questions */}
      <div className="rounded-2xl border border-[#DCDCD4] bg-white p-4 sm:p-5">
        <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#4E5258] uppercase">
          Suggested Questions
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestedPrompts.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => sendMessage(q)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DCDCD4] bg-[#F8F8FA] px-3.5 py-2 text-xs font-semibold text-[#0E1012] transition duration-150 hover:-translate-y-0.5 hover:border-[#3B49DF] hover:bg-[#EEF0FC] hover:text-[#2F3CC8] disabled:opacity-50 sm:text-[13px]"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#3B49DF]" aria-hidden="true" />
              <span>{q}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 5. Main Flexible Chat Window */}
      <div className="flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-2xl border border-[#DCDCD4] bg-white shadow-xs">
        <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
          {messages.length === 0 && !loading && (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF0FC] text-[#3B49DF]">
                <Sparkles className="h-7 w-7" aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-serif text-2xl text-[#0E1012]">
                Start a conversation with STUDYLF AI
              </h2>
              <p className="mt-1.5 max-w-lg text-sm text-[#4E5258]">
                Click any suggested question above or type your startup question below. Press{' '}
                <kbd className="rounded border border-[#DCDCD4] bg-[#F8F8FA] px-1.5 py-0.5 font-mono text-[11px]">
                  Enter
                </kbd>{' '}
                to send or{' '}
                <kbd className="rounded border border-[#DCDCD4] bg-[#F8F8FA] px-1.5 py-0.5 font-mono text-[11px]">
                  Shift + Enter
                </kbd>{' '}
                for a new line.
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed sm:max-w-[76%] ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#2F3CC8] to-[#4F46E5] text-white shadow-xs'
                    : 'border border-[#DCDCD4] bg-[#F8F8FA] text-[#0E1012]'
                }`}
              >
                {msg.isDemoPreview && (
                  <span className="mb-1.5 inline-block rounded-full border border-[#3B49DF]/25 bg-[#EEF0FC] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#2F3CC8] uppercase">
                    Demo Preview · Not Live AI
                  </span>
                )}
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                {msg.highlights?.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 border-t border-[#E2E2DC] pt-2.5 text-xs text-[#4E5258]">
                    {msg.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3B49DF]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p
                  className={`mt-2 font-mono text-[10px] ${
                    msg.role === 'user' ? 'text-white/75' : 'text-[#6B7280]'
                  }`}
                >
                  {msg.role === 'user' ? 'You' : msg.provider || 'STUDYLF AI'} · {msg.timestamp}
                </p>
              </div>
            </motion.div>
          ))}

          {loading && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#DCDCD4] bg-[#F8F8FA] px-4 py-3 text-xs font-medium text-[#4E5258] w-fit">
              <span className="flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3B49DF] [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3B49DF] [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3B49DF]" />
              </span>
              <span>Preparing response...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 6. Fixed Bottom Chat Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(prompt);
          }}
          className="flex min-w-0 items-end gap-2 border-t border-[#DCDCD4] bg-[#FCFCFA] p-3 sm:gap-3 sm:p-4"
        >
          <textarea
            rows={1}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask STUDYLF AI about investors, grants, pitch decks, or milestones..."
            aria-label="Ask STUDYLF AI"
            className="max-h-36 min-h-[46px] min-w-0 flex-1 resize-y rounded-xl border border-[#DCDCD4] bg-white px-3 py-2.5 text-sm text-[#0E1012] placeholder:text-[#6B7280] focus:border-[#3B49DF] focus:outline-none sm:px-4"
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#0E1012] px-3.5 text-sm font-semibold text-white transition hover:bg-[#3B49DF] disabled:cursor-not-allowed disabled:opacity-45 sm:px-5"
          >
            <span>Send</span>
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
