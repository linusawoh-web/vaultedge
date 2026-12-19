import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Check,
  MessageCircle,
  Search,
  Send,
  Settings2,
  Trash2,
  Volume2,
  VolumeX,
  RotateCcw,
} from 'lucide-react';
import { useSupport } from '../context/SupportContext';
import { useVault } from '../context/VaultContext';
import { formatChatClock, formatRelativeSupportTime } from '../utils/supportTypes';

type ThreadFilter = 'all' | 'open' | 'unread' | 'resolved';

export const AdminSupportTab: React.FC = () => {
  const { showToast } = useVault();
  const {
    threads,
    totalUnread,
    telegram,
    streamConnected,
    activeThreadId,
    setActiveThreadId,
    soundEnabled,
    setSoundEnabled,
    alarmRinging,
    silenceAlarm,
    testLoudAlarm,
    notifPermission,
    enableBrowserAlerts,
    replyToThread,
    markThreadRead,
    setThreadStatus,
    deleteThread,
    testTelegramAlert,
  } = useSupport();

  const [filter, setFilter] = useState<ThreadFilter>('all');
  const [search, setSearch] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [showSetup, setShowSetup] = useState(!telegram.configured);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const webhookUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/api/support/telegram/webhook';
    return `${window.location.origin}/api/support/telegram/webhook`;
  }, []);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === 'open' && t.status !== 'open') return false;
      if (filter === 'resolved' && t.status !== 'resolved') return false;
      if (filter === 'unread' && t.unreadForAdmin <= 0) return false;
      if (!q) return true;
      return (
        t.visitorName.toLowerCase().includes(q) ||
        t.visitorEmail.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.shortCode.toLowerCase().includes(q) ||
        t.page.toLowerCase().includes(q) ||
        t.lastMessagePreview.toLowerCase().includes(q)
      );
    });
  }, [threads, filter, search]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

  // Auto-mark thread read when selected
  useEffect(() => {
    if (activeThread && activeThread.unreadForAdmin > 0) {
      void markThreadRead(activeThread.id);
    }
  }, [activeThread?.id, activeThread?.unreadForAdmin, markThreadRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.id, activeThread?.messages.length]);

  const handleSendReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeThread || !replyDraft.trim() || sendingReply) return;
    const text = replyDraft.trim();
    setSendingReply(true);
    setReplyDraft('');
    const res = await replyToThread(activeThread.id, text);
    setSendingReply(false);
    if (!res.ok) {
      setReplyDraft(text);
      showToast('Reply failed', res.error || 'Could not deliver message.', 'red');
    }
  };

  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    const res = await testTelegramAlert();
    setTestingTelegram(false);
    if (res.ok) {
      showToast('Telegram alert sent', 'Check your Telegram phone app for the test notification.', 'emerald');
    } else {
      showToast('Telegram not ready', res.error || 'Check TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.', 'amber');
    }
  };

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      showToast('Copy failed', 'Select and copy the webhook URL manually.', 'amber');
    }
  };

  return (
    <section className="flex flex-col gap-5">
      {/* Top Toolbar */}
      <div className="bg-operator-surface border border-operator-border rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-semibold text-operator-on-surface">Live Support Inbox</h2>
            <span
              className={`text-xs font-medium ${
                streamConnected ? 'text-emerald' : 'text-amber-ink'
              }`}
            >
              {streamConnected ? 'Live stream connected' : 'Reconnecting...'}
            </span>
            {totalUnread > 0 && (
              <span className="text-xs font-medium text-amber-ink tabular-nums">
                · {totalUnread} unread
              </span>
            )}
          </div>
          <p className="text-xs text-operator-on-surface-muted">
            Instant alerts when guests or members open Live Support, with country detection and two-way Telegram replies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {alarmRinging && (
            <button
              type="button"
              onClick={silenceAlarm}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-alert-red text-white text-xs font-semibold animate-pulse hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <VolumeX className="w-4 h-4" aria-hidden="true" />
              <span>Silence Alarm</span>
            </button>
          )}

          <button
            type="button"
            onClick={testLoudAlarm}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-container border border-amber/40 text-xs font-medium text-on-amber-container hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            <span>Test Loud Alarm</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-operator-canvas border border-operator-border text-xs font-medium text-operator-on-surface hover:border-emerald/50 transition-colors whitespace-nowrap"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-operator-on-surface-muted" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={() => void enableBrowserAlerts()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-operator-canvas border border-operator-border text-xs font-medium text-operator-on-surface hover:border-emerald/50 transition-colors whitespace-nowrap"
          >
            {notifPermission === 'granted' ? (
              <Bell className="w-4 h-4 text-emerald" aria-hidden="true" />
            ) : (
              <BellOff className="w-4 h-4 text-amber-ink" aria-hidden="true" />
            )}
            <span>
              {notifPermission === 'granted'
                ? 'Phone Alerts On'
                : notifPermission === 'unsupported'
                  ? 'Alerts Unsupported'
                  : 'Enable Phone Alerts'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowSetup((prev) => !prev)}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              showSetup || !telegram.configured
                ? 'bg-emerald-container border-emerald/40 text-on-emerald-container'
                : 'bg-operator-canvas border-operator-border text-operator-on-surface hover:border-emerald/50'
            }`}
          >
            <Settings2 className="w-4 h-4" aria-hidden="true" />
            <span>
              Telegram {telegram.configured ? 'Connected' : 'Setup'}
            </span>
          </button>
        </div>
      </div>

      {/* Collapsible Telegram & Phone Setup Guide */}
      {showSetup && (
        <div className="bg-operator-surface border border-operator-border rounded-xl p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-operator-border">
            <div>
              <h3 className="text-sm font-semibold text-operator-on-surface">
                Telegram Phone Notifications &amp; Two-Way Replies
              </h3>
              <p className="text-xs text-operator-on-surface-muted mt-1">
                {telegram.configured ? (
                  <>
                    Connected {telegram.botUsername ? `to @${telegram.botUsername}` : ''} · Mode:{' '}
                    <span className="text-emerald font-medium">
                      {telegram.mode === 'polling'
                        ? 'Instant Polling (active)'
                        : telegram.mode === 'webhook'
                          ? 'Webhook (active)'
                          : telegram.mode}
                    </span>
                  </>
                ) : (
                  'Receive visitor alerts directly on your phone and swipe-reply from Telegram anytime.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleTestTelegram()}
              disabled={testingTelegram}
              className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald text-[#05050A] text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{testingTelegram ? 'Sending test...' : 'Send Test Telegram Alert'}</span>
            </button>
          </div>

          {telegram.lastError && (
            <div className="rounded-lg bg-alert-red-container border border-alert-red/40 px-3.5 py-2.5 text-xs text-on-alert-red-container">
              {telegram.lastError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-operator-canvas border border-operator-border rounded-lg p-3.5 flex flex-col gap-1.5">
              <span className="font-semibold text-operator-on-surface">1. Create a Telegram Bot</span>
              <p className="text-operator-on-surface-muted leading-relaxed">
                Message <span className="text-operator-on-surface font-mono">@BotFather</span> on Telegram, send{' '}
                <span className="font-mono text-operator-on-surface">/newbot</span>, and copy the bot token.
              </p>
            </div>
            <div className="bg-operator-canvas border border-operator-border rounded-lg p-3.5 flex flex-col gap-1.5">
              <span className="font-semibold text-operator-on-surface">2. Get Your Chat ID</span>
              <p className="text-operator-on-surface-muted leading-relaxed">
                Start a chat with your new bot, then message{' '}
                <span className="text-operator-on-surface font-mono">@userinfobot</span> to copy your numeric Chat ID.
              </p>
            </div>
            <div className="bg-operator-canvas border border-operator-border rounded-lg p-3.5 flex flex-col gap-1.5">
              <span className="font-semibold text-operator-on-surface">3. Add Server Secrets</span>
              <p className="text-operator-on-surface-muted leading-relaxed">
                Open <span className="text-operator-on-surface">Settings → Secrets</span> and add{' '}
                <span className="font-mono text-emerald">TELEGRAM_BOT_TOKEN</span> and{' '}
                <span className="font-mono text-emerald">TELEGRAM_CHAT_ID</span>.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-operator-border text-xs">
            <div className="min-w-0">
              <span className="text-operator-on-surface-muted mr-2">Optional webhook endpoint:</span>
              <span className="font-mono text-operator-on-surface break-all">{webhookUrl}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyWebhook()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-operator-canvas border border-operator-border text-xs font-medium text-operator-on-surface hover:border-emerald/50 whitespace-nowrap shrink-0"
            >
              {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedWebhook ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
        {/* Left: Visitor Queue */}
        <div
          className={`lg:col-span-4 bg-operator-surface border border-operator-border rounded-xl flex flex-col overflow-hidden ${
            activeThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-operator-border flex flex-col gap-3 shrink-0">
            <div className="relative">
              <Search
                className="w-4 h-4 text-operator-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search visitor, country, ticket..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-operator-canvas border border-operator-border text-xs text-operator-on-surface placeholder:text-operator-on-surface-muted focus:outline-none focus:border-emerald"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 bg-operator-canvas rounded-lg border border-operator-border">
              {(['all', 'unread', 'open', 'resolved'] as ThreadFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    filter === f
                      ? 'bg-operator-surface text-operator-on-surface'
                      : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-operator-border max-h-[560px]">
            {filteredThreads.length === 0 ? (
              <div className="p-8 text-center flex flex-col items-center gap-2 text-operator-on-surface-muted">
                <MessageCircle className="w-8 h-8 opacity-40" aria-hidden="true" />
                <p className="text-sm font-medium text-operator-on-surface">
                  No conversations yet
                </p>
                <p className="text-xs max-w-xs leading-relaxed">
                  Whenever a visitor or member clicks Live Support anywhere on your site, they appear here immediately with their country.
                </p>
              </div>
            ) : (
              filteredThreads.map((t) => {
                const selected = activeThread?.id === t.id;
                const loc = t.city ? `${t.city}, ${t.country}` : t.country;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className={`w-full text-left px-4 py-3.5 flex flex-col gap-1.5 transition-colors ${
                      selected
                        ? 'bg-operator-surface-subtle'
                        : 'hover:bg-operator-canvas/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base leading-none shrink-0" aria-hidden="true">
                          {t.flag}
                        </span>
                        <span className="text-sm font-semibold text-operator-on-surface truncate">
                          {t.visitorName}
                        </span>
                        {t.visitorOnline && (
                          <span
                            className="w-2 h-2 rounded-full bg-emerald shrink-0"
                            title="Visitor is online right now"
                          />
                        )}
                      </div>
                      <span className="text-[11px] text-operator-on-surface-muted tabular-nums whitespace-nowrap shrink-0">
                        {formatRelativeSupportTime(t.lastMessageAt)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-operator-on-surface-muted">
                      <span className="truncate">
                        {loc} · {t.isGuest ? 'Guest' : 'Account'} · {t.page}
                      </span>
                      {t.unreadForAdmin > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-amber text-[#05050A] font-mono text-[10px] font-bold leading-[18px] text-center tabular-nums shrink-0">
                          {t.unreadForAdmin}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-operator-on-surface-muted truncate">
                        {t.lastMessagePreview || 'Opened Live Support'}
                      </p>
                      {t.status === 'resolved' && (
                        <span className="text-[11px] text-emerald shrink-0">Resolved</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Conversation */}
        <div
          className={`lg:col-span-8 bg-operator-surface border border-operator-border rounded-xl flex flex-col overflow-hidden ${
            activeThread ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center gap-2 text-operator-on-surface-muted">
              <MessageCircle className="w-10 h-10 opacity-35" aria-hidden="true" />
              <h3 className="text-base font-semibold text-operator-on-surface">
                Select a visitor conversation
              </h3>
              <p className="text-xs max-w-sm leading-relaxed">
                Replies sent from here appear live in the visitor&apos;s chat window and mirror to Telegram. Replies sent from Telegram also appear right here.
              </p>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <header className="px-4 py-3.5 border-b border-operator-border bg-operator-canvas/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(null)}
                    className="lg:hidden w-9 h-9 rounded-lg border border-operator-border inline-flex items-center justify-center text-operator-on-surface"
                    aria-label="Back to visitor list"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base" aria-hidden="true">{activeThread.flag}</span>
                      <span className="text-sm font-semibold text-operator-on-surface truncate">
                        {activeThread.visitorName}
                      </span>
                      <span className="font-mono text-xs text-operator-on-surface-muted">
                        #{activeThread.shortCode}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          activeThread.visitorOnline ? 'text-emerald' : 'text-operator-on-surface-muted'
                        }`}
                      >
                        · {activeThread.visitorOnline ? 'Online now' : 'Offline'}
                      </span>
                    </div>
                    <p className="text-xs text-operator-on-surface-muted truncate mt-0.5">
                      {activeThread.city ? `${activeThread.city}, ` : ''}
                      {activeThread.country} ·{' '}
                      {activeThread.isGuest
                        ? 'Guest visitor (no account)'
                        : activeThread.visitorEmail || 'Signed-in user'}{' '}
                      · {activeThread.page}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void setThreadStatus(
                        activeThread.id,
                        activeThread.status === 'resolved' ? 'open' : 'resolved'
                      )
                    }
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-operator-canvas border border-operator-border text-xs font-medium text-operator-on-surface hover:border-emerald/50 whitespace-nowrap"
                  >
                    {activeThread.status === 'resolved' ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reopen</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald" aria-hidden="true" />
                        <span>Resolve</span>
                      </>
                    )}
                  </button>

                  {confirmDeleteId === activeThread.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        void deleteThread(activeThread.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-alert-red text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeThread.id)}
                      aria-label="Delete conversation"
                      className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-lg bg-operator-canvas border border-operator-border text-operator-on-surface-muted hover:text-alert-red hover:border-alert-red/50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </header>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3 max-h-[430px] min-h-[280px]">
                {activeThread.messages.map((msg) => {
                  const isAdminMsg = msg.sender === 'admin';
                  const isSystem = msg.sender === 'system';

                  if (isSystem) {
                    return (
                      <div
                        key={msg.id}
                        className="self-center max-w-md text-center px-3.5 py-2 rounded-lg bg-operator-canvas border border-operator-border text-xs text-operator-on-surface-muted"
                      >
                        {msg.text}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col gap-1 max-w-[82%] ${
                        isAdminMsg ? 'self-end items-end' : 'self-start items-start'
                      }`}
                    >
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                          isAdminMsg
                            ? 'bg-emerald text-[#05050A] font-medium rounded-br-sm'
                            : 'bg-operator-canvas border border-operator-border text-operator-on-surface rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-operator-on-surface-muted px-1 tabular-nums">
                        <span>
                          {isAdminMsg
                            ? msg.channel === 'telegram'
                              ? `${msg.senderName} · via Telegram`
                              : 'You · via Website'
                            : msg.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatChatClock(msg.createdAt)}</span>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Admin Reply Composer */}
              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="p-3.5 border-t border-operator-border bg-operator-canvas/40 flex items-end gap-2 shrink-0"
              >
                <textarea
                  rows={1}
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendReply();
                    }
                  }}
                  placeholder={`Reply to ${activeThread.visitorName}...`}
                  maxLength={2000}
                  className="flex-1 min-h-[44px] max-h-28 resize-none rounded-xl bg-operator-surface border border-operator-border px-3.5 py-2.5 text-sm text-operator-on-surface placeholder:text-operator-on-surface-muted focus:outline-none focus:border-emerald"
                />
                <button
                  type="submit"
                  disabled={!replyDraft.trim() || sendingReply}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-emerald text-[#05050A] text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{sendingReply ? 'Sending...' : 'Reply'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
