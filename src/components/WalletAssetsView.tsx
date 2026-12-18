import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
import { formatShortAddress } from '../utils/wallet';
import { AppShell } from './AppShell';
import { CoinLogo } from './CoinLogo';

export const WalletAssetsView: React.FC = () => {
  const {
    cryptoCatalog,
    pricesReady,
    pricesUpdatedAt,
    refreshLivePrices,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    assetAllocations,
    treasuryDeposits,
    withdrawalRequests,
    openWalletDrawer,
    openProfileSection,
    navigate,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [coinSearch, setCoinSearch] = useState('');
  const totalPortfolioUsd = liquidBalance + totalStakedUsd + accruedYield;
  const filteredCoins = cryptoCatalog.filter((asset) => {
    const q = coinSearch.trim().toLowerCase();
    if (!q) return true;
    return asset.name.toLowerCase().includes(q) || asset.symbol.toLowerCase().includes(q);
  });

  return (
    <AppShell title="Wallet & Holdings" activeNav="wallet">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-6xl w-full mx-auto flex flex-col gap-6">
        {/* Summary Card with Web3 Gradient Glow */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden bg-[#0A0C15] border border-white/15 rounded-[24px] p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-[0_20px_60px_rgba(0,0,0,0.6)]"
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute -left-16 top-0 w-56 h-56 rounded-full bg-cyan-500/15 blur-[80px]" />
            <div className="absolute -right-16 bottom-0 w-56 h-56 rounded-full bg-violet-600/20 blur-[80px]" />
          </div>

          <div className="relative z-10 flex flex-col gap-1">
            <span className="text-xs uppercase tracking-[0.18em] text-zinc-400">
              Total Wallet &amp; Vault Assets
            </span>
            <span className="font-display font-bold text-3xl sm:text-4xl font-mono text-white tabular-nums">
              ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-zinc-400 pt-1">
              <span>
                Available:{' '}
                <strong className="font-mono text-white tabular-nums">
                  ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-medium">Post-Quantum Secured</span>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openWalletDrawer('generated')}
              className="min-h-[44px] px-5 py-2 rounded-full bg-white text-[#05050A] text-xs sm:text-sm font-semibold hover:bg-zinc-100 inline-flex items-center gap-1.5 transition-all"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">south_west</span>
              <span>Deposit</span>
            </button>
            <button
              type="button"
              onClick={() => openWalletDrawer('send')}
              className="min-h-[44px] px-5 py-2 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 text-xs sm:text-sm font-semibold hover:bg-cyan-500/25 inline-flex items-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">send</span>
              <span>Send</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('swap')}
              className="min-h-[44px] px-5 py-2 rounded-full bg-white/5 text-white border border-white/15 text-xs sm:text-sm font-semibold hover:bg-white/10 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">swap_horiz</span>
              <span>Swap</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('stake')}
              className="min-h-[44px] px-5 py-2 rounded-full bg-white/5 text-white border border-white/15 text-xs sm:text-sm font-semibold hover:bg-white/10 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">trending_up</span>
              <span>Stake</span>
            </button>
          </div>
        </motion.section>

        {/* Multi-Asset Balances */}
        <section className="bg-[#0B0D16]/90 border border-white/15 rounded-[24px] overflow-hidden">
          <header className="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-semibold text-lg text-white">
                Asset Balances ({cryptoCatalog.length} Coins)
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400">
                Quantum-secured liquid tokens with zero-refresh live auto-updating prices
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={coinSearch}
                onChange={(e) => setCoinSearch(e.target.value)}
                placeholder="Filter coins..."
                aria-label="Filter wallet coins"
                className="min-h-[38px] rounded-full border border-white/15 bg-[#06070D] px-3.5 py-1 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void refreshLivePrices()}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400 hover:underline shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                <span>
                  {pricesReady
                    ? `Live Auto-Sync${pricesUpdatedAt ? ` · ${new Date(pricesUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : ''}`
                    : 'Syncing...'}
                </span>
              </button>
            </div>
          </header>

          <div className="divide-y divide-white/10">
            {filteredCoins.map((asset, idx) => {
              const usdVal = assetAllocations[asset.symbol] ?? 0;
              const coinQty = asset.priceUsd > 0 ? usdVal / asset.priceUsd : 0;
              const changePositive = asset.change24hPct === null || asset.change24hPct >= 0;
              return (
                <motion.div
                  key={asset.symbol}
                  initial={shouldReduceMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.02, 0.25) }}
                  className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CoinLogo symbol={asset.symbol} size="md" />
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold text-sm sm:text-base text-white">{asset.name}</span>
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        <span className="text-zinc-200">{formatCoinUsdPrice(asset.priceUsd)}</span> ·{' '}
                        <span className={changePositive ? 'text-emerald-400' : 'text-rose-400'}>
                          {asset.change24h}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="font-mono text-sm sm:text-base font-semibold text-white tabular-nums block">
                        ${usdVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        {formatCoinAmount(coinQty, asset.symbol)} {asset.symbol}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openWalletDrawer('generated')}
                      className="min-h-[38px] px-4 py-1.5 rounded-full border border-white/15 bg-white/5 text-xs font-medium text-white hover:bg-white hover:text-[#05050A] transition-colors"
                    >
                      Deposit
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Withdrawals & Anti-Fraud Status */}
        {withdrawalRequests.length > 0 && (
          <section className="bg-[#0B0D16]/90 border border-white/15 rounded-[24px] overflow-hidden">
            <header className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-semibold text-lg text-white">Withdrawals &amp; Anti-Fraud Review</h2>
                <p className="text-xs text-zinc-400">
                  Outbound transfers are screened by SecOps anti-fraud verification before release
                </p>
              </div>
              <span className="font-mono text-xs text-cyan-300">{withdrawalRequests.length} total</span>
            </header>
            <div className="divide-y divide-white/10">
              {withdrawalRequests.slice(0, 6).map((wd) => (
                <div key={wd.id} className="px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CoinLogo symbol={wd.assetSymbol} size="sm" />
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-medium text-white block truncate">
                        {formatCoinAmount(wd.coinAmount, wd.assetSymbol)} {wd.assetSymbol} → {formatShortAddress(wd.recipientAddress)}
                      </span>
                      <span className="font-mono text-xs text-zinc-400 block truncate">
                        {wd.timestampUtc} · {wd.reviewNote || wd.riskReason}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm text-white tabular-nums">
                      ${wd.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        wd.status === 'Approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                          : wd.status === 'Rejected'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                      }`}
                    >
                      {wd.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent Deposits */}
        <section className="bg-[#0B0D16]/90 border border-white/15 rounded-[24px] overflow-hidden">
          <header className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="font-display font-semibold text-lg text-white">Recent Deposits</h2>
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="text-xs font-semibold text-cyan-300 hover:underline"
            >
              View in Profile →
            </button>
          </header>

          {treasuryDeposits.length === 0 ? (
            <div className="p-6 text-center flex flex-col items-center gap-2">
              <p className="text-xs sm:text-sm text-zinc-400">
                No deposits recorded yet. Deposit funds or connect an external wallet to fund your account.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {treasuryDeposits.slice(0, 6).map((dep) => (
                <div key={dep.id} className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CoinLogo symbol={dep.assetSymbol} size="sm" />
                    <div className="min-w-0">
                      <span className="text-xs sm:text-sm font-medium text-white block truncate">
                        {dep.assetSymbol} · {dep.networkLabel}
                      </span>
                      <span className="font-mono text-xs text-zinc-400 block truncate">
                        {dep.timestampUtc} · {formatShortAddress(dep.txHash)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums block ${
                        dep.status === 'Confirmed'
                          ? 'text-emerald-400'
                          : dep.status === 'Rejected'
                            ? 'text-rose-400 line-through'
                            : 'text-amber-300'
                      }`}
                    >
                      +${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                        dep.status === 'Confirmed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : dep.status === 'Rejected'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {dep.status}
                    </span>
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
