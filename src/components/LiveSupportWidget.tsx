import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { MessageCircle, Send, X, Minimize2, User as UserIcon, CheckCheck } from 'lucide-react';
import { db } from '../firebase';
import { useVault } from '../context/VaultContext';
import { playSupportChime } from '../utils/supportAudio';
import {
  detectVisitorCountryClient,
  generateSupportCapabilityId,
  generateSupportMessageId,
  generateTicketShortCode,
  safeJsonFetch,
} from '../utils/supportGeo';
import {
  formatChatClock,
  SCREEN_LABELS,
  SupportMessage,
  SupportThread,
} from '../utils/supportTypes';

const STORAGE_KEY = 'wtlb_support_thread_id_v2';

const STARTER_PROMPTS = [
  'How do I back up my wallet?',
  'I need help with a deposit',
  'How do I get my QFS Card?',
  'Question about my withdrawal',
];

function readStoredThreadId(): string | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val && /^sup-[a-f0-9]{16,40}$/.test(val)) return val;
    return null;
  } catch {
    return null;
  }
}

function saveStoredThreadId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

function clearStoredThreadId(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function docDataToThread(id: string, data: Record<string, unknown>, messages: SupportMessage[]): SupportThread {
  const nowIso = new Date().toISOString();
  return {
    id,
    shortCode: String(data.shortCode || '0000'),
    visitorName: String(data.visitorName || 'Guest'),
    visitorEmail: String(data.visitorEmail || ''),
    userId: String(data.userId || ''),
    isGuest: data.isGuest !== false,
    country: String(data.country || 'Unknown Location'),
    countryCode: String(data.countryCode || ''),
    city: String(data.city || ''),
    flag: String(data.flag || '🌍'),
    page: String(data.page || 'Website'),
    status: data.status === 'resolved' ? 'resolved' : 'open',
    createdAt: String(data.createdAtIso || nowIso),
    updatedAt: String(data.updatedAtIso || nowIso),
    lastMessageAt: String(data.lastMessageAtIso || data.updatedAtIso || nowIso),
    lastMessagePreview: String(data.lastMessagePreview || ''),
    unreadForAdmin: Number(data.unreadForAdmin || 0),
    unreadForVisitor: Number(data.unreadForVisitor || 0),
    visitorOnline: true,
    messages,
  };
}

export const LiveSupportWidget: React.FC = () => {
  const { screen, user } = useVault();
  const shouldReduceMotion = !!useReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(() => readStoredThreadId());
  const [threadData, setThreadData] = useState<Record<string, unknown> | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loadingSession, setLoadingSession] = useState(false);
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  const [showContactForm, setShowContactForm] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const isOpenRef = useRef(isOpen);
  const sessionInitInFlightRef = useRef(false);
  const seenAdminMsgIdsRef = useRef<Set<string>>(new Set());
  const initialMsgLoadRef = useRef(true);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  const hiddenOnScreen = screen === 'admin-secops';
  const hasBottomTaskbar = Boolean(user) && screen !== 'landing' && screen !== 'auth' && screen !== 'admin-secops';
  const currentPageLabel = SCREEN_LABELS[screen] || 'Website';

  const thread = threadId && threadData ? docDataToThread(threadId, threadData, messages) : null;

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
  }, [isOpen, messages.length, scrollToBottom]);

  // Real-time Firestore listener for the visitor's own thread + messages
  useEffect(() => {
    if (!threadId || hiddenOnScreen) return;

    initialMsgLoadRef.current = true;
    setConnectionState('connecting');

    const threadRef = doc(db, 'supportThreads', threadId);
    const unsubThread = onSnapshot(
      threadRef,
      (snap) => {
        if (!snap.exists()) {
          clearStoredThreadId();
          setThreadId(null);
          setThreadData(null);
          setMessages([]);
          setConnectionState('idle');
          return;
        }
        const data = snap.data() as Record<string, unknown>;
        setThreadData(data);
        setConnectionState('live');
        const unread = Number(data.unreadForVisitor || 0);
        if (!isOpenRef.current) {
          setUnreadCount(unread);
        } else if (unread > 0) {
          const nowIso = new Date().toISOString();
          void updateDoc(threadRef, {
            unreadForVisitor: 0,
            updatedAtIso: nowIso,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      },
      () => {
        setConnectionState('error');
      }
    );

    const msgsQuery = query(
      collection(db, 'supportThreads', threadId, 'messages'),
      where('threadId', '==', threadId),
      limit(120)
    );
    const unsubMsgs = onSnapshot(
      msgsQuery,
      (snap) => {
        const next: SupportMessage[] = snap.docs
          .map((d): SupportMessage => {
            const md = d.data() as Record<string, unknown>;
            const sender: SupportMessage['sender'] =
              md.sender === 'admin' || md.sender === 'system' ? md.sender : 'visitor';
            const channel: SupportMessage['channel'] =
              md.channel === 'telegram' ? 'telegram' : 'web';
            return {
              id: String(md.id || d.id),
              threadId,
              sender,
              channel,
              senderName: String(md.senderName || 'Support Team'),
              text: String(md.text || ''),
              createdAt: String(md.createdAtIso || new Date().toISOString()),
            };
          })
          .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

        // Chime when a brand-new admin reply arrives after initial load
        if (initialMsgLoadRef.current) {
          next.forEach((m) => {
            if (m.sender === 'admin') seenAdminMsgIdsRef.current.add(m.id);
          });
          initialMsgLoadRef.current = false;
        } else {
          let hasNewAdminReply = false;
          for (const m of next) {
            if (m.sender === 'admin' && !seenAdminMsgIdsRef.current.has(m.id)) {
              seenAdminMsgIdsRef.current.add(m.id);
              hasNewAdminReply = true;
            }
          }
          if (hasNewAdminReply) {
            playSupportChime('visitor');
            if (!isOpenRef.current) {
              setUnreadCount((prev) => prev + 1);
            }
          }
        }

        setMessages(next);
        setConnectionState('live');
      },
      () => {
        // Keep thread state readable even if transient listener issue occurs
      }
    );

    return () => {
      unsubThread();
      unsubMsgs();
    };
  }, [threadId, hiddenOnScreen]);

  const ensureSession = useCallback(async (): Promise<string | null> => {
    if (threadId) {
      try {
        const existingSnap = await getDoc(doc(db, 'supportThreads', threadId));
        if (existingSnap.exists()) {
          const nowIso = new Date().toISOString();
          const data = existingSnap.data() as Record<string, unknown>;
          const patch: Record<string, unknown> = {
            page: currentPageLabel.slice(0, 100),
            unreadForVisitor: 0,
            updatedAtIso: nowIso,
            updatedAt: serverTimestamp(),
          };
          if (user) {
            patch.userId = user.uid.slice(0, 128);
            patch.visitorEmail = (user.email || '').slice(0, 200);
            patch.visitorName = (user.displayName || user.email?.split('@')[0] || data.visitorName || 'User').toString().slice(0, 120);
            patch.isGuest = false;
          } else {
            if (guestName.trim()) patch.visitorName = guestName.trim().slice(0, 120);
            if (guestEmail.trim()) patch.visitorEmail = guestEmail.trim().slice(0, 200);
          }
          await updateDoc(doc(db, 'supportThreads', threadId), patch).catch(() => undefined);
          return threadId;
        }
      } catch {
        // fall through to create a fresh thread
      }
    }

    if (sessionInitInFlightRef.current) return threadId;
    sessionInitInFlightRef.current = true;
    setLoadingSession(true);
    setErrorText('');

    try {
      const geo = await detectVisitorCountryClient();
      const newId = generateSupportCapabilityId();
      const shortCode = generateTicketShortCode();
      const nowIso = new Date().toISOString();
      const isGuest = !user;
      const visitorName = (
        user
          ? user.displayName || user.email?.split('@')[0] || `User #${shortCode}`
          : guestName.trim() || `Guest #${shortCode}`
      ).slice(0, 120);
      const visitorEmail = (user ? user.email || '' : guestEmail.trim()).slice(0, 200);
      const welcomeId = generateSupportMessageId();
      const welcomeText = 'Welcome to Live Support! Ask any question below—our team has been notified and will reply right here.';

      const threadPayload = {
        id: newId,
        shortCode,
        visitorName,
        visitorEmail,
        userId: user ? user.uid.slice(0, 128) : '',
        isGuest,
        country: geo.country || 'Unknown Location',
        countryCode: geo.countryCode || '',
        city: geo.city || '',
        flag: geo.flag || '🌍',
        page: currentPageLabel.slice(0, 100),
        status: 'open' as const,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
        lastMessageAtIso: nowIso,
        lastMessagePreview: `Opened Live Support on ${currentPageLabel}`.slice(0, 200),
        unreadForAdmin: 1,
        unreadForVisitor: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const welcomePayload = {
        id: welcomeId,
        threadId: newId,
        sender: 'system' as const,
        channel: 'web' as const,
        senderName: 'Support Team',
        text: welcomeText,
        createdAtIso: nowIso,
        createdAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'supportThreads', newId), threadPayload);
      batch.set(doc(db, 'supportThreads', newId, 'messages', welcomeId), welcomePayload);
      await batch.commit();

      saveStoredThreadId(newId);
      setThreadId(newId);
      setConnectionState('live');
      setUnreadCount(0);

      // Fire-and-forget best-effort Telegram alert relay (silent if /api/* is unavailable on static hosting)
      void safeJsonFetch('/api/support/telegram/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'open',
          thread: {
            id: newId,
            shortCode,
            visitorName,
            visitorEmail,
            userId: user?.uid || '',
            isGuest,
            country: geo.country,
            countryCode: geo.countryCode,
            city: geo.city,
            flag: geo.flag,
            page: currentPageLabel,
            status: 'open',
            createdAt: nowIso,
            lastMessagePreview: threadPayload.lastMessagePreview,
          },
        }),
      });

      return newId;
    } catch (err) {
      setErrorText(
        err instanceof Error && !err.message.includes('JSON')
          ? err.message
          : 'Unable to connect to Live Support. Please try again.'
      );
      setConnectionState('error');
      return null;
    } finally {
      setLoadingSession(false);
      sessionInitInFlightRef.current = false;
    }
  }, [threadId, currentPageLabel, user, guestName, guestEmail]);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
    setUnreadCount(0);
    setErrorText('');
    void ensureSession();
  }, [ensureSession]);

  const handleSendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? draft).trim().slice(0, 2000);
      if (!text || sending) return;
      setSending(true);
      setErrorText('');
      if (!rawText) setDraft('');

      try {
        const activeId = threadId ?? (await ensureSession());
        if (!activeId) {
          if (!rawText) setDraft(text);
          return;
        }

        const nowIso = new Date().toISOString();
        const msgId = generateSupportMessageId();
        const senderName = (
          user
            ? user.displayName || user.email?.split('@')[0] || 'User'
            : guestName.trim() || String(threadData?.visitorName || 'Guest')
        ).slice(0, 120);

        const batch = writeBatch(db);
        batch.set(doc(db, 'supportThreads', activeId, 'messages', msgId), {
          id: msgId,
          threadId: activeId,
          sender: 'visitor',
          channel: 'web',
          senderName,
          text,
          createdAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
        const threadUpdate: Record<string, unknown> = {
          visitorName: senderName,
          page: currentPageLabel.slice(0, 100),
          status: 'open',
          lastMessageAtIso: nowIso,
          lastMessagePreview: text.slice(0, 200),
          unreadForAdmin: increment(1),
          unreadForVisitor: 0,
          updatedAtIso: nowIso,
          updatedAt: serverTimestamp(),
        };
        if (user?.email) {
          threadUpdate.visitorEmail = user.email.slice(0, 200);
          threadUpdate.userId = user.uid.slice(0, 128);
          threadUpdate.isGuest = false;
        } else if (guestEmail.trim()) {
          threadUpdate.visitorEmail = guestEmail.trim().slice(0, 200);
        }
        batch.update(doc(db, 'supportThreads', activeId), threadUpdate);
        await batch.commit();
        setShowContactForm(false);

        // Silent optional Telegram push alert relay
        void safeJsonFetch('/api/support/telegram/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'message',
            thread: {
              id: activeId,
              shortCode: String(threadData?.shortCode || ''),
              visitorName: senderName,
              visitorEmail: user?.email || guestEmail.trim() || String(threadData?.visitorEmail || ''),
              userId: user?.uid || '',
              isGuest: !user,
              country: String(threadData?.country || 'Unknown Location'),
              countryCode: String(threadData?.countryCode || ''),
              city: String(threadData?.city || ''),
              flag: String(threadData?.flag || '🌍'),
              page: currentPageLabel,
            },
            message: { id: msgId, text, createdAt: nowIso },
          }),
        });
      } catch {
        if (!rawText) setDraft(text);
        setErrorText('Could not send your message right now. Please try again.');
      } finally {
        setSending(false);
      }
    },
    [draft, sending, threadId, threadData, ensureSession, currentPageLabel, user, guestName, guestEmail]
  );

  const handleStartNewChat = async () => {
    clearStoredThreadId();
    setThreadId(null);
    setThreadData(null);
    setMessages([]);
    setDraft('');
    setErrorText('');
    seenAdminMsgIdsRef.current.clear();
    await ensureSession();
  };

  if (hiddenOnScreen) return null;

  const hasVisitorMessages = messages.some((m) => m.sender === 'visitor');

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
                          : connectionState === 'error'
                            ? 'bg-rose-400'
                            : 'bg-zinc-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {connectionState === 'live'
                        ? 'Team online · Instant replies'
                        : loadingSession || connectionState === 'connecting'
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
              {loadingSession && messages.length === 0 ? (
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
                  {messages.map((msg) => {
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
