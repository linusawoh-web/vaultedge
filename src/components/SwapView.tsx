import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CryptoAssetSymbol, useVault } from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
import { AppShell } from './AppShell';

export const SwapView: React.FC = () => {
  const {
    cryptoCatalog,
    assetAllocations,
    liquidBalance,
    executeSwap,
    openWalletDrawer,
    navigate,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [fromAsset, setFromAsset] = useState<CryptoAssetSymbol>('USDC');
  const [toAsset, setToAsset] = useState<CryptoAssetSymbol>('BTC');
  const [usdAmount, setUsdAmount] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [flipCount, setFlipCount] = useState(0);

  const fromMeta = cryptoCatalog.find((c) => c.symbol === fromAsset) ?? cryptoCatalog[3];
  const toMeta = cryptoCatalog.find((c) => c.symbol === toAsset) ?? cryptoCatalog[0];
  const availableUsd = assetAllocations[fromAsset] ?? 0;
  const parsedUsd = parseFloat(usdAmount) || 0;
  const estimatedReceiveCoins = parsedUsd > 0 && toMeta.priceUsd > 0 ? parsedUsd / toMeta.priceUsd : 0;

  const handleFlip = () => {
    setFromAsset(toAsset);
    setToAsset(fromAsset);
    setFlipCount((c) => c + 1);
    setErrorMsg('');
  };

  const handleSwapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await executeSwap(fromAsset, toAsset, parsedUsd);
    setSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <AppShell title="Quantum Swap" activeNav="swap">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-3xl w-full mx-auto flex flex-col gap-6">
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-[24px] p-5 sm:p-8 flex flex-col gap-6 shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
            aria-hidden="true"
          />

          <header className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div>
              <h2 className="font-display font-bold text-xl text-white">Instant Multi-Asset Swap</h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                Convert your liquid balances across {cryptoCatalog.length} live Web3 assets with 0% protocol spread
              </p>
            </div>
            <span className="font-mono text-xs sm:text-sm text-emerald-400 tabular-nums">
              Liquid Total: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </header>

          {liquidBalance <= 0 ? (
            <div className="bg-[#06070D] border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-semibold text-base text-white">No liquid balance to swap yet</span>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Deposit funds or connect your external wallet first, then swap instantly between any supported coin.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openWalletDrawer('generated')}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-white text-[#05050A] text-xs sm:text-sm font-semibold hover:bg-zinc-100 transition-colors"
                >
                  Deposit Funds
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSwapSubmit(e)} className="flex flex-col gap-4">
              {/* From Asset */}
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">From Asset</span>
                  <button
                    type="button"
                    onClick={() => {
                      setUsdAmount(String(availableUsd));
                      setErrorMsg('');
                    }}
                    className="font-mono text-xs text-cyan-300 hover:underline"
                  >
                    Max: ${availableUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <select
                    aria-label="From coin"
                    value={fromAsset}
                    onChange={(e) => {
                      setFromAsset(e.target.value as CryptoAssetSymbol);
                      setErrorMsg('');
                    }}
                    className="sm:col-span-5 min-h-[46px] rounded-xl border border-white/15 bg-[#0B0D16] px-3 py-2 text-xs sm:text-sm text-white"
                  >
                    {cryptoCatalog.map((item) => (
                      <option key={item.symbol} value={item.symbol}>
                        {item.symbol} · {item.name} (${(assetAllocations[item.symbol] ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })})
                      </option>
                    ))}
                  </select>
                  <div className="sm:col-span-7 relative flex items-center">
                    <span className="absolute left-3.5 font-mono text-sm text-zinc-400">$</span>
                    <input
                      aria-label="Swap USD amount"
                      type="number"
                      min="1"
                      step="any"
                      value={usdAmount}
                      onChange={(e) => {
                        setUsdAmount(e.target.value);
                        setErrorMsg('');
                      }}
                      className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#0B0D16] pl-8 pr-3.5 py-2 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <span className="font-mono text-xs text-zinc-400 tabular-nums">
                  ≈ {formatCoinAmount(parsedUsd > 0 && fromMeta.priceUsd > 0 ? parsedUsd / fromMeta.priceUsd : 0, fromAsset)} {fromAsset} @{' '}
                  {formatCoinUsdPrice(fromMeta.priceUsd)}
                </span>
              </div>

              {/* Flip Button */}
              <div className="flex justify-center -my-2 z-10">
                <motion.button
                  type="button"
                  onClick={handleFlip}
                  animate={shouldReduceMotion ? undefined : { rotate: flipCount * 180 }}
                  transition={{ duration: 0.25 }}
                  aria-label="Reverse swap assets"
                  className="w-11 h-11 rounded-full bg-[#0B0D16] border border-white/20 text-cyan-300 hover:border-cyan-400 flex items-center justify-center shadow-lg"
                >
                  <span className="material-symbols-outlined">swap_vert</span>
                </motion.button>
              </div>

              {/* To Asset */}
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Receive Asset</span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    Current: ${(assetAllocations[toAsset] ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <select
                    aria-label="Receive coin"
                    value={toAsset}
                    onChange={(e) => {
                      setToAsset(e.target.value as CryptoAssetSymbol);
                      setErrorMsg('');
                    }}
                    className="sm:col-span-5 min-h-[46px] rounded-xl border border-white/15 bg-[#0B0D16] px-3 py-2 text-xs sm:text-sm text-white"
                  >
                    {cryptoCatalog.map((item) => (
                      <option key={item.symbol} value={item.symbol}>
                        {item.symbol} · {item.name} ({formatCoinUsdPrice(item.priceUsd)})
                      </option>
                    ))}
                  </select>
                  <div className="sm:col-span-7 min-h-[46px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 flex items-center justify-between">
                    <span className="font-mono text-sm text-emerald-400 tabular-nums">
                      {toMeta.priceUsd > 0 ? `${formatCoinAmount(estimatedReceiveCoins, toAsset)} ${toAsset}` : 'Syncing price...'}
                    </span>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      ${parsedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/5 text-xs sm:text-sm font-medium text-white hover:bg-white/10"
                >
                  Back to Home
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] px-7 py-2.5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 transition-all"
                >
                  {submitting ? 'Swapping...' : `Swap ${fromAsset} → ${toAsset}`}
                </button>
              </div>
            </form>
          )}
        </motion.section>
      </main>
    </AppShell>
  );
};
