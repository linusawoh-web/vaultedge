import React from 'react';
import { useVault } from '../context/VaultContext';

export const ToastBanner: React.FC = () => {
  const { toast, dismissToast } = useVault();

  if (!toast) return null;

  const toneStyles =
    toast.tone === 'red'
      ? 'bg-alert-red-container text-on-alert-red-container border-alert-red'
      : toast.tone === 'amber'
        ? 'bg-amber-container text-on-amber-container border-amber'
        : toast.tone === 'blue'
          ? 'bg-vault-blue-container text-on-vault-blue-container border-vault-blue'
          : 'bg-emerald-container text-on-emerald-container border-emerald';

  const iconName =
    toast.tone === 'red'
      ? 'error'
      : toast.tone === 'amber'
        ? 'schedule'
        : toast.tone === 'blue'
          ? 'info'
          : 'check_circle';

  return (
    <div className="fixed top-18 sm:top-22 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm pointer-events-none">
      <div
        role="status"
        aria-live="polite"
        className={`pointer-events-auto rounded-md border px-gutter-md py-3 shadow-lg flex items-start justify-between gap-gutter-sm ${toneStyles}`}
      >
        <div className="flex items-start gap-gutter-sm min-w-0">
          <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
            {iconName}
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-label-md">{toast.title}</span>
            {toast.detail && <span className="font-body text-body-sm opacity-90 break-words">{toast.detail}</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={dismissToast}
          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded opacity-75 hover:opacity-100 shrink-0 -mr-1 -my-1"
          aria-label="Dismiss notification"
        >
          <span className="material-symbols-outlined text-body-md">close</span>
        </button>
      </div>
    </div>
  );
};
