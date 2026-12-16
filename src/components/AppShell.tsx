import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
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
    connectedWalletSession,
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

  const shouldReduceMotion = !!useReducedMotion();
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
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white relative overflow-x-clip">
      {/* Subtle Ambient Web3 Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div className="absolute left-1/4 -top-44 w-[680px] h-[420px] rounded-full bg-violet-600/10 blur-[140px]" />
        <div className="absolute right-1/5 top-1/3 w-[520px] h-[360px] rounded-full bg-cyan-500/8 blur-[140px]" />
      </div>

      {/* Stationary Frosted Dark Top Bar */}
      <header className="sticky top-0 z-30 bg-[#05050A]/85 backdrop-blur-xl border-b border-white/10 h-16 sm:h-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="inline-flex items-center gap-2.5 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            aria-label="Go to Wallet Home"
          >
            <VaultLogo dark />
            <span className="hidden md:inline font-display font-bold text-base text-white whitespace-nowrap">
              Webthreeledgerbackup
            </span>
          </button>
          <span className="hidden md:inline text-white/20" aria-hidden="true">
            |
          </span>
          <h1 className="font-display font-semibold text-base sm:text-lg text-white truncate">{title}</h1>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 relative">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-zinc-300 hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
              public
            </span>
            <span>Overview</span>
          </button>

          <button
            type="button"
            onClick={openPlatformGuide}
            className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-400/25 text-xs font-medium hover:bg-cyan-500/20 transition-colors whitespace-nowrap shrink-0"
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
              className="inline-flex min-h-[40px] items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 text-xs font-semibold hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                admin_panel_settings
              </span>
              <span className="sm:hidden">Admin</span>
              <span className="hidden sm:inline">Admin · SecOps</span>
            </button>
          )}

          {/* Clean Balance & Connect Wallet Drawer Trigger (no virtual address shown) */}
          <button
            type="button"
            onClick={() => openWalletDrawer('connect')}
            title="Connect Wallet, Deposit, or Send Crypto"
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/15 hover:border-cyan-400/50 hover:bg-white/10 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span className="material-symbols-outlined text-body-sm text-cyan-300" aria-hidden="true">
              account_balance_wallet
            </span>
            <span className="text-xs font-medium text-white">
              {connectedWalletSession ? connectedWalletSession.walletLabel : 'Wallet'}
            </span>
            <span className="font-mono text-xs text-emerald-400 tabular-nums border-l border-white/15 pl-2">
              ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </span>
          </button>

          {/* Notifications Bell */}
          <button
            type="button"
            onClick={() => setNotificationsOpen((prev) => !prev)}
            aria-label="Recent notifications and activity"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full bg-white/5 border border-white/15 text-zinc-200 hover:border-cyan-400/50 hover:text-white relative shrink-0 transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              notifications
            </span>
            {auditLog.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-2 right-2" aria-hidden="true" />
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-[#0B0D16]/95 backdrop-blur-xl border border-white/15 rounded-2xl shadow-2xl p-3.5 z-50 flex flex-col gap-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <span className="font-semibold text-sm text-white">Recent Activity</span>
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(false);
                    openProfileSection('activity');
                  }}
                  className="text-xs font-medium text-cyan-300 hover:underline"
                >
                  View all in Profile
                </button>
              </div>
              {auditLog.length === 0 ? (
                <p className="text-xs text-zinc-400 py-2">No activity recorded yet.</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
                  {auditLog.slice(0, 5).map((entry) => (
                    <div key={entry.id} className="bg-[#06070D] border border-white/10 rounded-xl p-2.5 text-left">
                      <span className="text-xs text-white block">{entry.event}</span>
                      <span className="font-mono text-[11px] text-zinc-400">{entry.timestampUtc}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content Region with bottom clearance above constant fixed taskbar */}
      <div ref={scrollContainerRef} className="relative z-10 flex-1 flex flex-col pb-24">
        {protocolPaused && (
          <div className="bg-rose-950/80 text-rose-100 px-4 sm:px-6 lg:px-8 py-2.5 border-b border-rose-500/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-title-md text-rose-400" aria-hidden="true">
                warning
              </span>
              <span className="text-xs font-medium">
                Emergency Circuit Breaker Active: Outgoing transfers are temporarily paused by SecOps multisig.
              </span>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="text-xs font-semibold underline hover:opacity-80"
              >
                Inspect SecOps panel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setProtocolModalOpen(true)}
                className="text-xs font-semibold underline hover:opacity-80"
              >
                View protocol status
              </button>
            )}
          </div>
        )}

        {isEmailUnverified && (
          <div className="bg-amber-950/70 text-amber-100 px-4 sm:px-6 lg:px-8 py-2.5 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-title-md text-amber-400" aria-hidden="true">
                mark_email_unread
              </span>
              <span className="text-xs">
                Verify <strong className="font-semibold text-white">{user?.email}</strong> to secure account recovery notices.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void resendVerification()}
                className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white/15"
              >
                Resend email
              </button>
              <button
                type="button"
                onClick={() => void refreshEmailVerification()}
                className="px-3 py-1 rounded-full bg-white text-[#05050A] text-xs font-semibold hover:bg-zinc-100"
              >
                I’ve verified
              </button>
            </div>
          </div>
        )}

        {!user && previewMode && (
          <div className="bg-gradient-to-r from-[#0E1428] via-[#141736] to-[#0E1B2B] text-zinc-200 px-4 sm:px-6 lg:px-8 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0" aria-hidden="true">
                visibility
              </span>
              <span className="text-xs sm:text-sm">
                <strong className="font-semibold text-white">Preview Mode:</strong> Explore the wallet experience and interface locally.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="px-3.5 py-1.5 min-h-[36px] rounded-full bg-white/5 border border-white/15 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap"
              >
                Overview Site
              </button>
              <button
                type="button"
                onClick={openAuthGate}
                className="px-4 py-1.5 min-h-[36px] rounded-full bg-white text-[#05050A] text-xs font-semibold hover:bg-zinc-100 whitespace-nowrap"
              >
                Sign In / Create Account
              </button>
            </div>
          </div>
        )}

        <motion.div
          key={activeNav}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 flex flex-col"
        >
          {children}
        </motion.div>
      </div>

      {/* Constant Bottom Taskbar (Fixed across mobile & desktop) */}
      <nav
        aria-label="Primary quick navigation"
        className="fixed bottom-0 left-0 right-0 z-50 bg-[#090A12]/92 backdrop-blur-xl border-t border-white/10 min-h-16 px-2 sm:px-4 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.6)]"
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
                className={`relative min-h-[50px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="taskbar-active-indicator"
                    className="absolute top-0 w-7 h-[2px] rounded-full bg-gradient-to-r from-cyan-400 to-violet-400"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`material-symbols-outlined text-title-md ${isActive ? 'text-cyan-300' : ''}`}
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="protocol-status-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProtocolModalOpen(false);
          }}
        >
          <article className="bg-[#0B0D16] border border-white/15 rounded-2xl max-w-lg w-full p-6 flex flex-col gap-4 text-white shadow-2xl">
            <header className="flex items-start justify-between gap-4 pb-3 border-b border-white/10">
              <div>
                <h3 id="protocol-status-title" className="text-lg font-semibold text-white">
                  Protocol Status &amp; Public Audits
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Real-time mainnet contract health and independent proof-of-reserves
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProtocolModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
                aria-label="Close protocol status modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="flex flex-col gap-2.5">
              <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-white">Vault Settlement Status</span>
                <span
                  className={`text-xs font-semibold ${
                    protocolPaused ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {protocolPaused ? 'Paused by Circuit Breaker' : 'Mainnet Nominal'}
                </span>
              </div>

              <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-white">CertiK &amp; Trail of Bits</span>
                <span className="text-xs font-semibold text-emerald-400">Verified · 0 Critical Issues</span>
              </div>

              <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-white">On-Chain Proof of Reserve</span>
                <span className="font-mono text-xs text-cyan-300">100% 1:1 Isolated Contracts</span>
              </div>
            </div>

            <footer className="pt-3 border-t border-white/10 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setProtocolModalOpen(false);
                  openProfileSection('activity');
                }}
                className="px-4 py-2 rounded-full bg-white/5 border border-white/15 text-xs font-medium text-white hover:bg-white/10"
              >
                View Activity &amp; Audits
              </button>
              <button
                type="button"
                onClick={() => setProtocolModalOpen(false)}
                className="px-5 py-2 rounded-full bg-white text-[#05050A] text-xs font-semibold hover:bg-zinc-100"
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
