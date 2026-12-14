import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

export const RecoveryWalkthroughView: React.FC = () => {
  const {
    vaults,
    totalStakedUsd,
    guardianEmail,
    primaryDeviceName,
    shortWalletAddress,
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

  const guardianLabel = guardianEmail.trim() || 'Simulated Guardian (configure in Key Shards)';

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-on-surface">
      {/* Focused Task Flow Top Bar */}
      <header className="bg-surface border-b border-border h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-page-margin flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue rounded min-h-[44px]"
          >
            <VaultLogo />
            <span className="font-title text-title-md sm:text-title-lg text-on-surface truncate">Webthreeledgerbackup</span>
          </button>
          <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full bg-vault-blue-container text-on-vault-blue-container ml-2">
            <span className="font-label text-label-sm">2-of-3 Recovery Wizard</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate('key-shards')}
          className="inline-flex items-center gap-gutter-xs px-3 sm:px-3.5 py-2 min-h-[44px] rounded bg-surface text-on-surface border border-border font-label text-label-md transition-colors duration-state-change hover:bg-surface-subtle shrink-0"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            arrow_back
          </span>
          <span className="hidden sm:inline">Back to recovery settings</span>
          <span className="sm:hidden">Back</span>
        </button>
      </header>

      {/* Centered 680px Stepped Wizard Container */}
      <main className="flex-1 flex items-start justify-center px-4 sm:px-gutter-md py-6 sm:py-10 lg:py-14">
        <div className="w-full flex flex-col gap-gutter-lg" style={{ maxWidth: '680px' }}>
          {/* Wizard Header */}
          <div className="flex flex-col gap-1 text-center">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              Restore Vault Access
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Recovering wallet <span className="font-mono text-mono-sm text-on-surface">{shortWalletAddress}</span> after lost primary device ({primaryDeviceName})
            </p>
          </div>

          <div className="bg-vault-blue-container/60 border border-vault-blue/40 rounded-md p-3.5 sm:p-gutter-md flex items-start gap-gutter-sm">
            <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0 mt-0.5" aria-hidden="true">
              info
            </span>
            <p className="font-body text-body-sm text-on-surface">
              <strong>Practice drill:</strong> Walk through Steps 1 to 4 below to see how your Encrypted Cloud Backup and Trusted Guardian restore your wallet safely if you ever lose your phone or laptop.
            </p>
          </div>

          {/* Stepped Wizard Card */}
          <article className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
            {/* 4-Step Progress Stepper */}
            <nav aria-label="Recovery progress" className="pb-gutter-lg border-b border-border">
              <ol className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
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
                        className={`w-full h-full flex flex-col items-start gap-1.5 p-2.5 rounded text-left transition-colors duration-state-change border ${
                          isActive
                            ? 'bg-vault-blue-container border-vault-blue'
                            : isDone
                              ? 'bg-canvas border-emerald'
                              : 'bg-surface-subtle border-border'
                        } ${!canJump ? 'opacity-60 cursor-not-allowed' : ''}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          {isDone ? (
                            <span className="w-6 h-6 rounded-full bg-emerald text-on-emerald inline-flex items-center justify-center shrink-0">
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                check
                              </span>
                            </span>
                          ) : isActive ? (
                            <span className="w-6 h-6 rounded-full bg-vault-blue text-on-vault-blue inline-flex items-center justify-center font-mono text-mono-sm shrink-0">
                              {item.step}
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-full bg-surface text-on-surface-muted border border-border inline-flex items-center justify-center font-mono text-mono-sm shrink-0">
                              {item.step}
                            </span>
                          )}
                          <span
                            className={`font-label text-label-sm ${
                              isActive
                                ? 'text-vault-blue'
                                : isDone
                                  ? 'text-emerald-ink'
                                  : 'text-on-surface-muted'
                            }`}
                          >
                            {isActive ? 'Active' : isDone ? 'Done' : 'Locked'}
                          </span>
                        </div>
                        <span
                          className={`font-label text-label-md ${
                            isActive
                              ? 'text-on-vault-blue-container'
                              : isDone
                                ? 'text-on-surface'
                                : 'text-on-surface-muted'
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

            {/* Dynamic Progress Summary Cards (Reflect Real Step Progress) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <div
                className={`border rounded p-3 flex items-center gap-gutter-sm ${
                  step1Done ? 'bg-canvas border-emerald' : 'bg-surface-subtle border-border'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    step1Done ? 'text-emerald-ink' : 'text-on-surface-muted'
                  }`}
                  style={step1Done ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {step1Done ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">
                    {step1Done ? 'Step 1 · Identity verified' : 'Step 1 · Identity pending'}
                  </span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    {step1Done ? 'Biometric passkey attested' : 'Complete Step 1 attestation'}
                  </span>
                </div>
              </div>

              <div
                className={`border rounded p-3 flex items-center gap-gutter-sm ${
                  step2Done ? 'bg-canvas border-emerald' : 'bg-surface-subtle border-border'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    step2Done ? 'text-emerald-ink' : 'text-on-surface-muted'
                  }`}
                  style={step2Done ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {step2Done ? 'check_circle' : 'radio_button_unchecked'}
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">
                    {step2Done ? 'Step 2 · Cloud shard unlocked' : 'Step 2 · Cloud shard locked'}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                    {shardFingerprints.cloud}
                  </span>
                </div>
              </div>
            </div>

            {/* Step 1 Panel */}
            {currentStep === 1 && (
              <section aria-label="Step 1: Verify Identity" className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <h2 className="font-headline text-headline-md text-on-surface">Step 1: Verify Identity</h2>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${
                      step1Done
                        ? 'bg-emerald-container text-on-emerald-container'
                        : 'bg-vault-blue-container text-on-vault-blue-container'
                    }`}
                  >
                    <span className="font-label text-label-md">
                      {step1Done ? 'Attested' : 'Passkey Challenge'}
                    </span>
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-muted">
                  Confirm your Webthreeledgerbackup session on this replacement device to initiate a zero-knowledge recovery ceremony without exposing any seed phrase.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCompleteStep1}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90"
                  >
                    {step1Done ? 'Continue to step 2' : 'Verify Passkey & Continue'}
                  </button>
                </div>
              </section>
            )}

            {/* Step 2 Panel */}
            {currentStep === 2 && (
              <section aria-label="Step 2: Approve Cloud Shard" className="flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h2 className="font-headline text-headline-md text-on-surface">Step 2: Approve Cloud Shard</h2>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${
                      step2Done
                        ? 'bg-emerald-container text-on-emerald-container'
                        : 'bg-vault-blue-container text-on-vault-blue-container'
                    }`}
                  >
                    <span className="font-label text-label-md">
                      {step2Done ? 'Unlocked locally' : '1 of 2 shards needed'}
                    </span>
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-muted">
                  Decrypt your encrypted cloud backup <span className="font-mono text-mono-sm text-on-surface">{shardFingerprints.cloud}</span> locally in browser memory to satisfy the first half of your 2-of-3 quorum.
                </p>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="min-h-[44px] px-4 py-2.5 rounded bg-surface text-on-surface border border-border font-label text-label-lg hover:bg-surface-subtle"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteStep2}
                    className="min-h-[44px] px-4 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90"
                  >
                    {step2Done ? 'Continue to step 3' : 'Decrypt Cloud Shard & Continue'}
                  </button>
                </div>
              </section>
            )}

            {/* Step 3: Guardian Co-Sign with Simulated Async Push + 6-Digit Code */}
            {currentStep === 3 && (
              <section aria-label="Step 3: Guardian Co-Sign" className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-headline text-headline-md text-on-surface">Step 3: Guardian Co-Sign</h2>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full shrink-0 ${
                        pushVerified
                          ? 'bg-emerald-container text-on-emerald-container'
                          : pushChallengeCode
                            ? 'bg-vault-blue-container text-on-vault-blue-container'
                            : 'bg-amber-container text-on-amber-container'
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
                  <p className="font-body text-body-md text-on-surface-muted">
                    One additional shard signature is required to meet your 2-of-3 recovery threshold.
                  </p>
                </div>

                {/* Guardian Request Card */}
                <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span
                      className="w-10 h-10 rounded-full bg-vault-blue-container text-on-vault-blue-container inline-flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-title-lg">person_check</span>
                    </span>
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-on-surface">
                        Guardian ({guardianLabel})
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {shardFingerprints.guardian} · Hardware co-signer
                      </span>
                    </div>
                  </div>

                  {!pushChallengeCode && !pushVerified && (
                    <button
                      type="button"
                      disabled={pushSending}
                      onClick={handleSendPush}
                      className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg transition-colors duration-state-change hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue shrink-0"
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
                      className="inline-flex items-center justify-center gap-gutter-xs px-4 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 shrink-0"
                    >
                      <span>Proceed to step 4</span>
                    </button>
                  )}
                </div>

                {/* Simulated 6-Digit Guardian Code Verification Form */}
                {pushChallengeCode && !pushVerified && (
                  <form
                    onSubmit={handleVerifyGuardianCode}
                    className="bg-vault-blue-container/40 border border-vault-blue rounded-md p-gutter-md flex flex-col gap-gutter-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-label text-label-md text-on-surface">
                        Simulated guardian approval received
                      </span>
                      <span className="font-mono text-mono-sm text-vault-blue">
                        Demo approval code: {pushChallengeCode}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-gutter-sm">
                      <input
                        type="text"
                        maxLength={6}
                        value={codeInput}
                        onChange={(e) => {
                          setCodeInput(e.target.value);
                          setCodeError('');
                        }}
                        aria-label="6-digit guardian approval code"
                        className="flex-1 rounded border border-border bg-surface text-on-surface font-mono text-mono-md px-3 py-2 tracking-widest tabular-nums focus:border-vault-blue focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 shrink-0"
                      >
                        Verify 6-digit code
                      </button>
                    </div>
                    {codeError && (
                      <span className="font-body text-body-sm text-alert-red">{codeError}</span>
                    )}
                  </form>
                )}

                {/* 24-Hour Anti-Phishing Security Delay Timer */}
                <div className="bg-amber-container border border-border rounded-md p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                  <div className="flex items-start gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-lg text-on-amber-container shrink-0 mt-0.5" aria-hidden="true">
                      schedule
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-label-lg text-on-amber-container">
                        24-hour anti-phishing security delay (simulated preview)
                      </span>
                      <span className="font-body text-body-sm text-on-amber-container">
                        On mainnet, protects your vault against unauthorized recovery attempts by giving your primary passkey time to cancel.
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-mono-md text-on-amber-container tabular-nums shrink-0 self-end sm:self-center">
                    {formatTimer(secondsLeft)}
                  </span>
                </div>

                {/* Live Preview of Staked Balance Ready to Be Restored */}
                <div className="bg-surface-subtle border border-border rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-border">
                    <span className="font-label text-label-lg text-on-surface">Staked balance preserved</span>
                    <span className="font-mono text-mono-lg text-emerald-ink tabular-nums">
                      ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    {vaults.map((v) => (
                      <div key={v.symbol} className="flex flex-col">
                        <span className="font-label text-label-sm text-on-surface-muted">{v.symbol} Vault</span>
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          ${v.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Step 4 Panel */}
            {currentStep === 4 && (
              <section aria-label="Step 4: Bind New Device and Unlock Staked Funds" className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Step 4: Bind New Device &amp; Unlock Staked Funds
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-container text-on-emerald-container shrink-0">
                      <span className="font-label text-label-md">2-of-3 met</span>
                    </span>
                  </div>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Guardian {guardianLabel} co-signed your recovery request. Bind your new passkey device to rotate {shardFingerprints.device} and restore full access to $
                    {totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.
                  </p>
                </div>

                <div className="bg-emerald-container border border-border rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-lg text-on-emerald-container" aria-hidden="true">
                      verified_user
                    </span>
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-on-emerald-container">
                        All ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} staked positions preserved
                      </span>
                      <span className="font-body text-body-sm text-on-emerald-container">
                        Zero unbonding penalty · Zero seed phrase exposed
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="new-device-label" className="font-label text-label-lg text-on-surface">
                    Replacement passkey device label
                  </label>
                  <input
                    id="new-device-label"
                    type="text"
                    value={newDeviceLabel}
                    onChange={(e) => setNewDeviceLabel(e.target.value)}
                    className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:ring-vault-blue"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-gutter-sm pt-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="min-h-[44px] px-4 py-2.5 rounded bg-surface text-on-surface border border-border font-label text-label-lg hover:bg-surface-subtle"
                  >
                    Back to step 3
                  </button>
                  <button
                    type="button"
                    disabled={rotating}
                    onClick={() => void handleBindDevice()}
                    className="min-h-[44px] px-5 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                  >
                    {rotating ? 'Rotating key...' : 'Bind new device passkey'}
                  </button>
                </div>
              </section>
            )}
          </article>
        </div>
      </main>
    </div>
  );
};
