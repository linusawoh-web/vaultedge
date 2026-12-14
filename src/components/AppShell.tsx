import React, { useEffect, useState } from 'react';
import { AppScreen, useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

interface AppShellProps {
  title: string;
  activeNav:
    | 'dashboard'
    | 'wallet'
    | 'swap'
    | 'qfs-card'
    | 'profile'
    | 'stake'
    | 'key-shards'
    | 'timelock'
    | 'audits';
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ title, activeNav, children }) => {
  const {
    navigate,
    protocolPaused,
    lastShardCheckAt,
    user,
    shortWalletAddress,
    liquidBalance,
    cloudBackupVerified,
    guardianEmail,
    auditLog,
    openWalletDrawer,
    openPlatformGuide,
    signOut,
    isAdmin,
    authMethod,
    isEmailUnverified,
    resendVerification,
    refreshEmailVerification,
    previewMode,
    previewDisplayName,
    openAuthGate,
  } = useVault();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [protocolModalOpen, setProtocolModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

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

  const navItems: { id: AppScreen; navKey: AppShellProps['activeNav']; label: string; icon: string }[] = [
    { id: 'dashboard', navKey: 'dashboard', label: 'Home', icon: 'home' },
    { id: 'wallet', navKey: 'wallet', label: 'Wallet', icon: 'account_balance_wallet' },
    { id: 'swap', navKey: 'swap', label: 'Swap', icon: 'swap_horiz' },
    { id: 'qfs-card', navKey: 'qfs-card', label: 'Qfs Card', icon: 'credit_card' },
    { id: 'stake', navKey: 'stake', label: 'Stake & Earn', icon: 'savings' },
    { id: 'key-shards', navKey: 'key-shards', label: 'Key Shards & Guardians', icon: 'key' },
    { id: 'timelock', navKey: 'timelock', label: 'Inheritance Timelock', icon: 'schedule' },
    { id: 'audits', navKey: 'audits', label: 'Activity & Audits', icon: 'receipt_long' },
    { id: 'profile', navKey: 'profile', label: 'Profile', icon: 'person' },
  ];

  const bottomNavItems: { id: AppScreen; navKey: AppShellProps['activeNav']; label: string; icon: string }[] = [
    { id: 'dashboard', navKey: 'dashboard', label: 'Home', icon: 'home' },
    { id: 'wallet', navKey: 'wallet', label: 'Wallet', icon: 'account_balance_wallet' },
    { id: 'swap', navKey: 'swap', label: 'Swap', icon: 'swap_horiz' },
    { id: 'qfs-card', navKey: 'qfs-card', label: 'Qfs Card', icon: 'credit_card' },
    { id: 'profile', navKey: 'profile', label: 'Profile', icon: 'person' },
  ];

  const handleNavClick = (item: { id: AppScreen }) => {
    setMobileMenuOpen(false);
    navigate(item.id);
  };

  const armedShardsCount = 1 + (cloudBackupVerified ? 1 : 0) + (guardianEmail.trim() ? 1 : 0);
  const accountSubLabel =
    user?.email?.endsWith('@seed.webthreeledgerbackup.app')
      ? authMethod === 'seed-24'
        ? '24-Word Seed Key · Encrypted'
        : '12-Word Seed Key · Encrypted'
      : user?.email || '';

  return (
    <div className="min-h-screen flex bg-canvas text-on-surface">
      {/* Left Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-surface border-r border-border min-h-screen justify-between sticky top-0 h-screen">
        <div className="flex flex-col overflow-y-auto">
          {/* Brand Header */}
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="h-20 px-gutter-lg flex items-center gap-gutter-sm border-b border-border text-left hover:bg-canvas transition-colors duration-state-change shrink-0"
          >
            <VaultLogo />
            <span className="font-title text-title-md text-on-surface truncate">Webthreeledgerbackup</span>
          </button>

          {/* Navigation Links */}
          <nav aria-label="Vault navigation" className="p-gutter-md flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeNav === item.navKey;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleNavClick(item)}
                  className={`flex items-center gap-gutter-sm px-3 py-2 rounded font-label text-label-lg text-left transition-colors duration-state-change ${
                    isActive
                      ? 'bg-surface-subtle border border-border text-on-surface'
                      : 'text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-md ${isActive ? 'text-vault-blue' : ''}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Status + Platform Guide + Authenticated Account */}
        <div className="p-gutter-md border-t border-border flex flex-col gap-gutter-sm shrink-0">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openWalletDrawer('generated')}
              className="min-h-[44px] px-2.5 py-2 rounded bg-emerald text-on-emerald font-label text-label-sm inline-flex items-center justify-center gap-1 hover:opacity-90"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">south_west</span>
              <span>Deposit</span>
            </button>
            <button
              type="button"
              onClick={() => openWalletDrawer('send')}
              className="min-h-[44px] px-2.5 py-2 rounded bg-surface-subtle text-on-surface border border-border font-label text-label-sm inline-flex items-center justify-center gap-1 hover:bg-canvas"
            >
              <span className="material-symbols-outlined text-body-sm text-vault-blue" aria-hidden="true">send</span>
              <span>Send</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openPlatformGuide}
            className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 transition-opacity"
          >
            <span className="inline-flex items-center gap-gutter-xs">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                menu_book
              </span>
              <span>Platform Guide</span>
            </span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          {user ? (
            <div className="flex items-center justify-between gap-2 px-1 py-1">
              <button
                type="button"
                onClick={() => navigate('profile')}
                className="min-w-0 flex flex-col text-left hover:opacity-80"
              >
                <span className="font-label text-label-md text-on-surface truncate">
                  {user.displayName || 'Verified Account'}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted truncate">
                  {accountSubLabel}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="font-label text-label-md text-on-surface-muted hover:text-alert-red shrink-0"
                title="Sign out"
              >
                Sign out
              </button>
            </div>
          ) : (
            previewMode && (
              <div className="flex items-center justify-between gap-2 px-1 py-1">
                <button
                  type="button"
                  onClick={() => navigate('profile')}
                  className="min-w-0 flex flex-col text-left hover:opacity-80"
                >
                  <span className="font-label text-label-md text-on-surface truncate">
                    {previewDisplayName}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted truncate">
                    Preview Mode · Local Sandbox
                  </span>
                </button>
                <button
                  type="button"
                  onClick={openAuthGate}
                  className="font-label text-label-md text-emerald-ink hover:underline shrink-0"
                >
                  Sign In
                </button>
              </div>
            )
          )}

          <div className="flex items-center justify-between px-1 pt-1 border-t border-border">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Overview site
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="font-label text-label-md text-vault-blue hover:underline"
              >
                SecOps console
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setProtocolModalOpen(true)}
                className="font-label text-label-md text-vault-blue hover:underline"
              >
                Protocol status
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-full bg-surface border-r border-border min-h-screen flex flex-col justify-between z-50 overflow-y-auto">
            <div>
              <div className="h-20 px-gutter-lg flex items-center justify-between border-b border-border">
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <VaultLogo />
                  <span className="font-title text-title-md text-on-surface truncate">Webthreeledgerbackup</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle"
                  aria-label="Close menu"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <nav className="p-gutter-md flex flex-col gap-1">
                {navItems.map((item) => {
                  const isActive = activeNav === item.navKey;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={`flex items-center gap-gutter-sm px-3 py-2.5 rounded font-label text-label-lg text-left ${
                        isActive
                          ? 'bg-surface-subtle border border-border text-on-surface'
                          : 'text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-title-md ${isActive ? 'text-vault-blue' : ''}`}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="p-gutter-md border-t border-border flex flex-col gap-gutter-sm">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openWalletDrawer('generated');
                  }}
                  className="min-h-[44px] px-2.5 py-2 rounded bg-emerald text-on-emerald font-label text-label-sm inline-flex items-center justify-center gap-1"
                >
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">south_west</span>
                  <span>Deposit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openWalletDrawer('send');
                  }}
                  className="min-h-[44px] px-2.5 py-2 rounded bg-surface-subtle text-on-surface border border-border font-label text-label-sm inline-flex items-center justify-center gap-1"
                >
                  <span className="material-symbols-outlined text-body-sm text-vault-blue" aria-hidden="true">send</span>
                  <span>Send Crypto</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openPlatformGuide();
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-gutter-xs px-3 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  menu_book
                </span>
                <span>Platform Guide</span>
              </button>
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface truncate">{accountSubLabel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOut();
                    }}
                    className="font-label text-label-md text-alert-red shrink-0"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                previewMode && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-on-surface truncate">
                      {previewDisplayName} (Preview)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        openAuthGate();
                      }}
                      className="font-label text-label-md text-emerald-ink shrink-0"
                    >
                      Sign In
                    </button>
                  </div>
                )
              )}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigate('landing');
                  }}
                  className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
                >
                  Overview site
                </button>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('admin-secops');
                    }}
                    className="font-label text-label-md text-vault-blue hover:underline"
                  >
                    SecOps console
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setProtocolModalOpen(true);
                    }}
                    className="font-label text-label-md text-vault-blue hover:underline"
                  >
                    Protocol status
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-surface border-b border-border h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-2 sm:gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-2 sm:gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center -ml-2 rounded text-on-surface hover:bg-surface-subtle"
              aria-label="Open navigation"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <h1 className="font-headline text-title-lg sm:text-headline-md text-on-surface truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-gutter-sm shrink-0 relative">
            {/* Recovery Health Status Badge */}
            <button
              type="button"
              onClick={() => navigate('key-shards')}
              title={`Last verified: ${lastShardCheckAt}`}
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 ${
                armedShardsCount === 3
                  ? 'bg-emerald-container text-on-emerald-container'
                  : 'bg-amber-container text-on-amber-container'
              }`}
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                verified_user
              </span>
              <span className="font-label text-label-md">
                Recovery Shield: {armedShardsCount}/3
              </span>
            </button>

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

            {/* Quick Profile Button */}
            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label="Open profile settings"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] items-center justify-center rounded-full bg-vault-blue-container text-on-vault-blue-container border border-border hover:opacity-90 shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                person
              </span>
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-surface border border-border rounded-md shadow-lg p-3 z-40 flex flex-col gap-2">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="font-title text-title-md text-on-surface">Recent Activity</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate('audits');
                    }}
                    className="font-label text-label-sm text-vault-blue hover:underline"
                  >
                    View all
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

        {protocolPaused && (
          <div className="bg-alert-red-container text-on-alert-red-container px-4 sm:px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                warning
              </span>
              <span className="font-label text-label-md">
                Emergency Circuit Breaker Active: Staking deposits &amp; outgoing transfers are temporarily paused by SecOps multisig.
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
          <div className="bg-amber-container text-on-amber-container px-4 sm:px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm">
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
          <div className="bg-vault-blue-container text-on-vault-blue-container px-4 sm:px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-2">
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

        <div className="flex-1 flex flex-col pb-20 lg:pb-0">{children}</div>

        {/* Persistent Compact Mobile Bottom Navigation Bar (Home, Wallet, Swap, Qfs Card, Profile) */}
        <nav
          aria-label="Primary quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-border h-16 px-2 flex items-center justify-around"
        >
          {bottomNavItems.map((item) => {
            const isActive = activeNav === item.navKey;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => navigate(item.id)}
                className={`min-w-[56px] min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded px-2 transition-colors ${
                  isActive ? 'text-vault-blue' : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Read-Only Protocol Status & Audits Modal (for Standard Users) */}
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
                <span className="font-label text-label-md text-on-surface">Staking &amp; Recovery Status</span>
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
                  navigate('audits');
                }}
                className="px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                View My Activity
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
