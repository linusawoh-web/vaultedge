import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { isValidEmailAddress } from '../utils/wallet';
import { VaultLogo } from './VaultLogo';

import heroVaultImg from '../assets/images/vault_mpc_hero_1797170583464.jpg';
import stakingInfraImg from '../assets/images/web3_staking_infrastructure_1797170584927.jpg';
import shardShieldImg from '../assets/images/shard_recovery_shield_1797170585383.jpg';
import marcusPortraitImg from '../assets/images/reviewer_portrait_marcus_1797170583733.jpg';
import elenaPortraitImg from '../assets/images/reviewer_portrait_elena_1797170585784.jpg';
import davidPortraitImg from '../assets/images/reviewer_portrait_david_1797170583790.jpg';

interface ReviewItem {
  id: string;
  name: string;
  role: string;
  organization: string;
  portrait: string;
  initials: string;
  quote: string;
  metric: string;
}

const CUSTOMER_REVIEWS: ReviewItem[] = [
  {
    id: 'marcus-vance',
    name: 'Marcus Vance',
    role: 'Managing Partner',
    organization: 'Meridian Digital Capital',
    portrait: marcusPortraitImg,
    initials: 'MV',
    quote:
      'Consolidating XRP, XLM, Bitcoin, and Ethereum under Webthreeledgerbackup let our treasury earn validator yield while protecting keys with CRYSTALS-Kyber post-quantum security and 2-of-3 enclave shards.',
    metric: '$2.4M secured · 2-of-3 quorum',
  },
  {
    id: 'elena-okafor',
    name: 'Elena Okafor',
    role: 'Protocol Security Lead',
    organization: 'Bastion Labs',
    portrait: elenaPortraitImg,
    initials: 'EO',
    quote:
      'What stood out during our audit review is that Webthreeledgerbackup never stores or assembles complete keys on any single server. We rotated enclaves in under four minutes with zero downtime.',
    metric: 'Zero-loss key rotation · < 4m',
  },
  {
    id: 'david-lindqvist',
    name: 'David Lindqvist',
    role: 'Digital Asset Director',
    organization: 'Nordik Family Office',
    portrait: davidPortraitImg,
    initials: 'DL',
    quote:
      'Post-quantum backup and the 30-day Inheritance Timelock gave our principals a single multi-currency account without managing separate wallets or risky paper seed phrases.',
    metric: '100+ assets · Quantum-protected',
  },
];

const PROTOCOL_RATE_LABELS: Record<AssetSymbol, { label: string; detail: string }> = {
  ETH: { label: 'ETH Validator Pool', detail: 'CRYSTALS-Kyber protected' },
  SOL: { label: 'SOL Native Stake', detail: 'Epoch compounding' },
  USDC: { label: 'USDC Institutional', detail: 'T-Bill + DeFi yield' },
};

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
}

const SafeImage: React.FC<SafeImageProps> = ({ src, alt, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full bg-operator-canvas flex flex-col items-center justify-center gap-2 p-gutter-md text-operator-on-surface-muted">
        <span className="material-symbols-outlined text-headline-md text-emerald" aria-hidden="true">
          shield_lock
        </span>
        <span className="font-mono text-mono-sm text-center">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const LandingView: React.FC = () => {
  const {
    vaults,
    user,
    isAdmin,
    shortWalletAddress,
    navigate,
    openProfileSection,
    enterPreviewMode,
    openAuthGate,
    setPendingSimulatorPlan,
    setPendingSignupEmail,
    showToast,
  } = useVault();

  const shouldReduceMotion = useReducedMotion();

  const [selectedAsset, setSelectedAsset] = useState<AssetSymbol>('ETH');
  const [amount, setAmount] = useState<number>(125000);
  const [tier, setTier] = useState<'standard' | 'inheritance'>('standard');
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [showWhitepaper, setShowWhitepaper] = useState(false);
  const [leadEmail, setLeadEmail] = useState('');
  const [leadError, setLeadError] = useState('');

  const activeVault = vaults.find((v) => v.symbol === selectedAsset) ?? vaults[0];
  const annualYield = Math.round(amount * (activeVault.apy / 100));
  const monthlyYield = Math.round(annualYield / 12);

  const liveProtocolRates = [
    ...vaults.map((v) => ({
      label: PROTOCOL_RATE_LABELS[v.symbol].label,
      rate: `${v.apy.toFixed(1)}% APY`,
      detail: PROTOCOL_RATE_LABELS[v.symbol].detail,
    })),
    { label: 'Post-Quantum MPC', rate: 'CRYSTALS-Kyber', detail: 'NIST PQC + 2-of-3' },
  ];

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
    if (el) el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  };

  const handleInitializeVault = () => {
    setPendingSimulatorPlan({
      asset: selectedAsset,
      amount,
      tier,
    });
    if (user) {
      navigate('dashboard');
    } else {
      enterPreviewMode('dashboard');
    }
  };

  const handleLeadEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = leadEmail.trim();
    if (!isValidEmailAddress(cleaned)) {
      setLeadError('Enter a valid email address to get started.');
      return;
    }
    setLeadError('');
    setPendingSignupEmail(cleaned);
    showToast(
      'Email saved for signup',
      `Complete your password or security option as ${cleaned} to activate your wallet.`,
      'emerald'
    );
    navigate('dashboard');
  };

  const enterProps = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-on-surface">
      {/* Single-Row Three-Zone Header */}
      <header className="bg-surface/95 backdrop-blur-md border-b border-border sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin h-16 sm:h-20 flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })}
            className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue rounded whitespace-nowrap shrink-0 min-h-[44px]"
          >
            <VaultLogo />
            <span className="font-title text-title-md sm:text-title-lg text-on-surface">Webthreeledgerbackup</span>
          </button>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-gutter-xl">
            <button
              type="button"
              onClick={() => scrollTo('platforms')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Platforms
            </button>
            <button
              type="button"
              onClick={() => scrollTo('features')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollTo('integrations')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Integrations
            </button>
            <button
              type="button"
              onClick={() => scrollTo('security')}
              className="font-label text-label-lg text-on-surface-muted hover:text-on-surface transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              Security
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-gutter-md shrink-0">
            <button
              type="button"
              onClick={() => (user ? navigate('dashboard') : enterPreviewMode('dashboard'))}
              className="inline-flex items-center justify-center gap-gutter-sm px-3.5 sm:px-5 py-2.5 min-h-[44px] rounded bg-emerald text-on-emerald font-label text-label-md sm:text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <span>{user ? 'Access Wallet' : 'Preview Home Wallet'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section + Live Quantum Account Yield Simulator */}
        <section id="simulator" className="relative overflow-hidden border-b border-border bg-canvas">
          <div className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin py-8 sm:py-12 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
              {/* Left Column: Hero Value Proposition & CTAs */}
              <motion.div {...enterProps(0)} className="lg:col-span-6 flex flex-col gap-gutter-lg pt-1 lg:pt-4">
                <div className="inline-flex items-center gap-gutter-sm text-vault-blue">
                  <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
                    shield_lock
                  </span>
                  <span className="font-label text-label-md sm:text-label-lg">
                    Post-quantum cryptography · XRP, XLM, Bitcoin, Ethereum &amp; 100+ assets
                  </span>
                </div>

                <h1
                  className="font-headline text-on-surface text-balance tracking-tight font-bold"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 3.5rem)', lineHeight: 1.08 }}
                >
                  Your Web3-Protected Asset Account.
                </h1>

                <p className="font-body text-body-md sm:text-body-lg text-on-surface-muted max-w-prose text-pretty">
                  Create your WEBTHREELEDGERBACKUP account today and experience quantum-secured storage for XRP, XLM, Bitcoin, Ethereum, and 100+ digital assets. Protected by NIST-approved post-quantum cryptography so your funds remain safe even against future quantum computers.
                </p>

                {/* Beginner Quick-Start Steps */}
                <div className="bg-surface border border-border rounded-md p-3.5 sm:p-gutter-md grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-start gap-2">
                    <span className="w-6 h-6 rounded-full bg-vault-blue text-on-vault-blue font-mono text-mono-sm inline-flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="flex flex-col">
                      <span className="font-label text-label-md text-on-surface">Create Wallet</span>
                      <span className="font-body text-body-sm text-on-surface-muted">Quantum-entropy keys</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-6 h-6 rounded-full bg-emerald text-on-emerald font-mono text-mono-sm inline-flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="flex flex-col">
                      <span className="font-label text-label-md text-on-surface">Deposit &amp; Stake</span>
                      <span className="font-body text-body-sm text-on-surface-muted">One multi-asset account</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary text-on-primary font-mono text-mono-sm inline-flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="flex flex-col">
                      <span className="font-label text-label-md text-on-surface">Send Anytime</span>
                      <span className="font-body text-body-sm text-on-surface-muted">Paste or scan QR code</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-gutter-md pt-1">
                  <button
                    type="button"
                    onClick={() => (user ? navigate('dashboard') : openAuthGate())}
                    className="inline-flex items-center justify-center gap-gutter-sm px-5 py-3 min-h-[44px] rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      account_balance_wallet
                    </span>
                    <span>Create Wallet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => (user ? navigate('dashboard') : enterPreviewMode('dashboard'))}
                    className="inline-flex items-center justify-center gap-gutter-sm px-5 py-3 min-h-[44px] rounded bg-surface text-on-surface border border-border font-label text-label-lg transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                  >
                    <span>{user ? 'Access Wallet' : 'Preview Home Page'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowWhitepaper(true)}
                    className="font-label text-label-md text-vault-blue hover:underline py-2 px-1 whitespace-nowrap"
                  >
                    Quantum whitepaper
                  </button>
                </div>

                {/* Grounded Summary Metrics */}
                <div className="grid grid-cols-3 gap-gutter-md pt-6 border-t border-border">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface-muted">NIST PQC Standard</span>
                    <span className="font-mono text-mono-md text-on-surface tabular-nums">CRYSTALS-Kyber</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface-muted">Multi-Currency</span>
                    <span className="font-mono text-mono-md text-emerald-ink tabular-nums">100+ Assets</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface-muted">Enclave Custody</span>
                    <span className="font-mono text-mono-md text-on-surface tabular-nums">2-of-3 MPC</span>
                  </div>
                </div>
              </motion.div>

              {/* Right Column: Interactive Multi-Currency Yield & Quantum Protection Simulator */}
              <motion.div {...enterProps(0.1)} className="lg:col-span-6">
                <article className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
                  <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-1">
                      <h2 className="font-title text-title-lg text-on-surface">
                        Quantum Account &amp; Yield Simulator
                      </h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Estimate staking returns and carry your setup straight into your Webthreeledgerbackup account
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-emerald-ink shrink-0">
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        verified_user
                      </span>
                      <span className="font-label text-label-md">NIST PQC</span>
                    </div>
                  </header>

                  {/* Asset Selector */}
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-label text-label-lg text-on-surface">Select staking pool</span>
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
                      <span className="font-label text-label-lg text-on-surface">Account allocation</span>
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
                    <span className="font-label text-label-lg text-on-surface">Enclave backup tier</span>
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
                        Quantum 2-of-3 Shard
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
                        Inheritance + Timelock
                      </button>
                    </div>
                  </div>

                  {/* Live Output Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <div className="bg-surface-subtle border border-border rounded p-gutter-md flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface-muted">Projected APY</span>
                      <div className="flex items-baseline justify-between gap-gutter-sm">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={activeVault.symbol}
                            initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                            transition={{ duration: 0.16 }}
                            className="font-mono text-mono-lg text-emerald-ink tabular-nums"
                          >
                            {activeVault.apy.toFixed(1)}%
                          </motion.span>
                        </AnimatePresence>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          +${annualYield.toLocaleString('en-US')}/yr
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        Est. +${monthlyYield.toLocaleString('en-US')}/mo
                      </span>
                    </div>

                    <div className="bg-surface-subtle border border-border rounded p-gutter-md flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface-muted">Quantum Defense</span>
                      <div className="flex items-baseline justify-between gap-gutter-sm">
                        <span className="font-mono text-mono-lg text-on-surface tabular-nums">100%</span>
                        <span
                          className={`font-label text-label-md ${
                            tier === 'standard' ? 'text-vault-blue' : 'text-amber'
                          }`}
                        >
                          {tier === 'standard' ? 'CRYSTALS-Kyber' : '30-day timelock'}
                        </span>
                      </div>
                      <span className="font-body text-body-sm text-on-surface-muted">
                        Sharded across secure enclaves
                      </span>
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
                      className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue whitespace-nowrap shrink-0"
                    >
                      Create Wallet
                    </button>
                  </footer>
                </article>
              </motion.div>
            </div>

            {/* Live Quantum-Secured Enclave Hardware Showcase */}
            <motion.div
              {...enterProps(0.18)}
              className="mt-12 lg:mt-14 bg-operator-canvas border border-operator-border rounded-lg overflow-hidden"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 relative min-h-[280px] sm:min-h-[340px] lg:min-h-[380px] overflow-hidden bg-operator-canvas">
                  <SafeImage
                    src={heroVaultImg}
                    alt="Webthreeledgerbackup quantum-secured cryptographic hardware core with distributed enclave links"
                    fallbackLabel="Webthreeledgerbackup Quantum Core"
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-r from-operator-canvas/30 via-transparent to-operator-canvas/90 pointer-events-none"
                    aria-hidden="true"
                  />

                  <svg
                    viewBox="0 0 240 240"
                    className="absolute right-6 bottom-6 w-28 h-28 sm:w-36 sm:h-36 pointer-events-none opacity-80"
                    aria-hidden="true"
                  >
                    <motion.circle
                      cx="120"
                      cy="120"
                      r="96"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="1.5"
                      strokeDasharray="10 14"
                      animate={shouldReduceMotion ? undefined : { rotate: 360 }}
                      transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                      style={{ transformOrigin: '120px 120px' }}
                    />
                    <motion.circle
                      cx="120"
                      cy="120"
                      r="68"
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="1.5"
                      strokeDasharray="6 10"
                      animate={shouldReduceMotion ? undefined : { rotate: -360 }}
                      transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                      style={{ transformOrigin: '120px 120px' }}
                    />
                    <motion.circle
                      cx="120"
                      cy="120"
                      r="36"
                      fill="none"
                      stroke="#F8FAFC"
                      strokeOpacity="0.4"
                      strokeWidth="1"
                      animate={shouldReduceMotion ? undefined : { scale: [1, 1.08, 1], opacity: [0.4, 0.85, 0.4] }}
                      transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                      style={{ transformOrigin: '120px 120px' }}
                    />
                  </svg>
                </div>

                {/* Quantum Spec Panel */}
                <div className="lg:col-span-5 p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-lg bg-operator-canvas text-operator-on-surface">
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-label text-label-md text-emerald">
                      WEBTHREELEDGERBACKUP Post-Quantum Engine
                    </span>
                    <h2 className="font-headline text-headline-md text-operator-on-surface text-balance">
                      CRYSTALS-Kyber security. Shards distributed across enclaves.
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted text-pretty">
                      When you create an account, keys are generated using true quantum entropy sources and split across distributed enclaves so no single entity ever accesses your complete key.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-gutter-sm border-t border-operator-border pt-gutter-md">
                    {[
                      { code: 'PQC-KYBER', label: 'Post-Quantum Cryptography', status: 'NIST-approved' },
                      { code: 'QKD-ENTROPY', label: 'Quantum Key Distribution', status: 'True randomness' },
                      { code: 'MPC-2OF3', label: 'Multi-Party Computation', status: 'Sharded enclaves' },
                    ].map((shard, idx) => (
                      <motion.div
                        key={shard.code}
                        initial={shouldReduceMotion ? false : { opacity: 0, x: 10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={{ duration: 0.35, delay: idx * 0.08 }}
                        className="flex items-center justify-between gap-gutter-sm py-2 px-3 rounded bg-operator-surface border border-operator-border"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <span className="font-mono text-mono-sm text-emerald shrink-0">
                            {shard.code}
                          </span>
                          <span className="font-body text-body-sm text-operator-on-surface truncate">
                            {shard.label}
                          </span>
                        </div>
                        <span className="font-mono text-mono-sm text-operator-on-surface-muted shrink-0">
                          {shard.status}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Live Protocol Snapshot Strip */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-gutter-md">
              {liveProtocolRates.map((item, idx) => (
                <motion.div
                  key={item.label}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.32, delay: idx * 0.05 }}
                  className="bg-surface border border-border rounded-md p-3.5 sm:p-gutter-md flex flex-col gap-1"
                >
                  <span className="font-label text-label-md text-on-surface-muted">{item.label}</span>
                  <span className="font-mono text-title-lg text-on-surface tabular-nums font-semibold">
                    {item.rate}
                  </span>
                  <span className="font-body text-body-sm text-emerald-ink">{item.detail}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Platforms & Features: Scale For Global Adoption */}
        <section id="platforms" className="bg-surface border-b border-border py-10 sm:py-12 lg:py-16">
          <div id="features" className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <span className="font-label text-label-lg text-vault-blue">Trusted by many across the world</span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                Scale For Global Adoption
              </h2>
              <p className="font-body text-body-md text-on-surface-muted text-pretty">
                Every account comes with advanced quantum protection and multi-currency support across XRP, XLM, Bitcoin, Ethereum, and 100+ digital assets.
              </p>
            </div>

            {/* 3 Core Account Capabilities */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              <article className="bg-canvas border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                <span className="font-mono text-mono-sm text-vault-blue">01 · Post-Quantum Standard</span>
                <h3 className="font-title text-title-lg text-on-surface">Quantum-Protected</h3>
                <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                  Your account uses NIST-approved post-quantum cryptography, ensuring your assets remain secure even against future quantum computers.
                </p>
              </article>

              <article className="bg-canvas border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                <span className="font-mono text-mono-sm text-emerald-ink">02 · Unified Storage</span>
                <h3 className="font-title text-title-lg text-on-surface">Multi-Currency Account</h3>
                <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                  Manage XRP, XLM, Bitcoin, Ethereum, and 100+ assets from a single quantum-secured account—no need for multiple wallets.
                </p>
              </article>

              <article className="bg-canvas border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
                <span className="font-mono text-mono-sm text-on-surface">03 · Always-On Assistance</span>
                <h3 className="font-title text-title-lg text-on-surface">Dedicated Account Support</h3>
                <p className="font-body text-body-sm text-on-surface-muted text-pretty">
                  24/7 support for all account holders with an average 2-minute response time for account-related inquiries.
                </p>
              </article>
            </div>

            {/* Visual Showcase Bento */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
              <motion.article
                whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                transition={{ duration: 0.18 }}
                className="group bg-canvas border border-border rounded-md overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-operator-canvas">
                  <SafeImage
                    src={stakingInfraImg}
                    alt="Decentralized blockchain validator nodes and quantum-secured multi-currency infrastructure"
                    fallbackLabel="Multi-Currency Infrastructure"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-gutter-lg flex flex-col gap-gutter-sm flex-1 justify-between">
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-vault-blue">ETH COMPATIBILITY · SCALABILITY</span>
                    <h3 className="font-headline text-headline-md text-on-surface">
                      Multi-currency settlement with validator staking yield
                    </h3>
                    <p className="font-body text-body-md text-on-surface-muted text-pretty">
                      Keep XRP, XLM, Bitcoin, Ethereum, and 100+ digital assets in isolated, post-quantum vaults while routing eligible balances directly to audited validator pools.
                    </p>
                  </div>
                  <div className="pt-gutter-md border-t border-border flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-on-surface-muted">
                      Developer-ready architecture
                    </span>
                    <button
                      type="button"
                      onClick={() => (user ? navigate('dashboard') : enterPreviewMode('dashboard'))}
                      className="font-label text-label-lg text-vault-blue hover:underline whitespace-nowrap"
                    >
                      Open Wallet
                    </button>
                  </div>
                </div>
              </motion.article>

              <motion.article
                whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                transition={{ duration: 0.18 }}
                className="group bg-canvas border border-border rounded-md overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-operator-canvas">
                  <SafeImage
                    src={shardShieldImg}
                    alt="Three interlocking cryptographic key shards forming a post-quantum enclave recovery shield"
                    fallbackLabel="2-of-3 Enclave Recovery Shield"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-gutter-lg flex flex-col gap-gutter-sm flex-1 justify-between">
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-emerald-ink">SHARDED ENCLAVE RECOVERY</span>
                    <h3 className="font-headline text-headline-md text-on-surface">
                      2-of-3 shard quorum with 30-day Inheritance Timelock
                    </h3>
                    <p className="font-body text-body-md text-on-surface-muted text-pretty">
                      Your private keys are split into shards distributed across secure enclaves. Lose a device and recover immediately using any two shards—with zero plaintext exposure.
                    </p>
                  </div>
                  <div className="pt-gutter-md border-t border-border flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-on-surface-muted">
                      Zero single-entity key access
                    </span>
                    <button
                      type="button"
                      onClick={() => openProfileSection('seed')}
                      className="font-label text-label-lg text-emerald-ink hover:underline whitespace-nowrap"
                    >
                      Open Security Profile
                    </button>
                  </div>
                </div>
              </motion.article>
            </div>
          </div>
        </section>

        {/* How Your Account Stays Quantum-Secure & Integrations */}
        <section id="integrations" className="bg-canvas border-b border-border py-10 sm:py-12 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <span className="font-label text-label-lg text-emerald-ink">Join the fastest growing ecosystem</span>
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                How Your Account Stays Quantum-Secure
              </h2>
              <p className="font-body text-body-md text-on-surface-muted text-pretty">
                Your WEBTHREELEDGERBACKUP account utilizes CRYSTALS-Kyber, the NIST-approved quantum-resistant algorithm. This ensures your private keys cannot be broken by quantum computers.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-lg">
              {/* Clickable Technology Tabs */}
              <div
                role="tablist"
                aria-label="How Your Account Stays Quantum-Secure"
                className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
              >
                {[
                  {
                    step: 1 as const,
                    icon: 'encrypted',
                    label: 'Layer 1',
                    title: 'Post-Quantum Cryptography',
                  },
                  {
                    step: 2 as const,
                    icon: 'shuffle',
                    label: 'Layer 2',
                    title: 'Quantum Key Distribution',
                  },
                  {
                    step: 3 as const,
                    icon: 'hub',
                    label: 'Layer 3',
                    title: 'Multi-Party Computation',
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
                          ? 'bg-surface border border-vault-blue shadow-sm'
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

              <AnimatePresence mode="wait">
                {activeStep === 1 && (
                  <motion.div
                    key="step-1"
                    role="tabpanel"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg lg:p-gutter-xl"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
                      <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                        <div className="inline-flex items-center gap-1.5 text-emerald-ink">
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            lock
                          </span>
                          <span className="font-label text-label-md">NIST-approved algorithm</span>
                        </div>
                        <h3 className="font-headline text-headline-md text-on-surface">
                          CRYSTALS-Kyber Post-Quantum Protection
                        </h3>
                        <p className="font-body text-body-md text-on-surface-muted text-pretty">
                          Your WEBTHREELEDGERBACKUP account utilizes CRYSTALS-Kyber, protecting XRP, XLM, Bitcoin, Ethereum, and 100+ digital assets so private keys cannot be broken by quantum computers.
                        </p>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-on-surface-muted">Personal Account</span>
                          <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                            {user && shortWalletAddress ? shortWalletAddress : 'Web3 Smart Account'}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-muted">Quantum-secured address</span>
                        </div>

                        <div className="bg-canvas border border-vault-blue rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-vault-blue">Cipher Suite</span>
                          <span className="font-mono text-mono-sm text-on-surface tabular-nums">CRYSTALS-Kyber</span>
                          <span className="font-body text-body-sm text-on-surface-muted">NIST PQC standard</span>
                        </div>

                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-emerald-ink">Staking Yield</span>
                          <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
                            {vaults[0].apy.toFixed(1)}% APY
                          </span>
                          <span className="font-body text-body-sm text-on-surface-muted">Native validator rewards</span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeStep === 2 && (
                  <motion.div
                    key="step-2"
                    role="tabpanel"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg lg:p-gutter-xl"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
                      <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                        <div className="inline-flex items-center gap-1.5 text-vault-blue">
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            shuffle
                          </span>
                          <span className="font-label text-label-md">True quantum entropy</span>
                        </div>
                        <h3 className="font-headline text-headline-md text-on-surface">
                          Quantum Key Distribution
                        </h3>
                        <p className="font-body text-body-md text-on-surface-muted text-pretty">
                          When you create an account, your keys are generated using quantum entropy sources, providing true randomness that cannot be predicted or replicated—paired with full EVM tooling.
                        </p>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-vault-blue">ETH Compatibility</span>
                          <span className="font-title text-title-md text-on-surface">EVM &amp; DeFi Ready</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Connect MetaMask, Trust Wallet &amp; L2 dApps
                          </span>
                        </div>

                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-emerald-ink">Scalability</span>
                          <span className="font-title text-title-md text-on-surface">100+ Digital Assets</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            XRP, XLM, BTC, ETH &amp; cross-chain rails
                          </span>
                        </div>

                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-amber">Developer Experience</span>
                          <span className="font-title text-title-md text-on-surface">Clean SDK &amp; APIs</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Deterministic EIP-55 &amp; QR routing
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeStep === 3 && (
                  <motion.div
                    key="step-3"
                    role="tabpanel"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg lg:p-gutter-xl"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
                      <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                        <div className="inline-flex items-center gap-1.5 text-emerald-ink">
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            hub
                          </span>
                          <span className="font-label text-label-md">Distributed enclaves</span>
                        </div>
                        <h3 className="font-headline text-headline-md text-on-surface">
                          Multi-Party Computation
                        </h3>
                        <p className="font-body text-body-md text-on-surface-muted text-pretty">
                          Your account&apos;s private keys are split into shards distributed across secure enclaves. No single entity ever has access to your complete key.
                        </p>
                        <div>
                          <button
                            type="button"
                            onClick={() => (user ? navigate('dashboard') : enterPreviewMode('dashboard'))}
                            className="min-h-[44px] px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
                          >
                            Explore Integrations
                          </button>
                        </div>
                      </div>

                      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch">
                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-emerald-ink">Shard threshold</span>
                          <span className="font-mono text-mono-lg text-emerald-ink tabular-nums">2-of-3 Quorum</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Device Enclave + ZK Cloud + Trusted Guardian
                          </span>
                        </div>

                        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
                          <span className="font-label text-label-md text-vault-blue">Single-entity access</span>
                          <span className="font-mono text-mono-lg text-on-surface tabular-nums">Zero (0%)</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Keys never reconstructed in one location
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* Customer Reviews with Human Portrait Above Each Review */}
        <section id="reviews" className="bg-surface border-b border-border py-10 sm:py-12 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin flex flex-col gap-gutter-xl">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm max-w-2xl">
                <span className="font-label text-label-lg text-emerald-ink">Trusted Worldwide</span>
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                  Trusted by funds, security engineers, and global account holders
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-on-surface-muted whitespace-nowrap">
                $184.2M protected · 99.98% uptime
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              {CUSTOMER_REVIEWS.map((review, index) => (
                <motion.article
                  key={review.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.36, delay: index * 0.08 }}
                  whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                  className="bg-canvas border border-border rounded-md overflow-hidden flex flex-col h-full"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-surface-subtle border-b border-border">
                    <SafeImage
                      src={review.portrait}
                      alt={`${review.name}, ${review.role} at ${review.organization}`}
                      fallbackLabel={review.initials}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>

                  <div className="p-gutter-lg flex flex-col justify-between gap-gutter-md flex-1">
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex flex-col">
                        <h3 className="font-title text-title-md text-on-surface">{review.name}</h3>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          {review.role} · {review.organization}
                        </p>
                      </div>

                      <blockquote className="font-body text-body-md text-on-surface text-pretty">
                        “{review.quote}”
                      </blockquote>
                    </div>

                    <footer className="pt-gutter-sm border-t border-border flex items-center justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-emerald-ink">{review.metric}</span>
                      <span className="material-symbols-outlined text-body-md text-emerald-ink" aria-hidden="true">
                        verified
                      </span>
                    </footer>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* Security & Audits Grid + Try Webthreeledgerbackup Conversion Band */}
        <section id="security" className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin py-10 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-on-surface">Quantum Protected</h3>
                  <p className="font-body text-body-sm text-on-surface-muted">NIST CRYSTALS-Kyber</p>
                </div>
                <span className="inline-flex items-center gap-1 font-label text-label-md text-emerald-ink shrink-0">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    verified
                  </span>
                  <span>Passed</span>
                </span>
              </header>
              <p className="font-body text-body-sm text-on-surface-muted">
                Independent formal verification across post-quantum key generation, threshold MPC signatures, and timelock modules.
              </p>
            </article>

            <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-on-surface">Global Access</h3>
                  <p className="font-body text-body-sm text-on-surface-muted">24/7 Account Support</p>
                </div>
                <span className="inline-flex items-center gap-1 font-label text-label-md text-vault-blue shrink-0">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    public
                  </span>
                  <span>~2 min reply</span>
                </span>
              </header>
              <p className="font-body text-body-sm text-on-surface-muted">
                Unified access for XRP, XLM, Bitcoin, Ethereum, and 100+ assets from any device, backed by round-the-clock specialist support.
              </p>
            </article>

            <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-on-surface">Encryption &amp; Solvency</h3>
                  <p className="font-body text-body-sm text-on-surface-muted">Distributed enclaves</p>
                </div>
                <span className="inline-flex items-center gap-1 font-label text-label-md text-emerald-ink shrink-0">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    encrypted
                  </span>
                  <span>On-chain</span>
                </span>
              </header>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-on-surface tabular-nums">$184.2M</span>
                <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">99.98% uptime</span>
              </div>
            </article>
          </div>

          {/* Try Webthreeledgerbackup Conversion Band */}
          <div className="mt-12 bg-operator-canvas border border-operator-border rounded-lg p-4 sm:p-gutter-lg lg:p-gutter-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs max-w-xl">
              <span className="font-label text-label-md text-emerald">Try Webthreeledgerbackup!</span>
              <h2 className="font-headline text-headline-md text-operator-on-surface text-balance">
                Your Web3-Protected Asset Account.
              </h2>
              <p className="font-body text-body-sm text-operator-on-surface-muted">
                Quantum Protected · Global Access · End-to-End Enclave Encryption
              </p>
            </div>

            <form
              onSubmit={handleLeadEmailSubmit}
              className="w-full lg:w-auto flex flex-col gap-2 shrink-0"
              noValidate
            >
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                <label htmlFor="landing-email-start" className="sr-only">
                  Enter your email
                </label>
                <input
                  id="landing-email-start"
                  type="email"
                  value={leadEmail}
                  onChange={(e) => {
                    setLeadEmail(e.target.value);
                    if (leadError) setLeadError('');
                  }}
                  placeholder="Enter your email"
                  className="min-h-[44px] sm:w-64 rounded border border-operator-border bg-operator-surface text-operator-on-surface placeholder:text-operator-on-surface-muted px-3.5 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 whitespace-nowrap"
                >
                  Start here
                </button>
              </div>
              {leadError && <span className="font-body text-body-sm text-alert-red">{leadError}</span>}
            </form>
          </div>
        </section>
      </main>

      {/* Structured Webthreeledgerbackup Footer */}
      <footer className="bg-surface border-t border-border pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-gutter-lg lg:px-page-margin py-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-lg">
          <div className="md:col-span-6 flex flex-col gap-gutter-sm">
            <div className="inline-flex items-center gap-gutter-sm">
              <VaultLogo />
              <span className="font-title text-title-lg text-on-surface">Webthreeledgerbackup</span>
            </div>
            <p className="font-body text-body-sm text-on-surface-muted max-w-md">
              Post-quantum Web3 storage for XRP, XLM, Bitcoin, Ethereum, and 100+ digital assets using CRYSTALS-Kyber and multi-party computation.
            </p>
            <span className="font-body text-body-sm text-on-surface-muted pt-1">
              Copyright: © Webthreeledgerbackup. All Rights Reserved.
            </span>
          </div>

          <div className="md:col-span-3 flex flex-col gap-2">
            <span className="font-label text-label-lg text-on-surface">About</span>
            <button
              type="button"
              onClick={() => scrollTo('platforms')}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              About us
            </button>
            <button
              type="button"
              onClick={() => scrollTo('integrations')}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Our vision
            </button>
            <button
              type="button"
              onClick={() => navigate('recovery-walkthrough')}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Recovery walkthrough
            </button>
          </div>

          <div className="md:col-span-3 flex flex-col gap-2">
            <span className="font-label text-label-lg text-on-surface">Support</span>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Support Center (24/7)
            </button>
            <button
              type="button"
              onClick={() => setShowWhitepaper(true)}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Terms of Service &amp; Architecture
            </button>
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Security &amp; Audits
            </button>
            <button
              type="button"
              onClick={() => scrollTo('simulator')}
              className="text-left font-label text-label-md text-on-surface-muted hover:text-on-surface"
            >
              Sitemap
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="text-left font-label text-label-md text-vault-blue hover:underline"
              >
                SecOps console
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Constant Bottom Taskbar (Stationary across all pages & screen sizes: HOME, Wallet, SWAP, Qfs Card, Profile) */}
      <nav
        aria-label="Primary quick navigation"
        className="fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border min-h-16 px-2 sm:px-4 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(15,23,42,0.08)]"
      >
        <div className="max-w-2xl mx-auto w-full grid grid-cols-5 items-center">
          {(
            [
              { id: 'dashboard', label: 'HOME', icon: 'home' },
              { id: 'wallet', label: 'Wallet', icon: 'account_balance_wallet' },
              { id: 'swap', label: 'SWAP', icon: 'swap_horiz' },
              { id: 'qfs-card', label: 'Qfs Card', icon: 'credit_card' },
              { id: 'profile', label: 'Profile', icon: 'person' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => (user ? navigate(item.id) : enterPreviewMode(item.id))}
              className="min-h-[50px] flex flex-col items-center justify-center gap-0.5 text-on-surface-muted hover:text-vault-blue transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {item.icon}
              </span>
              <span className="font-label text-label-sm whitespace-nowrap">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Quantum Security Architecture Modal */}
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
          <div className="bg-surface border border-border rounded-md max-w-xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-border">
              <div>
                <h3 id="whitepaper-title" className="font-title text-title-lg text-on-surface">
                  Webthreeledgerbackup Post-Quantum Architecture v2.4
                </h3>
                <p className="font-body text-body-sm text-on-surface-muted">
                  CRYSTALS-Kyber Post-Quantum Cryptography + Quantum Key Distribution + 2-of-3 MPC
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWhitepaper(false)}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface shrink-0"
                aria-label="Close whitepaper"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>
            <div className="flex flex-col gap-gutter-sm font-body text-body-sm text-on-surface-muted">
              <p>
                <strong className="text-on-surface">1. NIST CRYSTALS-Kyber Protection:</strong> Account keys leverage lattice-based post-quantum cryptography paired with quantum entropy sources so XRP, XLM, Bitcoin, Ethereum, and 100+ digital assets stay safe against future quantum computers.
              </p>
              <p>
                <strong className="text-on-surface">2. Distributed Enclave MPC Sharding:</strong> Private keys are split into 2-of-3 shards across your Passkey enclave (SHARD-A1), zero-knowledge encrypted cloud backup (SHARD-B2), and trusted guardian or timelock (SHARD-C3)—no single entity holds the full key.
              </p>
              <p>
                <strong className="text-on-surface">3. Isolated Asset &amp; Yield Accounts:</strong> Every account connects cleanly to audited staking pools and EVM integrations while preserving strict non-custodial ownership.
              </p>
            </div>
            <footer className="pt-gutter-sm border-t border-border flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setShowWhitepaper(false);
                  showToast('Security specification downloaded', 'Webthreeledgerbackup_PQC_Whitepaper_v2.4.pdf', 'blue');
                }}
                className="min-h-[44px] px-4 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
              >
                Download PDF summary
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowWhitepaper(false);
                  navigate('dashboard');
                }}
                className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                {user ? 'Access Wallet' : 'Create Wallet'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
