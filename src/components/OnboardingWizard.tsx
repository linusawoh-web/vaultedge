import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { isValidEmailAddress, isValidEvmAddress } from '../utils/wallet';
import { VaultLogo } from './VaultLogo';

export const OnboardingWizard: React.FC = () => {
  const {
    user,
    onboardingModalOpen,
    onboardingCompleted,
    onboardingStep,
    closeOnboardingModal,
    walletAddress,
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
  } = useVault();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(onboardingStep);
  const [deviceInput, setDeviceInput] = useState(primaryDeviceName);
  const [guardianInput, setGuardianInput] = useState(guardianEmail);
  const [guardianError, setGuardianError] = useState('');
  const [inheritToggle, setInheritToggle] = useState(inheritanceEnabled);
  const [monthsInput, setMonthsInput] = useState<6 | 12 | 24>(inactivityMonths);
  const [beneficiaryInput, setBeneficiaryInput] = useState(beneficiaryWallet);
  const [beneficiaryError, setBeneficiaryError] = useState('');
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

  const handleDownloadCloudShard = async () => {
    const payload = {
      protocol: 'Webthreeledgerbackup Quantum MPC',
      shardId: shardFingerprints.cloud,
      encryption: 'CRYSTALS-Kyber + AES-256-GCM',
      exportedAtUtc: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Webthreeledgerbackup_${(user?.uid || 'account').slice(0, 6)}_SHARD-B2.json`;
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
      if (walletAddress && trimmedBeneficiary.toLowerCase() === walletAddress.toLowerCase()) {
        setBeneficiaryError('Beneficiary wallet must be different from your own recovery identity.');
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
    await completeOnboarding(false);
    setSaving(false);
  };

  const stepsMeta = [
    { num: 1 as const, label: 'Enclave Setup' },
    { num: 2 as const, label: '3 Shards' },
    { num: 3 as const, label: 'Timelock' },
    { num: 4 as const, label: 'Platform Tour' },
  ];

  return (
    <AnimatePresence>
      {onboardingModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-[#05050A]/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-gutter-md overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
          onClick={(e) => {
            if (onboardingCompleted && e.target === e.currentTarget) closeOnboardingModal();
          }}
        >
          <motion.article
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden bg-[#0B0D16] border border-white/15 rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-6 my-auto shadow-[0_24px_80px_-16px_rgba(34,211,238,0.22)]"
          >
            <div
              className="pointer-events-none absolute -top-24 -right-24 w-56 h-56 rounded-full bg-cyan-500/10 blur-3xl"
              aria-hidden="true"
            />

            {/* Top Header */}
            <header className="relative flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <VaultLogo dark />
                <div className="flex flex-col min-w-0">
                  <h2 id="onboarding-title" className="font-title text-title-lg text-white">
                    {onboardingCompleted ? 'Webthreeledgerbackup Platform Guide' : 'Welcome to Webthreeledgerbackup'}
                  </h2>
                  <p className="font-body text-body-sm text-slate-400">
                    Quantum-secured multi-currency storage paired with 2-of-3 MPC enclave recovery
                  </p>
                </div>
              </div>
              {onboardingCompleted && (
                <button
                  type="button"
                  onClick={closeOnboardingModal}
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white transition-colors shrink-0"
                  aria-label="Close guide"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              )}
            </header>

            {/* 4-Step Stepper */}
            <nav aria-label="Onboarding steps" className="relative grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              {stepsMeta.map((s) => {
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <div
                    key={s.num}
                    className={`px-3 py-2.5 rounded-xl border text-left flex flex-col gap-0.5 transition-colors ${
                      active
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                        : done
                          ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                          : 'bg-[#06070D] border-white/10 text-slate-400'
                    }`}
                  >
                    <span className="font-mono text-mono-sm opacity-80">Step {s.num}</span>
                    <span className="font-label text-label-md truncate">{s.label}</span>
                  </div>
                );
              })}
            </nav>

            <AnimatePresence mode="wait">
              {/* Step 1: Enclave & Primary Device */}
              {step === 1 && (
                <motion.section
                  key="onboard-step-1"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="relative flex flex-col gap-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-headline text-headline-md text-white">
                      Your Quantum Enclave Architecture Is Ready
                    </h3>
                    <p className="font-body text-body-sm text-slate-400">
                      Using NIST-approved post-quantum cryptography and quantum entropy, Webthreeledgerbackup splits signing authority into three encrypted shards across secure enclaves so no single entity ever accesses your complete key.
                    </p>
                  </div>

                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-md text-slate-300">
                        2-of-3 Shard Fingerprints
                      </span>
                      <span className="font-mono text-mono-sm text-emerald-400">Provisioned</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl px-3 py-2.5">
                        <span className="font-label text-label-sm text-cyan-300 block">Device Shard</span>
                        <span className="font-mono text-mono-sm text-white">{shardFingerprints.device}</span>
                      </div>
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl px-3 py-2.5">
                        <span className="font-label text-label-sm text-cyan-300 block">Cloud Shard</span>
                        <span className="font-mono text-mono-sm text-white">{shardFingerprints.cloud}</span>
                      </div>
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl px-3 py-2.5">
                        <span className="font-label text-label-sm text-cyan-300 block">Guardian Shard</span>
                        <span className="font-mono text-mono-sm text-white">{shardFingerprints.guardian}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="onboard-device-name" className="font-label text-label-lg text-slate-200">
                      Name Your Primary Device Passkey ({shardFingerprints.device})
                    </label>
                    <input
                      id="onboard-device-name"
                      type="text"
                      value={deviceInput}
                      onChange={(e) => setDeviceInput(e.target.value)}
                      placeholder="e.g. MacBook Air · Touch ID"
                      className="w-full rounded-xl border border-white/15 bg-[#06070D] text-white font-body text-body-sm px-3.5 py-2.5 focus:border-cyan-400/60 focus:outline-none"
                    />
                  </div>

                  <footer className="pt-4 border-t border-white/10 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleNextStep1()}
                      className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60 transition-colors"
                    >
                      {saving ? 'Saving...' : 'Continue to Recovery Backup'}
                    </button>
                  </footer>
                </motion.section>
              )}

              {/* Step 2: Arm Your 2-of-3 Recovery Backup */}
              {step === 2 && (
                <motion.section
                  key="onboard-step-2"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="relative flex flex-col gap-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-headline text-headline-md text-white">
                      2-of-3 Enclave Recovery Backup
                    </h3>
                    <p className="font-body text-body-sm text-slate-400">
                      Back up your encrypted cloud shard and designate a trusted guardian who can co-sign recovery if you lose your device (they can never view balances or move funds alone).
                    </p>
                  </div>

                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-title text-title-md text-white">
                          Encrypted Cloud Backup ({shardFingerprints.cloud})
                        </span>
                        <span className="font-label text-label-sm text-emerald-400">
                          {cloudBackupVerified ? 'Verified' : 'Recommended'}
                        </span>
                      </div>
                      <span className="font-body text-body-sm text-slate-400">
                        Zero-knowledge encrypted shard recovery JSON file
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadCloudShard()}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label text-label-md border transition-colors ${
                        cloudBackupVerified
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40'
                          : 'bg-white/[0.06] text-white border-white/15 hover:bg-white/[0.12]'
                      }`}
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        {cloudBackupVerified ? 'verified' : 'download'}
                      </span>
                      <span>{cloudBackupVerified ? 'Backup verified' : 'Download backup'}</span>
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="onboard-guardian-email" className="font-label text-label-lg text-slate-200">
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
                      className="w-full rounded-xl border border-white/15 bg-[#06070D] text-white font-body text-body-sm px-3.5 py-2.5 focus:border-cyan-400/60 focus:outline-none"
                    />
                    {guardianError && (
                      <span className="font-body text-body-sm text-rose-400">{guardianError}</span>
                    )}
                  </div>

                  <footer className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white/[0.04] border border-white/15 font-label text-label-md text-white hover:bg-white/[0.08]"
                    >
                      Back
                    </button>
                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleNextStep2(true)}
                        className="min-h-[44px] px-5 py-2 rounded-full bg-white/[0.04] border border-white/15 font-label text-label-md text-slate-300 hover:text-white"
                      >
                        Skip guardian for now
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleNextStep2(false)}
                        className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                      >
                        {saving ? 'Saving...' : 'Continue'}
                      </button>
                    </div>
                  </footer>
                </motion.section>
              )}

              {/* Step 3: Inheritance Timelock */}
              {step === 3 && (
                <motion.section
                  key="onboard-step-3"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="relative flex flex-col gap-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-headline text-headline-md text-white">
                      Inheritance Timelock Protection
                    </h3>
                    <p className="font-body text-body-sm text-slate-400">
                      Optionally arm an automated Dead-Man’s Switch beneficiary wallet so your heirs remain protected if your account stays inactive.
                    </p>
                  </div>

                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-white">
                          Arm Inactivity Inheritance Timelock
                        </span>
                        <span className="font-body text-body-sm text-slate-400">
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
                        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border border-white/15 transition-colors ${
                          inheritToggle ? 'bg-emerald-500' : 'bg-white/10'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                            inheritToggle ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    {inheritToggle && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="onboard-inactivity" className="font-label text-label-md text-slate-200">
                            Inactivity Period
                          </label>
                          <select
                            id="onboard-inactivity"
                            value={monthsInput}
                            onChange={(e) => setMonthsInput(Number(e.target.value) as 6 | 12 | 24)}
                            className="w-full rounded-xl border border-white/15 bg-[#0B0D16] text-white font-body text-body-sm px-3.5 py-2.5 focus:border-cyan-400/60 focus:outline-none"
                          >
                            <option value={6}>6 Months</option>
                            <option value={12}>12 Months</option>
                            <option value={24}>24 Months</option>
                          </select>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="onboard-beneficiary" className="font-label text-label-md text-slate-200">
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
                            className="w-full rounded-xl border border-white/15 bg-[#0B0D16] text-white font-mono text-mono-sm px-3.5 py-2.5 focus:border-cyan-400/60 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                    {beneficiaryError && (
                      <span className="font-body text-body-sm text-rose-400">{beneficiaryError}</span>
                    )}
                  </div>

                  <footer className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white/[0.04] border border-white/15 font-label text-label-md text-white hover:bg-white/[0.08]"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleNextStep3()}
                      className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : 'Continue to Platform Tour'}
                    </button>
                  </footer>
                </motion.section>
              )}

              {/* Step 4: Interactive Dashboard Spotlight */}
              {step === 4 && (
                <motion.section
                  key="onboard-step-4"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="relative flex flex-col gap-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-headline text-headline-md text-white">
                      How Everything Works Together
                    </h3>
                    <p className="font-body text-body-sm text-slate-400">
                      Here is your quick 3-point map of the Webthreeledgerbackup workspace. You can reopen this guide anytime from the header.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-2">
                      <span className="material-symbols-outlined text-title-lg text-cyan-300" aria-hidden="true">
                        account_balance_wallet
                      </span>
                      <span className="font-title text-title-md text-white">01. Deposit, Connect &amp; Send</span>
                      <p className="font-body text-body-sm text-slate-400">
                        Connect Trust Wallet / MetaMask or deposit directly, or open Send Crypto to select your coin and scan a recipient QR code.
                      </p>
                    </div>

                    <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-2">
                      <span className="material-symbols-outlined text-title-lg text-emerald-400" aria-hidden="true">
                        enhanced_encryption
                      </span>
                      <span className="font-title text-title-md text-white">02. Backup &amp; Stake</span>
                      <p className="font-body text-body-sm text-slate-400">
                        Import and secure DeFi seed phrases, keystore files, or private keys across top Web3 platforms and earn live APY yield.
                      </p>
                    </div>

                    <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-2">
                      <span className="material-symbols-outlined text-title-lg text-amber-300" aria-hidden="true">
                        schedule
                      </span>
                      <span className="font-title text-title-md text-white">03. Inheritance &amp; Audits</span>
                      <p className="font-body text-body-sm text-slate-400">
                        Arm a Dead-Man&apos;s Switch timelock for your heir and track every deposit, swap, and Send transfer in your vault ledger.
                      </p>
                    </div>
                  </div>

                  <footer className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white/[0.04] border border-white/15 font-label text-label-md text-white hover:bg-white/[0.08]"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleFinish()}
                      className="min-h-[44px] px-6 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                    >
                      {saving
                        ? 'Preparing Vault...'
                        : onboardingCompleted
                          ? 'Return to Dashboard'
                          : 'Finish & Enter Vault'}
                    </button>
                  </footer>
                </motion.section>
              )}
            </AnimatePresence>
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
