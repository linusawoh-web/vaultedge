import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

export const RecoveryWalkthroughView: React.FC = () => {
  const {
    vaults,
    totalStakedUsd,
    guardianEmail,
    primaryDeviceName,
    shardFingerprints,
    completeRecoveryRotation,
    navigate,
  } = useVault();

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [step1Done, setStep1Done] = useState(false);
  const [step2Done, setStep2Done] = useState(false);
  const [pushSending, setPushSending] = useState(false);
  const [pushChallengeCode, setPushChallengeCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [pushVerified, setPushVerified] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(23 * 3600 + 59 * 60 + 42);
  const [newDeviceLabel, setNewDeviceLabel] = useState('iPhone 16 Pro · Secure Enclave');
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTimer = (sec: number) => {
    const h = String(Math.floor(sec / 3600)).padStart(2, '0');
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const handleCompleteStep1 = () => {
    setStep1Done(true);
    setCurrentStep(2);
  };

  const handleCompleteStep2 = () => {
    setStep2Done(true);
    setCurrentStep(3);
  };

  const handleSendPush = () => {
    if (pushSending || pushVerified) return;
    setPushSending(true);
    setCodeError('');
    const generated = String(Math.floor(100000 + Math.random() * 900000));
    setTimeout(() => {
      setPushSending(false);
      setPushChallengeCode(generated);
      setCodeInput(generated);
    }, 1800);
  };

  const handleVerifyGuardianCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pushChallengeCode) return;
    if (codeInput.trim() !== pushChallengeCode) {
      setCodeError('Verification code does not match the guardian approval prompt.');
      return;
    }
    setCodeError('');
    setPushVerified(true);
    setCurrentStep(4);
  };

  const handleBindDevice = async () => {
    setRotating(true);
    const res = await completeRecoveryRotation(newDeviceLabel.trim() || 'iPhone 16 Pro · Secure Enclave');
    setRotating(false);
    if (res.ok) {
      navigate('dashboard');
    }
  };

  const stepMeta = [
    { step: 1 as const, label: '1. Verify Identity', done: step1Done },
    { step: 2 as const, label: '2. Approve Cloud Shard', done: step2Done },
    { step: 3 as const, label: '3. Guardian Co-Sign', done: pushVerified },
    { step: 4 as const, label: '4. Bind New Device & Unlock Funds', done: false },
  ];

  const guardianLabel = guardianEmail.trim() || 'Recovery Backup (configure in Profile)';

  return (
    <div className="relative min-h-screen flex flex-col bg-[#05050A] text-white overflow-x-hidden">
      {/* Ambient Radial Web3 Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-40 left-1/4 w-[460px] h-[460px] rounded-full bg-cyan-500/[0.08] blur-[140px]" />
        <div className="absolute top-1/3 right-[-8%] w-[420px] h-[420px] rounded-full bg-violet-500/[0.07] blur-[140px]" />
      </div>

      {/* Focused Task Flow Top Bar */}
      <header className="relative z-20 bg-[#05050A]/80 backdrop-blur-xl border-b border-white/10 h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-page-margin flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xl min-h-[44px]"
          >
            <VaultLogo dark />
            <span className="font-title text-title-md sm:text-title-lg text-white truncate">Webthreeledgerbackup</span>
          </button>
          <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/25 text-cyan-300 ml-2">
            <span className="font-label text-label-sm">2-of-3 Recovery Wizard</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('profile')}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-full bg-white/[0.05] text-white border border-white/15 font-label text-label-md transition-colors hover:bg-white/[0.1] shrink-0"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            arrow_back
          </span>
          <span className="hidden sm:inline">Back to profile settings</span>
          <span className="sm:hidden">Back</span>
        </button>
      </header>

      {/* Centered 680px Stepped Wizard Container */}
      <main className="relative z-10 flex-1 flex items-start justify-center px-4 sm:px-gutter-md py-6 sm:py-10 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full flex flex-col gap-6"
          style={{ maxWidth: '680px' }}
        >
          {/* Wizard Header */}
          <div className="flex flex-col gap-1.5 text-center">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-white">
              Restore Vault Access
            </h1>
            <p className="font-body text-body-md text-slate-400">
              Recovering your quantum-secured account after lost primary device ({primaryDeviceName})
            </p>
          </div>

          <div className="bg-cyan-500/10 border border-cyan-400/25 rounded-2xl p-4 flex items-start gap-3">
            <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0 mt-0.5" aria-hidden="true">
              info
            </span>
            <p className="font-body text-body-sm text-slate-200">
              <strong>Practice drill:</strong> Walk through Steps 1 to 4 below to see how your Encrypted Cloud Backup and Trusted Guardian restore your wallet safely if you ever lose your phone or laptop.
            </p>
          </div>

          {/* Stepped Wizard Card */}
          <article className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl p-5 sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-6 shadow-[0_24px_80px_-20px_rgba(34,211,238,0.18)]">
            {/* 4-Step Progress Stepper */}
            <nav aria-label="Recovery progress" className="pb-6 border-b border-white/10">
              <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {stepMeta.map((item) => {
                  const isDone = item.done;
                  const isActive = item.step === currentStep;
                  const canJump =
                    item.step === 1 ||
                    (item.step === 2 && step1Done) ||
                    (item.step === 3 && step2Done) ||
                    (item.step === 4 && pushVerified);
                  return (
                    <li key={item.step}>
                      <button
                        type="button"
                        disabled={!canJump}
                        aria-current={isActive ? 'step' : undefined}
                        onClick={() => {
                          if (canJump) setCurrentStep(item.step);
                        }}
                        className={`w-full h-full flex flex-col items-start gap-1.5 p-3 rounded-xl text-left transition-colors border ${
                          isActive
                            ? 'bg-cyan-500/15 border-cyan-400/50'
                            : isDone
                              ? 'bg-emerald-500/10 border-emerald-400/40'
                              : 'bg-[#06070D] border-white/10'
                        } ${!canJump ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          {isDone ? (
                            <span className="w-6 h-6 rounded-full bg-emerald-500 text-[#05050A] inline-flex items-center justify-center shrink-0">
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                check
                              </span>
                            </span>
                          ) : isActive ? (
                            <span className="w-6 h-6 rounded-full bg-cyan-400 text-[#05050A] inline-flex items-center justify-center font-mono text-mono-sm font-semibold shrink-0">
                              {item.step}
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-[#0B0D16] text-slate-400 border border-white/15 inline-flex items-center justify-center font-mono text-mono-sm shrink-0">
                              {item.step}
                            </span>
                          )}
                          <span
                            className={`font-label text-label-sm ${
                              isActive
                                ? 'text-cyan-300'
                                : isDone
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            {isActive ? 'Active' : isDone ? 'Done' : 'Locked'}
                          </span>
                        </div>
                        <span
                          className={`font-label text-label-md ${
                            isActive || isDone ? 'text-white' : 'text-slate-400'
                          }`}
                        >
                          {item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* Dynamic Progress Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className={`border rounded-xl p-3.5 flex items-center gap-3 ${
                  step1Done ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-[#06070D] border-white/10'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    step1Done ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                  style={step1Done ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {step1Done ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-white">
                    {step1Done ? 'Step 1 · Identity verified' : 'Step 1 · Identity pending'}
                  </span>
                  <span className="font-body text-body-sm text-slate-400">
                    {step1Done ? 'Biometric passkey attested' : 'Complete Step 1 attestation'}
                  </span>
                </div>
              </div>

              <div
                className={`border rounded-xl p-3.5 flex items-center gap-3 ${
                  step2Done ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-[#06070D] border-white/10'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    step2Done ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                  style={step2Done ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {step2Done ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-white">
                    {step2Done ? 'Step 2 · Cloud shard unlocked' : 'Step 2 · Cloud shard locked'}
                  </span>
                  <span className="font-mono text-mono-sm text-slate-400 tabular-nums">
                    {shardFingerprints.cloud}
                  </span>
                </div>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {/* Step 1 Panel */}
              {currentStep === 1 && (
                <motion.section
                  key="rec-step-1"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  aria-label="Step 1: Verify Identity"
                  className="flex flex-col gap-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-headline text-headline-md text-white">Step 1: Verify Identity</h2>
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full ${
                        step1Done
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                          : 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/30'
                      }`}
                    >
                      <span className="font-label text-label-md">
                        {step1Done ? 'Attested' : 'Passkey Challenge'}
                      </span>
                    </span>
                  </div>
                  <p className="font-body text-body-md text-slate-300">
                    Confirm your Webthreeledgerbackup session on this replacement device to initiate a zero-knowledge recovery ceremony without exposing any seed phrase.
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleCompleteStep1}
                      className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 transition-colors"
                    >
                      {step1Done ? 'Continue to step 2' : 'Verify Passkey & Continue'}
                    </button>
                  </div>
                </motion.section>
              )}

              {/* Step 2 Panel */}
              {currentStep === 2 && (
                <motion.section
                  key="rec-step-2"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  aria-label="Step 2: Approve Cloud Shard"
                  className="flex flex-col gap-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-headline text-headline-md text-white">Step 2: Approve Cloud Shard</h2>
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full ${
                        step2Done
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                          : 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/30'
                      }`}
                    >
                      <span className="font-label text-label-md">
                        {step2Done ? 'Unlocked locally' : '1 of 2 shards needed'}
                      </span>
                    </span>
                  </div>
                  <p className="font-body text-body-md text-slate-300">
                    Decrypt your encrypted cloud backup <span className="font-mono text-mono-sm text-cyan-300">{shardFingerprints.cloud}</span> locally in browser memory to satisfy the first half of your 2-of-3 quorum.
                  </p>
                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-white/[0.04] text-white border border-white/15 font-label text-label-lg hover:bg-white/[0.08]"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteStep2}
                      className="min-h-[44px] px-6 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 transition-colors"
                    >
                      {step2Done ? 'Continue to step 3' : 'Decrypt Cloud Shard & Continue'}
                    </button>
                  </div>
                </motion.section>
              )}

              {/* Step 3: Guardian Co-Sign */}
              {currentStep === 3 && (
                <motion.section
                  key="rec-step-3"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  aria-label="Step 3: Guardian Co-Sign"
                  className="flex flex-col gap-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-headline text-headline-md text-white">Step 3: Guardian Co-Sign</h2>
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full shrink-0 ${
                          pushVerified
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                            : pushChallengeCode
                              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/30'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                        }`}
                      >
                        <span className="font-label text-label-md">
                          {pushVerified
                            ? 'Push verified'
                            : pushChallengeCode
                              ? 'Enter approval code'
                              : pushSending
                                ? 'Dispatching push...'
                                : 'Awaiting approval'}
                        </span>
                      </span>
                    </div>
                    <p className="font-body text-body-md text-slate-300">
                      One additional shard signature is required to meet your 2-of-3 recovery threshold.
                    </p>
                  </div>

                  {/* Guardian Request Card */}
                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-10 h-10 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 inline-flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined text-title-lg">person_check</span>
                      </span>
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-white">
                          Guardian ({guardianLabel})
                        </span>
                        <span className="font-mono text-mono-sm text-slate-400 tabular-nums">
                          {shardFingerprints.guardian} · Hardware co-signer
                        </span>
                      </div>
                    </div>

                    {!pushChallengeCode && !pushVerified && (
                      <button
                        type="button"
                        disabled={pushSending}
                        onClick={handleSendPush}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60 shrink-0 transition-colors"
                      >
                        <span
                          className={`material-symbols-outlined text-title-md ${pushSending ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        >
                          {pushSending ? 'progress_activity' : 'notifications_active'}
                        </span>
                        <span>{pushSending ? 'Waiting for guardian...' : 'Send push verification'}</span>
                      </button>
                    )}

                    {pushVerified && (
                      <button
                        type="button"
                        onClick={() => setCurrentStep(4)}
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 shrink-0"
                      >
                        <span>Proceed to step 4</span>
                      </button>
                    )}
                  </div>

                  {/* Simulated 6-Digit Guardian Code Verification Form */}
                  {pushChallengeCode && !pushVerified && (
                    <form
                      onSubmit={handleVerifyGuardianCode}
                      className="bg-cyan-500/10 border border-cyan-400/35 rounded-xl p-4 flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-label text-label-md text-white">
                          Guardian approval received
                        </span>
                        <span className="font-mono text-mono-sm text-cyan-300">
                          Approval code: {pushChallengeCode}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          maxLength={6}
                          value={codeInput}
                          onChange={(e) => {
                            setCodeInput(e.target.value);
                            setCodeError('');
                          }}
                          aria-label="6-digit guardian approval code"
                          className="flex-1 rounded-xl border border-white/15 bg-[#0B0D16] text-white font-mono text-mono-md px-3.5 py-2 tracking-widest tabular-nums focus:border-cyan-400/60 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="min-h-[44px] px-5 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 shrink-0"
                        >
                          Verify 6-digit code
                        </button>
                      </div>
                      {codeError && (
                        <span className="font-body text-body-sm text-rose-400">{codeError}</span>
                      )}
                    </form>
                  )}

                  {/* 24-Hour Anti-Phishing Security Delay Timer */}
                  <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-title-lg text-amber-300 shrink-0 mt-0.5" aria-hidden="true">
                        schedule
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-label text-label-lg text-amber-200">
                          24-hour anti-phishing security delay
                        </span>
                        <span className="font-body text-body-sm text-amber-200/80">
                          On mainnet, protects your vault against unauthorized recovery attempts by giving your primary passkey time to cancel.
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-mono-md text-amber-200 tabular-nums shrink-0 self-end sm:self-center">
                      {formatTimer(secondsLeft)}
                    </span>
                  </div>

                  {/* Live Preview of Staked Balance Ready to Be Restored */}
                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                      <span className="font-label text-label-lg text-white">Staked balance preserved</span>
                      <span className="font-mono text-mono-lg text-emerald-400 tabular-nums">
                        ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {vaults.map((v) => (
                        <div key={v.symbol} className="flex flex-col">
                          <span className="font-label text-label-sm text-slate-400">{v.symbol} Vault</span>
                          <span className="font-mono text-mono-sm text-white tabular-nums">
                            ${v.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.section>
              )}

              {/* Step 4 Panel */}
              {currentStep === 4 && (
                <motion.section
                  key="rec-step-4"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  aria-label="Step 4: Bind New Device and Unlock Staked Funds"
                  className="flex flex-col gap-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-headline text-headline-md text-white">
                        Step 4: Bind New Device &amp; Unlock Funds
                      </h2>
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 shrink-0">
                        <span className="font-label text-label-md">2-of-3 met</span>
                      </span>
                    </div>
                    <p className="font-body text-body-md text-slate-300">
                      Guardian {guardianLabel} co-signed your recovery request. Bind your new passkey device to rotate {shardFingerprints.device} and restore full access to $
                      {totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
                    </p>
                  </div>

                  <div className="bg-emerald-500/10 border border-emerald-400/30 rounded-xl p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="material-symbols-outlined text-title-lg text-emerald-400" aria-hidden="true">
                        verified_user
                      </span>
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-emerald-200">
                          All ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} staked positions preserved
                        </span>
                        <span className="font-body text-body-sm text-emerald-200/80">
                          Zero unbonding penalty · Zero seed phrase exposed
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="new-device-label" className="font-label text-label-lg text-slate-200">
                      Replacement passkey device label
                    </label>
                    <input
                      id="new-device-label"
                      type="text"
                      value={newDeviceLabel}
                      onChange={(e) => setNewDeviceLabel(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#06070D] text-white font-body text-body-sm px-3.5 py-2.5 focus:border-cyan-400/60 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(3)}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-white/[0.04] text-white border border-white/15 font-label text-label-lg hover:bg-white/[0.08]"
                    >
                      Back to step 3
                    </button>
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={() => void handleBindDevice()}
                      className="min-h-[44px] px-6 py-2.5 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60 transition-colors"
                    >
                      {rotating ? 'Rotating key...' : 'Bind new device passkey'}
                    </button>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </article>
        </motion.div>
      </main>
    </div>
  );
};
