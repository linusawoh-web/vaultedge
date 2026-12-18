import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MessageCircle, Send, X, Minimize2, User as UserIcon, CheckCheck } from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { playSupportChime } from '../utils/supportAudio';
import {
  formatChatClock,
  SCREEN_LABELS,
  SupportMessage,
  SupportThread,
} from '../utils/supportTypes';

const STORAGE_KEY = 'wtlb_support_session_v1';

interface StoredSupportSession {
  threadId: string;
  visitorToken: string;
}

const STARTER_PROMPTS = [
  'How do I back up my wallet?',
  'I need help with a deposit',
  'How do I get my QFS Card?',
  'Question about my withdrawal',
];

function readStoredSession(): StoredSupportSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSupportSession>;
    if (typeof parsed.threadId === 'string' && typeof parsed.visitorToken === 'string') {
      return { threadId: parsed.threadId, visitorToken: parsed.visitorToken };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredSession(session: StoredSupportSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export const LiveSupportWidget: React.FC = () => {
  const { screen, user } = useVault();
  const shouldReduceMotion = !!useReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [sessionCreds, setSessionCreds] = useState<StoredSupportSession | null>(() =>
    readStoredSession()
  );
  const [loadingSession, setLoadingSession] = useState(false);
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'live' | 'reconnecting'>('idle');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  // Optional guest details so visitors can optionally share name/email without creating an account
  const [showContactForm, setShowContactForm] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const isOpenRef = useRef(isOpen);
  const sessionInitInFlightRef = useRef(false);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Hide floating visitor widget inside Admin console (admin uses the Live Support inbox tab instead)
  const hiddenOnScreen = screen === 'admin-secops';
  const hasBottomTaskbar = Boolean(user) && screen !== 'landing' && screen !== 'auth' && screen !== 'admin-secops';
  const currentPageLabel = SCREEN_LABELS[screen] || 'Website';

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  }, [shouldReduceMotion]);

  useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => {
        scrollToBottom();
        inputRef.current?.focus();
      }, 80);
      return () => clearTimeout(t);
    }
  }, [isOpen, thread?.messages.length, scrollToBottom]);

  // Silently hydrate existing session on mount so unread replies show on the floating button
  useEffect(() => {
    if (!sessionCreds || thread) return;
    let cancelled = false;
    fetch(
      `/api/support/thread?threadId=${encodeURIComponent(sessionCreds.threadId)}&token=${encodeURIComponent(sessionCreds.visitorToken)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; thread?: SupportThread } | null) => {
        if (cancelled) return;
        if (data?.ok && data.thread) {
          setThread(data.thread);
          setUnreadCount(data.thread.unreadForVisitor || 0);
        } else {
          clearStoredSession();
          setSessionCreds(null);
        }
      })
      .catch(() => {
        // Keep stored creds for retry when user opens widget
      });
    return () => {
      cancelled = true;
    };
  }, [sessionCreds, thread]);

  // Maintain live Server-Sent Events stream once session exists
  useEffect(() => {
    if (!sessionCreds || hiddenOnScreen) return;
    const url = `/api/support/stream/visitor?threadId=${encodeURIComponent(sessionCreds.threadId)}&token=${encodeURIComponent(sessionCreds.visitorToken)}`;
    let es: EventSource | null = null;
    let closed = false;

    setConnectionState('connecting');
    es = new EventSource(url);

    es.onopen = () => {
      if (!closed) setConnectionState('live');
    };

    es.addEventListener('init', (evt) => {
      if (closed) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { thread?: SupportThread };
        if (data.thread) {
          setThread(data.thread);
          setUnreadCount(isOpenRef.current ? 0 : data.thread.unreadForVisitor || 0);
          setConnectionState('live');
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('thread:upsert', (evt) => {
      if (closed) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as { thread?: SupportThread };
        if (data.thread) {
          setThread(data.thread);
          if (!isOpenRef.current) {
            setUnreadCount(data.thread.unreadForVisitor || 0);
          }
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('message:new', (evt) => {
      if (closed) return;
      try {
        const data = JSON.parse((evt as MessageEvent).data) as {
          message?: SupportMessage;
          thread?: SupportThread;
        };
        if (data.thread) {
          setThread(data.thread);
        }
        if (data.message && data.message.sender === 'admin') {
          playSupportChime('visitor');
          if (!isOpenRef.current) {
            setUnreadCount((prev) => Math.max(prev + 1, data.thread?.unreadForVisitor || 1));
          } else {
            void fetch('/api/support/visitor/read', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                threadId: sessionCreds.threadId,
                visitorToken: sessionCreds.visitorToken,
              }),
            }).catch(() => undefined);
          }
        }
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      if (!closed) {
        setConnectionState('reconnecting');
      }
    };

    return () => {
      closed = true;
      es?.close();
    };
  }, [sessionCreds, hiddenOnScreen]);

  const ensureSession = useCallback(
    async (visitorOpened = true): Promise<StoredSupportSession | null> => {
      if (sessionInitInFlightRef.current) return sessionCreds;
      sessionInitInFlightRef.current = true;
      setLoadingSession(true);
      setErrorText('');
      try {
        const locale = typeof navigator !== 'undefined' ? navigator.language || '' : '';
        const timezone =
          typeof Intl !== 'undefined'
            ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
            : '';

        const res = await fetch('/api/support/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            threadId: sessionCreds?.threadId || undefined,
            visitorToken: sessionCreds?.visitorToken || undefined,
            visitorOpened,
            page: currentPageLabel,
            locale,
            timezone,
            userId: user?.uid || '',
            visitorName: user ? user.displayName || '' : guestName.trim(),
            visitorEmail: user ? user.email || '' : guestEmail.trim(),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          threadId?: string;
          visitorToken?: string;
          thread?: SupportThread;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.threadId || !data.visitorToken || !data.thread) {
          throw new Error(data.error || 'Could not connect to Live Support.');
        }
        const nextCreds = { threadId: data.threadId, visitorToken: data.visitorToken };
        saveStoredSession(nextCreds);
        setSessionCreds(nextCreds);
        setThread(data.thread);
        setUnreadCount(0);
        return nextCreds;
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : 'Unable to connect to Live Support.');
        return null;
      } finally {
        setLoadingSession(false);
        sessionInitInFlightRef.current = false;
      }
    },
    [sessionCreds, currentPageLabel, user, guestName, guestEmail]
  );

  const handleOpen = useCallback(() => {
    setIsOpen(true);
    setUnreadCount(0);
    // Notify admin immediately when visitor clicks Live Support (even before creating an account or typing!)
    void ensureSession(true);
  }, [ensureSession]);

  const handleSendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? draft).trim();
      if (!text || sending) return;
      setSending(true);
      setErrorText('');
      if (!rawText) setDraft('');

      try {
        const creds = sessionCreds ?? (await ensureSession(true));
        if (!creds) {
          if (!rawText) setDraft(text);
          return;
        }
        const res = await fetch('/api/support/message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            threadId: creds.threadId,
            visitorToken: creds.visitorToken,
            text,
            page: currentPageLabel,
            visitorName: user ? user.displayName || '' : guestName.trim() || undefined,
            visitorEmail: user ? user.email || '' : guestEmail.trim() || undefined,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          thread?: SupportThread;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          if (res.status === 401) {
            clearStoredSession();
            setSessionCreds(null);
            setThread(null);
          }
          throw new Error(data.error || 'Could not send message. Please try again.');
        }
        if (data.thread) {
          setThread(data.thread);
        }
        setShowContactForm(false);
      } catch (err) {
        if (!rawText) setDraft(text);
        setErrorText(err instanceof Error ? err.message : 'Message failed to send.');
      } finally {
        setSending(false);
      }
    },
    [draft, sending, sessionCreds, ensureSession, currentPageLabel, user, guestName, guestEmail]
  );

  const handleStartNewChat = async () => {
    clearStoredSession();
    setSessionCreds(null);
    setThread(null);
    setDraft('');
    setErrorText('');
    await ensureSession(true);
  };

  if (hiddenOnScreen) return null;

  const hasVisitorMessages = (thread?.messages || []).some((m) => m.sender === 'visitor');

  return (
    <>
      {/* Floating Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            role="dialog"
            aria-label="Live Support Chat"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed right-3 sm:right-5 left-3 sm:left-auto z-[70] sm:w-[390px] flex flex-col rounded-2xl bg-[#0B0E18]/98 backdrop-blur-xl border border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden ${
              hasBottomTaskbar
                ? 'bottom-[82px] max-h-[calc(100dvh-106px)]'
                : 'bottom-20 max-h-[calc(100dvh-96px)]'
            }`}
          >
            {/* Header */}
            <header className="px-4 py-3.5 bg-[#080A12] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500/25 to-cyan-500/25 border border-emerald-400/35 flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5 text-emerald-300" aria-hidden="true" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-white truncate">
                    Live Support
                  </span>
                  <span className="text-xs text-zinc-400 flex items-center gap-1.5 truncate">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        connectionState === 'live'
                          ? 'bg-emerald-400'
                          : connectionState === 'reconnecting'
                            ? 'bg-amber-400'
                            : 'bg-zinc-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {connectionState === 'live'
                        ? 'Team online · Instant replies'
                        : loadingSession
                          ? 'Connecting to support...'
                          : 'Ready to help · No account needed'}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowContactForm((prev) => !prev)}
                  title="Add your name or email (optional)"
                  aria-label="Add your name or email"
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                    showContactForm
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <UserIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Minimize live support chat"
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close live support chat"
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Optional Guest Name / Email Strip */}
            {showContactForm && !user && (
              <div className="px-4 py-3 bg-[#0E1220] border-b border-white/10 flex flex-col gap-2 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-white">
                    Optional contact details
                  </span>
                  <span className="text-[11px] text-zinc-400">No signup required</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Your name"
                    maxLength={80}
                    className="w-full px-3 py-2 rounded-lg bg-[#05070D] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                  />
                  <input
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="Email (optional)"
                    maxLength={160}
                    className="w-full px-3 py-2 rounded-lg bg-[#05070D] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 min-h-[250px] max-h-[380px] overflow-y-auto px-4 py-4 flex flex-col gap-3">
              {loadingSession && !thread ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 text-zinc-400 py-8">
                  <span
                    className="material-symbols-outlined text-title-lg text-cyan-400 animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                  <span className="text-xs">Connecting you with our support team...</span>
                </div>
              ) : (
                <>
                  {(thread?.messages || []).map((msg) => {
                    const isVisitor = msg.sender === 'visitor';
                    const isSystem = msg.sender === 'system';

                    if (isSystem) {
                      return (
                        <div
                          key={msg.id}
                          className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 text-xs text-zinc-300 leading-relaxed"
                        >
                          {msg.text}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col gap-1 max-w-[85%] ${
                          isVisitor ? 'self-end items-end' : 'self-start items-start'
                        }`}
                      >
                        <div
                          className={`px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                            isVisitor
                              ? 'bg-cyan-500 text-[#05050A] font-medium rounded-br-sm'
                              : 'bg-[#151A2B] border border-white/10 text-white rounded-bl-sm'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 px-1 tabular-nums">
                          <span>{isVisitor ? 'You' : msg.senderName || 'Support Team'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatChatClock(msg.createdAt)}</span>
                          {isVisitor && (
                            <CheckCheck className="w-3 h-3 text-cyan-400/80" aria-hidden="true" />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Quick Starter Questions */}
                  {!hasVisitorMessages && !loadingSession && (
                    <div className="pt-1 flex flex-col gap-2">
                      <span className="text-[11px] font-medium text-zinc-400">
                        Quick questions
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {STARTER_PROMPTS.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void handleSendMessage(prompt)}
                            className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 hover:border-cyan-400/40 hover:bg-cyan-500/10 text-xs text-zinc-200 transition-colors text-left"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {thread?.status === 'resolved' && (
                    <div className="mt-1 rounded-xl bg-emerald-500/10 border border-emerald-400/25 px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200">
                      <span>This conversation was marked resolved.</span>
                      <button
                        type="button"
                        onClick={() => void handleStartNewChat()}
                        className="font-semibold underline hover:text-white whitespace-nowrap"
                      >
                        New chat
                      </button>
                    </div>
                  )}
                </>
              )}
              <div ref={messagesEndRef} />
            </div>

            {errorText && (
              <div
                role="alert"
                className="mx-3 mb-2 px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200"
              >
                {errorText}
              </div>
            )}

            {/* Composer */}
            <footer className="p-3 bg-[#080A12] border-t border-white/10 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendMessage();
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder="Ask us anything..."
                  maxLength={2000}
                  className="flex-1 min-h-[42px] max-h-24 resize-none rounded-xl bg-[#0D111E] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="w-[42px] h-[42px] rounded-xl bg-white text-[#05050A] inline-flex items-center justify-center shrink-0 hover:bg-zinc-200 transition-colors disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              {thread && (
                <div className="mt-2 px-0.5 flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Ticket #{thread.shortCode}</span>
                  <span>Replies appear live here</span>
                </div>
              )}
            </footer>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Launcher Button */}
      <motion.button
        type="button"
        onClick={() => (isOpen ? setIsOpen(false) : handleOpen())}
        aria-label={isOpen ? 'Close Live Support' : 'Open Live Support'}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
        className={`fixed right-4 sm:right-6 z-[65] inline-flex items-center gap-2.5 px-4 min-h-[48px] rounded-full bg-white text-[#05050A] shadow-[0_12px_36px_rgba(0,0,0,0.65)] hover:bg-zinc-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          hasBottomTaskbar ? 'bottom-[76px] sm:bottom-[80px]' : 'bottom-5'
        }`}
      >
        <span className="relative inline-flex items-center justify-center">
          {isOpen ? (
            <X className="w-5 h-5" aria-hidden="true" />
          ) : (
            <MessageCircle className="w-5 h-5 text-[#05050A]" aria-hidden="true" />
          )}
          {!isOpen && unreadCount > 0 && (
            <span className="absolute -top-2.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-[18px] text-center tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </span>
        <span className="text-sm font-semibold whitespace-nowrap">
          {isOpen ? 'Close' : 'Live Support'}
        </span>
      </motion.button>
    </>
  );
};
