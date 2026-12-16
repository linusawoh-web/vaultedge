import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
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
    claimYield,
    pendingSimulatorPlan,
    clearPendingSimulatorPlan,
    openWalletDrawer,
    openFeatureModal,
    navigate,
    isAdmin,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [assetTab, setAssetTab] = useState<'crypto' | 'nfts'>('crypto');
  const [coinSearch, setCoinSearch] = useState('');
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
    accent: 'cyan' | 'emerald' | 'violet' | 'default';
    onClick: () => void;
  }[] = [
    {
      id: 'send',
      label: 'Send',
      icon: 'arrow_upward',
      accent: 'cyan',
      onClick: () => openWalletDrawer('send'),
    },
    {
      id: 'deposit',
      label: 'Deposit',
      icon: 'arrow_downward',
      accent: 'cyan',
      onClick: () => openWalletDrawer('generated'),
    },
    {
      id: 'backup',
      label: 'Backup',
      icon: 'vpn_key',
      accent: 'violet',
      onClick: () => navigate('defi-wallets'),
    },
    {
      id: 'buy',
      label: 'Buy Crypto',
      icon: 'bolt',
      accent: 'emerald',
      onClick: () => openFeatureModal('buy-crypto'),
    },
    {
      id: 'swap',
      label: 'Swap',
      icon: 'swap_horiz',
      accent: 'cyan',
      onClick: () => navigate('swap'),
    },
    {
      id: 'referrals',
      label: 'Referrals',
      icon: 'group',
      accent: 'default',
      onClick: () => openFeatureModal('referrals'),
    },
    {
      id: 'medbed',
      label: 'Medbed',
      icon: 'medical_services',
      accent: 'violet',
      onClick: () => openFeatureModal('medbed'),
    },
    {
      id: '401k',
      label: '401(k)',
      icon: 'account_balance',
      accent: 'default',
      onClick: () => openFeatureModal('retirement-401k'),
    },
  ];

  return (
    <AppShell title="Wallet" activeNav="dashboard">
      <main
        id="overview"
        className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-5xl w-full mx-auto flex flex-col gap-6"
      >
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading wallet">
            <div className="bg-[#0B0D16] border border-white/10 rounded-[24px] p-6 h-44 animate-pulse" />
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-[#0B0D16] border border-white/10 rounded-2xl h-20 animate-pulse" />
              ))}
            </div>
            <div className="bg-[#0B0D16] border border-white/10 rounded-[24px] h-64 animate-pulse" />
          </div>
        ) : (
          <>
            {isAdmin && (
              <div className="bg-emerald-950/50 text-emerald-100 border border-emerald-400/35 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-title-md text-emerald-400 shrink-0" aria-hidden="true">
                    admin_panel_settings
                  </span>
                  <span className="text-xs sm:text-sm font-medium">
                    <strong className="text-white">Admin Mode Active:</strong> Fund user wallets, approve anti-fraud withdrawals, or manage accounts.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('admin-secops')}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-emerald-400 text-[#05050A] text-xs font-semibold hover:bg-emerald-300 transition-colors whitespace-nowrap shrink-0"
                >
                  Open Admin Console →
                </button>
              </div>
            )}

            {appliedSimBanner && (
              <div className="bg-cyan-950/50 text-cyan-100 border border-cyan-400/30 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium">{appliedSimBanner}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openWalletDrawer('connect')}
                    className="text-xs font-semibold text-cyan-300 underline"
                  >
                    Connect or Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppliedSimBanner(null)}
                    className="text-xs opacity-80 hover:opacity-100"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* 1. Hero Balance Card with Web3 Gradient Atmosphere */}
            <motion.section
              aria-label="Portfolio balance summary"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative rounded-[26px] overflow-hidden border border-white/15 bg-[#0A0C15] px-5 py-7 sm:p-10 flex flex-col items-center text-center gap-3 shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
            >
              {/* Atmospheric mesh aura */}
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                <div className="absolute -left-16 -top-16 w-64 h-64 rounded-full bg-violet-600/20 blur-[90px]" />
                <div className="absolute -right-16 -bottom-16 w-64 h-64 rounded-full bg-cyan-500/20 blur-[90px]" />
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" />
              </div>

              <span className="relative z-10 text-xs uppercase tracking-[0.2em] text-zinc-400">
                Quantum-Protected Portfolio Balance
              </span>

              <div className="relative z-10 flex flex-col items-center gap-1.5">
                <span className="font-display font-bold text-4xl sm:text-5xl font-mono text-white tabular-nums tracking-tight">
                  ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-mono text-xs sm:text-sm text-zinc-400 tabular-nums">
                  {btcPrice > 0
                    ? `≈ ${approxBtc.toFixed(8)} BTC (${stakedWeightPct}% reserved)`
                    : 'Live BTC price syncing...'}
                </span>
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-sm text-zinc-400 pt-1">
                <span>
                  Available Balance:{' '}
                  <strong className="font-mono text-white tabular-nums">
                    ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Network Security:{' '}
                  <strong className="font-mono text-emerald-400 tabular-nums">
                    Post-Quantum Active
                  </strong>
                </span>
              </div>

              {accruedYield >= 0.0001 && (
                <div className="relative z-10 flex items-center justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => void claimYield()}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-white text-[#05050A] text-xs sm:text-sm font-semibold hover:bg-zinc-100 hover:shadow-[0_0_24px_rgba(255,255,255,0.25)] transition-all"
                  >
                    Claim +${accruedYield.toFixed(accruedYield < 1 ? 4 : 2)} Yield
                  </button>
                </div>
              )}
            </motion.section>

            {/* 2. 8-Tile Quick Action Row */}
            <section aria-label="Quick wallet actions">
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 sm:gap-3">
                {quickActions.map((action, idx) => {
                  const iconColor =
                    action.accent === 'emerald'
                      ? 'text-emerald-400'
                      : action.accent === 'violet'
                        ? 'text-violet-300'
                        : action.accent === 'cyan'
                          ? 'text-cyan-300'
                          : 'text-zinc-200';

                  const borderHover =
                    action.accent === 'emerald'
                      ? 'border-emerald-400/30 hover:border-emerald-400/70 hover:shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                      : action.accent === 'violet'
                        ? 'border-violet-400/25 hover:border-violet-400/60 hover:shadow-[0_0_24px_rgba(167,139,250,0.2)]'
                        : 'border-white/10 hover:border-cyan-400/50 hover:shadow-[0_0_24px_rgba(56,189,248,0.16)]';

                  return (
                    <motion.button
                      key={action.id}
                      type="button"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: idx * 0.03 }}
                      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                      whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                      onClick={action.onClick}
                      className={`min-h-[82px] rounded-2xl bg-[#0B0D16]/90 backdrop-blur-md border px-2 py-3 flex flex-col items-center justify-center gap-1.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${borderHover}`}
                    >
                      <span className={`material-symbols-outlined text-title-lg ${iconColor}`} aria-hidden="true">
                        {action.icon}
                      </span>
                      <span className="text-xs font-medium text-zinc-200 leading-tight text-center whitespace-nowrap">
                        {action.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </section>

            {/* 3. Segmented Crypto | NFTs Tabs + Asset List */}
            <section aria-label="Assets and collectibles" className="flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-white/10">
                <div className="flex items-center gap-6" role="tablist" aria-label="Asset type">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={assetTab === 'crypto'}
                    onClick={() => setAssetTab('crypto')}
                    className={`min-h-[44px] pb-2.5 px-1 font-display font-semibold text-base border-b-2 transition-colors whitespace-nowrap ${
                      assetTab === 'crypto'
                        ? 'border-cyan-400 text-white'
                        : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                  >
                    Crypto
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={assetTab === 'nfts'}
                    onClick={() => setAssetTab('nfts')}
                    className={`min-h-[44px] pb-2.5 px-1 font-display font-semibold text-base border-b-2 transition-colors whitespace-nowrap ${
                      assetTab === 'nfts'
                        ? 'border-cyan-400 text-white'
                        : 'border-transparent text-zinc-400 hover:text-white'
                    }`}
                  >
                    NFTs
                  </button>
                </div>

                <div className="flex items-center gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => void refreshLivePrices()}
                    title="Market prices update automatically every 10 seconds without refreshing"
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                    <span>
                      {pricesReady
                        ? `Live Auto-Sync${pricesUpdatedAt ? ` · ${new Date(pricesUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}`
                        : 'Syncing...'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('swap')}
                    className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                  >
                    Swap Coins →
                  </button>
                </div>
              </div>

              {assetTab === 'crypto' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[220px]">
                    <span
                      className="material-symbols-outlined text-body-md text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      type="search"
                      value={coinSearch}
                      onChange={(e) => setCoinSearch(e.target.value)}
                      placeholder={`Search ${cryptoCatalog.length} live cryptocurrencies (BTC, ETH, BNB, TON, SHIB...)`}
                      aria-label="Search cryptocurrencies"
                      className="w-full min-h-[42px] rounded-xl border border-white/10 bg-[#0B0D16] pl-9 pr-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400/50 focus:outline-none"
                    />
                  </div>
                  <span className="font-mono text-xs text-zinc-400 whitespace-nowrap">
                    {cryptoCatalog.length} live assets
                  </span>
                </div>
              )}

              <AnimatePresence mode="wait">
                {assetTab === 'crypto' ? (
                  <motion.div
                    key="tab-crypto"
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex flex-col gap-2.5"
                  >
                    {cryptoCatalog
                      .filter((asset) => {
                        const q = coinSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          asset.name.toLowerCase().includes(q) ||
                          asset.symbol.toLowerCase().includes(q)
                        );
                      })
                      .map((asset, idx) => {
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
                        <motion.article
                          key={asset.symbol}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.25, delay: Math.min(idx * 0.02, 0.24) }}
                          whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                          className="bg-[#0B0D16]/90 backdrop-blur-md border border-white/10 hover:border-cyan-400/45 rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-all"
                        >
                          <button
                            type="button"
                            onClick={() => openWalletDrawer('generated')}
                            className="flex items-center gap-3.5 min-w-0 text-left flex-1"
                          >
                            <span
                              className={`w-10 h-10 rounded-full inline-flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${asset.badgeClass}`}
                            >
                              {asset.badgeText}
                            </span>
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-sm sm:text-base text-white truncate">
                                  {asset.name}
                                </span>
                                <span className="font-mono text-xs text-zinc-400">
                                  {asset.symbol}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-400">
                                <span className="font-mono tabular-nums text-zinc-200">
                                  {formatCoinUsdPrice(livePrice)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-mono ${
                                    changePositive ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {asset.change24h}
                                </span>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <span className="font-mono text-sm sm:text-base font-semibold text-white tabular-nums block">
                                ${totalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                              <span className="font-mono text-xs text-zinc-400 tabular-nums block">
                                {formatCoinAmount(totalCoins, asset.symbol)} {asset.symbol}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => openWalletDrawer('generated')}
                              aria-label={`Deposit ${asset.name}`}
                              className="hidden sm:inline-flex min-h-[38px] px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white hover:text-[#05050A] transition-colors"
                            >
                              Deposit
                            </button>
                          </div>
                        </motion.article>
                      );
                    })}
                  </motion.div>
                ) : (
                  <motion.div
                    key="tab-nfts"
                    initial={shouldReduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="bg-[#0B0D16]/90 border border-white/15 rounded-2xl p-6 flex flex-col gap-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                      <div className="flex items-center gap-3.5">
                        <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-600/40 to-cyan-500/30 border border-white/15 flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-title-lg text-cyan-300" aria-hidden="true">
                            verified_user
                          </span>
                        </span>
                        <div>
                          <h3 className="font-semibold text-base text-white">
                            Webthreeledgerbackup Quantum Pass #001
                          </h3>
                          <p className="text-xs text-zinc-400">
                            Post-quantum verified credential bound to your MPC enclave account
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-emerald-400 shrink-0">
                        Active Credential
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs sm:text-sm text-zinc-400">
                        Connect an external wallet or route ERC-721 / SPL collectibles into your account to inspect them here.
                      </span>
                      <button
                        type="button"
                        onClick={() => openWalletDrawer('connect')}
                        className="min-h-[42px] px-5 py-2 rounded-full bg-white text-[#05050A] text-xs font-semibold hover:bg-zinc-100 transition-colors"
                      >
                        Connect External Wallet
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
};
