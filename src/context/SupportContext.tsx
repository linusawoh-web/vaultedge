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
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useVault } from './VaultContext';
import {
  getBrowserNotificationPermission,
  playSupportChime,
  requestBrowserNotificationPermission,
  showSupportBrowserNotification,
} from '../utils/supportAudio';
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
  notifPermission: NotificationPermission | 'unsupported';
  enableBrowserAlerts: () => Promise<NotificationPermission | 'unsupported'>;
  replyToThread: (threadId: string, text: string) => Promise<{ ok: boolean; error?: string }>;
  markThreadRead: (threadId: string) => Promise<void>;
  setThreadStatus: (threadId: string, status: 'open' | 'resolved') => Promise<void>;
  deleteThread: (threadId: string) => Promise<void>;
  testTelegramAlert: () => Promise<{ ok: boolean; error?: string }>;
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

function sanitizeIdForFirestore(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || 'id';
}

export const SupportProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, user, navigate, showToast } = useVault();

  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [telegram, setTelegram] = useState<TelegramStatusInfo>(DEFAULT_TELEGRAM);
  const [streamConnected, setStreamConnected] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [pendingOpenSupportTab, setPendingOpenSupportTab] = useState(false);
  const [latestAlert, setLatestAlert] = useState<SupportVisitorAlert | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });

  const soundEnabledRef = useRef(soundEnabled);
  const activeThreadIdRef = useRef(activeThreadId);
  const hydratedOnceRef = useRef(false);
  const persistedThreadIdsRef = useRef<Set<string>>(new Set());
  const persistedMsgIdsRef = useRef<Set<string>>(new Set());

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

  const persistThreadSnapshot = useCallback(async (thread: SupportThread, newMsg?: SupportMessage) => {
    if (!isAdmin || !user) return;
    const tid = sanitizeIdForFirestore(thread.id);
    try {
      const ref = doc(db, 'supportThreads', tid);
      const isNew = !persistedThreadIdsRef.current.has(tid);
      await setDoc(
        ref,
        {
          id: tid,
          shortCode: thread.shortCode.slice(0, 12) || '0000',
          visitorName: (thread.visitorName || 'Guest').slice(0, 120),
          visitorEmail: (thread.visitorEmail || '').slice(0, 200),
          userId: (thread.userId || '').slice(0, 128),
          isGuest: Boolean(thread.isGuest),
          country: (thread.country || 'Unknown').slice(0, 80),
          countryCode: (thread.countryCode || '').slice(0, 8),
          city: (thread.city || '').slice(0, 80),
          flag: (thread.flag || '🌍').slice(0, 16),
          page: (thread.page || 'Website').slice(0, 100),
          status: thread.status === 'resolved' ? 'resolved' : 'open',
          createdAtIso: (thread.createdAt || new Date().toISOString()).slice(0, 48),
          updatedAtIso: (thread.updatedAt || new Date().toISOString()).slice(0, 48),
          lastMessageAtIso: (thread.lastMessageAt || thread.updatedAt || new Date().toISOString()).slice(0, 48),
          lastMessagePreview: (thread.lastMessagePreview || '').slice(0, 200),
          ...(isNew ? { createdAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      persistedThreadIdsRef.current.add(tid);

      const candidates = newMsg ? [newMsg] : thread.messages.slice(-15);
      for (const m of candidates) {
        const mid = sanitizeIdForFirestore(m.id);
        const key = `${tid}/${mid}`;
        if (persistedMsgIdsRef.current.has(key) || !m.text.trim()) continue;
        await setDoc(doc(db, 'supportThreads', tid, 'messages', mid), {
          id: mid,
          threadId: tid,
          sender: m.sender === 'admin' || m.sender === 'system' ? m.sender : 'visitor',
          channel: m.channel === 'telegram' ? 'telegram' : 'web',
          senderName: (m.senderName || 'Visitor').slice(0, 120),
          text: m.text.slice(0, 2000),
          createdAtIso: (m.createdAt || new Date().toISOString()).slice(0, 48),
          createdAt: serverTimestamp(),
        });
        persistedMsgIdsRef.current.add(key);
      }
    } catch {
      // Non-fatal archive sync; live chat continues uninterrupted
    }
  }, [isAdmin, user]);

  const hydrateFromFirestore = useCallback(async (idToken: string) => {
    if (hydratedOnceRef.current || !isAdmin || !user) return;
    hydratedOnceRef.current = true;
    try {
      const snap = await getDocs(
        query(collection(db, 'supportThreads'), orderBy('updatedAt', 'desc'), limit(40))
      );
      if (snap.empty) return;

      const restored: SupportThread[] = [];
      for (const docSnap of snap.docs) {
        const d = docSnap.data() as Record<string, unknown>;
        const tid = docSnap.id;
        persistedThreadIdsRef.current.add(tid);
        const msgSnap = await getDocs(
          query(collection(db, 'supportThreads', tid, 'messages'), orderBy('createdAt', 'asc'), limit(60))
        );
        const messages: SupportMessage[] = msgSnap.docs.map((ms) => {
          const md = ms.data() as Record<string, unknown>;
          persistedMsgIdsRef.current.add(`${tid}/${ms.id}`);
          return {
            id: String(md.id || ms.id),
            threadId: tid,
            sender: md.sender === 'admin' || md.sender === 'system' ? md.sender : 'visitor',
            channel: md.channel === 'telegram' ? 'telegram' : 'web',
            senderName: String(md.senderName || 'Visitor'),
            text: String(md.text || ''),
            createdAt: String(md.createdAtIso || new Date().toISOString()),
          };
        });
        restored.push({
          id: tid,
          shortCode: String(d.shortCode || '0000'),
          visitorName: String(d.visitorName || 'Guest'),
          visitorEmail: String(d.visitorEmail || ''),
          userId: String(d.userId || ''),
          isGuest: d.isGuest !== false,
          country: String(d.country || 'Unknown Location'),
          countryCode: String(d.countryCode || ''),
          city: String(d.city || ''),
          flag: String(d.flag || '🌍'),
          page: String(d.page || 'Website'),
          status: d.status === 'resolved' ? 'resolved' : 'open',
          createdAt: String(d.createdAtIso || new Date().toISOString()),
          updatedAt: String(d.updatedAtIso || new Date().toISOString()),
          lastMessageAt: String(d.lastMessageAtIso || d.updatedAtIso || new Date().toISOString()),
          lastMessagePreview: String(d.lastMessagePreview || ''),
          unreadForAdmin: 0,
          unreadForVisitor: 0,
          visitorOnline: false,
          messages,
        });
      }

      if (restored.length > 0) {
        await fetch('/api/support/admin/hydrate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ threads: restored }),
        });
      }
    } catch {
      // Allow live server stream to function even if archive is empty
    }
  }, [isAdmin, user]);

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

  // Connect to authenticated Admin real-time SSE stream
  useEffect(() => {
    if (!isAdmin || !user) {
      setThreads([]);
      setStreamConnected(false);
      hydratedOnceRef.current = false;
      return;
    }

    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const connect = async () => {
      if (cancelled) return;
      const idToken = await getAdminIdToken();
      if (!idToken || cancelled) return;

      void hydrateFromFirestore(idToken);

      try {
        const res = await fetch('/api/support/admin/stream-ticket', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const data = (await res.json()) as { ok?: boolean; ticket?: string };
        if (!res.ok || !data.ok || !data.ticket || cancelled) {
          throw new Error('Could not open admin stream');
        }

        es = new EventSource(`/api/support/stream/admin?ticket=${encodeURIComponent(data.ticket)}`);

        es.onopen = () => {
          if (!cancelled) setStreamConnected(true);
        };

        es.addEventListener('init', (evt) => {
          if (cancelled) return;
          try {
            const payload = JSON.parse((evt as MessageEvent).data) as {
              threads?: SupportThread[];
              telegram?: TelegramStatusInfo;
            };
            if (Array.isArray(payload.threads)) {
              setThreads(sortThreadsNewest(payload.threads));
            }
            if (payload.telegram) {
              setTelegram(payload.telegram);
            }
            setStreamConnected(true);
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

        es.addEventListener('thread:upsert', (evt) => {
          if (cancelled) return;
          try {
            const { thread } = JSON.parse((evt as MessageEvent).data) as { thread?: SupportThread };
            if (!thread) return;
            setThreads((prev) => {
              const filtered = prev.filter((t) => t.id !== thread.id);
              return sortThreadsNewest([thread, ...filtered]);
            });
            void persistThreadSnapshot(thread);
          } catch {
            // ignore
          }
        });

        es.addEventListener('message:new', (evt) => {
          if (cancelled) return;
          try {
            const { thread, message } = JSON.parse((evt as MessageEvent).data) as {
              thread?: SupportThread;
              message?: SupportMessage;
            };
            if (!thread) return;
            setThreads((prev) => {
              const filtered = prev.filter((t) => t.id !== thread.id);
              return sortThreadsNewest([thread, ...filtered]);
            });
            void persistThreadSnapshot(thread, message);
          } catch {
            // ignore
          }
        });

        es.addEventListener('thread:deleted', (evt) => {
          if (cancelled) return;
          try {
            const { threadId } = JSON.parse((evt as MessageEvent).data) as { threadId?: string };
            if (!threadId) return;
            setThreads((prev) => prev.filter((t) => t.id !== threadId));
            if (activeThreadIdRef.current === threadId) {
              setActiveThreadId(null);
            }
          } catch {
            // ignore
          }
        });

        es.addEventListener('visitor:alert', (evt) => {
          if (cancelled) return;
          try {
            const alert = JSON.parse((evt as MessageEvent).data) as SupportVisitorAlert;
            if (!alert?.thread) return;
            setLatestAlert(alert);

            if (soundEnabledRef.current) {
              playSupportChime('admin');
            }

            const title =
              alert.type === 'visitor_open'
                ? `${alert.thread.flag} New Live Support Visitor`
                : `${alert.thread.flag} New Message from ${alert.thread.visitorName}`;

            showSupportBrowserNotification(title, alert.summary, () => {
              openAdminSupportForThread(alert.thread.id);
            });
          } catch {
            // ignore
          }
        });

        es.onerror = () => {
          if (cancelled) return;
          setStreamConnected(false);
          es?.close();
          es = null;
          reconnectTimer = setTimeout(() => void connect(), 3500);
        };
      } catch {
        setStreamConnected(false);
        if (!cancelled) {
          reconnectTimer = setTimeout(() => void connect(), 5000);
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      es?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [isAdmin, user, hydrateFromFirestore, persistThreadSnapshot, openAdminSupportForThread]);

  // Auto-dismiss latest floating alert after 12 seconds
  useEffect(() => {
    if (!latestAlert) return;
    const t = setTimeout(() => setLatestAlert(null), 12_000);
    return () => clearTimeout(t);
  }, [latestAlert]);

  const enableBrowserAlerts = useCallback(async () => {
    const result = await requestBrowserNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      playSupportChime('admin');
      showToast('Phone & browser alerts enabled', 'You will be alerted whenever a visitor opens Live Support.', 'emerald');
    } else if (result === 'denied') {
      showToast('Notifications blocked', 'Allow notifications in your browser settings to receive live phone alerts.', 'amber');
    }
    return result;
  }, [showToast]);

  const replyToThread = useCallback(
    async (threadId: string, text: string): Promise<{ ok: boolean; error?: string }> => {
      const idToken = await getAdminIdToken();
      if (!idToken) return { ok: false, error: 'Admin session expired.' };
      try {
        const res = await fetch('/api/support/admin/reply', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ threadId, text }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          thread?: SupportThread;
          message?: SupportMessage;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Failed to send reply.' };
        }
        if (data.thread) {
          setThreads((prev) =>
            sortThreadsNewest([data.thread!, ...prev.filter((t) => t.id !== data.thread!.id)])
          );
          void persistThreadSnapshot(data.thread, data.message);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error sending reply.' };
      }
    },
    [persistThreadSnapshot]
  );

  const markThreadRead = useCallback(async (threadId: string) => {
    const idToken = await getAdminIdToken();
    if (!idToken) return;
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, unreadForAdmin: 0 } : t))
    );
    try {
      await fetch('/api/support/admin/read', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ threadId }),
      });
    } catch {
      // ignore
    }
  }, []);

  const setThreadStatus = useCallback(
    async (threadId: string, status: 'open' | 'resolved') => {
      const idToken = await getAdminIdToken();
      if (!idToken) return;
      try {
        const res = await fetch('/api/support/admin/status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ threadId, status }),
        });
        const data = (await res.json()) as { ok?: boolean; thread?: SupportThread };
        if (data.ok && data.thread) {
          setThreads((prev) =>
            sortThreadsNewest([data.thread!, ...prev.filter((t) => t.id !== data.thread!.id)])
          );
          void persistThreadSnapshot(data.thread);
        }
      } catch {
        showToast('Update failed', 'Could not update conversation status.', 'red');
      }
    },
    [persistThreadSnapshot, showToast]
  );

  const deleteThread = useCallback(
    async (threadId: string) => {
      const idToken = await getAdminIdToken();
      if (!idToken) return;
      try {
        await fetch('/api/support/admin/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ threadId }),
        });
        setThreads((prev) => prev.filter((t) => t.id !== threadId));
        if (activeThreadIdRef.current === threadId) setActiveThreadId(null);

        // Clean up Firestore archive best-effort
        const tid = sanitizeIdForFirestore(threadId);
        const msgSnap = await getDocs(query(collection(db, 'supportThreads', tid, 'messages'), limit(100)));
        const batch = writeBatch(db);
        msgSnap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit().catch(() => undefined);
        await deleteDoc(doc(db, 'supportThreads', tid)).catch(() => undefined);
        persistedThreadIdsRef.current.delete(tid);
      } catch {
        showToast('Delete failed', 'Could not remove conversation.', 'red');
      }
    },
    [showToast]
  );

  const testTelegramAlert = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const idToken = await getAdminIdToken();
    if (!idToken) return { ok: false, error: 'Admin session required.' };
    try {
      const res = await fetch('/api/support/admin/telegram/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        telegram?: TelegramStatusInfo;
        error?: string;
      };
      if (data.telegram) setTelegram(data.telegram);
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || 'Telegram test failed.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not reach the server to test Telegram.' };
    }
  }, []);

  const totalUnread = useMemo(
    () => threads.reduce((acc, t) => acc + (t.unreadForAdmin || 0), 0),
    [threads]
  );

  const value = useMemo<SupportContextValue>(
    () => ({
      threads,
      totalUnread,
      telegram,
      streamConnected,
      activeThreadId,
      setActiveThreadId,
      soundEnabled,
      setSoundEnabled,
      notifPermission,
      enableBrowserAlerts,
      replyToThread,
      markThreadRead,
      setThreadStatus,
      deleteThread,
      testTelegramAlert,
      pendingOpenSupportTab,
      consumeOpenSupportTab,
      openAdminSupportForThread,
      latestAlert,
      dismissLatestAlert: () => setLatestAlert(null),
    }),
    [
      threads,
      totalUnread,
      telegram,
      streamConnected,
      activeThreadId,
      soundEnabled,
      setSoundEnabled,
      notifPermission,
      enableBrowserAlerts,
      replyToThread,
      markThreadRead,
      setThreadStatus,
      deleteThread,
      testTelegramAlert,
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
