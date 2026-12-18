import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CryptoAssetSymbol, useVault } from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
import { AppShell } from './AppShell';
import { CoinLogo, CoinPicker } from './CoinLogo';

interface SwapReceipt {
  fromSymbol: string;
  toSymbol: string;
  fromCoinAmount: string;
  toCoinAmount: string;
  usdAmount: number;
}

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
  const [fromAsset, setFromAsset] = useState<CryptoAssetSymbol>('ETH');
  const [toAsset, setToAsset] = useState<CryptoAssetSymbol>('BTC');
  const [swapUsdAmount, setSwapUsdAmount] = useState('100');
  const [swapping, setSwapping] = useState(false);
  const [swapError, setSwapError] = useState('');
  const [receipt, setReceipt] = useState<SwapReceipt | null>(null);

  const fromMeta = useMemo(
    () => cryptoCatalog.find((c) => c.symbol === fromAsset) ?? cryptoCatalog[0],
    [cryptoCatalog, fromAsset]
  );
  const toMeta = useMemo(
    () => cryptoCatalog.find((c) => c.symbol === toAsset) ?? cryptoCatalog[1] ?? cryptoCatalog[0],
    [cryptoCatalog, toAsset]
  );

  const fromAvailableUsd = assetAllocations[fromAsset] ?? 0;
  const fromPriceUsd = fromMeta?.priceUsd ?? 0;
  const toPriceUsd = toMeta?.priceUsd ?? 0;
  const parsedUsd = parseFloat(swapUsdAmount) || 0;

  const fromCoinPreview = fromPriceUsd > 0 ? parsedUsd / fromPriceUsd : 0;
  const toCoinPreview = toPriceUsd > 0 ? parsedUsd / toPriceUsd : 0;
  const exchangeRate = fromPriceUsd > 0 && toPriceUsd > 0 ? fromPriceUsd / toPriceUsd : 0;
  const fromAvailableCoins = fromPriceUsd > 0 ? fromAvailableUsd / fromPriceUsd : 0;

  const handleFlip = () => {
    setFromAsset(toAsset);
    setToAsset(fromAsset);
    setSwapError('');
  };

  const handleSwapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSwapError('');
    if (fromAsset === toAsset) {
      setSwapError('Select two different cryptocurrencies to swap.');
      return;
    }
    if (!Number.isFinite(parsedUsd) || parsedUsd <= 0) {
      setSwapError('Enter a swap amount greater than $0.00.');
      return;
    }
    if (parsedUsd > fromAvailableUsd) {
      setSwapError(
        `Insufficient ${fromAsset} balance ($${fromAvailableUsd.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} available).`
      );
      return;
    }

    const snapshotFromCoins = formatCoinAmount(fromCoinPreview, fromAsset);
    const snapshotToCoins = formatCoinAmount(toCoinPreview, toAsset);

    setSwapping(true);
    const res = await executeSwap(fromAsset, toAsset, parsedUsd);
    setSwapping(false);

    if (res.ok) {
      setReceipt({
        fromSymbol: fromAsset,
        toSymbol: toAsset,
        fromCoinAmount: snapshotFromCoins,
        toCoinAmount: snapshotToCoins,
        usdAmount: parsedUsd,
      });
    } else if (res.error) {
      setSwapError(res.error);
    }
  };

  return (
    <AppShell title="Quantum Swap" activeNav="swap">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-3xl w-full mx-auto flex flex-col gap-6">
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-[24px] p-5 sm:p-8 flex flex-col gap-6 shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
            aria-hidden="true"
          />

          <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="font-display font-bold text-xl text-white">
                Instant Multi-Asset Swap
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                Zero-spread rebalancing across {cryptoCatalog.length} live cryptocurrencies at market oracle rates
              </p>
            </div>
            <span className="font-mono text-xs sm:text-sm text-emerald-400 tabular-nums">
              Liquid Total: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </header>

          {liquidBalance <= 0 ? (
            <div className="bg-[#06070D] border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-semibold text-base text-white">No liquid balance available to swap</span>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Deposit funds into your wallet first to swap seamlessly across supported cryptocurrencies.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openWalletDrawer('generated')}
                className="min-h-[44px] px-5 py-2 rounded-full bg-white text-[#05050A] text-xs sm:text-sm font-semibold hover:bg-zinc-100 transition-colors shrink-0 whitespace-nowrap"
              >
                Deposit Funds
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSwapSubmit(e)} className="flex flex-col gap-4">
              {/* From Asset Box */}
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">You Pay (From Asset)</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSwapUsdAmount(fromAvailableUsd > 0 ? String(fromAvailableUsd) : '0');
                      setSwapError('');
                    }}
                    className="font-mono text-xs text-cyan-300 hover:underline tabular-nums"
                  >
                    Available: ${fromAvailableUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (
                    {formatCoinAmount(fromAvailableCoins, fromAsset)} {fromAsset}) · Max
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-6">
                    <CoinPicker
                      id="swap-from-coin"
                      ariaLabel="Select asset to swap from"
                      value={fromAsset}
                      onChange={(sym) => {
                        setFromAsset(sym);
                        if (sym === toAsset) {
                          const alt = cryptoCatalog.find((c) => c.symbol !== sym)?.symbol;
                          if (alt) setToAsset(alt);
                        }
                        setSwapError('');
                      }}
                      coins={cryptoCatalog}
                      balances={assetAllocations}
                    />
                  </div>
                  <div className="sm:col-span-6 flex flex-col gap-1">
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 font-mono text-sm text-zinc-400" aria-hidden="true">
                        $
                      </span>
                      <input
                        aria-label="Swap USD amount"
                        type="number"
                        min="0.01"
                        step="any"
                        value={swapUsdAmount}
                        onChange={(e) => {
                          setSwapUsdAmount(e.target.value);
                          setSwapError('');
                        }}
                        placeholder="0.00"
                        className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#0B0D16] pl-8 pr-3.5 py-2 font-mono text-base text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <span className="font-mono text-[11px] text-zinc-400 text-right tabular-nums">
                      ≈ {formatCoinAmount(fromCoinPreview, fromAsset)} {fromAsset}
                    </span>
                  </div>
                </div>
              </div>

              {/* Flip Direction Button */}
              <div className="flex justify-center -my-2 relative z-10">
                <button
                  type="button"
                  onClick={handleFlip}
                  aria-label="Flip swap direction"
                  className="w-11 h-11 rounded-full bg-[#0B0D16] border border-white/20 text-cyan-300 hover:border-cyan-400 hover:text-white flex items-center justify-center shadow-lg transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md">swap_vert</span>
                </button>
              </div>

              {/* To Asset Box */}
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">You Receive (To Asset)</span>
                  <span className="font-mono text-xs text-zinc-400 tabular-nums">
                    Current: ${(assetAllocations[toAsset] ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {toAsset}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-6">
                    <CoinPicker
                      id="swap-to-coin"
                      ariaLabel="Select asset to receive"
                      value={toAsset}
                      onChange={(sym) => {
                        setToAsset(sym);
                        setSwapError('');
                      }}
                      coins={cryptoCatalog}
                      balances={assetAllocations}
                    />
                  </div>
                  <div className="sm:col-span-6 bg-[#0B0D16] border border-white/10 rounded-xl px-3.5 py-2.5 flex flex-col items-end justify-center min-h-[46px]">
                    <span className="font-mono text-base font-semibold text-emerald-400 tabular-nums">
                      +{formatCoinAmount(toCoinPreview, toAsset)} {toAsset}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                      ≈ ${parsedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Oracle Quote Breakdown */}
              <div className="bg-[#06070D] border border-white/10 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
                <span>
                  Rate:{' '}
                  <strong className="text-white tabular-nums">
                    {exchangeRate > 0
                      ? `1 ${fromAsset} ≈ ${formatCoinAmount(exchangeRate, toAsset)} ${toAsset}`
                      : `${formatCoinUsdPrice(fromPriceUsd)} / ${formatCoinUsdPrice(toPriceUsd)}`}
                  </strong>
                </span>
                <span>
                  Router Fee: <strong className="text-emerald-400">$0.00 · Zero-Spread</strong>
                </span>
              </div>

              {swapError && (
                <p role="alert" className="text-xs sm:text-sm text-rose-400">
                  {swapError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/5 text-xs sm:text-sm font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  Back to Home
                </button>
                <button
                  type="submit"
                  disabled={swapping}
                  className="min-h-[48px] px-8 py-2.5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 text-[#05050A] text-sm font-bold hover:opacity-95 disabled:opacity-60 transition-all shadow-lg whitespace-nowrap"
                >
                  {swapping ? 'Executing Swap...' : `Swap ${fromAsset} to ${toAsset}`}
                </button>
              </div>
            </form>
          )}
        </motion.section>

        {/* Swap Success Confirmation Modal */}
        {receipt && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="swap-success-title"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="bg-[#0B0D16] border border-emerald-400/45 rounded-3xl max-w-md w-full p-6 sm:p-8 flex flex-col items-center text-center gap-5 shadow-[0_0_70px_rgba(16,185,129,0.3)] relative"
            >
              <button
                type="button"
                onClick={() => setReceipt(null)}
                aria-label="Close swap confirmation"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 text-zinc-300 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-body-md">close</span>
              </button>

              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-400">
                <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                  check_circle
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <h3 id="swap-success-title" className="font-display font-bold text-2xl text-white">
                  Swap Successful!
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  You swapped{' '}
                  <strong className="text-white font-mono">
                    {receipt.fromCoinAmount} {receipt.fromSymbol}
                  </strong>{' '}
                  for{' '}
                  <strong className="text-emerald-400 font-mono">
                    {receipt.toCoinAmount} {receipt.toSymbol}
                  </strong>{' '}
                  (${receipt.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}). Your wallet balances have been updated instantly.
                </p>
              </div>

              {/* Swapped Pair Visual Strip */}
              <div className="w-full bg-[#06070D] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CoinLogo symbol={receipt.fromSymbol} size="sm" />
                  <div className="text-left min-w-0">
                    <span className="text-[11px] text-zinc-400 block">Sent</span>
                    <span className="font-mono text-xs sm:text-sm font-semibold text-white truncate block">
                      {receipt.fromCoinAmount} {receipt.fromSymbol}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-emerald-400 shrink-0" aria-hidden="true">
                  arrow_forward
                </span>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="text-right min-w-0">
                    <span className="text-[11px] text-zinc-400 block">Received</span>
                    <span className="font-mono text-xs sm:text-sm font-semibold text-emerald-400 truncate block">
                      +{receipt.toCoinAmount} {receipt.toSymbol}
                    </span>
                  </div>
                  <CoinLogo symbol={receipt.toSymbol} size="sm" />
                </div>
              </div>

              <div className="w-full bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-1.5 text-left font-mono text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Settled Value:</span>
                  <span className="text-white tabular-nums">
                    ${receipt.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Router Fee:</span>
                  <span className="text-emerald-400">$0.00 (Zero-Spread)</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Status:</span>
                  <span className="text-emerald-400">Confirmed &amp; Credited</span>
                </div>
              </div>

              <div className="w-full flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    navigate('wallet');
                  }}
                  className="flex-1 min-h-[46px] rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-zinc-100 transition-colors"
                >
                  View Wallet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    navigate('dashboard');
                  }}
                  className="flex-1 min-h-[46px] rounded-full bg-white/10 border border-white/15 text-white font-semibold text-sm hover:bg-white/15 transition-colors"
                >
                  Home Dashboard
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </main>
    </AppShell>
  );
};
