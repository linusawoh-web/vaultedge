import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { isValidEmailAddress, isValidEvmAddress } from '../utils/wallet';
import {
  ClientSeedShardBundle,
  normalizeAndValidateSeedPhrase,
  shardSeedPhraseLocally,
} from '../utils/seedShards';
import { AppShell } from './AppShell';

export const KeyShardsView: React.FC = () => {
  const {
    screen,
    dataLoading,
    vaultReady,
    walletAddress,
    shortWalletAddress,
    totalStakedUsd,
    shardFingerprints,
    cloudBackupVerified,
    seedBackupProtected,
    primaryDeviceName,
    guardianEmail,
    lastShardCheckAt,
    inheritanceEnabled,
    inactivityMonths,
    beneficiaryWallet,
    setInheritanceEnabled,
    setInactivityMonths,
    setBeneficiaryWallet,
    saveBeneficiaryWallet,
    markCloudBackupVerified,
    markSeedBackupProtected,
    updateGuardianEmail,
    navigate,
  } = useVault();

  const [guardianModalOpen, setGuardianModalOpen] = useState(false);
  const [newGuardianInput, setNewGuardianInput] = useState(guardianEmail);
  const [guardianError, setGuardianError] = useState('');
  const [beneficiaryDraft, setBeneficiaryDraft] = useState(beneficiaryWallet);
  const [beneficiaryError, setBeneficiaryError] = useState('');
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);

  // Client-side Seed Phrase Upload & 2-of-3 Sharding state (never persisted raw)
  const [seedInput, setSeedInput] = useState('');
  const [seedPassphrase, setSeedPassphrase] = useState('');
  const [showSeedWords, setShowSeedWords] = useState(false);
  const [seedError, setSeedError] = useState('');
  const [shardingBusy, setShardingBusy] = useState(false);
  const [seedBundle, setSeedBundle] = useState<ClientSeedShardBundle | null>(null);

  useEffect(() => {
    setBeneficiaryDraft(beneficiaryWallet);
  }, [beneficiaryWallet]);

  useEffect(() => {
    if (!guardianModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuardianModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guardianModalOpen]);

  const daysRemaining = inactivityMonths === 6 ? 180 : inactivityMonths === 24 ? 730 : 365;

  const handleDownloadBackup = async () => {
    const payload = {
      protocol: 'VaultGuard MPC',
      walletAddress,
      shardId: shardFingerprints.cloud,
      encryption: 'ZK-SNARK AES-256-GCM',
      exportedAtUtc: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VaultGuard_${shortWalletAddress}_SHARD-B2_zkbackup.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    await markCloudBackupVerified();
  };

  const handleSaveGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newGuardianInput.trim();
    if (!isValidEmailAddress(cleaned)) {
      setGuardianError('Enter a valid guardian email address.');
      return;
    }
    setGuardianError('');
    const res = await updateGuardianEmail(cleaned);
    if (res.ok) {
      setGuardianModalOpen(false);
    } else if (res.error) {
      setGuardianError(res.error);
    }
  };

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

  const handleSeedFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 32 * 1024) {
      setSeedError('Seed backup file must be smaller than 32 KB.');
      return;
    }
    try {
      const text = await file.text();
      setSeedInput(text.trim());
      setSeedError('');
    } catch {
      setSeedError('Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleShardSeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = normalizeAndValidateSeedPhrase(seedInput);
    if (!check.valid) {
      setSeedError(check.error || 'Invalid recovery phrase.');
      return;
    }
    if (seedPassphrase.trim().length < 8) {
      setSeedError('Choose a local encryption passphrase of at least 8 characters.');
      return;
    }
    setSeedError('');
    setShardingBusy(true);
    try {
      const bundle = await shardSeedPhraseLocally({
        words: check.words,
        passphrase: seedPassphrase,
        walletAddress,
      });
      setSeedBundle(bundle);
      // Wipe raw seed phrase & passphrase from browser memory immediately
      setSeedInput('');
      setSeedPassphrase('');
      setShowSeedWords(false);
      await markSeedBackupProtected(
        bundle.cloudEncryptedPayload.verificationHash,
        bundle.wordCount
      );
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Failed to encrypt seed phrase locally.');
    } finally {
      setShardingBusy(false);
    }
  };

  const handleDownloadSeedBundle = () => {
    if (!seedBundle) return;
    const blob = new Blob([JSON.stringify(seedBundle.cloudEncryptedPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VaultGuard_${shortWalletAddress}_SeedShardB.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const armedCount = 1 + (cloudBackupVerified ? 1 : 0) + (guardianEmail.trim() ? 1 : 0);

  return (
    <AppShell
      title={screen === 'timelock' ? 'Inheritance Timelock' : 'Key Shards & Guardians'}
      activeNav={screen === 'timelock' ? 'timelock' : 'key-shards'}
    >
      <main id="recovery" className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading key shards">
            <div className="bg-surface border border-border rounded-md h-64 animate-pulse" />
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg">
              <div className="xl:col-span-7 bg-surface border border-border rounded-md h-72 animate-pulse" />
              <div className="xl:col-span-5 bg-surface border border-border rounded-md h-72 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {/* Page Header + Single Unified Recovery Walkthrough CTA */}
            <section className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
                  Wallet Recovery &amp; Inheritance Protection
                </h1>
                <p className="font-body text-body-md text-on-surface-muted">
                  Configure your 2-of-3 MPC key shards, designated guardian, and inactivity inheritance timelock.
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate('recovery-walkthrough')}
                className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  play_circle
                </span>
                <span>Simulate lost device recovery</span>
              </button>
            </section>

            {/* Threshold Visualizer (Top Card) */}
            <section aria-label="Threshold visualizer">
              <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                  <div className="flex items-center gap-gutter-sm">
                    <span
                      className="w-9 h-9 rounded bg-vault-blue-container text-on-vault-blue-container inline-flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-title-lg">hub</span>
                    </span>
                    <div className="flex flex-col">
                      <h2 className="font-title text-title-lg text-on-surface">
                        2-of-3 Threshold Required to Recover Vault
                      </h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Any two verified shards reconstruct signing authority for {shortWalletAddress} without exposing a raw private key
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full shrink-0 ${
                      armedCount === 3
                        ? 'bg-emerald-container text-on-emerald-container'
                        : 'bg-amber-container text-on-amber-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                      {armedCount === 3 ? 'verified' : 'schedule'}
                    </span>
                    <span className="font-label text-label-md">
                      {armedCount === 3 ? 'Quorum healthy (3/3)' : `${armedCount}/3 shards armed`}
                    </span>
                  </span>
                </header>

                {/* 3 Connected Shard Node Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
                  {/* Shard 1: Hardware/Passkey */}
                  <article className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md h-full">
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-vault-blue">Shard 1 · Hardware / Passkey</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-container text-on-emerald-container">
                          <span
                            className="material-symbols-outlined text-label-md"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span className="font-label text-label-sm">Active</span>
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface">{primaryDeviceName}</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Last health check: {lastShardCheckAt}.
                      </p>
                    </div>
                    <div className="pt-gutter-sm border-t border-border flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {shardFingerprints.device}
                      </span>
                      <span className="font-label text-label-sm text-emerald-ink">Primary device</span>
                    </div>
                  </article>

                  {/* Shard 2: Encrypted Cloud */}
                  <article className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md h-full">
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-vault-blue">Shard 2 · Encrypted Cloud</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                            cloudBackupVerified
                              ? 'bg-emerald-container text-on-emerald-container'
                              : 'bg-amber-container text-on-amber-container'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined text-label-md"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            {cloudBackupVerified ? 'check_circle' : 'schedule'}
                          </span>
                          <span className="font-label text-label-sm">
                            {cloudBackupVerified ? 'Verified' : 'Pending backup'}
                          </span>
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface">
                        Zero-Knowledge Encrypted Backup Shard
                      </h3>
                      <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {shardFingerprints.cloud}
                      </p>
                    </div>
                    <div className="pt-gutter-sm border-t border-border">
                      <button
                        type="button"
                        onClick={() => void handleDownloadBackup()}
                        className="w-full inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          download
                        </span>
                        <span>{cloudBackupVerified ? 'Re-download backup file' : 'Download & verify backup'}</span>
                      </button>
                    </div>
                  </article>

                  {/* Shard 3: Social Guardian */}
                  <article className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md h-full">
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-md text-vault-blue">Shard 3 · Social Guardian</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                            guardianEmail.trim()
                              ? 'bg-emerald-container text-on-emerald-container'
                              : 'bg-amber-container text-on-amber-container'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined text-label-md"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            {guardianEmail.trim() ? 'check_circle' : 'person_add'}
                          </span>
                          <span className="font-label text-label-sm">
                            {guardianEmail.trim() ? 'Verified' : 'Unassigned'}
                          </span>
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface break-words">
                        {guardianEmail.trim() ? `Trusted Contact (${guardianEmail})` : 'No Guardian Assigned'}
                      </h3>
                      <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {shardFingerprints.guardian}
                      </p>
                    </div>
                    <div className="pt-gutter-sm border-t border-border">
                      <button
                        type="button"
                        onClick={() => {
                          setNewGuardianInput(guardianEmail);
                          setGuardianError('');
                          setGuardianModalOpen(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          person_edit
                        </span>
                        <span>{guardianEmail.trim() ? 'Replace guardian' : 'Assign guardian'}</span>
                      </button>
                    </div>
                  </article>
                </div>

                {/* Quorum Rule Strip */}
                <div className="bg-surface-subtle border border-border rounded px-gutter-md py-3 flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-body-md text-vault-blue" aria-hidden="true">
                      rule
                    </span>
                    <span className="font-body text-body-sm text-on-surface">
                      Valid recovery combinations: <span className="font-mono text-mono-sm">Shard 1 + Shard 2</span>,{' '}
                      <span className="font-mono text-mono-sm">Shard 1 + Shard 3</span>, or{' '}
                      <span className="font-mono text-mono-sm">Shard 2 + Shard 3</span>
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
                    Single-shard exposure: 0% risk
                  </span>
                </div>
              </article>
            </section>

            {/* Bottom 2-Column Workspace */}
            <section aria-label="Inheritance timelock and recovery walkthrough" className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
              {/* Bottom Left: Dead-Man's Switch / Inheritance Timelock Card */}
              <div id="timelock" className="xl:col-span-7 flex">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg w-full">
                  <div className="flex flex-col gap-gutter-md">
                    <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
                      <div className="flex flex-col gap-0.5">
                        <h2 className="font-title text-title-lg text-on-surface">
                          Dead-Man&apos;s Switch &amp; Inheritance Timelock
                        </h2>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          Automated non-custodial transfer if no vault activity is signed
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-container text-on-amber-container shrink-0">
                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                          schedule
                        </span>
                        <span className="font-label text-label-md">Timelock</span>
                      </span>
                    </header>

                    {/* Toggle Switch: Inactivity Inheritance Transfer */}
                    <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-center justify-between gap-gutter-md">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-md text-on-surface">Inactivity Inheritance Transfer</span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          Transfers staked vault authority after prolonged inactivity
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={inheritanceEnabled}
                        aria-label="Enable Inactivity Inheritance Transfer"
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

                    {/* Inactivity Period & Explicit Beneficiary Wallet Form */}
                    <form onSubmit={(e) => void handleSaveBeneficiarySubmit(e)} className="flex flex-col gap-gutter-md">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-md items-end">
                        <div className="sm:col-span-4 flex flex-col gap-gutter-xs">
                          <label htmlFor="inactivity-period" className="font-label text-label-lg text-on-surface">
                            Inactivity period
                          </label>
                          <select
                            id="inactivity-period"
                            value={inactivityMonths}
                            onChange={(e) => void setInactivityMonths(Number(e.target.value) as 6 | 12 | 24)}
                            className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:ring-vault-blue"
                          >
                            <option value={6}>6 Months</option>
                            <option value={12}>12 Months</option>
                            <option value={24}>24 Months</option>
                          </select>
                        </div>

                        <div className="sm:col-span-8 flex flex-col gap-gutter-xs">
                          <label htmlFor="beneficiary-wallet" className="font-label text-label-lg text-on-surface">
                            Beneficiary EVM wallet (0x...)
                          </label>
                          <div className="flex items-center gap-gutter-sm">
                            <input
                              id="beneficiary-wallet"
                              type="text"
                              value={beneficiaryDraft}
                              onChange={(e) => {
                                setBeneficiaryDraft(e.target.value);
                                setBeneficiaryError('');
                              }}
                              placeholder="0x0000000000000000000000000000000000000000"
                              className="w-full rounded border border-border bg-surface text-on-surface font-mono text-mono-sm px-3 py-2.5 tabular-nums focus:border-vault-blue focus:ring-vault-blue"
                            />
                            <button
                              type="submit"
                              disabled={savingBeneficiary}
                              className="px-4 py-2.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
                            >
                              {savingBeneficiary ? 'Saving...' : 'Save Beneficiary'}
                            </button>
                          </div>
                        </div>
                      </div>
                      {beneficiaryError && (
                        <span className="font-body text-body-sm text-alert-red">{beneficiaryError}</span>
                      )}
                    </form>
                  </div>

                  {/* Live Countdown Reset Indicator */}
                  <div
                    className={`border border-border rounded-md p-gutter-md flex items-center justify-between gap-gutter-md ${
                      inheritanceEnabled && isValidEvmAddress(beneficiaryWallet)
                        ? 'bg-emerald-container text-on-emerald-container'
                        : 'bg-surface-subtle text-on-surface-muted'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
                        timer
                      </span>
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg">
                          {inheritanceEnabled && isValidEvmAddress(beneficiaryWallet)
                            ? 'Last activity detected today — Timer armed'
                            : inheritanceEnabled
                              ? 'Save a valid beneficiary 0x address to arm timelock'
                              : 'Inactivity inheritance timelock paused'}
                        </span>
                        <span className="font-mono text-mono-sm tabular-nums">
                          {inheritanceEnabled && isValidEvmAddress(beneficiaryWallet)
                            ? `${daysRemaining} days remaining until transfer to ${beneficiaryWallet.slice(0, 6)}...${beneficiaryWallet.slice(-4)}`
                            : 'Inheritance transfer paused — enable switch & save beneficiary'}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              {/* Bottom Right: Unified Lost-Device Recovery Launcher */}
              <div className="xl:col-span-5 flex">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg w-full">
                  <div className="flex flex-col gap-gutter-md">
                    <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
                      <div className="flex flex-col gap-0.5">
                        <h2 className="font-title text-title-lg text-on-surface">Zero-Loss Device Recovery</h2>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          Test restoring ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} on a replacement device without unbonding
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-vault-blue-container text-on-vault-blue-container shrink-0">
                        <span className="font-mono text-mono-sm">&lt; 5 min</span>
                      </span>
                    </header>

                    <div className="flex flex-col gap-gutter-sm">
                      <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-start gap-gutter-sm">
                        <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0 mt-0.5" aria-hidden="true">
                          fingerprint
                        </span>
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface">1. Passkey Identity Attestation</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Verify replacement device WebAuthn challenge locally.
                          </span>
                        </div>
                      </div>

                      <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-start gap-gutter-sm">
                        <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0 mt-0.5" aria-hidden="true">
                          cloud_lock
                        </span>
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface">2. Decrypt {shardFingerprints.cloud}</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            Satisfies 1 of 2 required recovery shares.
                          </span>
                        </div>
                      </div>

                      <div className="bg-canvas border border-border rounded-md p-gutter-md flex items-start gap-gutter-sm">
                        <span className="material-symbols-outlined text-title-md text-emerald-ink shrink-0 mt-0.5" aria-hidden="true">
                          person_check
                        </span>
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface">3. Guardian Co-Sign &amp; Key Rotation</span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            24h anti-phishing timelock + 6-digit push approval rotates {shardFingerprints.device}.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <footer className="pt-gutter-sm border-t border-border flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-on-surface-muted">0 seed words exposed</span>
                    <button
                      type="button"
                      onClick={() => navigate('recovery-walkthrough')}
                      className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90"
                    >
                      Launch Recovery Wizard
                    </button>
                  </footer>
                </article>
              </div>
            </section>

            {/* Client-Side Seed Phrase Upload & 2-of-3 Shard Protector */}
            <section id="seed-protector" aria-label="Protect external seed phrase">
              <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-lg text-vault-blue" aria-hidden="true">
                        enhanced_encryption
                      </span>
                      <h2 className="font-title text-title-lg text-on-surface">
                        Protect Existing Wallet Seed Phrase (Client-Side Sharding)
                      </h2>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Have a 12 or 24-word seed phrase from Trust Wallet or MetaMask? Upload or paste it below to split it locally inside your browser into 2-of-3 encrypted shards.
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full shrink-0 ${
                      seedBackupProtected
                        ? 'bg-emerald-container text-on-emerald-container'
                        : 'bg-vault-blue-container text-on-vault-blue-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                      {seedBackupProtected ? 'verified_user' : 'lock'}
                    </span>
                    <span className="font-label text-label-md">
                      {seedBackupProtected ? 'Seed Shards Protected' : '100% Browser-Local'}
                    </span>
                  </span>
                </header>

                <div className="bg-vault-blue-container border border-border rounded-md px-gutter-md py-3 flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0 mt-0.5" aria-hidden="true">
                    security
                  </span>
                  <span className="font-body text-body-sm text-on-vault-blue-container">
                    <strong>Zero-Knowledge Safeguard:</strong> Your raw recovery words never leave your browser and are never stored in our database. Everything is encrypted with PBKDF2 + AES-256-GCM locally and wiped from memory immediately after splitting.
                  </span>
                </div>

                <form onSubmit={(e) => void handleShardSeedSubmit(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
                  <div className="lg:col-span-7 flex flex-col gap-gutter-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="seed-phrase-input" className="font-label text-label-lg text-on-surface">
                        Enter or Upload 12 / 24-Word Seed Phrase
                      </label>
                      <div className="flex items-center gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => setShowSeedWords((v) => !v)}
                          className="font-label text-label-md text-vault-blue hover:underline"
                        >
                          {showSeedWords ? 'Hide words' : 'Show words'}
                        </button>
                        <label className="inline-flex items-center gap-1 px-3 py-1 rounded bg-surface-subtle border border-border font-label text-label-md text-on-surface hover:bg-canvas cursor-pointer">
                          <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                            upload_file
                          </span>
                          <span>Upload .txt / .json</span>
                          <input
                            type="file"
                            accept=".txt,.json,text/plain,application/json"
                            onChange={(e) => void handleSeedFileUpload(e)}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>

                    {showSeedWords ? (
                      <textarea
                        id="seed-phrase-input"
                        rows={3}
                        value={seedInput}
                        onChange={(e) => {
                          setSeedInput(e.target.value);
                          setSeedError('');
                        }}
                        placeholder="word1 word2 word3 ... (12 or 24 words separated by spaces)"
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full rounded border border-border bg-canvas text-on-surface font-mono text-mono-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
                      />
                    ) : (
                      <input
                        id="seed-phrase-input"
                        type="password"
                        value={seedInput}
                        onChange={(e) => {
                          setSeedInput(e.target.value);
                          setSeedError('');
                        }}
                        placeholder="Paste 12 or 24 recovery words (hidden for shoulder-surfing safety)"
                        autoComplete="off"
                        className="w-full rounded border border-border bg-canvas text-on-surface font-mono text-mono-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
                      />
                    )}
                  </div>

                  <div className="lg:col-span-5 flex flex-col gap-gutter-sm">
                    <label htmlFor="seed-passphrase" className="font-label text-label-lg text-on-surface">
                      Local Shard Encryption Passphrase
                    </label>
                    <input
                      id="seed-passphrase"
                      type="password"
                      value={seedPassphrase}
                      onChange={(e) => {
                        setSeedPassphrase(e.target.value);
                        setSeedError('');
                      }}
                      placeholder="Min 8 characters"
                      autoComplete="new-password"
                      className="w-full rounded border border-border bg-canvas text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={shardingBusy}
                      className="w-full py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                    >
                      {shardingBusy ? 'Encrypting locally...' : 'Encrypt & Split Into 3 Shards'}
                    </button>
                  </div>
                </form>

                {seedError && <span className="font-body text-body-sm text-alert-red">{seedError}</span>}

                {seedBundle && (
                  <div className="bg-emerald-container border border-emerald rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span className="font-title text-title-md text-on-emerald-container">
                        {seedBundle.wordCount}-Word Phrase Sharded &amp; Wiped from Memory
                      </span>
                      <span className="font-mono text-mono-sm text-on-emerald-container">
                        Ref: {seedBundle.cloudEncryptedPayload.verificationHash}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                      <div className="bg-surface border border-border rounded p-3 flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-muted">
                          Guardian Recovery Share Code (Shard C)
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface break-all select-all">
                          {seedBundle.guardianShareCode}
                        </span>
                      </div>
                      <div className="bg-surface border border-border rounded p-3 flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="font-label text-label-sm text-on-surface-muted">
                            Encrypted Cloud File (Shard B)
                          </span>
                          <span className="font-body text-body-sm text-on-surface">
                            AES-256-GCM JSON bundle
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleDownloadSeedBundle}
                          className="px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 shrink-0"
                        >
                          Download JSON
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            </section>
          </>
        )}
      </main>

      {/* Replace / Assign Guardian Modal */}
      {guardianModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guardian-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuardianModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveGuardian(e)}
            className="bg-surface border border-border rounded-md max-w-md w-full p-gutter-lg flex flex-col gap-gutter-md"
          >
            <header className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-border">
              <div>
                <h3 id="guardian-modal-title" className="font-title text-title-lg text-on-surface">
                  {guardianEmail.trim() ? 'Replace Social Guardian' : 'Assign Social Guardian'}
                </h3>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Bind {shardFingerprints.guardian} to a verified co-signer without unstaking
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuardianModalOpen(false)}
                className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface"
                aria-label="Close modal"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </header>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="guardian-email-input" className="font-label text-label-lg text-on-surface">
                Guardian email address
              </label>
              <input
                id="guardian-email-input"
                type="email"
                required
                value={newGuardianInput}
                onChange={(e) => {
                  setNewGuardianInput(e.target.value);
                  setGuardianError('');
                }}
                placeholder="guardian@example.com"
                className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:ring-vault-blue"
              />
              {guardianError && (
                <span className="font-body text-body-sm text-alert-red">{guardianError}</span>
              )}
            </div>

            <p className="font-body text-body-sm text-on-surface-muted bg-canvas border border-border rounded p-gutter-sm">
              Your guardian can never view balances or initiate withdrawals alone; they only co-sign 2-of-3 recovery quorums.
            </p>

            <footer className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setGuardianModalOpen(false)}
                className="px-4 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
              >
                Confirm guardian
              </button>
            </footer>
          </form>
        </div>
      )}
    </AppShell>
  );
};
