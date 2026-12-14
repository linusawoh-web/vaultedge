import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { formatShortAddress, isValidEvmAddress } from '../utils/wallet';
import { AppShell } from './AppShell';

export const InheritanceTimelockView: React.FC = () => {
  const {
    dataLoading,
    vaultReady,
    walletAddress,
    shortWalletAddress,
    liquidBalance,
    totalStakedUsd,
    vaults,
    guardianEmail,
    lastShardCheckAt,
    inheritanceEnabled,
    inactivityMonths,
    beneficiaryWallet,
    setInheritanceEnabled,
    setInactivityMonths,
    setBeneficiaryWallet,
    saveBeneficiaryWallet,
    pingInheritanceHeartbeat,
    navigate,
  } = useVault();

  const [beneficiaryDraft, setBeneficiaryDraft] = useState(beneficiaryWallet);
  const [beneficiaryError, setBeneficiaryError] = useState('');
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);
  const [pinging, setPinging] = useState(false);

  useEffect(() => {
    setBeneficiaryDraft(beneficiaryWallet);
  }, [beneficiaryWallet]);

  const daysRemaining = inactivityMonths === 6 ? 180 : inactivityMonths === 24 ? 730 : 365;
  const isHeirValid = isValidEvmAddress(beneficiaryWallet);
  const isFullyArmed = inheritanceEnabled && isHeirValid;
  const totalEstateValue = totalStakedUsd + liquidBalance;

  const handleSaveBeneficiarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = beneficiaryDraft.trim();
    if (!isValidEvmAddress(cleaned)) {
      setBeneficiaryError('Enter a valid 42-character 0x EVM address.');
      return;
    }
    if (cleaned.toLowerCase() === walletAddress.toLowerCase()) {
      setBeneficiaryError('Beneficiary wallet must differ from your own vault address.');
      return;
    }
    setBeneficiaryError('');
    setSavingBeneficiary(true);
    setBeneficiaryWallet(cleaned);
    const res = await saveBeneficiaryWallet(cleaned);
    setSavingBeneficiary(false);
    if (!res.ok && res.error) {
      setBeneficiaryError(res.error);
    }
  };

  const handlePingHeartbeat = async () => {
    setPinging(true);
    await pingInheritanceHeartbeat();
    setPinging(false);
  };

  const horizonOptions: { months: 6 | 12 | 24; days: number; title: string; detail: string }[] = [
    { months: 6, days: 180, title: '6 Months', detail: '180-day active window' },
    { months: 12, days: 365, title: '12 Months', detail: '365-day standard window' },
    { months: 24, days: 730, title: '24 Months', detail: '730-day long-term vault' },
  ];

  return (
    <AppShell title="Inheritance Timelock" activeNav="timelock">
      <main id="timelock" className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading inheritance timelock">
            <div className="bg-surface border border-border rounded-md h-36 animate-pulse" />
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg">
              <div className="xl:col-span-7 bg-surface border border-border rounded-md h-96 animate-pulse" />
              <div className="xl:col-span-5 bg-surface border border-border rounded-md h-96 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {/* Editorial Header + Heartbeat Action */}
            <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md pb-gutter-md border-b border-border">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                  Dead-Man&apos;s Switch &amp; Estate Continuity
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-body-sm text-on-surface-muted">
                  <span className="font-mono tabular-nums">{shortWalletAddress}</span>
                  <span aria-hidden="true">·</span>
                  <span className={isFullyArmed ? 'text-emerald-ink font-medium' : 'text-amber font-medium'}>
                    {isFullyArmed ? 'Timelock Armed' : inheritanceEnabled ? 'Beneficiary Required' : 'Timelock Paused'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Last owner activity: {lastShardCheckAt}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={pinging}
                onClick={() => void handlePingHeartbeat()}
                className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  favorite
                </span>
                <span>{pinging ? 'Recording Heartbeat...' : 'Sign Owner Heartbeat'}</span>
              </button>
            </section>

            {/* Beginner Plain-English Guide Banner */}
            <section className="bg-surface border border-vault-blue/30 rounded-md p-3.5 sm:p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-vault-blue">How to set up your Inheritance Plan</span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  1. Turn on the switch below · 2. Pick how long the timer waits (6–24 months) · 3. Save your trusted heir&apos;s 0x wallet address. Tap Heartbeat anytime to reset the timer.
                </span>
              </div>
            </section>

            {/* Unified 3-Metric Estate Summary Strip */}
            <section aria-label="Inheritance summary" className="bg-surface border border-border rounded-md grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-muted">Remaining Inactivity Timer</span>
                <span
                  className={`font-mono text-mono-lg tabular-nums ${
                    isFullyArmed ? 'text-emerald-ink' : 'text-on-surface'
                  }`}
                >
                  {isFullyArmed ? `${daysRemaining} Days` : 'Standby'}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  {isFullyArmed
                    ? `Resets automatically whenever you sign or stake`
                    : 'Enable switch and save heir address to begin countdown'}
                </span>
              </div>

              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-muted">Protected Estate Value</span>
                <span className="font-mono text-mono-lg text-on-surface tabular-nums">
                  ${totalEstateValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  Staked principal transfers without unbonding penalty
                </span>
              </div>

              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-muted">Guardian Veto Protection</span>
                <span className="font-title text-title-md text-on-surface truncate">
                  {guardianEmail.trim() || 'No Guardian Assigned'}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-on-surface-muted">
                    24h pre-settlement veto window
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('key-shards')}
                    className="font-label text-label-sm text-vault-blue hover:underline shrink-0"
                  >
                    {guardianEmail.trim() ? 'Change' : 'Assign'}
                  </button>
                </div>
              </div>
            </section>

            {/* Asymmetric 12-Column Estate Rule & Sequence Workspace */}
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl items-start">
              {/* Left (7 cols): Policy Configuration & Asset Transfer Table */}
              <div className="xl:col-span-7 flex flex-col gap-gutter-lg min-w-0">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                  {/* Switch Row */}
                  <div className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-lg text-on-surface">
                        Automated Inactivity Transfer
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Transfer vault signing authority to your designated heir if no activity is detected
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={inheritanceEnabled}
                      aria-label="Enable Automated Inactivity Transfer"
                      onClick={() => void setInheritanceEnabled(!inheritanceEnabled)}
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border border-border transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                        inheritanceEnabled ? 'bg-emerald' : 'bg-surface-subtle'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-surface border border-border transition-transform duration-state-change ${
                          inheritanceEnabled ? 'translate-x-5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Tactile Inactivity Period Selector */}
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-label text-label-lg text-on-surface">
                      Inactivity Trigger Window
                    </span>
                    <div role="radiogroup" aria-label="Inactivity period" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                      {horizonOptions.map((opt) => {
                        const selected = inactivityMonths === opt.months;
                        return (
                          <button
                            key={opt.months}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => void setInactivityMonths(opt.months)}
                            className={`p-gutter-md rounded-md border text-left transition-colors flex flex-col gap-0.5 ${
                              selected
                                ? 'bg-vault-blue-container border-vault-blue text-on-vault-blue-container'
                                : 'bg-canvas border-border text-on-surface hover:border-on-surface-muted'
                            }`}
                          >
                            <span className="font-title text-title-md">{opt.title}</span>
                            <span className="font-body text-body-sm opacity-80">{opt.detail}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Beneficiary EVM Address Form */}
                  <form onSubmit={(e) => void handleSaveBeneficiarySubmit(e)} className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-border">
                    <label htmlFor="estate-beneficiary-wallet" className="font-label text-label-lg text-on-surface">
                      Designated Heir / Beneficiary EVM Wallet (0x...)
                    </label>
                    <p className="font-body text-body-sm text-on-surface-muted pb-1">
                      Must be a valid 42-character Ethereum address controlled by your beneficiary or family multisig.
                    </p>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                      <input
                        id="estate-beneficiary-wallet"
                        type="text"
                        value={beneficiaryDraft}
                        onChange={(e) => {
                          setBeneficiaryDraft(e.target.value);
                          setBeneficiaryError('');
                        }}
                        placeholder="0x0000000000000000000000000000000000000000"
                        className="flex-1 min-h-[44px] rounded border border-border bg-canvas text-on-surface font-mono text-mono-sm px-3 py-2.5 tabular-nums focus:border-vault-blue focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingBeneficiary}
                        className="min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {savingBeneficiary ? 'Saving...' : 'Save Heir Address'}
                      </button>
                    </div>
                    {beneficiaryError && (
                      <span className="font-body text-body-sm text-alert-red pt-1">{beneficiaryError}</span>
                    )}
                    {isHeirValid && !beneficiaryError && (
                      <span className="font-mono text-mono-sm text-emerald-ink pt-1">
                        Verified checksum address: {formatShortAddress(beneficiaryWallet)}
                      </span>
                    )}
                  </form>
                </article>

                {/* Covered Estate Balances Table */}
                <article className="bg-surface border border-border rounded-md overflow-hidden">
                  <header className="px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-title text-title-md text-on-surface">Assets Covered by Timelock</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Staked validator positions and liquid balance scheduled for continuity
                      </p>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      100% Scope
                    </span>
                  </header>

                  {/* Mobile Covered Estate Cards */}
                  <div className="sm:hidden p-4 flex flex-col gap-2.5">
                    <div className="bg-canvas border border-border rounded p-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-title text-title-md text-on-surface block">Liquid MPC Wallet</span>
                        <span className="font-body text-body-sm text-on-surface-muted">Direct on-chain sweep to heir</span>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface tabular-nums shrink-0">
                        ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    {vaults.map((v) => (
                      <div key={v.symbol} className="bg-canvas border border-border rounded p-3 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-title text-title-md text-on-surface block">{v.name} ({v.symbol}) Stake</span>
                          <span className="font-body text-body-sm text-on-surface-muted">Transfers intact ({v.apy.toFixed(1)}% APY)</span>
                        </div>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums shrink-0">
                          ${v.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Covered Estate Table */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-subtle border-b border-border">
                          <th scope="col" className="px-gutter-lg py-2.5 font-label text-label-md text-on-surface-muted">
                            Vault Component
                          </th>
                          <th scope="col" className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-muted">
                            Settlement Behavior
                          </th>
                          <th scope="col" className="px-gutter-lg py-2.5 font-label text-label-md text-on-surface-muted text-right">
                            Current Value
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        <tr className="hover:bg-canvas">
                          <td className="px-gutter-lg py-3 font-title text-title-md text-on-surface">
                            Liquid MPC Wallet
                          </td>
                          <td className="px-gutter-md py-3 font-body text-body-sm text-on-surface-muted">
                            Direct on-chain sweep to heir
                          </td>
                          <td className="px-gutter-lg py-3 font-mono text-mono-sm text-on-surface text-right tabular-nums">
                            ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                        {vaults.map((v) => (
                          <tr key={v.symbol} className="hover:bg-canvas">
                            <td className="px-gutter-lg py-3 font-title text-title-md text-on-surface">
                              {v.name} ({v.symbol}) Stake
                            </td>
                            <td className="px-gutter-md py-3 font-body text-body-sm text-on-surface-muted">
                              Transfers staked authority intact ({v.apy.toFixed(1)}% APY)
                            </td>
                            <td className="px-gutter-lg py-3 font-mono text-mono-sm text-on-surface text-right tabular-nums">
                              ${v.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              </div>

              {/* Right (5 cols): 4-Stage Execution Protocol Sequence */}
              <div className="xl:col-span-5 flex flex-col gap-gutter-lg">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                  <header className="pb-gutter-md border-b border-border">
                    <h3 className="font-title text-title-lg text-on-surface">
                      How Timelock Execution Works
                    </h3>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Four safeguards prevent accidental transfers while guaranteeing heir access
                    </p>
                  </header>

                  <ol className="flex flex-col divide-y divide-border">
                    <li className="pb-gutter-md flex items-start gap-gutter-md">
                      <span className="font-mono text-mono-sm text-vault-blue pt-0.5 shrink-0">01</span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-md text-on-surface">
                          Continuous Heartbeat Monitoring
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Any passkey signature, stake action, or manual heartbeat click resets your {inactivityMonths}-month ({daysRemaining}-day) timer to zero.
                        </span>
                      </div>
                    </li>

                    <li className="py-gutter-md flex items-start gap-gutter-md">
                      <span className="font-mono text-mono-sm text-vault-blue pt-0.5 shrink-0">02</span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-md text-on-surface">
                          30-Day Pre-Expiry Grace Alerts
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Before the window closes, automated alerts prompt you to sign a single heartbeat challenge to cancel the pending inheritance.
                        </span>
                      </div>
                    </li>

                    <li className="py-gutter-md flex items-start gap-gutter-md">
                      <span className="font-mono text-mono-sm text-amber pt-0.5 shrink-0">03</span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-md text-on-surface">
                          24-Hour Guardian Veto Window
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          {guardianEmail.trim()
                            ? `Your guardian (${guardianEmail}) receives a final 24-hour veto notification before authority transfers.`
                            : 'Assign a guardian in Key Shards to add a human 24-hour veto checkpoint before settlement.'}
                        </span>
                      </div>
                    </li>

                    <li className="pt-gutter-md flex items-start gap-gutter-md">
                      <span className="font-mono text-mono-sm text-emerald-ink pt-0.5 shrink-0">04</span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-md text-on-surface">
                          Non-Custodial Heir Claim
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          {isHeirValid
                            ? `Smart contract rotates signing authority to ${formatShortAddress(beneficiaryWallet)} with zero seed words exposed.`
                            : 'Save a beneficiary EVM address on the left so your heir can claim vault authority seamlessly.'}
                        </span>
                      </div>
                    </li>
                  </ol>
                </article>
              </div>
            </section>
          </>
        )}
      </main>
    </AppShell>
  );
};
