import React from 'react';
import { useVault } from '../context/VaultContext';
import { formatCoinUsdPrice } from '../utils/cryptoPrices';
import { formatShortAddress } from '../utils/wallet';
import { AppShell } from './AppShell';

export const WalletAssetsView: React.FC = () => {
  const {
    cryptoCatalog,
    pricesReady,
    refreshLivePrices,
    walletAddress,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    assetAllocations,
    treasuryDeposits,
    openWalletDrawer,
    openProfileSection,
    navigate,
    showToast,
  } = useVault();

  const totalPortfolioUsd = liquidBalance + totalStakedUsd + accruedYield;

  const handleCopy = async () => {
    if (!walletAddress) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      showToast('Deposit address copied', formatShortAddress(walletAddress), 'blue');
    } catch {
      showToast('Copy unavailable', 'Copy your address from the Deposit drawer', 'amber');
    }
  };

  return (
    <AppShell title="Wallet & Holdings" activeNav="wallet">
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-24 lg:pb-gutter-xl max-w-6xl w-full mx-auto flex flex-col gap-gutter-lg">
        {/* Summary Card */}
        <section className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface-muted">Total Wallet &amp; Vault Assets</span>
            <span className="font-headline text-headline-lg font-mono text-on-surface tabular-nums">
              ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <div className="flex flex-wrap items-center gap-3 font-body text-body-sm text-on-surface-muted pt-1">
              <span>Available: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="font-mono text-mono-sm text-vault-blue hover:underline inline-flex items-center gap-1"
              >
                <span>{formatShortAddress(walletAddress)}</span>
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">content_copy</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openWalletDrawer('generated')}
              className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">south_west</span>
              <span>Deposit</span>
            </button>
            <button
              type="button"
              onClick={() => openWalletDrawer('send')}
              className="min-h-[44px] px-4 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">send</span>
              <span>Send</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('swap')}
              className="min-h-[44px] px-4 py-2 rounded bg-surface-subtle text-on-surface border border-border font-label text-label-md hover:bg-canvas inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">swap_horiz</span>
              <span>Swap</span>
            </button>
          </div>
        </section>

        {/* Multi-Asset Balances */}
        <section className="bg-surface border border-border rounded-md overflow-hidden">
          <header className="px-4 sm:px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">Asset Balances</h2>
              <p className="font-body text-body-sm text-on-surface-muted">
                Quantum-secured liquid tokens with real-time market pricing
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshLivePrices()}
              className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-emerald-ink hover:underline shrink-0"
            >
              <span className="w-2 h-2 rounded-full bg-emerald animate-pulse" aria-hidden="true" />
              <span>{pricesReady ? 'Live' : 'Syncing...'}</span>
            </button>
          </header>

          <div className="divide-y divide-border">
            {cryptoCatalog.map((asset) => {
              const usdVal = assetAllocations[asset.symbol] ?? 0;
              const coinQty = asset.priceUsd > 0 ? usdVal / asset.priceUsd : 0;
              const changePositive = asset.change24hPct === null || asset.change24hPct >= 0;
              return (
                <div
                  key={asset.symbol}
                  className="px-4 sm:px-gutter-lg py-3.5 flex flex-wrap items-center justify-between gap-gutter-md hover:bg-canvas transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-full inline-flex items-center justify-center font-mono text-mono-sm shrink-0 ${asset.badgeClass}`}
                    >
                      {asset.badgeText}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-on-surface">{asset.name}</span>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {formatCoinUsdPrice(asset.priceUsd)} ·{' '}
                        <span className={changePositive ? 'text-emerald-ink' : 'text-alert-red'}>
                          {asset.change24h}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-gutter-md">
                    <div className="text-right">
                      <span className="font-mono text-mono-md text-on-surface tabular-nums block">
                        ${usdVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {coinQty.toFixed(asset.symbol === 'USDC' ? 2 : 6)} {asset.symbol}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openWalletDrawer('generated')}
                      className="min-h-[40px] px-3 py-1.5 rounded border border-border bg-surface text-on-surface font-label text-label-sm hover:bg-surface-subtle"
                    >
                      Deposit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Treasury Deposits */}
        <section className="bg-surface border border-border rounded-md overflow-hidden">
          <header className="px-4 sm:px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between">
            <h2 className="font-title text-title-lg text-on-surface">Recent Deposits</h2>
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="font-label text-label-md text-vault-blue hover:underline"
            >
              View in Profile →
            </button>
          </header>

          {treasuryDeposits.length === 0 ? (
            <div className="p-gutter-lg text-center flex flex-col items-center gap-2">
              <p className="font-body text-body-sm text-on-surface-muted">
                No deposits recorded yet. Use your personal address or Connect Wallet to fund your account.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {treasuryDeposits.slice(0, 6).map((dep) => (
                <div key={dep.id} className="px-4 sm:px-gutter-lg py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-label text-label-md text-on-surface block truncate">
                      {dep.assetSymbol} · {dep.networkLabel}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface-muted block truncate">
                      {dep.timestampUtc} · {formatShortAddress(dep.txHash)}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-mono-md text-emerald-ink tabular-nums block">
                      +${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="font-label text-label-sm text-on-surface-muted">{dep.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </AppShell>
  );
};
