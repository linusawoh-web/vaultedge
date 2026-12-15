import React, { useEffect, useRef, useState } from 'react';
import { AppScreen, useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

interface AppShellProps {
  title: string;
  activeNav: 'dashboard' | 'wallet' | 'swap' | 'qfs-card' | 'profile';
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ title, activeNav, children }) => {
  const {
    navigate,
    openProfileSection,
    protocolPaused,
    user,
    shortWalletAddress,
    liquidBalance,
    auditLog,
    openWalletDrawer,
    openPlatformGuide,
    isAdmin,
    isEmailUnverified,
    resendVerification,
    refreshEmailVerification,
    previewMode,
    openAuthGate,
  } = useVault();

  const [protocolModalOpen, setProtocolModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeNav, title]);

  useEffect(() => {
    if (!protocolModalOpen && !notificationsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProtocolModalOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [protocolModalOpen, notificationsOpen]);

  const bottomNavItems: { id: AppScreen; navKey: AppShellProps['activeNav']; label: string; icon: string }[] = [
    { id: 'dashboard', navKey: 'dashboard', label: 'HOME', icon: 'home' },
    { id: 'wallet', navKey: 'wallet', label: 'Wallet', icon: 'account_balance_wallet' },
    { id: 'swap', navKey: 'swap', label: 'SWAP', icon: 'swap_horiz' },
    { id: 'qfs-card', navKey: 'qfs-card', label: 'Qfs Card', icon: 'credit_card' },
    { id: 'profile', navKey: 'profile', label: 'Profile', icon: 'person' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-on-surface">
      {/* Stationary Top Bar (Always pinned at top while scrolling) */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-2 sm:gap-gutter-md shrink-0">
        <div className="flex items-center gap-2 sm:gap-gutter-md min-w-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="inline-flex items-center gap-2 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
            aria-label="Go to Wallet Home"
          >
            <VaultLogo />
            <span className="hidden md:inline font-title text-title-md text-on-surface">
              Webthreeledgerbackup
            </span>
          </button>
          <span className="hidden md:inline text-border" aria-hidden="true">
            |
          </span>
          <h1 className="font-headline text-title-lg sm:text-headline-md text-on-surface truncate">{title}</h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-gutter-sm shrink-0 relative">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-subtle border border-border font-label text-label-md text-on-surface-muted hover:text-on-surface hover:border-vault-blue transition-colors whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              public
            </span>
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={openPlatformGuide}
            className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-full bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              menu_book
            </span>
            <span>Guide</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin-secops')}
              className="hidden md:inline-flex min-h-[40px] items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-container text-on-emerald-container border border-border font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                admin_panel_settings
              </span>
              <span>SecOps</span>
            </button>
          )}

          {/* Interactive Personal Smart Wallet & Connect DeFi Wallet Trigger */}
          <button
            type="button"
            onClick={() => openWalletDrawer('generated')}
            title="Open personal deposit address, Connect DeFi Wallet, or Send Crypto"
            className="min-h-[40px] inline-flex items-center gap-1.5 sm:gap-gutter-sm px-2.5 sm:px-3 py-1.5 rounded-full bg-surface-subtle border border-border hover:border-vault-blue transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
          >
            <span className="material-symbols-outlined text-body-sm text-vault-blue" aria-hidden="true">
              account_balance_wallet
            </span>
            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
              {shortWalletAddress || 'Provisioning...'}
            </span>
            <span className="hidden sm:inline font-mono text-mono-sm text-emerald-ink tabular-nums border-l border-border pl-2">
              ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </button>

          {/* Notifications Bell */}
          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            aria-label="Recent notifications and activity"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-surface-subtle border border-border text-on-surface hover:border-vault-blue relative shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              notifications
            </span>
            {auditLog.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald absolute top-2 right-2" aria-hidden="true" />
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-surface border border-border rounded-md shadow-lg p-3 z-50 flex flex-col gap-2">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <span className="font-title text-title-md text-on-surface">Recent Activity</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(false);
                    openProfileSection('activity');
                  }}
                  className="font-label text-label-sm text-vault-blue hover:underline"
                >
                  View all in Profile
                </button>
              </div>
              {auditLog.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-muted py-2">
                  No activity recorded yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {auditLog.slice(0, 5).map((entry) => (
                    <div key={entry.id} className="bg-canvas border border-border rounded p-2 text-left">
                      <span className="font-body text-body-sm text-on-surface block">{entry.event}</span>
                      <span className="font-mono text-mono-sm text-on-surface-muted">{entry.timestampUtc}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content Region with bottom clearance above constant fixed taskbar */}
      <div ref={scrollContainerRef} className="flex-1 flex flex-col pb-24">
        {protocolPaused && (
          <div className="bg-alert-red-container text-on-alert-red-container px-4 sm:px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                warning
              </span>
              <span className="font-label text-label-md">
                Emergency Circuit Breaker Active: Outgoing transfers are temporarily paused by SecOps multisig.
              </span>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="font-label text-label-md underline hover:opacity-80"
              >
                Inspect SecOps panel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setProtocolModalOpen(true)}
                className="font-label text-label-md underline hover:opacity-80"
              >
                View protocol status
              </button>
            )}
          </div>
        )}

        {isEmailUnverified && (
          <div className="bg-amber-container text-on-amber-container px-4 sm:px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                mark_email_unread
              </span>
              <span className="font-body text-body-sm">
                Verify <strong className="font-label">{user?.email}</strong> to secure account recovery notices.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void resendVerification()}
                className="px-3 py-1 rounded bg-surface border border-border font-label text-label-sm text-on-surface hover:bg-surface-subtle"
              >
                Resend email
              </button>
              <button
                type="button"
                onClick={() => void refreshEmailVerification()}
                className="px-3 py-1 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90"
              >
                I’ve verified
              </button>
            </div>
          </div>
        )}

        {!user && previewMode && (
          <div className="bg-vault-blue-container text-on-vault-blue-container px-4 sm:px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                visibility
              </span>
              <span className="font-body text-body-sm">
                <strong className="font-label">Preview Mode (No Sign-In Required):</strong> Explore the wallet UI and test deposits locally.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="px-3 py-1.5 min-h-[36px] rounded bg-surface border border-border font-label text-label-sm text-on-surface hover:bg-surface-subtle whitespace-nowrap"
              >
                Overview Site
              </button>
              <button
                type="button"
                onClick={openAuthGate}
                className="px-3 py-1.5 min-h-[36px] rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 whitespace-nowrap"
              >
                Sign In / Create Account
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col">{children}</div>
      </div>

      {/* Constant Bottom Taskbar (Fixed to viewport bottom across mobile & desktop) */}
      <nav
        aria-label="Primary quick navigation"
        className="fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border min-h-16 px-2 sm:px-4 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(15,23,42,0.08)]"
      >
        <div className="max-w-2xl mx-auto w-full grid grid-cols-5 items-center">
          {bottomNavItems.map((item) => {
            const isActive = activeNav === item.navKey;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(item.id)}
                className={`min-h-[50px] flex flex-col items-center justify-center gap-0.5 rounded px-1 transition-colors ${
                  isActive ? 'text-vault-blue' : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <span
                  className="material-symbols-outlined text-title-md"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Read-Only Protocol Status & Audits Modal */}
      {protocolModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="protocol-status-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProtocolModalOpen(false);
          }}
        >
          <article className="bg-surface border border-border rounded-md max-w-lg w-full p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-border">
              <div>
                <h3 id="protocol-status-title" className="font-title text-title-lg text-on-surface">
                  Protocol Status &amp; Public Audits
                </h3>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Real-time mainnet contract health and independent proof-of-reserves
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProtocolModalOpen(false)}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface"
                aria-label="Close protocol status modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="flex flex-col gap-gutter-sm">
              <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">Vault Settlement Status</span>
                <span
                  className={`font-label text-label-md px-2.5 py-0.5 rounded-full ${
                    protocolPaused
                      ? 'bg-alert-red-container text-on-alert-red-container'
                      : 'bg-emerald-container text-on-emerald-container'
                  }`}
                >
                  {protocolPaused ? 'Paused by Circuit Breaker' : 'Mainnet Nominal'}
                </span>
              </div>

              <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">CertiK &amp; Trail of Bits</span>
                <span className="font-label text-label-md text-emerald-ink">Verified · 0 Critical Issues</span>
              </div>

              <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">On-Chain Proof of Reserve</span>
                <span className="font-mono text-mono-sm text-on-surface">100% 1:1 Isolated Contracts</span>
              </div>
            </div>

            <footer className="pt-gutter-sm border-t border-border flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setProtocolModalOpen(false);
                  openProfileSection('activity');
                }}
                className="px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                View Activity &amp; Audits
              </button>
              <button
                type="button"
                onClick={() => setProtocolModalOpen(false)}
                className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                Close
              </button>
            </footer>
          </article>
        </div>
      )}
    </div>
  );
};
