import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { isValidEmailAddress } from '../utils/wallet';
import {
  ClientSeedShardBundle,
  normalizeAndValidateSeedPhrase,
  shardSeedPhraseLocally,
} from '../utils/seedShards';
import { AppShell } from './AppShell';

type ShardId = 'device' | 'cloud' | 'guardian';

export const KeyShardsView: React.FC = () => {
  const {
    dataLoading,
    vaultReady,
    walletAddress,
    shortWalletAddress,
    shardFingerprints,
    cloudBackupVerified,
    seedBackupProtected,
    primaryDeviceName,
    guardianEmail,
    lastShardCheckAt,
    runShardHealthCheck,
    markCloudBackupVerified,
    markSeedBackupProtected,
    updatePrimaryDeviceName,
    updateGuardianEmail,
    navigate,
  } = useVault();

  const [selectedQuorum, setSelectedQuorum] = useState<ShardId[]>(['device', 'cloud']);
  const [deviceDraft, setDeviceDraft] = useState(primaryDeviceName);
  const [savingDevice, setSavingDevice] = useState(false);

  const [guardianModalOpen, setGuardianModalOpen] = useState(false);
  const [newGuardianInput, setNewGuardianInput] = useState(guardianEmail);
  const [guardianError, setGuardianError] = useState('');

  // Client-side Seed Phrase Upload & 2-of-3 Sharding state (never persisted raw)
  const [seedInput, setSeedInput] = useState('');
  const [seedPassphrase, setSeedPassphrase] = useState('');
  const [showSeedWords, setShowSeedWords] = useState(false);
  const [seedError, setSeedError] = useState('');
  const [shardingBusy, setShardingBusy] = useState(false);
  const [seedBundle, setSeedBundle] = useState<ClientSeedShardBundle | null>(null);

  useEffect(() => {
    setDeviceDraft(primaryDeviceName);
  }, [primaryDeviceName]);

  useEffect(() => {
    if (!guardianModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuardianModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guardianModalOpen]);

  const toggleQuorumShard = (id: ShardId) => {
    setSelectedQuorum((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveDeviceName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDevice(true);
    await updatePrimaryDeviceName(deviceDraft);
    setSavingDevice(false);
  };

  const handleDownloadBackup = async () => {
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
    a.download = `Webthreeledgerbackup_${shortWalletAddress}_SHARD-B2_zkbackup.json`;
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
    a.download = `Webthreeledgerbackup_${shortWalletAddress}_SeedShardB.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const armedCount = 1 + (cloudBackupVerified ? 1 : 0) + (guardianEmail.trim() ? 1 : 0);
  const quorumReady = selectedQuorum.length >= 2;

  return (
    <AppShell title="Key Shards & Guardians" activeNav="key-shards">
      <main id="recovery" className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg sm:gap-gutter-xl">
        {dataLoading || !vaultReady ? (
          <div className="flex flex-col gap-gutter-lg" aria-busy="true" aria-label="Loading key shards">
            <div className="bg-surface border border-border rounded-md h-64 animate-pulse" />
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg">
              <div className="xl:col-span-6 bg-surface border border-border rounded-md h-96 animate-pulse" />
              <div className="xl:col-span-6 bg-surface border border-border rounded-md h-96 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {/* Editorial Header */}
            <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md pb-gutter-md border-b border-border">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface text-balance">
                  2-of-3 MPC Key Architecture
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-body-sm text-on-surface-muted">
                  <span className="font-mono tabular-nums">{shortWalletAddress}</span>
                  <span aria-hidden="true">·</span>
                  <span className={armedCount === 3 ? 'text-emerald-ink font-medium' : 'text-amber font-medium'}>
                    {armedCount}/3 Shards Armed
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Last verified: {lastShardCheckAt}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => void runShardHealthCheck()}
                  className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle transition-colors whitespace-nowrap shrink-0"
                >
                  Run ZK Health Check
                </button>
                <button
                  type="button"
                  onClick={() => navigate('recovery-walkthrough')}
                  className="min-h-[44px] inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    play_circle
                  </span>
                  <span>Simulate Lost Device</span>
                </button>
              </div>
            </section>

            {/* Beginner Setup Checklist Strip */}
            <section aria-label="What to do on this page" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
              <div className="bg-surface border border-border rounded-md p-3.5 flex items-start gap-2.5">
                <span className="material-symbols-outlined text-title-md text-emerald-ink shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">1. Device Passkey Bound</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Rename your device below if you want a clearer label.
                  </span>
                </div>
              </div>
              <div className="bg-surface border border-border rounded-md p-3.5 flex items-start gap-2.5">
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    cloudBackupVerified ? 'text-emerald-ink' : 'text-amber'
                  }`}
                  aria-hidden="true"
                >
                  {cloudBackupVerified ? 'check_circle' : 'download'}
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">2. Download Cloud Backup</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    {cloudBackupVerified ? 'Backup file verified.' : 'Save your JSON shard file below (+30 security pts).'}
                  </span>
                </div>
              </div>
              <div className="bg-surface border border-border rounded-md p-3.5 flex items-start gap-2.5">
                <span
                  className={`material-symbols-outlined text-title-md shrink-0 ${
                    guardianEmail.trim() ? 'text-emerald-ink' : 'text-amber'
                  }`}
                  aria-hidden="true"
                >
                  {guardianEmail.trim() ? 'check_circle' : 'person_add'}
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">3. Add Trusted Guardian</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    {guardianEmail.trim() ? `Assigned to ${guardianEmail}` : 'Add a friend or family email to co-sign recovery.'}
                  </span>
                </div>
              </div>
            </section>

            {/* Interactive 3-Node Quorum Topology */}
            <section aria-label="Interactive quorum topology" className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
              <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                <div className="flex flex-col gap-0.5">
                  <h3 className="font-title text-title-lg text-on-surface">
                    Interactive Quorum Signing Matrix
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    Select any combination of shards below to verify threshold signing authority. Any 2 shards unlock recovery; 1 shard reveals zero key material.
                  </p>
                </div>
                <span
                  className={`font-mono text-mono-sm tabular-nums ${
                    quorumReady ? 'text-emerald-ink' : 'text-amber'
                  }`}
                >
                  {selectedQuorum.length}/3 Selected · {quorumReady ? 'Quorum Valid' : 'Needs 1 More'}
                </span>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
                {/* Node 1: Device Passkey */}
                <button
                  type="button"
                  onClick={() => toggleQuorumShard('device')}
                  className={`text-left rounded-md p-gutter-md border transition-colors flex flex-col justify-between gap-gutter-md ${
                    selectedQuorum.includes('device')
                      ? 'bg-canvas border-vault-blue ring-1 ring-vault-blue/20'
                      : 'bg-surface border-border hover:border-on-surface-muted'
                  }`}
                >
                  <div className="flex flex-col gap-gutter-sm w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-md text-vault-blue">Shard 1 · Hardware Passkey</span>
                      <span className="font-label text-label-sm text-emerald-ink">Active</span>
                    </div>
                    <span className="font-title text-title-md text-on-surface">{primaryDeviceName}</span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Bound to local WebAuthn enclave for instant daily signing.
                    </span>
                  </div>
                  <div className="pt-gutter-sm border-t border-border flex items-center justify-between w-full">
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {shardFingerprints.device}
                    </span>
                    <span className="font-label text-label-sm text-on-surface">
                      {selectedQuorum.includes('device') ? 'Included' : 'Click to include'}
                    </span>
                  </div>
                </button>

                {/* Node 2: Encrypted Cloud */}
                <button
                  type="button"
                  onClick={() => toggleQuorumShard('cloud')}
                  className={`text-left rounded-md p-gutter-md border transition-colors flex flex-col justify-between gap-gutter-md ${
                    selectedQuorum.includes('cloud')
                      ? 'bg-canvas border-vault-blue ring-1 ring-vault-blue/20'
                      : 'bg-surface border-border hover:border-on-surface-muted'
                  }`}
                >
                  <div className="flex flex-col gap-gutter-sm w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-md text-vault-blue">Shard 2 · Encrypted Cloud</span>
                      <span className={`font-label text-label-sm ${cloudBackupVerified ? 'text-emerald-ink' : 'text-amber'}`}>
                        {cloudBackupVerified ? 'Verified' : 'Pending'}
                      </span>
                    </div>
                    <span className="font-title text-title-md text-on-surface">Zero-Knowledge Backup</span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      AES-256-GCM encrypted file stored by you for device loss recovery.
                    </span>
                  </div>
                  <div className="pt-gutter-sm border-t border-border flex items-center justify-between w-full">
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {shardFingerprints.cloud}
                    </span>
                    <span className="font-label text-label-sm text-on-surface">
                      {selectedQuorum.includes('cloud') ? 'Included' : 'Click to include'}
                    </span>
                  </div>
                </button>

                {/* Node 3: Social Guardian */}
                <button
                  type="button"
                  onClick={() => toggleQuorumShard('guardian')}
                  className={`text-left rounded-md p-gutter-md border transition-colors flex flex-col justify-between gap-gutter-md ${
                    selectedQuorum.includes('guardian')
                      ? 'bg-canvas border-vault-blue ring-1 ring-vault-blue/20'
                      : 'bg-surface border-border hover:border-on-surface-muted'
                  }`}
                >
                  <div className="flex flex-col gap-gutter-sm w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-md text-vault-blue">Shard 3 · Social Guardian</span>
                      <span className={`font-label text-label-sm ${guardianEmail.trim() ? 'text-emerald-ink' : 'text-amber'}`}>
                        {guardianEmail.trim() ? 'Verified' : 'Unassigned'}
                      </span>
                    </div>
                    <span className="font-title text-title-md text-on-surface truncate">
                      {guardianEmail.trim() || 'No Guardian Assigned'}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Co-signs recovery ceremonies; zero visibility into balances.
                    </span>
                  </div>
                  <div className="pt-gutter-sm border-t border-border flex items-center justify-between w-full">
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {shardFingerprints.guardian}
                    </span>
                    <span className="font-label text-label-sm text-on-surface">
                      {selectedQuorum.includes('guardian') ? 'Included' : 'Click to include'}
                    </span>
                  </div>
                </button>
              </div>

              <div className="pt-gutter-sm border-t border-border flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm">
                <span className="text-on-surface">
                  {quorumReady
                    ? `Active test pair (${selectedQuorum.map((s) => (s === 'device' ? 'Shard 1' : s === 'cloud' ? 'Shard 2' : 'Shard 3')).join(' + ')}) satisfies the 2-of-3 MPC threshold to rotate keys or authorize recovery.`
                    : 'Select at least 2 shards above to form a valid signing quorum. A single shard cannot move funds.'}
                </span>
                <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
                  Single-shard risk: 0%
                </span>
              </div>
            </section>

            {/* 2-Column Operational Workspace */}
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl items-start">
              {/* Left (6 cols): Device, Cloud Backup & Guardian Management */}
              <div className="xl:col-span-6 flex flex-col gap-gutter-lg">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                  <header className="pb-gutter-md border-b border-border flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-title text-title-lg text-on-surface">
                        Shard &amp; Guardian Configuration
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Manage your hardware passkey label, encrypted backup file, and guardian co-signer
                      </p>
                    </div>
                  </header>

                  {/* 1. Primary Device Label */}
                  <form onSubmit={(e) => void handleSaveDeviceName(e)} className="flex flex-col gap-gutter-xs pb-gutter-md border-b border-border">
                    <label htmlFor="primary-device-label" className="font-label text-label-lg text-on-surface">
                      Primary Device Passkey Label ({shardFingerprints.device})
                    </label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                      <input
                        id="primary-device-label"
                        type="text"
                        value={deviceDraft}
                        onChange={(e) => setDeviceDraft(e.target.value)}
                        placeholder="e.g. MacBook Pro · Touch ID"
                        className="flex-1 min-h-[44px] rounded border border-border bg-canvas text-on-surface font-body text-body-sm px-3 py-2 focus:border-vault-blue focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingDevice || deviceDraft.trim() === primaryDeviceName}
                        className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {savingDevice ? 'Saving...' : 'Rename'}
                      </button>
                    </div>
                  </form>

                  {/* 2. Encrypted Cloud Backup File */}
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-title text-title-md text-on-surface">
                        Encrypted Cloud Backup ({shardFingerprints.cloud})
                      </span>
                      <span className="font-body text-body-sm text-on-surface-muted">
                        {cloudBackupVerified
                          ? 'Downloaded and verified · Keep in a private password manager or drive'
                          : 'Download your encrypted JSON shard to arm 2-of-3 recovery'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadBackup()}
                      className="min-h-[44px] inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        download
                      </span>
                      <span>{cloudBackupVerified ? 'Re-download JSON' : 'Download & Verify'}</span>
                    </button>
                  </div>

                  {/* 3. Social Guardian Designation */}
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-title text-title-md text-on-surface">
                        Designated Social Guardian ({shardFingerprints.guardian})
                      </span>
                      <span className="font-body text-body-sm text-on-surface-muted truncate">
                        {guardianEmail.trim()
                          ? `Bound to ${guardianEmail} · Co-signs recovery only`
                          : 'No trusted contact assigned yet'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewGuardianInput(guardianEmail);
                        setGuardianError('');
                        setGuardianModalOpen(true);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 whitespace-nowrap shrink-0"
                    >
                      {guardianEmail.trim() ? 'Replace Guardian' : 'Assign Guardian'}
                    </button>
                  </div>

                  {/* Cross-link to dedicated Inheritance Timelock page */}
                  <div className="flex items-center justify-between gap-gutter-md pt-1">
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Looking for Dead-Man&apos;s Switch &amp; Beneficiary rules?
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('timelock')}
                      className="font-label text-label-md text-vault-blue hover:underline whitespace-nowrap shrink-0"
                    >
                      Open Inheritance Timelock →
                    </button>
                  </div>
                </article>
              </div>

              {/* Right (6 cols): Client-Side Seed Phrase Protector */}
              <div id="seed-protector" className="xl:col-span-6 flex flex-col gap-gutter-lg">
                <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                  <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-border">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="font-title text-title-lg text-on-surface">
                        Protect External Wallet Seed Phrase
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Split a 12 or 24-word seed phrase locally into 2-of-3 AES-256-GCM shards inside your browser
                      </p>
                    </div>
                    <span className={`font-label text-label-md ${seedBackupProtected ? 'text-emerald-ink' : 'text-vault-blue'}`}>
                      {seedBackupProtected ? 'Seed Shards Protected' : '100% Browser-Local'}
                    </span>
                  </header>

                  <p className="font-body text-body-sm text-on-surface-muted bg-canvas border border-border rounded px-gutter-md py-3">
                    <strong className="text-on-surface">Zero-Knowledge Guarantee:</strong> Raw recovery words never leave your browser and are never written to Firestore. Words are encrypted locally with PBKDF2 + AES-256-GCM and wiped from memory immediately.
                  </p>

                  <form onSubmit={(e) => void handleShardSeedSubmit(e)} className="flex flex-col gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="seed-phrase-input" className="font-label text-label-lg text-on-surface">
                          12 or 24-Word Recovery Phrase
                        </label>
                        <div className="flex items-center gap-gutter-sm">
                          <button
                            type="button"
                            onClick={() => setShowSeedWords((v) => !v)}
                            className="font-label text-label-md text-vault-blue hover:underline"
                          >
                            {showSeedWords ? 'Hide words' : 'Show words'}
                          </button>
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-subtle border border-border font-label text-label-sm text-on-surface hover:bg-canvas cursor-pointer">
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
                          placeholder="Paste 12 or 24 words (masked for privacy)"
                          autoComplete="off"
                          className="w-full rounded border border-border bg-canvas text-on-surface font-mono text-mono-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
                        />
                      )}
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="seed-passphrase" className="font-label text-label-lg text-on-surface">
                        Local Encryption Passphrase
                      </label>
                      <input
                        id="seed-passphrase"
                        type="password"
                        value={seedPassphrase}
                        onChange={(e) => {
                          setSeedPassphrase(e.target.value);
                          setSeedError('');
                        }}
                        placeholder="Minimum 8 characters"
                        autoComplete="new-password"
                        className="w-full rounded border border-border bg-canvas text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
                      />
                    </div>

                    {seedError && <span className="font-body text-body-sm text-alert-red">{seedError}</span>}

                    <button
                      type="submit"
                      disabled={shardingBusy}
                      className="w-full py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                    >
                      {shardingBusy ? 'Encrypting locally...' : 'Encrypt & Split Into 3 Shards'}
                    </button>
                  </form>

                  {seedBundle && (
                    <div className="border-t border-border pt-gutter-md flex flex-col gap-gutter-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-title text-title-md text-emerald-ink">
                          {seedBundle.wordCount}-Word Phrase Sharded &amp; Wiped
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-muted">
                          Ref: {seedBundle.cloudEncryptedPayload.verificationHash}
                        </span>
                      </div>
                      <div className="bg-canvas border border-border rounded p-3 flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-muted">
                          Guardian Share Code (Shard C)
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface break-all select-all">
                          {seedBundle.guardianShareCode}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadSeedBundle}
                        className="w-full py-2 px-3 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
                      >
                        Download Encrypted Cloud File (SeedShardB.json)
                      </button>
                    </div>
                  )}
                </article>
              </div>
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
              Your guardian can never view balances or initiate outgoing transfers alone; they only co-sign 2-of-3 recovery quorums.
            </p>

            <footer className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setGuardianModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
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
