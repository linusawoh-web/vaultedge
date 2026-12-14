import React, { useState } from 'react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

export const QfsCardView: React.FC = () => {
  const {
    user,
    walletAddress,
    shortWalletAddress,
    liquidBalance,
    totalStakedUsd,
    vaultFrozen,
    toggleVaultFreeze,
    openWalletDrawer,
    navigate,
    showToast,
  } = useVault();

  const [revealNumber, setRevealNumber] = useState(false);
  const [freezing, setFreezing] = useState(false);

  const hexDigits = walletAddress.replace(/^0x/, '').replace(/[^0-9a-fA-F]/g, '').padEnd(16, '4');
  const cardDigits = `${parseInt(hexDigits.slice(0, 4), 16).toString().slice(0, 4).padStart(4, '4')} ${parseInt(
    hexDigits.slice(4, 8),
    16
  )
    .toString()
    .slice(0, 4)
    .padStart(4, '8')} ${parseInt(hexDigits.slice(8, 12), 16)
    .toString()
    .slice(0, 4)
    .padStart(4, '2')} ${parseInt(hexDigits.slice(12, 16), 16).toString().slice(0, 4).padStart(4, '9')}`;

  const last4 = cardDigits.slice(-4);

  const handleToggleFreeze = async () => {
    setFreezing(true);
    await toggleVaultFreeze();
    setFreezing(false);
  };

  const handleCopyCardAddress = async () => {
    if (!walletAddress) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      showToast('Linked settlement address copied', shortWalletAddress, 'blue');
    } catch {
      showToast('Copy unavailable', 'Copy manually from Card Funding Source', 'amber');
    }
  };

  return (
    <AppShell title="QFS Quantum Card" activeNav="qfs-card">
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-24 lg:pb-gutter-xl max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Interactive Card Preview */}
          <section className="lg:col-span-7 bg-on-surface text-surface rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-xl border border-border">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-mono-sm text-emerald">WEBTHREELEDGERBACKUP · QFS</span>
                <h2 className="font-headline text-title-lg text-surface mt-0.5">Quantum Debit Card</h2>
              </div>
              <span
                className={`font-label text-label-sm px-2.5 py-1 rounded-full ${
                  vaultFrozen ? 'bg-alert-red text-white' : 'bg-emerald text-on-emerald'
                }`}
              >
                {vaultFrozen ? 'Frozen' : 'Active'}
              </span>
            </div>

            <div className="flex flex-col gap-2 py-2">
              <span className="font-label text-label-sm text-surface/70">Spendable Liquid Balance</span>
              <span className="font-headline text-headline-lg text-surface font-mono tabular-nums">
                ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="font-mono text-mono-md text-surface/90 tracking-wider pt-2">
                {revealNumber ? cardDigits : `•••• •••• •••• ${last4}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-surface/15">
              <div>
                <span className="font-label text-label-sm text-surface/70 block">Cardholder</span>
                <span className="font-label text-label-md text-surface">
                  {user?.displayName || 'Verified Account Holder'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <span className="font-label text-label-sm text-surface/70 block">Valid Thru</span>
                  <span className="font-mono text-mono-sm text-surface">12/29</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealNumber((prev) => !prev)}
                  className="min-h-[40px] px-3 py-1.5 rounded border border-surface/25 font-label text-label-sm text-surface hover:bg-surface/10"
                >
                  {revealNumber ? 'Mask Digits' : 'Reveal Digits'}
                </button>
              </div>
            </div>
          </section>

          {/* Controls & Funding Info */}
          <section className="lg:col-span-5 bg-surface border border-border rounded-md p-4 sm:p-gutter-lg flex flex-col gap-gutter-md">
            <h3 className="font-title text-title-lg text-on-surface">Card Controls</h3>

            <div className="bg-canvas border border-border rounded-md p-3.5 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-muted">Linked Funding Source</span>
              <button
                type="button"
                onClick={() => void handleCopyCardAddress()}
                className="font-mono text-mono-sm text-vault-blue text-left hover:underline break-all"
              >
                {walletAddress}
              </button>
              <span className="font-body text-body-sm text-on-surface-muted">
                Staked reserves (${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}) stay locked &amp; protected from card spending.
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => openWalletDrawer('generated')}
                className="min-h-[44px] w-full px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 inline-flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">south_west</span>
                <span>Top Up Card (Deposit)</span>
              </button>

              <button
                type="button"
                disabled={freezing}
                onClick={() => void handleToggleFreeze()}
                className={`min-h-[44px] w-full px-4 py-2 rounded border font-label text-label-md inline-flex items-center justify-center gap-2 ${
                  vaultFrozen
                    ? 'bg-emerald-container text-on-emerald-container border-emerald'
                    : 'bg-alert-red-container text-on-alert-red-container border-alert-red/40'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {vaultFrozen ? 'lock_open' : 'ac_unit'}
                </span>
                <span>{freezing ? 'Updating...' : vaultFrozen ? 'Unfreeze Card & Transfers' : 'Freeze Card & Transfers'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="min-h-[44px] w-full px-4 py-2 rounded bg-surface-subtle border border-border font-label text-label-md text-on-surface hover:bg-canvas"
              >
                Back to Home
              </button>
            </div>
          </section>
        </div>
      </main>
    </AppShell>
  );
};
