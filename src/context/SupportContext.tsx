import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useVault } from './VaultContext';
import {
  getBrowserNotificationPermission,
  isSupportAudioUnlocked,
  playSupportChime,
  registerSupportServiceWorker,
  requestBrowserNotificationPermission,
  showSupportBrowserNotification,
  testPhoneNotification as triggerPhoneNotificationTest,
  unlockSupportAudio,
} from '../utils/supportAudio';
import { generateSupportMessageId, safeJsonFetch } from '../utils/supportGeo';
import {
  SupportMessage,
  SupportThread,
  SupportVisitorAlert,
  TelegramStatusInfo,
} from '../utils/supportTypes';

interface SupportContextValue {
  threads: SupportThread[];
  totalUnread: number;
  telegram: TelegramStatusInfo;
  streamConnected: boolean;
  activeThreadId: string | null;
  setActiveThreadId: (id: string | null) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  audioUnlocked: boolean;
  alarmRinging: boolean;
  silenceAlarm: () => void;
  testLoudAlarm: () => void;
  notifPermission: NotificationPermission | 'unsupported';
  swReady: boolean;
  enableBrowserAlerts: () => Promise<NotificationPermission | 'unsupported'>;
  testPhoneNotification: () => Promise<{ ok: boolean; via: 'service-worker' | 'notification' | 'none'; error?: string }>;
  replyToThread: (threadId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
  markThreadRead: (threadId: string) => Promise<void>;
  setThreadStatus: (threadId: string, status: 'open' | 'resolved') => Promise<void>;
  deleteThread: (threadId: string) => Promise<void>;
  testTelegramAlert: () => Promise<{ ok: boolean; error?: string }>;
  testNtfyAlert: () => Promise<{ ok: boolean; error?: string }>;
  pendingOpenSupportTab: boolean;
  consumeOpenSupportTab: () => void;
  openAdminSupportForThread: (threadId?: string) => void;
  latestAlert: SupportVisitorAlert | null;
  dismissLatestAlert: () => void;
}

const DEFAULT_TELEGRAM: TelegramStatusInfo = {
  configured: false,
  hasBotToken: false,
  hasChatId: false,
  botUsername: '',
  mode: 'disabled',
  lastError: '',
  ntfyConfigured: false,
  ntfyLastError: '',
};

const SupportContext = createContext<SupportContextValue | null>(null);
const SOUND_PREF_KEY = 'wtlb_admin_support_sound';

async function getAdminIdToken(): Promise<string | null> {
  const current = auth.currentUser;
  if (!current) return null;
  try {
    return await current.getIdToken();
  } catch {
    return null;
  }
}

function sortThreadsNewest(list: SupportThread[]): SupportThread[] {
  return [...list].sort(
    (a, b) => Date.parse(b.lastMessageAt || b.updatedAt) - Date.parse(a.lastMessageAt || a.updatedAt)
  );
}

export const SupportProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, user, navigate, showToast } = useVault();

  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [activeMessages, setActiveMessages] = useState<SupportMessage[]>([]);
  const [telegram, setTelegram] = useState<TelegramStatusInfo>(DEFAULT_TELEGRAM);
  const [streamConnected, setStreamConnected] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [pendingOpenSupportTab, setPendingOpenSupportTab] = useState(false);
  const [latestAlert, setLatestAlert] = useState<SupportVisitorAlert | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [swReady, setSwReady] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [audioReady, setAudioReady] = useState<boolean>(() => isSupportAudioUnlocked());
  const [alarmSilenced, setAlarmSilenced] = useState<boolean>(false);
  const [lastAlarmVariant, setLastAlarmVariant] = useState<'admin-open' | 'admin-message'>('admin-message');

  const soundEnabledRef = useRef(soundEnabled);
  const activeThreadIdRef = useRef(activeThreadId);
  const prevThreadSnapshotRef = useRef<Map<string, { unread: number; lastIso: string }>>(new Map());
  const initialThreadsLoadRef = useRef(true);
  const baseTitleRef = useRef<string>(typeof document !== 'undefined' ? document.title : 'Webthreeledgerbackup');

  // Unlock loud Web Audio automatically on the admin's very first interaction anywhere on the page
  useEffect(() => {
    if (!isAdmin || !user) return;
    const handleGesture = () => {
      const unlocked = unlockSupportAudio();
      if (unlocked) setAudioReady(true);
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
    };
  }, [isAdmin, user]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
    try {
      localStorage.setItem(SOUND_PREF_KEY, enabled ? 'on' : 'off');
    } catch {
      // ignore
    }
  }, []);

  const openAdminSupportForThread = useCallback(
    (threadId?: string) => {
      if (threadId) setActiveThreadId(threadId);
      setPendingOpenSupportTab(true);
      setLatestAlert(null);
      navigate('admin-secops');
    },
    [navigate]
  );

  const consumeOpenSupportTab = useCallback(() => {
    setPendingOpenSupportTab(false);
  }, []);

  const silenceAlarm = useCallback(() => {
    setAlarmSilenced(true);
    setLatestAlert(null);
  }, []);

  // Register Service Worker & wire background notification click/silence actions for Admin
  useEffect(() => {
    if (!isAdmin || !user) return;
    let active = true;

    void registerSupportServiceWorker().then((reg) => {
      if (active && reg) setSwReady(true);
    });

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; threadId?: string } | null;
      if (!data?.type) return;
      if (data.type === 'SUPPORT_OPEN_THREAD') {
        openAdminSupportForThread(data.threadId || undefined);
      } else if (data.type === 'SUPPORT_SILENCE_ALARM') {
        silenceAlarm();
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    // Handle cold-launch deep links from closed-app notification taps: /?open=support&thread=<id>
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('open') === 'support') {
        const threadParam = params.get('thread') || undefined;
        openAdminSupportForThread(threadParam);
        params.delete('open');
        params.delete('thread');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore URL parsing errors
    }

    return () => {
      active = false;
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [isAdmin, user, openAdminSupportForThread, silenceAlarm]);

  // 1. Primary Real-Time Admin Thread Listener (Firestore — works on dev, shared & published URLs!)
  useEffect(() => {
    if (!isAdmin || !user) {
      setThreads([]);
      setActiveMessages([]);
      setStreamConnected(false);
      initialThreadsLoadRef.current = true;
      prevThreadSnapshotRef.current.clear();
      return;
    }

    const q = query(
      collection(db, 'supportThreads'),
      where('status', 'in', ['open', 'resolved']),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setStreamConnected(true);
        const nowIso = new Date().toISOString();
        const nextList: SupportThread[] = snap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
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
            visitorOnline: Date.now() - Date.parse(String(data.updatedAtIso || nowIso)) < 5 * 60_000,
            messages: [],
          };
        });

        const sorted = sortThreadsNewest(nextList);

        // Fire real-time alerts for newly opened visitors or new incoming messages
        if (initialThreadsLoadRef.current) {
          sorted.forEach((t) => {
            prevThreadSnapshotRef.current.set(t.id, {
              unread: t.unreadForAdmin,
              lastIso: t.lastMessageAt,
            });
          });
          initialThreadsLoadRef.current = false;
        } else {
          for (const t of sorted) {
            const prev = prevThreadSnapshotRef.current.get(t.id);
            const isBrandNew = !prev;
            const hasNewUnread = Boolean(prev && t.unreadForAdmin > prev.unread);
            const hasNewIncomingMessage = Boolean(
              prev &&
              t.lastMessageAt !== prev.lastIso &&
              t.unreadForAdmin > 0
            );
            if (isBrandNew || hasNewUnread || hasNewIncomingMessage) {
              const alertType = isBrandNew ? 'visitor_open' : 'visitor_message';
              const variant = isBrandNew ? 'admin-open' : 'admin-message';
              const summary = isBrandNew
                ? `${t.visitorName} from ${t.city ? `${t.city}, ` : ''}${t.country} opened Live Support on ${t.page}`
                : `${t.visitorName} (${t.country}): ${t.lastMessagePreview}`;

              setLastAlarmVariant(variant);
              setAlarmSilenced(false);
              setLatestAlert({
                type: alertType,
                thread: t,
                summary,
                message: !isBrandNew && t.lastMessagePreview
                  ? {
                      id: `alert-${t.lastMessageAt}`,
                      threadId: t.id,
                      sender: 'visitor',
                      channel: 'web',
                      senderName: t.visitorName,
                      text: t.lastMessagePreview,
                      createdAt: t.lastMessageAt,
                    }
                  : undefined,
              });

              if (soundEnabledRef.current) {
                playSupportChime(variant);
              }

              showSupportBrowserNotification(
                isBrandNew ? `NEW LIVE SUPPORT VISITOR` : `NEW MESSAGE: ${t.visitorName}`,
                summary,
                () => openAdminSupportForThread(t.id),
                { threadId: t.id }
              );
            }
            prevThreadSnapshotRef.current.set(t.id, {
              unread: t.unreadForAdmin,
              lastIso: t.lastMessageAt,
            });
          }
        }

        setThreads(sorted);
      },
      () => {
        setStreamConnected(false);
      }
    );

    return () => unsubscribe();
  }, [isAdmin, user, openAdminSupportForThread]);

  // 2. Real-time Messages Listener for the currently selected thread
  useEffect(() => {
    if (!isAdmin || !user || !activeThreadId) {
      setActiveMessages([]);
      return;
    }

    const q = query(
      collection(db, 'supportThreads', activeThreadId, 'messages'),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: SupportMessage[] = snap.docs
          .map((d): SupportMessage => {
            const md = d.data() as Record<string, unknown>;
            const sender: SupportMessage['sender'] =
              md.sender === 'admin' || md.sender === 'system' ? md.sender : 'visitor';
            const channel: SupportMessage['channel'] =
              md.channel === 'telegram' ? 'telegram' : 'web';
            return {
              id: String(md.id || d.id),
              threadId: activeThreadId,
              sender,
              channel,
              senderName: String(md.senderName || 'Visitor'),
              text: String(md.text || ''),
              createdAt: String(md.createdAtIso || new Date().toISOString()),
            };
          })
          .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
        setActiveMessages(list);
      },
      () => {
        // Keep UI graceful
      }
    );

    return () => unsubscribe();
  }, [isAdmin, user, activeThreadId]);

  // 3. Optional Silent Telegram SSE Bridge (receives Telegram swipe-replies when backend Express server is present)
  useEffect(() => {
    if (!isAdmin || !user) return;
    let cancelled = false;
    let es: EventSource | null = null;

    const connectOptionalTelegramBridge = async () => {
      const idToken = await getAdminIdToken();
      if (!idToken || cancelled) return;

      const ticketRes = await safeJsonFetch<{ ok?: boolean; ticket?: string }>(
        '/api/support/admin/stream-ticket',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );

      // Silently skip when running on static/shared hosting without Express backend
      if (!ticketRes.ok || !ticketRes.data?.ticket || cancelled) return;

      es = new EventSource(`/api/support/stream/admin?ticket=${encodeURIComponent(ticketRes.data.ticket)}`);

      es.addEventListener('init', (evt) => {
        if (cancelled) return;
        try {
          const payload = JSON.parse((evt as MessageEvent).data) as { telegram?: TelegramStatusInfo };
          if (payload.telegram) setTelegram(payload.telegram);
        } catch {
          // ignore
        }
      });

      es.addEventListener('telegram:status', (evt) => {
        if (cancelled) return;
        try {
          const info = JSON.parse((evt as MessageEvent).data) as TelegramStatusInfo;
          setTelegram(info);
        } catch {
          // ignore
        }
      });

      // Mirror incoming Telegram swipe-replies directly into Firestore so visitors see them immediately!
      es.addEventListener('telegram:reply', (evt) => {
        if (cancelled) return;
        try {
          const data = JSON.parse((evt as MessageEvent).data) as {
            message?: SupportMessage;
            thread?: SupportThread;
          };
          if (!data.message || !data.thread) return;
          const tid = data.thread.id;
          const mid = data.message.id || generateSupportMessageId();
          const nowIso = data.message.createdAt || new Date().toISOString();

          const batch = writeBatch(db);
          batch.set(doc(db, 'supportThreads', tid, 'messages', mid), {
            id: mid,
            threadId: tid,
            sender: 'admin',
            channel: 'telegram',
            senderName: (data.message.senderName || 'Support Team').slice(0, 120),
            text: data.message.text.slice(0, 2000),
            createdAtIso: nowIso,
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'supportThreads', tid), {
            lastMessageAtIso: nowIso,
            lastMessagePreview: data.message.text.slice(0, 200),
            unreadForAdmin: 0,
            unreadForVisitor: increment(1),
            status: 'open',
            updatedAtIso: nowIso,
            updatedAt: serverTimestamp(),
          });
          void batch.commit().catch(() => undefined);
        } catch {
          // ignore
        }
      });

      es.onerror = () => {
        es?.close();
        es = null;
      };
    };

    void connectOptionalTelegramBridge();

    return () => {
      cancelled = true;
      es?.close();
    };
  }, [isAdmin, user]);

  // Auto-dismiss latest floating alert after 12 seconds
  useEffect(() => {
    if (!latestAlert) return;
    const t = setTimeout(() => setLatestAlert(null), 12_000);
    return () => clearTimeout(t);
  }, [latestAlert]);

  const enableBrowserAlerts = useCallback(async () => {
    const reg = await registerSupportServiceWorker();
    if (reg) setSwReady(true);
    const result = await requestBrowserNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      playSupportChime('admin');
      showToast('Phone & browser alerts enabled', 'You will be alerted when you switch apps or lock your screen.', 'emerald');
    } else if (result === 'denied') {
      showToast('Notifications blocked', 'Allow notifications in your browser settings to receive live phone alerts.', 'amber');
    }
    return result;
  }, [showToast]);

  const testPhoneNotification = useCallback(async () => {
    const reg = await registerSupportServiceWorker();
    if (reg) setSwReady(true);
    const result = await triggerPhoneNotificationTest();
    setNotifPermission(getBrowserNotificationPermission());
    return result;
  }, []);

  const replyToThread = useCallback(
    async (threadId: string, text: string): Promise<{ ok: boolean; error?: string }> => {
      const clean = text.trim().slice(0, 2000);
      if (!clean) return { ok: false, error: 'Reply cannot be empty.' };
      try {
        const nowIso = new Date().toISOString();
        const msgId = generateSupportMessageId();
        const batch = writeBatch(db);
        batch.set(doc(db, 'supportThreads', threadId, 'messages', msgId), {
          id: msgId,
          threadId,
          sender: 'admin',
          channel: 'web',
          senderName: 'Support Team',
          text: clean,
          createdAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'supportThreads', threadId), {
          lastMessageAtIso: nowIso,
          lastMessagePreview: clean.slice(0, 200),
          unreadForAdmin: 0,
          unreadForVisitor: increment(1),
          status: 'open',
          updatedAtIso: nowIso,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        // Optional silent mirror to Telegram if backend server is running
        const idToken = await getAdminIdToken();
        if (idToken) {
          void safeJsonFetch('/api/support/admin/reply', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({ threadId, text: clean }),
          });
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not deliver reply. Please try again.' };
      }
    },
    []
  );

  const markThreadRead = useCallback(async (threadId: string) => {
    try {
      await updateDoc(doc(db, 'supportThreads', threadId), {
        unreadForAdmin: 0,
        updatedAtIso: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  }, []);

  const setThreadStatus = useCallback(
    async (threadId: string, status: 'open' | 'resolved') => {
      try {
        await updateDoc(doc(db, 'supportThreads', threadId), {
          status,
          updatedAtIso: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        showToast('Update failed', 'Could not update conversation status.', 'red');
      }
    },
    [showToast]
  );

  const deleteThread = useCallback(
    async (threadId: string) => {
      try {
        const msgSnap = await getDocs(query(collection(db, 'supportThreads', threadId, 'messages'), limit(150)));
        const batch = writeBatch(db);
        msgSnap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit().catch(() => undefined);
        await deleteDoc(doc(db, 'supportThreads', threadId));
        if (activeThreadIdRef.current === threadId) setActiveThreadId(null);
      } catch {
        showToast('Delete failed', 'Could not remove conversation.', 'red');
      }
    },
    [showToast]
  );

  const testTelegramAlert = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const idToken = await getAdminIdToken();
    if (!idToken) return { ok: false, error: 'Admin session required.' };
    const res = await safeJsonFetch<{
      ok?: boolean;
      telegram?: TelegramStatusInfo;
      error?: string;
    }>('/api/support/admin/telegram/test', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (res.data?.telegram) setTelegram(res.data.telegram);
    if (!res.data) {
      return {
        ok: false,
        error: 'Telegram relay is only available when running on the full-stack server URL. In-app & browser Live Support are working live right now!',
      };
    }
    if (!res.ok || !res.data.ok) {
      return { ok: false, error: res.data.error || 'Telegram test failed.' };
    }
    return { ok: true };
  }, []);

  const testNtfyAlert = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const idToken = await getAdminIdToken();
    if (!idToken) return { ok: false, error: 'Admin session required.' };
    const res = await safeJsonFetch<{
      ok?: boolean;
      telegram?: TelegramStatusInfo;
      error?: string;
    }>('/api/support/admin/ntfy/test', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (res.data?.telegram) setTelegram(res.data.telegram);
    if (!res.data) {
      return {
        ok: false,
        error: 'ntfy push relay requires the full-stack server URL. In-app & background browser alerts are still active.',
      };
    }
    if (!res.ok || !res.data.ok) {
      return { ok: false, error: res.data.error || 'ntfy test alert failed.' };
    }
    return { ok: true };
  }, []);

  const mergedThreads = useMemo(() => {
    if (!activeThreadId) return threads;
    return threads.map((t) => (t.id === activeThreadId ? { ...t, messages: activeMessages } : t));
  }, [threads, activeThreadId, activeMessages]);

  const totalUnread = useMemo(
    () => threads.reduce((acc, t) => acc + (t.unreadForAdmin || 0), 0),
    [threads]
  );

  const alarmRinging = isAdmin && soundEnabled && totalUnread > 0 && !alarmSilenced;

  // Persistent loud repeating alarm every 4.5s until admin reads, replies, silences, or mutes!
  useEffect(() => {
    if (!alarmRinging) return;
    const repeatTimer = setInterval(() => {
      playSupportChime(lastAlarmVariant);
    }, 4500);
    return () => clearInterval(repeatTimer);
  }, [alarmRinging, lastAlarmVariant]);

  // Flash browser tab title while unread Live Support messages are waiting
  useEffect(() => {
    if (!isAdmin || totalUnread <= 0) {
      if (typeof document !== 'undefined' && baseTitleRef.current) {
        document.title = baseTitleRef.current;
      }
      return;
    }
    let flip = false;
    const titleTimer = setInterval(() => {
      flip = !flip;
      document.title = flip
        ? `(${totalUnread}) NEW SUPPORT ALERT!`
        : baseTitleRef.current;
    }, 1100);
    return () => {
      clearInterval(titleTimer);
      document.title = baseTitleRef.current;
    };
  }, [isAdmin, totalUnread]);

  const testLoudAlarm = useCallback(() => {
    const unlocked = unlockSupportAudio();
    if (unlocked) setAudioReady(true);
    playSupportChime('admin-open');
    showToast(
      'Loud alarm tested',
      'Visitors clicking Live Support or messaging will trigger this repeating alarm.',
      'emerald'
    );
  }, [showToast]);

  const value = useMemo<SupportContextValue>(
    () => ({
      threads: mergedThreads,
      totalUnread,
      telegram,
      streamConnected,
      activeThreadId,
      setActiveThreadId,
      soundEnabled,
      setSoundEnabled,
      audioUnlocked: audioReady,
      alarmRinging,
      silenceAlarm,
      testLoudAlarm,
      notifPermission,
      swReady,
      enableBrowserAlerts,
      testPhoneNotification,
      replyToThread,
      markThreadRead,
      setThreadStatus,
      deleteThread,
      testTelegramAlert,
      testNtfyAlert,
      pendingOpenSupportTab,
      consumeOpenSupportTab,
      openAdminSupportForThread,
      latestAlert,
      dismissLatestAlert: silenceAlarm,
    }),
    [
      mergedThreads,
      totalUnread,
      telegram,
      streamConnected,
      activeThreadId,
      soundEnabled,
      setSoundEnabled,
      audioReady,
      alarmRinging,
      silenceAlarm,
      testLoudAlarm,
      notifPermission,
      swReady,
      enableBrowserAlerts,
      testPhoneNotification,
      replyToThread,
      markThreadRead,
      setThreadStatus,
      deleteThread,
      testTelegramAlert,
      testNtfyAlert,
      pendingOpenSupportTab,
      consumeOpenSupportTab,
      openAdminSupportForThread,
      latestAlert,
    ]
  );

  return <SupportContext.Provider value={value}>{children}</SupportContext.Provider>;
};

export function useSupport(): SupportContextValue {
  const ctx = useContext(SupportContext);
  if (!ctx) {
    throw new Error('useSupport must be used inside SupportProvider');
  }
  return ctx;
}
