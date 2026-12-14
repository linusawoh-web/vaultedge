import React, { useEffect, useMemo, useState } from 'react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

const POOL_UTILIZATION: Record<AssetSymbol, number> = {
  ETH: 66,
  SOL: 69,
  USDC: 62,
};

export const StakeEarnView: React.FC = () => {
  const {
    vaults,
    dataLoading,
    vaultReady,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    pendingSimulatorPlan,
    clearPendingSimulatorPlan,
    stakeAsset,
    unstakeAsset,
    claimYield,
    openWalletDrawer,
    navigate,
  } = useVault();

  const [selectedSymbol, setSelectedSymbol] = useState<AssetSymbol>('ETH');
  const [ticketMode, setTicketMode] = useState<'stake' | 'unstake'>('stake');
  const [amountInput, setAmountInput] = useState<string>('1000');
  const [compounding, setCompounding] = useState<'compound' | 'simple'>('compound');
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [appliedSimBanner, setAppliedSimBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!vaultReady || !pendingSimulatorPlan) return;
    setSelectedSymbol(pendingSimulatorPlan.asset);
    setAmountInput(String(pendingSimulatorPlan.amount));
    setTicketMode('stake');
    setAppliedSimBanner(
      `Loaded simulator plan: ${pendingSimulatorPlan.asset} ($${pendingSimulatorPlan.amount.toLocaleString('en-US')})`
    );
    clearPendingSimulatorPlan();
  }, [vaultReady, pendingSimulatorPlan, clearPendingSimulatorPlan]);

  const selectedVault = useMemo(
    () => vaults.find((v) => v.symbol === selectedSymbol) ?? vaults[0],
    [vaults, selectedSymbol]
  );

  const maxAvailable = ticketMode === 'stake' ? liquidBalance : selectedVault.usdBalance;
  const numericAmount = parseFloat(amountInput) || 0;
  const tokenEquivalent = selectedVault.tokenPriceUsd > 0 ? numericAmount / selectedVault.tokenPriceUsd : 0;
  const isInsufficient = numericAmount > maxAvailable;

  const weightedApy = useMemo(() => {
    if (totalStakedUsd <= 0) return 0;
    const weighted = vaults.reduce((sum, v) => sum + v.usdBalance * v.apy, 0);
    return weighted / totalStakedUsd;
  }, [vaults, totalStakedUsd]);

  const totalAnnualRunRate = useMemo(
    () => vaults.reduce((sum, v) => sum + v.usdBalance * (v.apy / 100), 0),
    [vaults]
  );

  const projectionRows = useMemo(() => {
    const principal = numericAmount > 0 ? numericAmount : 0;
    const r = selectedVault.apy / 100;
    const horizons = [
      { label: '30 Days', years: 30 / 365, days: 30 },
      { label: '90 Days', years: 90 / 365, days: 90 },
      { label: '1 Year', years: 1, days: 365 },
      { label: '3 Years', years: 3, days: 1095 },
    ];
    return horizons.map((h) => {
      const earned =
        compounding === 'compound'
          ? principal * (Math.pow(1 + r / 365, h.days) - 1)
          : principal * r * h.years;
      return {
        label: h.label,
        earned,
        total: principal + earned,
      };
    });
  }, [numericAmount, selectedVault.apy, compounding]);

  const handlePresetPercent = (pct: number) => {
    setFormError('');
    if (maxAvailable <= 0) {
      setAmountInput('0');
      return;
    }
    const computed = pct === 1 ? maxAvailable : Number((maxAvailable * pct).toFixed(2));
    setAmountInput(String(computed));
  };

  const handleExecuteTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError(`Enter a ${ticketMode} amount greater than $0.00.`);
      return;
    }
    if (numericAmount > maxAvailable) {
      setFormError(
        ticketMode === 'stake'
          ? `Insufficient liquid balance ($${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} available).`
          : `Exceeds staked ${selectedVault.symbol} balance ($${selectedVault.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}).`
      );
      return;
    }
    setFormError('');
    setSubmitting(true);
    const res =
      ticketMode === 'stake'
        ? await stakeAsset(selectedSymbol, numericAmount)
        : await unstakeAsset(selectedSymbol, numericAmount);
    setSubmitting(false);
    if (!res.ok && res.error) {
      setFormError(res.error);
    }
  };

  return (
    <AppShell title="Stake & Earn" activeNav="stake">
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading staking pools">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-surface border border-border rounded-md h-44 animate-pulse" />
              ))}
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg">
              <div className="xl:col-span-7 bg-surface border border-border rounded-md h-96 animate-pulse" />
              <div className="xl:col-span-5 bg-surface border border-border rounded-md h-96 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {appliedSimBanner && (
              <div className="bg-vault-blue-container text-on-vault-blue-container border border-vault-blue rounded-md px-gutter-lg py-3 flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md">
                  {appliedSimBanner} — pre-filled in your execution ticket below.
                </span>
                <button
                  type="button"
                  onClick={() => setAppliedSimBanner(null)}
                  className="font-label text-label-md underline hover:opacity-80"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Page Title + Available Wallet Strip */}
            <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md pb-gutter-md border-b border-border">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                  Validator Yield Desk
                </h2>
                <p className="font-body text-body-md text-on-surface-muted max-w-2xl">
                  1. Pick a pool below · 2. Enter an amount to Stake &amp; earn live yield · 3. Unstake or Send anytime.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm sm:gap-gutter-md">
                <div className="flex flex-col sm:items-end mr-auto sm:mr-0">
                  <span className="font-label text-label-md text-on-surface-muted">Available Wallet</span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">
                    ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openWalletDrawer('generated')}
                  className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle transition-colors whitespace-nowrap shrink-0"
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => openWalletDrawer('send')}
                  className="min-h-[44px] px-4 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">send</span>
                  <span>Send Crypto</span>
                </button>
              </div>
            </section>

            {/* Plain-English 3-Step Beginner Strip */}
            <section aria-label="How staking works" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
              <div className="bg-surface border border-border rounded-md p-3.5 flex items-start gap-2.5">
                <span className="font-mono text-mono-sm text-vault-blue shrink-0">01</span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">Choose a Coin Pool</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Tap ETH, SOL, or USDC below to view live APY rates.
                  </span>
                </div>
              </div>
              <div className="bg-surface border border-border rounded-md p-3.5 flex items-start gap-2.5">
                <span className="font-mono text-mono-sm text-emerald-ink shrink-0">02</span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">Stake or Unstake</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Stake to earn live rewards, or unstake back to your liquid wallet.
                  </span>
                </div>
              </div>
              <div className="bg-surface border border-border rounded-md p-3.5 flex items-start gap-2.5">
                <span className="font-mono text-mono-sm text-on-surface shrink-0">03</span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">Claim &amp; Send Anytime</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Claim rewards to your balance, then tap Send Crypto to transfer out.
                  </span>
                </div>
              </div>
            </section>

            {/* Interactive 3-Pool Matrix Selector */}
            <section aria-label="Select validator pool" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {vaults.map((pool) => {
                const isSelected = pool.symbol === selectedSymbol;
                const utilPct = POOL_UTILIZATION[pool.symbol];
                const userTokens = pool.tokenPriceUsd > 0 ? pool.usdBalance / pool.tokenPriceUsd : 0;
                return (
                  <button
                    key={pool.symbol}
                    type="button"
                    onClick={() => {
                      setSelectedSymbol(pool.symbol);
                      setFormError('');
                    }}
                    className={`text-left rounded-md p-gutter-lg border transition-colors duration-state-change flex flex-col justify-between gap-gutter-md h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                      isSelected
                        ? 'bg-surface border-vault-blue ring-1 ring-vault-blue/20'
                        : 'bg-surface border-border hover:border-on-surface-muted'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-gutter-sm w-full">
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className={`w-9 h-9 rounded flex items-center justify-center font-mono text-mono-sm shrink-0 ${pool.badgeStyle}`}
                        >
                          {pool.badgeText}
                        </span>
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface">{pool.name} Pool</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            {pool.unbondingLabel} unbonding
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end">
                        <span className="font-mono text-mono-md text-emerald-ink tabular-nums">
                          {pool.apy.toFixed(1)}%
                        </span>
                        <span className="font-label text-label-sm text-on-surface-muted">Net APY</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 w-full">
                      <div className="flex items-center justify-between text-xs text-on-surface-muted">
                        <span className="font-mono tabular-nums">{pool.tvlLabel}</span>
                        <span className="font-mono tabular-nums">Cap {pool.depositCapLabel}</span>
                      </div>
                      <div className="w-full h-1.5 bg-surface-subtle rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isSelected ? 'bg-vault-blue' : 'bg-emerald'}`}
                          style={{ width: `${utilPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-gutter-sm border-t border-border flex items-center justify-between gap-2 w-full">
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-on-surface-muted">Your Position</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          ${pool.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {userTokens.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 })} {pool.symbol}
                      </span>
                    </div>
                  </button>
                );
              })}
            </section>

            {/* Asymmetric 12-Column Workbench */}
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl items-start">
              {/* Left (7 Cols): Execution Ticket + Compounding Matrix */}
              <div className="xl:col-span-7 flex flex-col gap-gutter-lg min-w-0">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                  <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-lg text-on-surface">
                        {selectedVault.name} ({selectedVault.symbol}) Execution Ticket
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Spot price ${selectedVault.tokenPriceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {selectedVault.apy.toFixed(1)}% APY · {selectedVault.unbondingLabel} unbonding
                      </p>
                    </div>

                    {/* Segmented Mode Toggle */}
                    <div role="tablist" aria-label="Order action" className="grid grid-cols-2 sm:inline-flex p-1 bg-surface-subtle border border-border rounded gap-1 shrink-0 w-full sm:w-auto">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={ticketMode === 'stake'}
                        onClick={() => {
                          setTicketMode('stake');
                          setFormError('');
                        }}
                        className={`min-h-[44px] px-4 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap shrink-0 ${
                          ticketMode === 'stake'
                            ? 'bg-surface text-on-surface border border-border'
                            : 'text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        Stake
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={ticketMode === 'unstake'}
                        onClick={() => {
                          setTicketMode('unstake');
                          setFormError('');
                          if (selectedVault.usdBalance > 0) {
                            setAmountInput(String(selectedVault.usdBalance));
                          } else {
                            setAmountInput('0');
                          }
                        }}
                        className={`min-h-[44px] px-4 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap shrink-0 ${
                          ticketMode === 'unstake'
                            ? 'bg-surface text-on-surface border border-border'
                            : 'text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        Unstake
                      </button>
                    </div>
                  </header>

                  <form onSubmit={(e) => void handleExecuteTicket(e)} className="flex flex-col gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="stake-desk-amount" className="font-label text-label-lg text-on-surface">
                          {ticketMode === 'stake' ? 'Stake Amount (USD)' : `Unstake ${selectedVault.symbol} (USD)`}
                        </label>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          Max: ${maxAvailable.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 font-mono text-mono-md text-on-surface-muted" aria-hidden="true">
                          $
                        </span>
                        <input
                          id="stake-desk-amount"
                          type="number"
                          min="0"
                          step="any"
                          value={amountInput}
                          onChange={(e) => {
                            setAmountInput(e.target.value);
                            setFormError('');
                          }}
                          placeholder="0.00"
                          className="w-full min-h-[46px] rounded border border-border bg-canvas text-on-surface font-mono text-mono-md pl-8 pr-4 sm:pr-32 py-3 tabular-nums focus:border-vault-blue focus:outline-none"
                        />
                        <span className="hidden sm:inline absolute right-3.5 font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          ≈ {tokenEquivalent.toLocaleString('en-US', { maximumFractionDigits: 4 })} {selectedVault.symbol}
                        </span>
                      </div>

                      <span className="sm:hidden font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        ≈ {tokenEquivalent.toLocaleString('en-US', { maximumFractionDigits: 4 })} {selectedVault.symbol}
                      </span>

                      {/* Percentage Presets */}
                      <div className="grid grid-cols-4 gap-gutter-sm pt-1">
                        {[
                          { label: '25%', pct: 0.25 },
                          { label: '50%', pct: 0.5 },
                          { label: '75%', pct: 0.75 },
                          { label: 'Max', pct: 1 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => handlePresetPercent(preset.pct)}
                            className="min-h-[44px] py-1.5 px-2 rounded bg-surface-subtle border border-border font-mono text-mono-sm text-on-surface hover:bg-canvas transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      {(formError || isInsufficient) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="font-body text-body-sm text-alert-red">
                            {formError ||
                              (ticketMode === 'stake'
                                ? `Amount exceeds available liquid wallet ($${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}).`
                                : `Amount exceeds staked ${selectedVault.symbol} balance.`)}
                          </span>
                          {ticketMode === 'stake' && (
                            <button
                              type="button"
                              onClick={() => openWalletDrawer('generated')}
                              className="min-h-[44px] font-label text-label-md text-vault-blue hover:underline shrink-0"
                            >
                              Fund wallet →
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Clean Hairline Settlement Summary */}
                    <div className="border-y border-border divide-y divide-border">
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <span className="font-body text-body-sm text-on-surface-muted">Estimated Network Fee</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          {selectedVault.networkFeeLabel}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <span className="font-body text-body-sm text-on-surface-muted">Unbonding Cooldown</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          {selectedVault.unbondingLabel}
                        </span>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <span className="font-body text-body-sm text-on-surface-muted">Custody &amp; Signing</span>
                        <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
                          2-of-3 MPC Isolated Vault
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                      <span className="font-body text-body-sm text-on-surface-muted">
                        {ticketMode === 'stake'
                          ? 'Principal remains recoverable via your 2-of-3 key shards.'
                          : 'Unstaked balance returns to your liquid wallet — ready to Send.'}
                      </span>
                      <button
                        type="submit"
                        disabled={submitting || numericAmount <= 0 || isInsufficient}
                        className={`min-h-[46px] w-full sm:w-auto px-6 py-2.5 rounded font-label text-label-lg transition-opacity whitespace-nowrap shrink-0 ${
                          submitting || numericAmount <= 0 || isInsufficient
                            ? 'bg-surface-subtle text-on-surface-muted border border-border cursor-not-allowed'
                            : ticketMode === 'stake'
                              ? 'bg-emerald text-on-emerald hover:opacity-90'
                              : 'bg-primary text-on-primary hover:opacity-90'
                        }`}
                      >
                        {submitting
                          ? 'Settling...'
                          : ticketMode === 'stake'
                            ? `Stake into ${selectedVault.symbol} Pool`
                            : `Unstake from ${selectedVault.symbol} Pool`}
                      </button>
                    </div>
                  </form>
                </article>

                {/* Compounding Yield Projection Table */}
                <article className="bg-surface border border-border rounded-md overflow-hidden">
                  <header className="px-gutter-lg py-gutter-md border-b border-border flex flex-wrap items-center justify-between gap-gutter-md">
                    <div>
                      <h3 className="font-title text-title-md text-on-surface">
                        Projected Earnings Horizon ({selectedVault.symbol} · {selectedVault.apy.toFixed(1)}% APY)
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Based on ${numericAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} entered above
                      </p>
                    </div>

                    <div role="tablist" aria-label="Compounding mode" className="inline-flex p-1 bg-surface-subtle border border-border rounded gap-1">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={compounding === 'compound'}
                        onClick={() => setCompounding('compound')}
                        className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                          compounding === 'compound'
                            ? 'bg-surface text-on-surface border border-border'
                            : 'text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        Daily Compound
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={compounding === 'simple'}
                        onClick={() => setCompounding('simple')}
                        className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                          compounding === 'simple'
                            ? 'bg-surface text-on-surface border border-border'
                            : 'text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        Simple APR
                      </button>
                    </div>
                  </header>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-subtle border-b border-border">
                          <th scope="col" className="px-gutter-lg py-2.5 font-label text-label-md text-on-surface-muted">
                            Timeframe
                          </th>
                          <th scope="col" className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-muted text-right">
                            Projected Yield
                          </th>
                          <th scope="col" className="px-gutter-lg py-2.5 font-label text-label-md text-on-surface-muted text-right">
                            Ending Value
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {projectionRows.map((row) => (
                          <tr key={row.label} className="hover:bg-canvas">
                            <td className="px-gutter-lg py-3 font-label text-label-md text-on-surface">{row.label}</td>
                            <td className="px-gutter-md py-3 font-mono text-mono-sm text-emerald-ink text-right tabular-nums">
                              +${row.earned.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="px-gutter-lg py-3 font-mono text-mono-sm text-on-surface text-right tabular-nums">
                              ${row.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              </div>

              {/* Right (5 Cols): Yield Claim Desk & Portfolio Allocation */}
              <div className="xl:col-span-5 flex flex-col gap-gutter-lg">
                {/* Claimable Rewards & Annual Run-Rate */}
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <header className="flex items-start justify-between gap-gutter-sm pb-gutter-md border-b border-border">
                    <div>
                      <h3 className="font-title text-title-lg text-on-surface">Staking Rewards Ledger</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Real-time validator rewards ready to sweep into your liquid wallet
                      </p>
                    </div>
                  </header>

                  <div className="grid grid-cols-2 gap-gutter-md">
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface-muted">Claimable Now</span>
                      <span className="font-mono text-mono-lg text-emerald-ink tabular-nums">
                        ${accruedYield.toLocaleString('en-US', {
                          minimumFractionDigits: accruedYield > 0 && accruedYield < 1 ? 4 : 2,
                          maximumFractionDigits: accruedYield > 0 && accruedYield < 1 ? 4 : 2,
                        })}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface-muted">Annual Run-Rate</span>
                      <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                        +${totalAnnualRunRate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>

                  <div className="py-3 border-y border-border flex items-center justify-between text-body-sm">
                    <span className="text-on-surface-muted">Weighted Portfolio APY</span>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {weightedApy.toFixed(2)}%
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={accruedYield < 0.0001}
                    onClick={() => void claimYield()}
                    className={`w-full min-h-[46px] py-2.5 px-4 rounded font-label text-label-lg transition-opacity ${
                      accruedYield < 0.0001
                        ? 'bg-surface-subtle text-on-surface-muted border border-border cursor-not-allowed'
                        : 'bg-emerald text-on-emerald hover:opacity-90'
                    }`}
                  >
                    {accruedYield >= 0.0001
                      ? `Claim $${accruedYield.toLocaleString('en-US', {
                          minimumFractionDigits: accruedYield < 1 ? 4 : 2,
                          maximumFractionDigits: accruedYield < 1 ? 4 : 2,
                        })} to Wallet`
                      : 'No Claimable Yield Yet'}
                  </button>
                </article>

                {/* Active Staked Allocation Breakdown */}
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <header className="flex items-center justify-between gap-2 pb-gutter-sm border-b border-border">
                    <div>
                      <h3 className="font-title text-title-md text-on-surface">Portfolio Allocation</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Total staked: ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('audits')}
                      className="font-label text-label-md text-vault-blue hover:underline whitespace-nowrap shrink-0"
                    >
                      View receipts →
                    </button>
                  </header>

                  {/* Segmented Allocation Bar */}
                  <div className="w-full h-2.5 bg-surface-subtle rounded-full overflow-hidden flex">
                    {totalStakedUsd > 0 ? (
                      vaults.map((v) => {
                        const pct = (v.usdBalance / totalStakedUsd) * 100;
                        if (pct <= 0) return null;
                        const colorClass =
                          v.symbol === 'ETH'
                            ? 'bg-vault-blue'
                            : v.symbol === 'SOL'
                              ? 'bg-emerald'
                              : 'bg-on-surface';
                        return <div key={v.symbol} className={colorClass} style={{ width: `${pct}%` }} />;
                      })
                    ) : (
                      <div className="w-full bg-border" />
                    )}
                  </div>

                  <div className="divide-y divide-border">
                    {vaults.map((v) => {
                      const sharePct = totalStakedUsd > 0 ? (v.usdBalance / totalStakedUsd) * 100 : 0;
                      const dotColor =
                        v.symbol === 'ETH'
                          ? 'bg-vault-blue'
                          : v.symbol === 'SOL'
                            ? 'bg-emerald'
                            : 'bg-on-surface';
                      return (
                        <div key={v.symbol} className="py-3 flex items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-sm">
                            <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${dotColor}`} aria-hidden="true" />
                            <div className="flex flex-col">
                              <span className="font-title text-title-md text-on-surface">
                                {v.name} ({v.symbol})
                              </span>
                              <span className="font-body text-body-sm text-on-surface-muted">
                                {v.apy.toFixed(1)}% APY · {v.lockupStatus}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end">
                            <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                              ${v.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                              {sharePct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              </div>
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
};
