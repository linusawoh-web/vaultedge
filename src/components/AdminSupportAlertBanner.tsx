import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, X, ArrowRight } from 'lucide-react';
import { useSupport } from '../context/SupportContext';
import { useVault } from '../context/VaultContext';

export const AdminSupportAlertBanner: React.FC = () => {
  const { isAdmin, screen } = useVault();
  const { latestAlert, dismissLatestAlert, openAdminSupportForThread } = useSupport();

  if (!isAdmin || !latestAlert) return null;

  const { thread, type, message } = latestAlert;
  const locationText = thread.city ? `${thread.city}, ${thread.country}` : thread.country;

  return (
    <div className="fixed top-4 left-4 right-4 sm:left-auto sm:right-6 z-[80] sm:max-w-sm pointer-events-none">
      <AnimatePresence>
        <motion.div
          key={`${thread.id}-${message?.id || type}`}
          initial={{ opacity: 0, y: -14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="assertive"
          className="pointer-events-auto rounded-2xl bg-[#0D1322]/96 backdrop-blur-xl border border-emerald-400/40 shadow-[0_18px_48px_rgba(0,0,0,0.75)] p-4 text-white flex flex-col gap-3"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-emerald-300">
                  {type === 'visitor_open' ? 'New Live Support Visitor' : 'New Support Message'}
                </div>
                <div className="text-sm font-semibold text-white truncate mt-0.5">
                  {thread.flag} {thread.visitorName}
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  {locationText} · {thread.page}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissLatestAlert}
              aria-label="Dismiss visitor alert"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white shrink-0 -mr-1 -mt-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {message?.text && (
            <p className="text-xs text-zinc-200 bg-black/35 border border-white/10 rounded-xl px-3 py-2 line-clamp-2">
              {message.text}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissLatestAlert}
              className="px-3 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white hover:bg-white/5"
            >
              Silence Alarm
            </button>
            <button
              type="button"
              onClick={() => openAdminSupportForThread(thread.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-[#05050A] text-xs font-semibold hover:bg-emerald-400 transition-colors"
            >
              <span>{screen === 'admin-secops' ? 'Open Chat' : 'Reply Now'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
