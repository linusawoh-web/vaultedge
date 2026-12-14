import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { isValidEmailAddress, isValidEvmAddress } from '../utils/wallet';
import { VaultLogo } from './VaultLogo';

export const OnboardingWizard: React.FC = () => {
  const {
    onboardingModalOpen,
    onboardingCompleted,
    onboardingStep,
    closeOnboardingModal,
    walletAddress,
    shortWalletAddress,
    shardFingerprints,
    primaryDeviceName,
    cloudBackupVerified,
    guardianEmail,
    inheritanceEnabled,
    inactivityMonths,
    beneficiaryWallet,
    updateOnboardingProgress,
    completeOnboarding,
    markCloudBackupVerified,
    showToast,
  } = useVault();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(onboardingStep);
  const [deviceInput, setDeviceInput] = useState(primaryDeviceName);
  const [guardianInput, setGuardianInput] = useState(guardianEmail);
  const [guardianError, setGuardianError] = useState('');
  const [inheritToggle, setInheritToggle] = useState(inheritanceEnabled);
  const [monthsInput, setMonthsInput] = useState<6 | 12 | 24>(inactivityMonths);
  const [beneficiaryInput, setBeneficiaryInput] = useState(beneficiaryWallet);
  const [beneficiaryError, setBeneficiaryError] = useState('');
  const [fundingChoice, setFundingChoice] = useState<'clean' | 'sandbox'>('clean');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (onboardingModalOpen) {
      setStep(onboardingCompleted ? 1 : onboardingStep);
      setDeviceInput(primaryDeviceName);
      setGuardianInput(guardianEmail);
      setInheritToggle(inheritanceEnabled);
      setMonthsInput(inactivityMonths);
      setBeneficiaryInput(beneficiaryWallet);
      setGuardianError('');
      setBeneficiaryError('');
    }
  }, [
    onboardingModalOpen,
    onboardingCompleted,
    onboardingStep,
    primaryDeviceName,
    guardianEmail,
    inheritanceEnabled,
    inactivityMonths,
    beneficiaryWallet,
  ]);

  useEffect(() => {
    if (!onboardingModalOpen || !onboardingCompleted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeOnboardingModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onboardingModalOpen, onboardingCompleted, closeOnboardingModal]);

  if (!onboardingModalOpen) return null;

  const handleCopy = async () => {
    if (!walletAddress) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      showToast('Wallet address copied', shortWalletAddress, 'blue');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Wallet address', walletAddress, 'blue');
    }
  };

  const handleDownloadCloudShard = async () => {
    const payload = {
      protocol: 'Webthreeledgerbackup Quantum MPC',
      walletAddress,
      shardId: shardFingerprints.cloud,
      encryption: 'CRYSTALS-Kyber + AES-256-GCM',
      exportedAtUtc: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Webthreeledgerbackup_${shortWalletAddress}_SHARD-B2.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    await markCloudBackupVerified();
  };

  const handleNextStep1 = async () => {
    setSaving(true);
    const res = await updateOnboardingProgress(2, {
      primaryDeviceName: deviceInput.trim() || primaryDeviceName,
    });
    setSaving(false);
    if (res.ok) setStep(2);
  };

  const handleNextStep2 = async (skipGuardian = false) => {
    const trimmed = guardianInput.trim();
    if (!skipGuardian && trimmed.length > 0 && !isValidEmailAddress(trimmed)) {
      setGuardianError('Enter a valid email address or click Skip for now.');
      return;
    }
    setGuardianError('');
    setSaving(true);
    const res = await updateOnboardingProgress(3, {
      guardianEmail: skipGuardian ? guardianEmail : trimmed,
    });
    setSaving(false);
    if (res.ok) setStep(3);
  };

  const handleNextStep3 = async () => {
    const trimmedBeneficiary = beneficiaryInput.trim();
    if (inheritToggle) {
      if (!isValidEvmAddress(trimmedBeneficiary)) {
        setBeneficiaryError('Enter a valid 42-character 0x EVM address or disable the timelock for now.');
        return;
      }
      if (trimmedBeneficiary.toLowerCase() === walletAddress.toLowerCase()) {
        setBeneficiaryError('Beneficiary wallet must be different from your own Webthreeledgerbackup address.');
        return;
      }
    }
    setBeneficiaryError('');
    setSaving(true);
    const res = await updateOnboardingProgress(4, {
      inheritanceEnabled: inheritToggle,
      inactivityMonths: monthsInput,
      beneficiaryWallet: trimmedBeneficiary,
    });
    setSaving(false);
    if (res.ok) setStep(4);
  };

  const handleFinish = async () => {
    setSaving(true);
    await completeOnboarding(!onboardingCompleted && fundingChoice === 'sandbox');
    setSaving(false);
  };

  const stepsMeta = [
    { num: 1 as const, label: 'MPC Wallet' },
    { num: 2 as const, label: '3 Shards' },
    { num: 3 as const, label: 'Timelock & Funds' },
    { num: 4 as const, label: 'Platform Tour' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/60 flex items-center justify-center p-3 sm:p-gutter-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={(e) => {
        if (onboardingCompleted && e.target === e.currentTarget) closeOnboardingModal();
      }}
    >
      <article className="bg-surface border border-border rounded-md max-w-2xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg my-auto">
        {/* Top Header */}
        <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
          <div className="flex items-center gap-gutter-sm">
            <VaultLogo />
            <div className="flex flex-col min-w-0">
              <h2 id="onboarding-title" className="font-title text-title-lg text-on-surface">
                {onboardingCompleted ? 'Webthreeledgerbackup Platform Guide' : 'Welcome to Webthreeledgerbackup'}
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted">
                Quantum-secured multi-currency storage paired with 2-of-3 MPC enclave recovery
              </p>
            </div>
          </div>
          {onboardingCompleted && (
            <button
              type="button"
              onClick={closeOnboardingModal}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface shrink-0"
              aria-label="Close guide"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          )}
        </header>

        {/* 4-Step Stepper */}
        <nav aria-label="Onboarding steps" className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-gutter-sm">
          {stepsMeta.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <div
                key={s.num}
                className={`px-3 py-2 rounded border text-left flex flex-col gap-0.5 ${
                  active
                    ? 'bg-vault-blue-container border-vault-blue text-on-vault-blue-container'
                    : done
                      ? 'bg-canvas border-emerald text-on-surface'
                      : 'bg-surface-subtle border-border text-on-surface-muted'
                }`}
              >
                <span className="font-mono text-mono-sm">Step {s.num}</span>
                <span className="font-label text-label-md truncate">{s.label}</span>
              </div>
            );
          })}
        </nav>

        {/* Step 1: Personal MPC Smart Wallet */}
        {step === 1 && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-md text-on-surface">
                Your Personal Smart Wallet Is Ready
              </h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Using NIST-approved post-quantum cryptography and quantum entropy, Webthreeledgerbackup splits signing authority into three encrypted shards across secure enclaves so no single entity ever accesses your complete key.
              </p>
            </div>

            <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-muted">
                  Your EIP-55 Vault Address
                </span>
                <span className="font-mono text-mono-sm text-emerald-ink">Provisioned</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm bg-surface border border-border rounded px-3 py-2">
                <span className="font-mono text-mono-sm text-on-surface break-all select-all">
                  {walletAddress}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-surface-subtle border border-border font-label text-label-md text-on-surface hover:bg-canvas shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm pt-1">
                <div className="bg-surface border border-border rounded px-3 py-2">
                  <span className="font-label text-label-sm text-vault-blue block">Device Shard</span>
                  <span className="font-mono text-mono-sm text-on-surface">{shardFingerprints.device}</span>
                </div>
                <div className="bg-surface border border-border rounded px-3 py-2">
                  <span className="font-label text-label-sm text-vault-blue block">Cloud Shard</span>
                  <span className="font-mono text-mono-sm text-on-surface">{shardFingerprints.cloud}</span>
                </div>
                <div className="bg-surface border border-border rounded px-3 py-2">
                  <span className="font-label text-label-sm text-vault-blue block">Guardian Shard</span>
                  <span className="font-mono text-mono-sm text-on-surface">{shardFingerprints.guardian}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="onboard-device-name" className="font-label text-label-lg text-on-surface">
                Name Your Primary Device Passkey ({shardFingerprints.device})
              </label>
              <input
                id="onboard-device-name"
                type="text"
                value={deviceInput}
                onChange={(e) => setDeviceInput(e.target.value)}
                placeholder="e.g. MacBook Air · Touch ID"
                className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
              />
            </div>

            <footer className="pt-gutter-sm border-t border-border flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleNextStep1()}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Continue to Recovery Shield'}
              </button>
            </footer>
          </section>
        )}

        {/* Step 2: Arm Your 3-Part Recovery Shield */}
        {step === 2 && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-md text-on-surface">
                Arm Your 2-of-3 Recovery Shield
              </h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Back up your encrypted cloud shard and designate a trusted guardian who can co-sign recovery if you lose your device (they can never view balances or move funds alone).
              </p>
            </div>

            <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-title text-title-md text-on-surface">
                    Encrypted Cloud Backup ({shardFingerprints.cloud})
                  </span>
                  <span className="font-label text-label-sm text-emerald-ink">
                    {cloudBackupVerified ? 'Verified' : 'Recommended (+30 Security pts)'}
                  </span>
                </div>
                <span className="font-body text-body-sm text-on-surface-muted">
                  Zero-knowledge JSON file bound to {shortWalletAddress}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadCloudShard()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded font-label text-label-md border transition-colors ${
                  cloudBackupVerified
                    ? 'bg-emerald-container text-on-emerald-container border-emerald'
                    : 'bg-surface text-on-surface border-border hover:bg-surface-subtle'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {cloudBackupVerified ? 'verified' : 'download'}
                </span>
                <span>{cloudBackupVerified ? 'Backup verified' : 'Download backup'}</span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="onboard-guardian-email" className="font-label text-label-lg text-on-surface">
                Trusted Guardian Email ({shardFingerprints.guardian})
              </label>
              <input
                id="onboard-guardian-email"
                type="email"
                value={guardianInput}
                onChange={(e) => {
                  setGuardianInput(e.target.value);
                  setGuardianError('');
                }}
                placeholder="trusted-contact@example.com"
                className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
              />
              {guardianError && (
                <span className="font-body text-body-sm text-alert-red">{guardianError}</span>
              )}
            </div>

            <footer className="pt-gutter-sm border-t border-border flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                Back
              </button>
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleNextStep2(true)}
                  className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface-muted hover:text-on-surface"
                >
                  Skip guardian for now
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleNextStep2(false)}
                  className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Continue'}
                </button>
              </div>
            </footer>
          </section>
        )}

        {/* Step 3: Inheritance Timelock & Starting Balance Mode */}
        {step === 3 && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-md text-on-surface">
                Inheritance Timelock &amp; Starting Mode
              </h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Optionally arm a Dead-Man’s Switch beneficiary wallet and choose whether to start with a clean $0.00 wallet or explore with $25,000 in Demo Sandbox funds.
              </p>
            </div>

            <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-surface">
                    Arm Inactivity Inheritance Timelock
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Optional automated transfer if your vault stays inactive
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={inheritToggle}
                  onClick={() => {
                    setInheritToggle((v) => !v);
                    setBeneficiaryError('');
                  }}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border border-border transition-colors ${
                    inheritToggle ? 'bg-emerald' : 'bg-surface-subtle'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-surface border border-border transition-transform ${
                      inheritToggle ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {inheritToggle && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-1">
                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="onboard-inactivity" className="font-label text-label-md text-on-surface">
                      Inactivity Period
                    </label>
                    <select
                      id="onboard-inactivity"
                      value={monthsInput}
                      onChange={(e) => setMonthsInput(Number(e.target.value) as 6 | 12 | 24)}
                      className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2"
                    >
                      <option value={6}>6 Months</option>
                      <option value={12}>12 Months</option>
                      <option value={24}>24 Months</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <label htmlFor="onboard-beneficiary" className="font-label text-label-md text-on-surface">
                      Beneficiary EVM Wallet (0x...)
                    </label>
                    <input
                      id="onboard-beneficiary"
                      type="text"
                      value={beneficiaryInput}
                      onChange={(e) => {
                        setBeneficiaryInput(e.target.value);
                        setBeneficiaryError('');
                      }}
                      placeholder="0x0000000000000000000000000000000000000000"
                      className="w-full rounded border border-border bg-surface text-on-surface font-mono text-mono-sm px-3 py-2"
                    />
                  </div>
                </div>
              )}
              {beneficiaryError && (
                <span className="font-body text-body-sm text-alert-red">{beneficiaryError}</span>
              )}
            </div>

            {!onboardingCompleted && (
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-on-surface">Choose Starting Wallet State</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <button
                    type="button"
                    onClick={() => setFundingChoice('clean')}
                    className={`p-gutter-md rounded-md border text-left flex flex-col gap-1 transition-colors ${
                      fundingChoice === 'clean'
                        ? 'bg-vault-blue-container border-vault-blue'
                        : 'bg-canvas border-border hover:border-vault-blue'
                    }`}
                  >
                    <span className="font-title text-title-md text-on-surface">Start with Clean $0.00 Wallet</span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Begin with zero simulated assets and deposit funds manually whenever you want.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFundingChoice('sandbox')}
                    className={`p-gutter-md rounded-md border text-left flex flex-col gap-1 transition-colors ${
                      fundingChoice === 'sandbox'
                        ? 'bg-emerald-container border-emerald'
                        : 'bg-canvas border-border hover:border-emerald'
                    }`}
                  >
                    <span className="font-title text-title-md text-on-surface">
                      Pre-Fund $25,000 Demo Sandbox
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Load $25k liquid + sample staked ETH, SOL &amp; USDC positions to test immediately.
                    </span>
                  </button>
                </div>
              </div>
            )}

            <footer className="pt-gutter-sm border-t border-border flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleNextStep3()}
                className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Continue to Platform Tour'}
              </button>
            </footer>
          </section>
        )}

        {/* Step 4: Interactive Dashboard Spotlight */}
        {step === 4 && (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-md text-on-surface">
                How Everything Works Together
              </h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Here is your quick 3-point map of the Webthreeledgerbackup dashboard. You can reopen this guide anytime from the sidebar.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="material-symbols-outlined text-title-lg text-vault-blue" aria-hidden="true">
                  account_balance_wallet
                </span>
                <span className="font-title text-title-md text-on-surface">01. Deposit, Connect &amp; Send</span>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Deposit via your personal 0x address or Trust Wallet / MetaMask, or open Send Crypto to select your coin first and paste or scan a recipient QR code.
                </p>
              </div>

              <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="material-symbols-outlined text-title-lg text-emerald-ink" aria-hidden="true">
                  enhanced_encryption
                </span>
                <span className="font-title text-title-md text-on-surface">02. Stake &amp; 2-of-3 Shards</span>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Stake ETH, SOL, or USDC to earn live APY rewards, and split backup shards locally so you never depend on a single device.
                </p>
              </div>

              <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="material-symbols-outlined text-title-lg text-amber" aria-hidden="true">
                  schedule
                </span>
                <span className="font-title text-title-md text-on-surface">03. Inheritance &amp; Audit Ledger</span>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Arm a Dead-Man&apos;s Switch timelock for your heir and track every deposit, stake, yield claim, and Send transfer in your vault ledger.
                </p>
              </div>
            </div>

            <footer className="pt-gutter-sm border-t border-border flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="min-h-[44px] px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
              >
                {saving
                  ? 'Preparing Vault...'
                  : onboardingCompleted
                    ? 'Return to Vault Dashboard'
                    : fundingChoice === 'sandbox'
                      ? 'Finish & Load $25k Sandbox'
                      : 'Finish & Enter Clean Vault'}
              </button>
            </footer>
          </section>
        )}
      </article>
    </div>
  );
};
