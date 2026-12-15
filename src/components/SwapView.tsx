import React, { useState } from 'react';
import { CryptoAssetSymbol, useVault } from '../context/VaultContext';
import { formatCoinUsdPrice } from '../utils/cryptoPrices';
import { AppShell } from './AppShell';

export const SwapView: React.FC = () => {
  const {
    cryptoCatalog,
    assetAllocations,
    liquidBalance,
    executeSwap,
    openWalletDrawer,
    loadDemoSandboxFunds,
    navigate,
  } = useVault();

  const [fromAsset, setFromAsset] = useState<CryptoAssetSymbol>('USDC');
  const [toAsset, setToAsset] = useState<CryptoAssetSymbol>('BTC');
  const [usdAmount, setUsdAmount] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fromMeta = cryptoCatalog.find((c) => c.symbol === fromAsset) ?? cryptoCatalog[3];
  const toMeta = cryptoCatalog.find((c) => c.symbol === toAsset) ?? cryptoCatalog[0];
  const availableUsd = assetAllocations[fromAsset] ?? 0;
  const parsedUsd = parseFloat(usdAmount) || 0;
  const estimatedReceiveCoins = parsedUsd > 0 && toMeta.priceUsd > 0 ? parsedUsd / toMeta.priceUsd : 0;

  const handleFlip = () => {
    setFromAsset(toAsset);
    setToAsset(fromAsset);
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
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-24 lg:pb-gutter-xl max-w-3xl w-full mx-auto flex flex-col gap-gutter-lg">
        <section className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-md border-b border-border">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Instant Multi-Asset Swap</h2>
              <p className="font-body text-body-sm text-on-surface-muted">
                Convert your liquid balances across BTC, ETH, SOL, USDC, XRP, and XLM with 0% protocol spread
              </p>
            </div>
            <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
              Liquid Total: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </header>

          {liquidBalance <= 0 ? (
            <div className="bg-canvas border border-border rounded-md p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <span className="font-title text-title-md text-on-surface">No liquid balance to swap yet</span>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Deposit funds or load Demo Sandbox funds first, then swap instantly between any supported coin.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openWalletDrawer('generated')}
                  className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => void loadDemoSandboxFunds()}
                  className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
                >
                  Load $25k Sandbox
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSwapSubmit(e)} className="flex flex-col gap-gutter-md">
              {/* From Asset */}
              <div className="bg-canvas border border-border rounded-md p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface-muted">From Asset</span>
                  <button
                    type="button"
                    onClick={() => {
                      setUsdAmount(String(availableUsd));
                      setErrorMsg('');
                    }}
                    className="font-mono text-mono-sm text-vault-blue hover:underline"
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
                    className="sm:col-span-5 min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-label text-label-md text-on-surface"
                  >
                    {cryptoCatalog.map((item) => (
                      <option key={item.symbol} value={item.symbol}>
                        {item.symbol} · {item.name} (${(assetAllocations[item.symbol] ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })})
                      </option>
                    ))}
                  </select>
                  <div className="sm:col-span-7 relative flex items-center">
                    <span className="absolute left-3 font-mono text-mono-md text-on-surface-muted">$</span>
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
                      className="w-full min-h-[44px] rounded border border-border bg-surface pl-7 pr-3 py-2 font-mono text-mono-md text-on-surface tabular-nums"
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  ≈ {(parsedUsd > 0 && fromMeta.priceUsd > 0 ? parsedUsd / fromMeta.priceUsd : 0).toFixed(fromAsset === 'USDC' ? 2 : 6)} {fromAsset} @{' '}
                  {formatCoinUsdPrice(fromMeta.priceUsd)}
                </span>
              </div>

              {/* Flip Button */}
              <div className="flex justify-center -my-2 z-10">
                <button
                  type="button"
                  onClick={handleFlip}
                  aria-label="Reverse swap assets"
                  className="w-11 h-11 rounded-full bg-surface border border-border text-vault-blue hover:border-vault-blue flex items-center justify-center shadow-sm"
                >
                  <span className="material-symbols-outlined">swap_vert</span>
                </button>
              </div>

              {/* To Asset */}
              <div className="bg-canvas border border-border rounded-md p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface-muted">Receive Asset</span>
                  <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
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
                    className="sm:col-span-5 min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-label text-label-md text-on-surface"
                  >
                    {cryptoCatalog.map((item) => (
                      <option key={item.symbol} value={item.symbol}>
                        {item.symbol} · {item.name} ({formatCoinUsdPrice(item.priceUsd)})
                      </option>
                    ))}
                  </select>
                  <div className="sm:col-span-7 min-h-[44px] rounded border border-border bg-surface px-3 py-2 flex items-center justify-between">
                    <span className="font-mono text-mono-md text-emerald-ink tabular-nums">
                      {toMeta.priceUsd > 0 ? `${estimatedReceiveCoins.toFixed(toAsset === 'USDC' ? 2 : 6)} ${toAsset}` : 'Syncing price...'}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      ${parsedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {errorMsg && <p className="font-body text-body-sm text-alert-red">{errorMsg}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface hover:bg-surface-subtle"
                >
                  Back to Home
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-6 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                >
                  {submitting ? 'Swapping...' : `Swap ${fromAsset} → ${toAsset}`}
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </AppShell>
  );
};
