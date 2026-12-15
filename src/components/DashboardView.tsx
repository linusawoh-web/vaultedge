import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { formatCoinUsdPrice } from '../utils/cryptoPrices';
import { formatShortAddress } from '../utils/wallet';
import { AppShell } from './AppShell';

export const DashboardView: React.FC = () => {
  const {
    vaults,
    cryptoCatalog,
    pricesReady,
    pricesUpdatedAt,
    refreshLivePrices,
    dataLoading,
    vaultReady,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    assetAllocations,
    walletAddress,
    claimYield,
    loadDemoSandboxFunds,
    securityScore,
    pendingSimulatorPlan,
    clearPendingSimulatorPlan,
    openWalletDrawer,
    openFeatureModal,
    openProfileSection,
    navigate,
  } = useVault();

  const [assetTab, setAssetTab] = useState<'crypto' | 'nfts'>('crypto');
  const [appliedSimBanner, setAppliedSimBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!vaultReady || !pendingSimulatorPlan) return;
    setAppliedSimBanner(
      `Loaded simulator plan: ${pendingSimulatorPlan.asset} ($${pendingSimulatorPlan.amount.toLocaleString('en-US')})`
    );
    clearPendingSimulatorPlan();
  }, [vaultReady, pendingSimulatorPlan, clearPendingSimulatorPlan]);

  const totalPortfolioUsd = liquidBalance + totalStakedUsd + accruedYield;
  const btcPrice = cryptoCatalog.find((c) => c.symbol === 'BTC')?.priceUsd ?? 0;
  const approxBtc = btcPrice > 0 ? totalPortfolioUsd / btcPrice : 0;
  const stakedWeightPct =
    totalPortfolioUsd > 0 ? Math.round((totalStakedUsd / totalPortfolioUsd) * 100) : 0;

  const quickActions: {
    id: string;
    label: string;
    icon: string;
    variant: 'default' | 'emerald' | 'dark';
    onClick: () => void;
  }[] = [
    {
      id: 'send',
      label: 'Send',
      icon: 'arrow_upward',
      variant: 'default',
      onClick: () => openWalletDrawer('send'),
    },
    {
      id: 'deposit',
      label: 'Deposit',
      icon: 'arrow_downward',
      variant: 'default',
      onClick: () => openWalletDrawer('generated'),
    },
    {
      id: 'backup',
      label: 'Backup',
      icon: 'vpn_key',
      variant: 'default',
      onClick: () => navigate('defi-wallets'),
    },
    {
      id: 'buy',
      label: 'Buy Crypto',
      icon: 'bolt',
      variant: 'emerald',
      onClick: () => openFeatureModal('buy-crypto'),
    },
    {
      id: 'swap',
      label: 'Swap',
      icon: 'swap_horiz',
      variant: 'default',
      onClick: () => navigate('swap'),
    },
    {
      id: 'referrals',
      label: 'Referrals',
      icon: 'group',
      variant: 'default',
      onClick: () => openFeatureModal('referrals'),
    },
    {
      id: 'medbed',
      label: 'Medbed',
      icon: 'medical_services',
      variant: 'dark',
      onClick: () => openFeatureModal('medbed'),
    },
    {
      id: '401k',
      label: '401(k)',
      icon: 'account_balance',
      variant: 'default',
      onClick: () => openFeatureModal('retirement-401k'),
    },
  ];

  return (
    <AppShell title="Wallet" activeNav="dashboard">
      <main
        id="overview"
        className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-24 lg:pb-gutter-xl max-w-5xl w-full mx-auto flex flex-col gap-gutter-lg"
      >
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading wallet">
            <div className="bg-surface border border-border rounded-md p-gutter-lg h-44 animate-pulse" />
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-surface border border-border rounded-md h-20 animate-pulse" />
              ))}
            </div>
            <div className="bg-surface border border-border rounded-md h-64 animate-pulse" />
          </div>
        ) : (
          <>
            {appliedSimBanner && (
              <div className="bg-vault-blue-container text-on-vault-blue-container border border-vault-blue rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-label-md">{appliedSimBanner}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openWalletDrawer('generated')}
                    className="font-label text-label-md underline"
                  >
                    Open Deposit Address
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppliedSimBanner(null)}
                    className="font-label text-label-sm opacity-80 hover:opacity-100"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* 1. Centered Hero Balance Header (Webthreeledgerbackup UI/UX) */}
            <section
              aria-label="Portfolio balance summary"
              className="bg-surface border border-border rounded-md px-4 py-6 sm:p-gutter-xl flex flex-col items-center text-center gap-3"
            >
              <span className="font-label text-label-md text-on-surface-muted">
                Quantum-Protected Portfolio Balance
              </span>

              <div className="flex flex-col items-center gap-1">
                <span className="font-headline text-display-md sm:text-display-lg font-mono text-on-surface tabular-nums">
                  ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {btcPrice > 0
                    ? `≈ ${approxBtc.toFixed(8)} BTC (${stakedWeightPct}% reserved)`
                    : 'Live BTC price syncing...'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-body-sm text-on-surface-muted pt-1">
                <span>
                  Available Balance:{' '}
                  <strong className="font-mono text-on-surface tabular-nums">
                    ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Network Security:{' '}
                  <strong className="font-mono text-emerald-ink tabular-nums">
                    Post-Quantum Active
                  </strong>
                </span>
              </div>

              {(totalPortfolioUsd <= 0 || accruedYield >= 0.0001) && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {totalPortfolioUsd <= 0 && (
                    <button
                      type="button"
                      onClick={() => void loadDemoSandboxFunds()}
                      className="min-h-[40px] px-4 py-1.5 rounded bg-surface-subtle border border-border font-label text-label-md text-on-surface hover:border-vault-blue"
                    >
                      Load $25k Demo Sandbox
                    </button>
                  )}
                  {accruedYield >= 0.0001 && (
                    <button
                      type="button"
                      onClick={() => void claimYield()}
                      className="min-h-[40px] px-4 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
                    >
                      Claim +${accruedYield.toFixed(accruedYield < 1 ? 4 : 2)} Yield
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* 2. 8-Tile Quick Action Row */}
            <section aria-label="Quick wallet actions">
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 sm:gap-3">
                {quickActions.map((action) => {
                  const tileClasses =
                    action.variant === 'dark'
                      ? 'bg-on-surface text-surface border-on-surface hover:opacity-90'
                      : action.variant === 'emerald'
                        ? 'bg-surface text-emerald-ink border-emerald/40 hover:border-emerald'
                        : 'bg-surface text-on-surface border-border hover:border-vault-blue';

                  const iconColor =
                    action.variant === 'dark'
                      ? 'text-surface'
                      : action.variant === 'emerald'
                        ? 'text-emerald-ink'
                        : 'text-vault-blue';

                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={action.onClick}
                      className={`min-h-[78px] rounded-md border px-2 py-3 flex flex-col items-center justify-center gap-1.5 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${tileClasses}`}
                    >
                      <span className={`material-symbols-outlined text-title-lg ${iconColor}`} aria-hidden="true">
                        {action.icon}
                      </span>
                      <span className="font-label text-label-sm leading-tight text-center whitespace-nowrap">
                        {action.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Segmented Crypto | NFTs Tabs + Asset List */}
            <section aria-label="Assets and collectibles" className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-border">
                <div className="flex items-center gap-6" role="tablist" aria-label="Asset type">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={assetTab === 'crypto'}
                    onClick={() => setAssetTab('crypto')}
                    className={`min-h-[44px] pb-2.5 px-1 font-title text-title-md border-b-2 transition-colors whitespace-nowrap ${
                      assetTab === 'crypto'
                        ? 'border-vault-blue text-on-surface'
                        : 'border-transparent text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Crypto
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={assetTab === 'nfts'}
                    onClick={() => setAssetTab('nfts')}
                    className={`min-h-[44px] pb-2.5 px-1 font-title text-title-md border-b-2 transition-colors whitespace-nowrap ${
                      assetTab === 'nfts'
                        ? 'border-vault-blue text-on-surface'
                        : 'border-transparent text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    NFTs
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void refreshLivePrices()}
                    title={pricesUpdatedAt ? `Updated ${new Date(pricesUpdatedAt).toLocaleTimeString()}` : 'Refresh live market prices'}
                    className="inline-flex items-center gap-1 font-mono text-mono-sm text-emerald-ink hover:underline whitespace-nowrap"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald animate-pulse" aria-hidden="true" />
                    <span>{pricesReady ? 'Live Market' : 'Syncing...'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('swap')}
                    className="font-label text-label-md text-vault-blue hover:underline whitespace-nowrap"
                  >
                    Swap Coins →
                  </button>
                </div>
              </div>

              {assetTab === 'crypto' ? (
                <div className="flex flex-col gap-2.5">
                  {cryptoCatalog.map((asset) => {
                    const liquidUsd = assetAllocations[asset.symbol] ?? 0;
                    const stakedPool = asset.stakeableSymbol
                      ? vaults.find((v) => v.symbol === asset.stakeableSymbol)
                      : undefined;
                    const stakedUsd = stakedPool?.usdBalance ?? 0;
                    const totalUsd = liquidUsd + stakedUsd;
                    const livePrice = asset.priceUsd > 0 ? asset.priceUsd : stakedPool?.tokenPriceUsd ?? 0;
                    const totalCoins = livePrice > 0 ? totalUsd / livePrice : 0;
                    const changePositive = asset.change24hPct === null || asset.change24hPct >= 0;

                    return (
                      <article
                        key={asset.symbol}
                        className="bg-surface border border-border rounded-md px-4 py-3.5 flex items-center justify-between gap-3 hover:border-vault-blue/60 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => openWalletDrawer('generated')}
                          className="flex items-center gap-3 min-w-0 text-left flex-1"
                        >
                          <span
                            className={`w-10 h-10 rounded-full inline-flex items-center justify-center font-mono text-mono-sm shrink-0 ${asset.badgeClass}`}
                          >
                            {asset.badgeText}
                          </span>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-title text-title-md text-on-surface truncate">
                                {asset.name}
                              </span>
                              <span className="font-mono text-mono-sm text-on-surface-muted">
                                {asset.symbol}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 text-body-sm text-on-surface-muted">
                              <span className="font-mono text-mono-sm tabular-nums">
                                {formatCoinUsdPrice(livePrice)}
                              </span>
                              <span
                                className={`font-mono text-mono-sm ${
                                  changePositive ? 'text-emerald-ink' : 'text-alert-red'
                                }`}
                              >
                                {asset.change24h}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <span className="font-mono text-title-md text-on-surface tabular-nums block">
                              ${totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums block">
                              {totalCoins.toFixed(asset.symbol === 'USDC' ? 2 : 6)} {asset.symbol}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openWalletDrawer('generated')}
                            aria-label={`Deposit ${asset.name}`}
                            className="hidden sm:inline-flex min-h-[40px] px-3 py-1.5 rounded bg-surface-subtle border border-border font-label text-label-sm text-on-surface hover:border-vault-blue"
                          >
                            Deposit
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-gutter-sm border-b border-border">
                    <div className="flex items-center gap-3">
                      <span className="w-12 h-12 rounded-md bg-vault-blue-container text-on-vault-blue-container border border-border flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          verified_user
                        </span>
                      </span>
                      <div>
                        <h3 className="font-title text-title-md text-on-surface">
                          Webthreeledgerbackup Quantum Pass #001
                        </h3>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          Soulbound Recovery Shield credential bound to {formatShortAddress(walletAddress)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-mono-sm text-emerald-ink shrink-0">
                      Shield {securityScore}/100
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Send external ERC-721 / SPL collectibles directly to your MPC address to display them here.
                    </span>
                    <button
                      type="button"
                      onClick={() => openWalletDrawer('generated')}
                      className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
                    >
                      Receive NFT via Deposit Address
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* 4. Compact Quantum Security & Guidance Strip */}
            <section
              aria-label="Account protection status"
              className="bg-surface border border-border rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-md bg-emerald-container text-on-emerald-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    shield_lock
                  </span>
                </span>
                <div className="min-w-0">
                  <span className="font-title text-title-md text-on-surface block">
                    Recovery Shield {securityScore}/100
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    {securityScore === 100
                      ? 'Quantum passkey, seed phrase backup, and Security PIN are active.'
                      : 'Manage your Seed Phrase backup, Security PIN, and Activity & Audits in Profile.'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openProfileSection('activity')}
                  className="min-h-[40px] px-3.5 py-1.5 rounded border border-border bg-surface-subtle font-label text-label-md text-on-surface hover:bg-canvas"
                >
                  Activity &amp; Audits
                </button>
                <button
                  type="button"
                  onClick={() => navigate('profile')}
                  className="min-h-[40px] px-3.5 py-1.5 rounded bg-vault-blue-container text-on-vault-blue-container font-label text-label-md hover:opacity-90"
                >
                  Profile Settings
                </button>
              </div>
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
};
