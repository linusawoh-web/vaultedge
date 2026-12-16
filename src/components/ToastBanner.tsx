import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useVault } from '../context/VaultContext';

export const ToastBanner: React.FC = () => {
  const { toast, dismissToast } = useVault();

  const toneStyles =
    toast?.tone === 'red'
      ? 'bg-[#190B12]/95 text-rose-200 border-rose-500/40 shadow-[0_12px_36px_-10px_rgba(244,63,94,0.45)]'
      : toast?.tone === 'amber'
        ? 'bg-[#1A1308]/95 text-amber-200 border-amber-500/40 shadow-[0_12px_36px_-10px_rgba(245,158,11,0.4)]'
        : toast?.tone === 'blue'
          ? 'bg-[#0B1220]/95 text-cyan-200 border-cyan-500/40 shadow-[0_12px_36px_-10px_rgba(34,211,238,0.4)]'
          : 'bg-[#081915]/95 text-emerald-200 border-emerald-500/40 shadow-[0_12px_36px_-10px_rgba(16,185,129,0.4)]';

  const iconName =
    toast?.tone === 'red'
      ? 'error'
      : toast?.tone === 'amber'
        ? 'schedule'
        : toast?.tone === 'blue'
          ? 'info'
          : 'check_circle';

  return (
    <div className="fixed top-18 sm:top-22 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm pointer-events-none">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={`${toast.title}-${toast.detail || ''}`}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            aria-live="polite"
            className={`pointer-events-auto rounded-2xl border backdrop-blur-xl px-4 py-3 flex items-start justify-between gap-3 ${toneStyles}`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
                {iconName}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-label-md text-white">{toast.title}</span>
                {toast.detail && <span className="font-body text-body-sm opacity-90 break-words">{toast.detail}</span>}
              </div>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-full opacity-75 hover:opacity-100 hover:bg-white/10 transition-colors shrink-0 -mr-1 -my-1"
              aria-label="Dismiss notification"
            >
              <span className="material-symbols-outlined text-body-md">close</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
