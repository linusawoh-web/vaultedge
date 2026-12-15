import React, { useState } from 'react';
import { CryptoAssetSymbol, useVault } from '../context/VaultContext';
import { formatCoinUsdPrice } from '../utils/cryptoPrices';
import { formatShortAddress } from '../utils/wallet';

export const FeatureModals: React.FC = () => {
  const {
    cryptoCatalog,
    activeFeatureModal,
    closeFeatureModal,
    user,
    walletAddress,
    liquidBalance,
    totalStakedUsd,
    inheritanceEnabled,
    inactivityMonths,
    fundWallet,
    navigate,
    openWalletDrawer,
    showToast,
  } = useVault();

  const [buyAsset, setBuyAsset] = useState<CryptoAssetSymbol>('BTC');
  const [buyUsd, setBuyUsd] = useState('250');
  const [buySubmitting, setBuySubmitting] = useState(false);

  const [medbedGoal, setMedbedGoal] = useState('5000');

  if (!activeFeatureModal) return null;

  const referralCode = (user?.uid || 'WTLB').slice(0, 8).toUpperCase();
  const referralUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://webthreeledgerbackup.app'}/?ref=${referralCode}`;

  const selectedBuyAsset = cryptoCatalog.find((c) => c.symbol === buyAsset) ?? cryptoCatalog[0];
  const parsedBuyUsd = parseFloat(buyUsd) || 0;
  const estCoins = parsedBuyUsd > 0 && selectedBuyAsset.priceUsd > 0 ? parsedBuyUsd / selectedBuyAsset.priceUsd : 0;

  const handleBuySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedBuyUsd) || parsedBuyUsd <= 0) {
      showToast('Invalid amount', 'Enter an amount greater than $0.00.', 'amber');
      return;
    }
    setBuySubmitting(true);
    const res = await fundWallet(parsedBuyUsd, `Instant On-Ramp (${buyAsset})`, {
      channel: 'generated-address',
      sourceAddress: walletAddress,
      assetSymbol: buyAsset,
      networkLabel: selectedBuyAsset.networkLabel,
    });
    setBuySubmitting(false);
    if (res.ok) {
      closeFeatureModal();
    }
  };

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      showToast('Referral link copied', `Invite code ${referralCode} ready to share`, 'emerald');
    } catch {
      showToast('Copy unavailable', referralUrl, 'amber');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeFeatureModal();
      }}
    >
      <article className="bg-surface border border-border rounded-md max-w-lg w-full p-4 sm:p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto">
        {activeFeatureModal === 'buy-crypto' && (
          <>
            <header className="flex items-start justify-between gap-3 pb-gutter-sm border-b border-border">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Buy Crypto</h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Purchase BTC, ETH, SOL, XRP, XLM, or USDC directly into your quantum-secured account
                </p>
              </div>
              <button
                type="button"
                onClick={closeFeatureModal}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle"
                aria-label="Close modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <form onSubmit={(e) => void handleBuySubmit(e)} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-1">
                <label htmlFor="buy-crypto-asset" className="font-label text-label-md text-on-surface">
                  Select Cryptocurrency
                </label>
                <select
                  id="buy-crypto-asset"
                  value={buyAsset}
                  onChange={(e) => setBuyAsset(e.target.value as CryptoAssetSymbol)}
                  className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-label text-label-md text-on-surface"
                >
                  {cryptoCatalog.map((c) => (
                    <option key={c.symbol} value={c.symbol}>
                      {c.symbol} — {c.name} ({formatCoinUsdPrice(c.priceUsd)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="buy-crypto-usd" className="font-label text-label-md text-on-surface">
                  Purchase Amount (USD)
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 font-mono text-mono-md text-on-surface-muted">$</span>
                  <input
                    id="buy-crypto-usd"
                    type="number"
                    min="1"
                    step="any"
                    value={buyUsd}
                    onChange={(e) => setBuyUsd(e.target.value)}
                    className="w-full min-h-[44px] rounded border border-border bg-surface pl-7 pr-3 py-2 font-mono text-mono-md text-on-surface tabular-nums"
                  />
                </div>
                <span className="font-mono text-mono-sm text-emerald-ink tabular-nums pt-0.5">
                  You receive ≈ {estCoins.toFixed(buyAsset === 'USDC' ? 2 : 6)} {buyAsset}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {['100', '250', '500', '1000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBuyUsd(preset)}
                    className="min-h-[40px] rounded border border-border bg-canvas font-mono text-mono-sm text-on-surface hover:border-vault-blue"
                  >
                    ${preset}
                  </button>
                ))}
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    closeFeatureModal();
                    openWalletDrawer('connect');
                  }}
                  className="font-label text-label-md text-vault-blue hover:underline"
                >
                  Use External Wallet instead
                </button>
                <button
                  type="submit"
                  disabled={buySubmitting}
                  className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                >
                  {buySubmitting ? 'Processing...' : `Buy ${buyAsset}`}
                </button>
              </footer>
            </form>
          </>
        )}

        {activeFeatureModal === 'referrals' && (
          <>
            <header className="flex items-start justify-between gap-3 pb-gutter-sm border-b border-border">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Webthreeledgerbackup Referrals</h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Invite trusted contacts to create a quantum-secured account and earn priority staking fee rebates
                </p>
              </div>
              <button
                type="button"
                onClick={closeFeatureModal}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle"
                aria-label="Close modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="bg-canvas border border-border rounded-md p-4 flex flex-col gap-2">
              <span className="font-label text-label-sm text-on-surface-muted">Your Personal Invite Code</span>
              <span className="font-mono text-mono-lg text-vault-blue">{referralCode}</span>
              <span className="font-mono text-mono-sm text-on-surface break-all">{referralUrl}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-canvas border border-border rounded p-3">
                <span className="font-label text-label-sm text-on-surface-muted block">Tier Status</span>
                <span className="font-title text-title-md text-emerald-ink">Quantum Partner</span>
              </div>
              <div className="bg-canvas border border-border rounded p-3">
                <span className="font-label text-label-sm text-on-surface-muted block">Reward Share</span>
                <span className="font-mono text-mono-md text-on-surface">15% Fee Rebate</span>
              </div>
            </div>

            <footer className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={closeFeatureModal}
                className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleCopyReferral()}
                className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                Copy Invite Link
              </button>
            </footer>
          </>
        )}

        {activeFeatureModal === 'medbed' && (
          <>
            <header className="flex items-start justify-between gap-3 pb-gutter-sm border-b border-border">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Medbed Healthcare Reserve</h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Ring-fence a dedicated quantum-protected balance for medical longevity &amp; family healthcare access
                </p>
              </div>
              <button
                type="button"
                onClick={closeFeatureModal}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle"
                aria-label="Close modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="bg-canvas border border-border rounded-md p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface">Target Healthcare Reserve</span>
                <span className="font-mono text-mono-sm text-vault-blue">
                  Liquid Coverage: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <input
                type="number"
                min="100"
                step="100"
                value={medbedGoal}
                onChange={(e) => setMedbedGoal(e.target.value)}
                aria-label="Medbed reserve target USD"
                className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-mono text-mono-md text-on-surface"
              />
              <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className="h-full bg-emerald transition-all"
                  style={{
                    width: `${Math.min(100, Math.round(((liquidBalance + totalStakedUsd) / Math.max(1, parseFloat(medbedGoal) || 5000)) * 100))}%`,
                  }}
                />
              </div>
              <span className="font-body text-body-sm text-on-surface-muted">
                Protected by {formatShortAddress(walletAddress)} with instant USDC settlement when authorized.
              </span>
            </div>

            <footer className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  closeFeatureModal();
                  openWalletDrawer('generated');
                }}
                className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                Fund Healthcare Reserve
              </button>
            </footer>
          </>
        )}

        {activeFeatureModal === 'retirement-401k' && (
          <>
            <header className="flex items-start justify-between gap-3 pb-gutter-sm border-b border-border">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Quantum 401(k) Retirement Vault</h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Long-term post-quantum retirement reserve backed by your Seed Phrase and Security PIN
                </p>
              </div>
              <button
                type="button"
                onClick={closeFeatureModal}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle"
                aria-label="Close modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-canvas border border-border rounded p-3.5">
                <span className="font-label text-label-sm text-on-surface-muted block">401(k) Reserve Balance</span>
                <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                  ${(liquidBalance + totalStakedUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="bg-canvas border border-border rounded p-3.5">
                <span className="font-label text-label-sm text-on-surface-muted block">Quantum Custody</span>
                <span className="font-title text-title-md text-emerald-ink">
                  {inheritanceEnabled ? `Armed (${inactivityMonths} mo)` : 'Active Protection'}
                </span>
              </div>
            </div>

            <footer className="flex flex-wrap justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  closeFeatureModal();
                  openWalletDrawer('generated');
                }}
                className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                Deposit to 401(k) Reserve
              </button>
              <button
                type="button"
                onClick={() => {
                  closeFeatureModal();
                  navigate('profile');
                }}
                className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                Manage Security in Profile
              </button>
            </footer>
          </>
        )}
      </article>
    </div>
  );
};
