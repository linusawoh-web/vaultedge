import React, { useEffect, useState } from 'react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';
import { StakeModal } from './StakeModal';

export const DashboardView: React.FC = () => {
  const {
    screen,
    vaults,
    dataLoading,
    vaultReady,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    yieldClaimed,
    claimYield,
    stakeAsset,
    primaryDeviceName,
    guardianEmail,
    cloudBackupVerified,
    shardFingerprints,
    lastShardCheckAt,
    securityScore,
    securityScoreBreakdown,
    pendingSimulatorPlan,
    clearPendingSimulatorPlan,
    runShardHealthCheck,
    openWalletDrawer,
    triggerSecurityVoiceAlert,
    navigate,
  } = useVault();

  const [quickAsset, setQuickAsset] = useState<AssetSymbol>('ETH');
  const [quickAmount, setQuickAmount] = useState<string>('1000');
  const [quickError, setQuickError] = useState<string>('');
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);
  const [appliedSimBanner, setAppliedSimBanner] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ mode: 'stake' | 'unstake'; symbol: AssetSymbol } | null>(null);

  useEffect(() => {
    if (!vaultReady || !pendingSimulatorPlan) return;
    setQuickAsset(pendingSimulatorPlan.asset);
    setQuickAmount(String(pendingSimulatorPlan.amount));
    setAppliedSimBanner(
      `Loaded simulator plan: ${pendingSimulatorPlan.asset} ($${pendingSimulatorPlan.amount.toLocaleString('en-US')})`
    );
    clearPendingSimulatorPlan();
  }, [vaultReady, pendingSimulatorPlan, clearPendingSimulatorPlan]);

  const selectedVault = vaults.find((v) => v.symbol === quickAsset) ?? vaults[0];
  const parsedAmount = parseFloat(quickAmount) || 0;
  const estimatedAnnualYield = parsedAmount * (selectedVault.apy / 100);
  const isAmountEmpty = quickAmount.trim() === '';
  const isInsufficient = parsedAmount > liquidBalance;

  const handleConfirmQuickStake = async () => {
    if (isAmountEmpty || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setQuickError('Enter a stake amount greater than $0.00.');
      return;
    }
    if (parsedAmount > liquidBalance) {
      setQuickError(
        `Insufficient liquid wallet balance ($${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} available).`
      );
      return;
    }
    setQuickError('');
    setQuickSubmitting(true);
    const res = await stakeAsset(quickAsset, parsedAmount);
    setQuickSubmitting(false);
    if (!res.ok && res.error) {
      setQuickError(res.error);
    }
  };

  const armedCount = 1 + (cloudBackupVerified ? 1 : 0) + (guardianEmail.trim() ? 1 : 0);

  return (
    <AppShell title={screen === 'stake' ? 'Stake & Earn' : 'Vault Overview'} activeNav={screen === 'stake' ? 'stake' : 'dashboard'}>
      <main id="overview" className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading vault data">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-surface border border-border rounded-md p-gutter-lg h-36 animate-pulse flex flex-col justify-between">
                  <div className="h-4 w-32 bg-surface-subtle rounded" />
                  <div className="h-8 w-44 bg-surface-subtle rounded" />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg">
              <div className="xl:col-span-8 bg-surface border border-border rounded-md h-80 animate-pulse" />
              <div className="xl:col-span-4 bg-surface border border-border rounded-md h-80 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {appliedSimBanner && (
              <div className="bg-vault-blue-container text-on-vault-blue-container border border-vault-blue rounded-md px-gutter-lg py-3 flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-md text-vault-blue" aria-hidden="true">
                    info
                  </span>
                  <span className="font-label text-label-md">
                    {appliedSimBanner} — pre-filled below in Quick Stake.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAppliedSimBanner(null)}
                  className="font-label text-label-md underline hover:opacity-80"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Top KPI Row (3 Cards) */}
            <section aria-label="Vault key metrics" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {/* KPI 1: Total Staked Balance + Liquid Wallet */}
              <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-lg text-on-surface-muted">Total Staked Balance</span>
                  <span className="material-symbols-outlined text-title-lg text-vault-blue" aria-hidden="true">
                    account_balance
                  </span>
                </header>
                <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                      ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Liquid wallet: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={openWalletDrawer}
                    className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-surface-subtle text-on-surface border border-border font-label text-label-md hover:bg-canvas shrink-0"
                  >
                    Deposit / Connect
                  </button>
                </div>
              </article>

              {/* KPI 2: Accrued Staking Yield */}
              <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-lg text-on-surface-muted">Accrued Staking Yield</span>
                  <span className="material-symbols-outlined text-title-lg text-emerald-ink" aria-hidden="true">
                    trending_up
                  </span>
                </header>
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-mono-lg text-emerald-ink tabular-nums">
                      ${accruedYield.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      {yieldClaimed
                        ? 'Credited to liquid wallet'
                        : accruedYield > 0
                          ? 'Ready to claim to wallet'
                          : 'Stake assets to accrue yield'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={yieldClaimed || accruedYield <= 0}
                    onClick={() => void claimYield()}
                    className={
                      yieldClaimed || accruedYield <= 0
                        ? 'inline-flex items-center justify-center px-3.5 py-2 rounded bg-surface-subtle text-on-surface-muted border border-border font-label text-label-md cursor-not-allowed shrink-0'
                        : 'inline-flex items-center justify-center px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue shrink-0'
                    }
                  >
                    <span>{yieldClaimed ? 'Yield claimed' : 'Claim yield'}</span>
                  </button>
                </div>
              </article>

              {/* KPI 3: Dynamic Vault Security Score */}
              <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full relative">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-lg text-on-surface-muted">Vault Security Score</span>
                  <button
                    type="button"
                    onClick={() => setShowScoreBreakdown((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-vault-blue-container text-on-vault-blue-container font-label text-label-md hover:opacity-90"
                  >
                    <span>{showScoreBreakdown ? 'Hide details' : 'Score details'}</span>
                  </button>
                </header>
                <div className="flex flex-col gap-1">
                  <span
                    className={`font-mono text-mono-lg tabular-nums ${
                      securityScore >= 80 ? 'text-emerald-ink' : securityScore >= 50 ? 'text-on-surface' : 'text-amber'
                    }`}
                  >
                    {securityScore}/100
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    {securityScore === 100
                      ? 'All 2-of-3 protections & checks verified'
                      : `${100 - securityScore} pts available in Recovery Shield`}
                  </span>
                </div>
              </article>
            </section>

            {/* Expandable Security Score Breakdown */}
            {showScoreBreakdown && (
              <section
                aria-label="Security score breakdown"
                className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-border">
                  <div>
                    <h2 className="font-title text-title-md text-on-surface">
                      Dynamic Security Score Breakdown ({securityScore}/100)
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Complete the remaining recovery protections to reach 100/100 readiness.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('key-shards')}
                    className="px-3.5 py-1.5 rounded bg-vault-blue-container text-on-vault-blue-container font-label text-label-md hover:opacity-90"
                  >
                    Configure in Key Shards
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
                  {securityScoreBreakdown.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded border flex items-start justify-between gap-2 ${
                        item.done ? 'bg-canvas border-emerald' : 'bg-surface-subtle border-border'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`material-symbols-outlined text-title-md shrink-0 mt-0.5 ${
                            item.done ? 'text-emerald-ink' : 'text-on-surface-muted'
                          }`}
                          aria-hidden="true"
                        >
                          {item.done ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-label-md text-on-surface">{item.label}</span>
                          {!item.done && (
                            <span className="font-body text-body-sm text-on-surface-muted">{item.actionHint}</span>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface tabular-nums shrink-0">
                        {item.points}/{item.maxPoints}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Main Workspace (2 Columns) */}
            <section aria-label="Staking vaults and recovery status" className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
              {/* Left Column: Active Staked Vaults Table + Quick Stake & Fee Preview */}
              <div className="xl:col-span-8 flex flex-col gap-gutter-lg min-w-0">
                {/* Active Staked Vaults Table */}
                <article className="bg-surface border border-border rounded-md overflow-hidden">
                  <header className="px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-0.5">
                      <h2 className="font-title text-title-lg text-on-surface">Validator Staking Pools</h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Non-custodial validator positions bound to your 2-of-3 recovery threshold
                      </p>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {vaults.filter((v) => v.usdBalance > 0).length} funded
                    </span>
                  </header>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-subtle border-b border-border">
                          <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-on-surface-muted">
                            Asset
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-on-surface-muted">
                            Staked Amount
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-on-surface-muted">
                            APY
                          </th>
                          <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-on-surface-muted">
                            Lock-up Status
                          </th>
                          <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-on-surface-muted text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {vaults.map((vault) => {
                          const tokenQty = vault.usdBalance / vault.tokenPriceUsd;
                          return (
                            <tr key={vault.symbol} className="hover:bg-canvas transition-colors duration-state-change">
                              <td className="px-gutter-lg py-gutter-md">
                                <div className="flex items-center gap-gutter-sm">
                                  <span
                                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center font-mono text-mono-sm shrink-0 ${vault.badgeStyle}`}
                                  >
                                    {vault.badgeText}
                                  </span>
                                  <div className="flex flex-col">
                                    <span className="font-title text-title-md text-on-surface">{vault.name}</span>
                                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                                      {tokenQty.toLocaleString('en-US', {
                                        minimumFractionDigits: 2,
                                        maximumFractionDigits: 2,
                                      })}{' '}
                                      {vault.symbol}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td className="px-gutter-md py-gutter-md">
                                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                                  ${vault.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </td>
                              <td className="px-gutter-md py-gutter-md">
                                <span className="font-mono text-mono-md text-emerald-ink tabular-nums">
                                  {vault.apy.toFixed(1)}%
                                </span>
                              </td>
                              <td className="px-gutter-md py-gutter-md">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${
                                    vault.lockupTone === 'emerald'
                                      ? 'bg-emerald-container text-on-emerald-container'
                                      : 'bg-amber-container text-on-amber-container'
                                  }`}
                                >
                                  <span className="font-label text-label-md whitespace-nowrap">{vault.lockupStatus}</span>
                                </span>
                              </td>
                              <td className="px-gutter-lg py-gutter-md text-right">
                                <div className="inline-flex items-center justify-end gap-gutter-sm">
                                  <button
                                    type="button"
                                    onClick={() => setModalState({ mode: 'stake', symbol: vault.symbol })}
                                    className="px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md transition-colors duration-state-change hover:opacity-90 whitespace-nowrap"
                                  >
                                    {vault.usdBalance > 0 ? 'Stake more' : 'Stake'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={vault.usdBalance <= 0}
                                    onClick={() => setModalState({ mode: 'unstake', symbol: vault.symbol })}
                                    className={`px-3 py-1.5 rounded border border-border font-label text-label-md transition-colors duration-state-change whitespace-nowrap ${
                                      vault.usdBalance <= 0
                                        ? 'bg-surface-subtle text-on-surface-muted cursor-not-allowed'
                                        : 'bg-surface text-on-surface hover:bg-surface-subtle'
                                    }`}
                                  >
                                    Unstake
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </article>

                {/* Quick Stake & Fee Preview Card */}
                <article id="quick-stake" className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <header className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5">
                      <h2 className="font-title text-title-lg text-on-surface">Quick Stake &amp; Fee Preview</h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Deposit from your personal liquid wallet into non-custodial validator pools
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-vault-blue-container text-on-vault-blue-container shrink-0">
                      <span className="font-label text-label-md">{selectedVault.apy.toFixed(1)}% APY</span>
                    </span>
                  </header>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-start">
                    {/* Deposit Input */}
                    <div className="md:col-span-6 flex flex-col gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs">
                        <label htmlFor="quick-stake-asset" className="font-label text-label-lg text-on-surface">
                          Vault asset
                        </label>
                        <select
                          id="quick-stake-asset"
                          value={quickAsset}
                          onChange={(e) => {
                            setQuickAsset(e.target.value as AssetSymbol);
                            setQuickError('');
                          }}
                          className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:ring-vault-blue"
                        >
                          {vaults.map((v) => (
                            <option key={v.symbol} value={v.symbol}>
                              {v.symbol} — {v.name} Vault ({v.apy.toFixed(1)}% APY)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="quick-stake-amount" className="font-label text-label-lg text-on-surface">
                            Stake amount (USD)
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAmount(String(liquidBalance));
                              setQuickError('');
                            }}
                            className="font-mono text-mono-sm text-vault-blue hover:underline"
                          >
                            Available: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </button>
                        </div>
                        <div className="relative flex items-center">
                          <span className="absolute left-3 font-mono text-mono-md text-on-surface-muted" aria-hidden="true">
                            $
                          </span>
                          <input
                            id="quick-stake-amount"
                            type="number"
                            min="1"
                            step="any"
                            value={quickAmount}
                            onChange={(e) => {
                              setQuickAmount(e.target.value);
                              setQuickError('');
                            }}
                            placeholder="0.00"
                            className="w-full rounded border border-border bg-surface text-on-surface font-mono text-mono-md pl-7 pr-3 py-2.5 tabular-nums focus:border-vault-blue focus:ring-vault-blue"
                          />
                        </div>
                        {(quickError || isInsufficient) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="font-body text-body-sm text-alert-red">
                              {quickError ||
                                `Amount exceeds your liquid wallet balance ($${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}).`}
                            </span>
                            <button
                              type="button"
                              onClick={openWalletDrawer}
                              className="font-label text-label-md text-vault-blue hover:underline shrink-0"
                            >
                              Deposit funds →
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Transparent Receipt Breakdown */}
                    <div className="md:col-span-6 bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                      <span className="font-label text-label-md text-on-surface-muted">Receipt breakdown</span>

                      <div className="flex items-center justify-between gap-gutter-sm py-1.5 border-b border-border">
                        <span className="font-body text-body-sm text-on-surface-muted">Network Fee</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          {selectedVault.networkFeeLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-gutter-sm py-1.5 border-b border-border">
                        <span className="font-body text-body-sm text-on-surface-muted">Unbonding period</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-container text-on-amber-container">
                          <span className="font-label text-label-sm">
                            {selectedVault.unbondingDays}-day Unbonding Cooldown
                          </span>
                        </span>
                      </div>

                      <div className="flex items-start gap-gutter-sm pt-1">
                        <span className="material-symbols-outlined text-body-md text-vault-blue shrink-0 mt-0.5" aria-hidden="true">
                          shield_lock
                        </span>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          Staked funds remain locked to your 2-of-3 recovery threshold at all times.
                        </p>
                      </div>
                    </div>
                  </div>

                  <footer className="pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
                    <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
                      Estimated annual yield: +${estimatedAnnualYield.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      /yr
                    </span>
                    <button
                      type="button"
                      disabled={quickSubmitting}
                      onClick={() => void handleConfirmQuickStake()}
                      className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
                    >
                      <span>{quickSubmitting ? 'Confirming...' : 'Confirm stake'}</span>
                    </button>
                  </footer>
                </article>
              </div>

              {/* Right Column: Recovery Shield Status Widget */}
              <div id="recovery-shield" className="xl:col-span-4 flex flex-col gap-gutter-lg">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <header className="flex items-start justify-between gap-gutter-sm pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5">
                      <h2 className="font-title text-title-lg text-on-surface">Recovery Shield Status</h2>
                      <p className="font-body text-body-sm text-on-surface-muted">2-of-3 MPC shard verification</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full shrink-0 ${
                        armedCount === 3
                          ? 'bg-emerald-container text-on-emerald-container'
                          : 'bg-amber-container text-on-amber-container'
                      }`}
                    >
                      <span className="font-label text-label-md">{armedCount}/3 Armed</span>
                    </span>
                  </header>

                  {/* 3 Key Shards */}
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-sm">
                        <span
                          className="material-symbols-outlined text-title-lg text-emerald-ink shrink-0 mt-0.5"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <span className="font-title text-title-md text-on-surface">(1) Primary Passkey Device</span>
                          <span className="font-body text-body-sm text-on-surface-muted">{primaryDeviceName}</span>
                          <span className="font-mono text-mono-sm text-vault-blue tabular-nums">
                            {shardFingerprints.device}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-sm">
                        <span
                          className={`material-symbols-outlined text-title-lg shrink-0 mt-0.5 ${
                            cloudBackupVerified ? 'text-emerald-ink' : 'text-amber'
                          }`}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                          aria-hidden="true"
                        >
                          {cloudBackupVerified ? 'check_circle' : 'schedule'}
                        </span>
                        <div className="flex items-start flex-col gap-0.5">
                          <span className="font-title text-title-md text-on-surface">(2) Encrypted Cloud Backup</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            {cloudBackupVerified ? 'Backup downloaded & verified' : 'Backup download pending'}
                          </span>
                          <span className="font-mono text-mono-sm text-vault-blue tabular-nums">
                            {shardFingerprints.cloud}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-sm">
                        <span
                          className={`material-symbols-outlined text-title-lg shrink-0 mt-0.5 ${
                            guardianEmail.trim() ? 'text-emerald-ink' : 'text-amber'
                          }`}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                          aria-hidden="true"
                        >
                          {guardianEmail.trim() ? 'check_circle' : 'person_add'}
                        </span>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-title text-title-md text-on-surface">(3) Designated Guardian</span>
                          <span className="font-body text-body-sm text-on-surface-muted truncate">
                            {guardianEmail.trim() ? `${guardianEmail} · Verified` : 'Not configured yet'}
                          </span>
                          <span className="font-mono text-mono-sm text-vault-blue tabular-nums">
                            {shardFingerprints.guardian}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <footer className="pt-gutter-sm border-t border-border flex flex-col gap-gutter-sm">
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Any 2 of 3 shards can restore vault access or rotate keys without unstaking your assets. Last check: {lastShardCheckAt}.
                    </p>
                    <div className="flex flex-col gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => void runShardHealthCheck()}
                        className="w-full inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-lg transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
                      >
                        <span>Run shard health check</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigate('key-shards');
                          setTimeout(() => {
                            document.getElementById('seed-protector')?.scrollIntoView({ behavior: 'smooth' });
                          }, 80);
                        }}
                        className="w-full inline-flex items-center justify-center gap-gutter-sm px-4 py-2 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 transition-opacity"
                      >
                        <span>Protect external seed phrase</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void triggerSecurityVoiceAlert({
                            eventType: 'Simulated Intrusion Test',
                            details:
                              'Unrecognized contract requested unlimited token approval on your connected wallet.',
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-gutter-xs px-4 py-2 rounded bg-alert-red-container text-on-alert-red-container border border-border font-label text-label-md hover:opacity-90 transition-opacity"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          record_voice_over
                        </span>
                        <span>Test AI Voice Hack Alert</span>
                      </button>
                    </div>
                  </footer>
                </article>
              </div>
            </section>
          </>
        )}
      </main>

      {modalState && (
        <StakeModal
          mode={modalState.mode}
          symbol={modalState.symbol}
          onClose={() => setModalState(null)}
        />
      )}
    </AppShell>
  );
};
