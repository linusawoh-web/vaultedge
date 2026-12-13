import React, { useEffect, useState } from 'react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

export const LandingView: React.FC = () => {
  const { vaults, user, isAdmin, shortWalletAddress, navigate, setPendingSimulatorPlan, showToast } =
    useVault();

  const [selectedAsset, setSelectedAsset] = useState<AssetSymbol>('ETH');
  const [amount, setAmount] = useState<number>(125000);
  const [tier, setTier] = useState<'standard' | 'inheritance'>('standard');
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [showWhitepaper, setShowWhitepaper] = useState(false);

  const activeVault = vaults.find((v) => v.symbol === selectedAsset) ?? vaults[0];
  const annualYield = Math.round(amount * (activeVault.apy / 100));

  useEffect(() => {
    if (!showWhitepaper) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowWhitepaper(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWhitepaper]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInitializeVault = () => {
    setPendingSimulatorPlan({
      asset: selectedAsset,
      amount,
      tier,
    });
    navigate('stake');
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-on-surface">
      {/* Top Navigation Bar */}
      <header className="bg-surface border-b border-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-gutter-lg lg:px-page-margin h-20 flex items-center justify-between gap-gutter-lg">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue rounded whitespace-nowrap shrink-0"
          >
            <VaultLogo />
            <span className="font-title text-title-lg text-on-surface">VaultGuard</span>
          </button>

          {/* Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-gutter-xl">
            <button
              type="button"
              onClick={() => scrollTo('how-it-works')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              How Recovery Works
            </button>
            <button
              type="button"
              onClick={() => scrollTo('simulator')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Staking Vaults
            </button>
            <button
              type="button"
              onClick={() => navigate('key-shards')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Inheritance &amp; Guardians
            </button>
            <button
              type="button"
              onClick={() => scrollTo('audits')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Security Audits
            </button>
          </nav>

          {/* Emerald CTA */}
          <div className="flex items-center gap-gutter-md shrink-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <span>{user ? 'Open vault app' : 'Launch vault app'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section (2 Columns) */}
        <section id="simulator" className="max-w-7xl mx-auto px-gutter-lg lg:px-page-margin py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            {/* Left Column: Value Proposition & Actions */}
            <div className="lg:col-span-6 flex flex-col gap-gutter-lg pt-2 lg:pt-6">
              <div className="inline-flex items-center gap-gutter-sm self-start px-3 py-1.5 rounded-full bg-vault-blue-container text-on-vault-blue-container border border-border">
                <span className="material-symbols-outlined text-body-sm text-vault-blue" aria-hidden="true">
                  shield_lock
                </span>
                <span className="font-label text-label-md">Non-custodial MPC key-sharding vault</span>
              </div>

              <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface text-balance">
                Stake Your Assets Without Single-Key Risk
              </h1>

              <p className="font-body text-body-lg text-on-surface-muted max-w-prose text-pretty">
                Earn native staking yield directly from audited smart vaults while splitting wallet recovery across encrypted MPC shards and trusted guardians—eliminating single points of failure.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-2">
                <button
                  type="button"
                  onClick={() => scrollTo('how-it-works')}
                  className="inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    play_circle
                  </span>
                  <span>Explore architecture</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowWhitepaper(true)}
                  className="inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded bg-surface text-on-surface border border-border font-label text-label-lg transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  <span>Read security whitepaper</span>
                </button>
              </div>

              {/* Concise Institutional Summary Row */}
              <div className="grid grid-cols-3 gap-gutter-md pt-6 border-t border-border">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-muted">Quorum model</span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">2-of-3 MPC</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-muted">Custody risk</span>
                  <span className="font-mono text-mono-md text-emerald-ink tabular-nums">Zero</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-muted">Settlement</span>
                  <span className="font-mono text-mono-md text-on-surface tabular-nums">On-chain</span>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Yield & Protection Simulator */}
            <div className="lg:col-span-6">
              <article className="bg-surface border border-border rounded-md p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-title text-title-lg text-on-surface">Yield &amp; Protection Simulator</h2>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Model staking yield and carry your plan directly into your personal MPC vault
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-container text-on-emerald-container shrink-0">
                    <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                      verified_user
                    </span>
                    <span className="font-label text-label-md">Audited</span>
                  </span>
                </header>

                {/* Asset Selector */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-on-surface">Select staking asset</span>
                  <div
                    role="tablist"
                    aria-label="Asset selector"
                    className="grid grid-cols-3 p-1 bg-surface-subtle border border-border rounded gap-1"
                  >
                    {vaults.map((v) => {
                      const active = v.symbol === selectedAsset;
                      return (
                        <button
                          key={v.symbol}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setSelectedAsset(v.symbol)}
                          className={`px-4 py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                            active
                              ? 'bg-surface text-on-surface border border-border'
                              : 'text-on-surface-muted hover:text-on-surface'
                          }`}
                        >
                          {v.symbol}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Stake Amount Slider */}
                <label className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-lg text-on-surface">Stake amount</span>
                    <span className="font-mono text-mono-md text-on-surface tabular-nums">
                      ${amount.toLocaleString('en-US')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5000}
                    max={500000}
                    step={5000}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full accent-emerald cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-on-surface-muted">
                    <span className="font-mono text-mono-sm tabular-nums">$5,000</span>
                    <span className="font-mono text-mono-sm tabular-nums">$500,000</span>
                  </div>
                </label>

                {/* Recovery Tier Toggle */}
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-lg text-on-surface">Recovery tier</span>
                  <div
                    role="tablist"
                    aria-label="Recovery tier"
                    className="grid grid-cols-1 sm:grid-cols-2 p-1 bg-surface-subtle border border-border rounded gap-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tier === 'standard'}
                      onClick={() => setTier('standard')}
                      className={`px-3 py-2.5 rounded-sm font-label text-label-md text-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                        tier === 'standard'
                          ? 'bg-surface text-on-surface border border-border'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      Standard 2-of-3 Shard
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tier === 'inheritance'}
                      onClick={() => setTier('inheritance')}
                      className={`px-3 py-2.5 rounded-sm font-label text-label-md text-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                        tier === 'inheritance'
                          ? 'bg-surface text-on-surface border border-border'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      Family Inheritance + Timelock
                    </button>
                  </div>
                </div>

                {/* Live Output Panel */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="bg-surface-subtle border border-border rounded p-gutter-md flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface-muted">Projected APY</span>
                    <div className="flex items-baseline justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-lg text-emerald-ink tabular-nums">
                        {activeVault.apy.toFixed(1)}%
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        +${annualYield.toLocaleString('en-US')}/yr
                      </span>
                    </div>
                  </div>

                  <div className="bg-surface-subtle border border-border rounded p-gutter-md flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface-muted">Recovery Readiness Score</span>
                    <div className="flex items-baseline justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-lg text-on-surface tabular-nums">100%</span>
                      {tier === 'standard' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-vault-blue-container text-on-vault-blue-container font-label text-label-sm">
                          2-of-3 active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-container text-on-amber-container font-label text-label-sm">
                          30-day timelock
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Simulator Footer */}
                <footer className="pt-gutter-md border-t border-border flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm text-on-surface-muted">
                    <span className="material-symbols-outlined text-body-md text-vault-blue" aria-hidden="true">
                      key
                    </span>
                    <span className="font-body text-body-sm">
                      {tier === 'standard'
                        ? 'Device + Cloud + Guardian quorum'
                        : 'Device + Cloud + Heir Timelock (30d)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleInitializeVault}
                    className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue whitespace-nowrap shrink-0"
                  >
                    Initialize vault
                  </button>
                </footer>
              </article>
            </div>
          </div>
        </section>

        {/* Interactive 'How Key-Sharding + Staking Works' Diagram */}
        <section id="how-it-works" className="bg-surface border-y border-border py-12 lg:py-16">
          <div className="max-w-7xl mx-auto px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                How Key-Sharding + Staking Works
              </h2>
              <p className="font-body text-body-md text-on-surface-muted text-pretty">
                Inspect each stage of the non-custodial vault lifecycle—from smart-contract deposit to 2-of-3 threshold recovery.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-lg">
              {/* Clickable Step Tabs */}
              <div role="tablist" aria-label="How Key-Sharding and Staking Works" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                {[
                  {
                    step: 1 as const,
                    icon: 'account_balance_wallet',
                    label: 'Step 1',
                    title: 'Non-Custodial Deposit',
                  },
                  {
                    step: 2 as const,
                    icon: 'key',
                    label: 'Step 2',
                    title: '3-Way Key Split',
                  },
                  {
                    step: 3 as const,
                    icon: 'verified_user',
                    label: 'Step 3',
                    title: 'Yield & Zero-Loss Recovery',
                  },
                ].map((item) => {
                  const selected = activeStep === item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveStep(item.step)}
                      className={`flex items-center gap-gutter-md p-gutter-md rounded-md text-left transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue ${
                        selected
                          ? 'bg-canvas border border-vault-blue'
                          : 'bg-surface border border-border hover:border-vault-blue'
                      }`}
                    >
                      <span
                        className={`w-10 h-10 rounded inline-flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-vault-blue text-on-vault-blue'
                            : 'bg-surface-subtle text-on-surface-muted'
                        }`}
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined text-title-lg">{item.icon}</span>
                      </span>
                      <div className="flex flex-col">
                        <span
                          className={`font-label text-label-sm ${
                            selected ? 'text-vault-blue' : 'text-on-surface-muted'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span
                          className={`font-title text-title-md ${
                            selected ? 'text-on-surface' : 'text-on-surface-muted'
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Step 1 Panel */}
              {activeStep === 1 && (
                <div role="tabpanel" className="bg-canvas border border-border rounded-md p-gutter-lg lg:p-gutter-xl">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
                    <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                      <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-emerald-container text-on-emerald-container">
                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                          lock
                        </span>
                        <span className="font-label text-label-md">Smart vault isolation</span>
                      </span>
                      <h3 className="font-headline text-headline-md text-on-surface">
                        Assets enter audited smart vault
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        Your principal is routed directly into an isolated, non-custodial validator vault. No pooled omnibus accounts and zero intermediary withdrawal permissions.
                      </p>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-on-surface-muted">Personal Wallet</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          {user && shortWalletAddress ? shortWalletAddress : 'EIP-55 Smart Wallet'}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">Passkey MPC derived</span>
                      </div>

                      <div className="bg-surface border border-vault-blue rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-vault-blue">Audited vault</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">VG-VAULT-01</span>
                        <span className="font-body text-body-sm text-on-surface-muted">Immutable contract</span>
                      </div>

                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-emerald-ink">Active stake</span>
                        <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
                          {vaults[0].apy.toFixed(1)}% APY
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">Native validator yield</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2 Panel */}
              {activeStep === 2 && (
                <div role="tabpanel" className="bg-canvas border border-border rounded-md p-gutter-lg lg:p-gutter-xl">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
                    <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                      <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-vault-blue-container text-on-vault-blue-container">
                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                          hub
                        </span>
                        <span className="font-label text-label-md">2-of-3 MPC threshold</span>
                      </span>
                      <h3 className="font-headline text-headline-md text-on-surface">
                        Device Key + Encrypted Cloud Shard + Trusted Guardian/Timelock
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        No single shard can sign a transaction or move funds. Losing one device or guardian never compromises your vault or stalls recovery.
                      </p>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-md text-vault-blue">Shard 1</span>
                          <span className="material-symbols-outlined text-vault-blue text-title-md" aria-hidden="true">
                            smartphone
                          </span>
                        </div>
                        <span className="font-title text-title-md text-on-surface">Device Key</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">SHARD-A1 · Unique</span>
                      </div>

                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-md text-vault-blue">Shard 2</span>
                          <span className="material-symbols-outlined text-vault-blue text-title-md" aria-hidden="true">
                            cloud_lock
                          </span>
                        </div>
                        <span className="font-title text-title-md text-on-surface">Encrypted Cloud Shard</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">SHARD-B2 · ZK-AES</span>
                      </div>

                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-md text-on-amber-container bg-amber-container px-2 py-0.5 rounded-full">
                            Timelock
                          </span>
                          <span className="material-symbols-outlined text-amber text-title-md" aria-hidden="true">
                            schedule
                          </span>
                        </div>
                        <span className="font-title text-title-md text-on-surface">Trusted Guardian</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">SHARD-C3 · 30D</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3 Panel */}
              {activeStep === 3 && (
                <div role="tabpanel" className="bg-canvas border border-border rounded-md p-gutter-lg lg:p-gutter-xl">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
                    <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                      <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-emerald-container text-on-emerald-container">
                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                          autorenew
                        </span>
                        <span className="font-label text-label-md">Continuous yield</span>
                      </span>
                      <h3 className="font-headline text-headline-md text-on-surface">
                        Daily staking rewards accrue while 2-of-3 verification restores access
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        If a hardware wallet or phone is lost, any two remaining shards authorize key rotation to a new device without unstaking or interrupting daily yield.
                      </p>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-emerald-ink">Daily reward accrual</span>
                        <span className="font-mono text-mono-lg text-emerald-ink tabular-nums">+0.021% / day</span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Auto-compounded on-chain during recovery
                        </span>
                      </div>

                      <div className="bg-surface border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-vault-blue">Quorum restoration</span>
                        <span className="font-mono text-mono-lg text-on-surface tabular-nums">2 of 3 verified</span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Zero-loss key rotation to replacement device
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Trust & Audit Bar */}
        <section id="audits" className="max-w-7xl mx-auto px-gutter-lg lg:px-page-margin py-12 lg:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-on-surface">CertiK &amp; Trail of Bits</h3>
                  <p className="font-body text-body-sm text-on-surface-muted">Independent security audits</p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-container text-on-emerald-container shrink-0">
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    verified
                  </span>
                  <span className="font-label text-label-md">Passed</span>
                </span>
              </header>
              <p className="font-body text-body-sm text-on-surface-muted">
                Full formal verification of staking vaults, MPC threshold signatures, and timelock inheritance modules.
              </p>
            </article>

            <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-on-surface">Zero-Knowledge Encryption</h3>
                  <p className="font-body text-body-sm text-on-surface-muted">Client-side shard proof</p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-vault-blue-container text-on-vault-blue-container shrink-0">
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    encrypted
                  </span>
                  <span className="font-label text-label-md">ZK-SNARK</span>
                </span>
              </header>
              <p className="font-body text-body-sm text-on-surface-muted">
                Shards are encrypted locally before distribution; VaultGuard servers never observe plaintext key material.
              </p>
            </article>

            <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-on-surface">Total Protected &amp; Staked</h3>
                  <p className="font-body text-body-sm text-on-surface-muted">Verified on-chain TVL</p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-container text-on-emerald-container shrink-0">
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    trending_up
                  </span>
                  <span className="font-label text-label-md">Live</span>
                </span>
              </header>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-on-surface tabular-nums">$184.2M</span>
                <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">99.98% uptime</span>
              </div>
            </article>
          </div>
        </section>
      </main>

      {/* Institutional Footer */}
      <footer className="bg-surface border-t border-border">
        <div className="max-w-7xl mx-auto px-gutter-lg lg:px-page-margin py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <span className="font-body text-body-sm text-on-surface-muted">
            VaultGuard Protocol · Non-custodial staking and MPC recovery infrastructure.
          </span>
          <div className="flex flex-wrap items-center gap-gutter-lg">
            <button
              type="button"
              onClick={() => navigate('audits')}
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Audit reports
            </button>
            <button
              type="button"
              onClick={() => navigate('recovery-walkthrough')}
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Recovery walkthrough
            </button>
            <button
              type="button"
              onClick={() => setShowWhitepaper(true)}
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Security whitepaper
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="font-label text-label-md text-vault-blue hover:underline"
              >
                SecOps console
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Whitepaper Modal */}
      {showWhitepaper && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whitepaper-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowWhitepaper(false);
          }}
        >
          <div className="bg-surface border border-border rounded-md max-w-xl w-full p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-border">
              <div>
                <h3 id="whitepaper-title" className="font-title text-title-lg text-on-surface">
                  VaultGuard Security Architecture v2.4
                </h3>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Threshold ECDSA / EdDSA MPC + Smart Contract Timelocks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWhitepaper(false)}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface"
                aria-label="Close whitepaper"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>
            <div className="flex flex-col gap-gutter-sm font-body text-body-sm text-on-surface-muted">
              <p>
                <strong className="text-on-surface">1. Zero Single-Key Exposure:</strong> Private key material is never assembled in memory. Signatures are computed via 2-of-3 threshold MPC rounds across your Passkey enclave (SHARD-A1), zero-knowledge encrypted cloud backup (SHARD-B2), and hardware-backed guardian (SHARD-C3).
              </p>
              <p>
                <strong className="text-on-surface">2. Non-Custodial Validator Isolation:</strong> Each user vault deploys an isolated smart-contract adapter that stakes directly to audited ETH, SOL, and USDC pools while enforcing on-chain withdrawal timelocks.
              </p>
              <p>
                <strong className="text-on-surface">3. Operator Guardrails:</strong> SecOps multisig operators (3/5) can freeze suspicious recovery attempts for +24h or pause new deposits, but cryptographically cannot reconstruct keys or transfer user principal.
              </p>
            </div>
            <footer className="pt-gutter-sm border-t border-border flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setShowWhitepaper(false);
                  showToast('Security specification downloaded', 'VaultGuard_MPC_Whitepaper_v2.4.pdf', 'blue');
                }}
                className="px-4 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
              >
                Download PDF summary
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowWhitepaper(false);
                  navigate('dashboard');
                }}
                className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                Open vault app
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
