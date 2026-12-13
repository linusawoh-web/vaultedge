import React, { useEffect, useState } from 'react';
import { AppScreen, useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

interface AppShellProps {
  title: string;
  activeNav: 'dashboard' | 'stake' | 'key-shards' | 'timelock' | 'audits';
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
    vaultFrozen,
    openWalletDrawer,
    openVoiceAgent,
    openPlatformGuide,
    signOut,
    isAdmin,
  } = useVault();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [protocolModalOpen, setProtocolModalOpen] = useState(false);

  useEffect(() => {
    if (!protocolModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProtocolModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [protocolModalOpen]);

  const navItems: { id: AppScreen; navKey: AppShellProps['activeNav']; label: string; icon: string }[] = [
    { id: 'dashboard', navKey: 'dashboard', label: 'Vault Overview', icon: 'dashboard' },
    { id: 'stake', navKey: 'stake', label: 'Stake & Earn', icon: 'savings' },
    { id: 'key-shards', navKey: 'key-shards', label: 'Key Shards & Guardians', icon: 'key' },
    { id: 'timelock', navKey: 'timelock', label: 'Inheritance Timelock', icon: 'schedule' },
    { id: 'audits', navKey: 'audits', label: 'Activity & Audits', icon: 'receipt_long' },
  ];

  const handleNavClick = (item: (typeof navItems)[number]) => {
    setMobileMenuOpen(false);
    if (item.id === 'stake') {
      navigate('stake');
      setTimeout(() => {
        document.getElementById('quick-stake')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    if (item.id === 'timelock') {
      navigate('timelock');
      setTimeout(() => {
        document.getElementById('timelock')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return;
    }
    navigate(item.id);
  };

  const armedShardsCount = 1 + (cloudBackupVerified ? 1 : 0) + (guardianEmail.trim() ? 1 : 0);

  return (
    <div className="min-h-screen flex bg-canvas text-on-surface">
      {/* Left Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-surface border-r border-border min-h-screen justify-between sticky top-0 h-screen">
        <div className="flex flex-col">
          {/* Brand Header */}
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="h-20 px-gutter-lg flex items-center gap-gutter-sm border-b border-border text-left hover:bg-canvas transition-colors duration-state-change"
          >
            <VaultLogo />
            <span className="font-title text-title-lg text-on-surface">VaultGuard</span>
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
                  className={`flex items-center gap-gutter-sm px-3 py-2.5 rounded font-label text-label-lg text-left transition-colors duration-state-change ${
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
        <div className="p-gutter-md border-t border-border flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={openPlatformGuide}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 transition-opacity"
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

          <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-1">
            <div className="flex items-center gap-gutter-xs text-vault-blue">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                shield_lock
              </span>
              <span className="font-label text-label-md">Non-custodial MPC</span>
            </div>
            <span className="font-body text-body-sm text-on-surface-muted">
              2-of-3 threshold enforced on-chain
            </span>
          </div>

          {user && (
            <div className="flex items-center justify-between gap-2 px-1 py-1">
              <div className="min-w-0 flex flex-col">
                <span className="font-label text-label-md text-on-surface truncate">
                  {user.displayName || 'Verified Account'}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted truncate">
                  {user.email}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="font-label text-label-md text-on-surface-muted hover:text-alert-red shrink-0"
                title="Sign out"
              >
                Sign out
              </button>
            </div>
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
          <aside className="relative w-72 max-w-full bg-surface border-r border-border min-h-screen flex flex-col justify-between z-50">
            <div>
              <div className="h-20 px-gutter-lg flex items-center justify-between border-b border-border">
                <div className="flex items-center gap-gutter-sm">
                  <VaultLogo />
                  <span className="font-title text-title-lg text-on-surface">VaultGuard</span>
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
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openPlatformGuide();
                }}
                className="w-full flex items-center justify-center gap-gutter-xs px-3 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  menu_book
                </span>
                <span>Platform Guide</span>
              </button>
              {user && (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface truncate">{user.email}</span>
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
        <header className="bg-surface border-b border-border h-20 px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded text-on-surface hover:bg-surface-subtle"
              aria-label="Open navigation"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <h1 className="font-headline text-headline-md text-on-surface truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            {/* Recovery Health Status Badge */}
            <button
              type="button"
              onClick={() => navigate('key-shards')}
              title={`Last verified: ${lastShardCheckAt}`}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 ${
                armedShardsCount === 3
                  ? 'bg-emerald-container text-on-emerald-container'
                  : 'bg-amber-container text-on-amber-container'
              }`}
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                verified_user
              </span>
              <span className="font-label text-label-md">
                Recovery Shield: {armedShardsCount}/3 Armed
              </span>
            </button>

            {/* AI Voice Security Guardian Trigger */}
            <button
              type="button"
              onClick={openVoiceAgent}
              title="Open AI Voice Security Guardian & test hack alerts"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                vaultFrozen
                  ? 'bg-alert-red-container text-on-alert-red-container border-alert-red'
                  : 'bg-vault-blue-container text-on-vault-blue-container border-border hover:border-vault-blue'
              }`}
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                record_voice_over
              </span>
              <span className="font-label text-label-md">
                {vaultFrozen ? 'Vault Frozen' : 'AI Voice Guard'}
              </span>
            </button>

            {/* Interactive Personal Smart Wallet & Connect DeFi Wallet Trigger */}
            <button
              type="button"
              onClick={openWalletDrawer}
              title="Open personal deposit address & Connect DeFi Wallet drawer"
              className="inline-flex items-center gap-gutter-sm px-3.5 py-1.5 rounded-full bg-surface-subtle border border-border hover:border-vault-blue transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
            >
              <span className="material-symbols-outlined text-body-sm text-vault-blue" aria-hidden="true">
                account_balance_wallet
              </span>
              <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                {shortWalletAddress || 'Provisioning...'}
              </span>
              <span className="hidden md:inline font-mono text-mono-sm text-emerald-ink tabular-nums border-l border-border pl-2">
                ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </span>
            </button>
          </div>
        </header>

        {vaultFrozen && (
          <div className="bg-alert-red-container text-on-alert-red-container px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                lock
              </span>
              <span className="font-label text-label-md">
                AI Voice Guardian Lock Active: Your vault is frozen against unauthorized withdrawals and connected-wallet drains.
              </span>
            </div>
            <button
              type="button"
              onClick={openVoiceAgent}
              className="font-label text-label-md underline hover:opacity-80"
            >
              Manage in Voice Guardian
            </button>
          </div>
        )}

        {protocolPaused && (
          <div className="bg-alert-red-container text-on-alert-red-container px-gutter-lg lg:px-gutter-xl py-2.5 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                warning
              </span>
              <span className="font-label text-label-md">
                Emergency Circuit Breaker Active: Staking deposits &amp; withdrawals are temporarily paused by SecOps multisig.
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

        {children}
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
