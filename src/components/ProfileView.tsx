import React, { useEffect, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

type ProfilePanelId = 'account' | 'pin' | 'password' | 'seed' | 'activity' | null;

export const ProfileView: React.FC = () => {
  const {
    user,
    authMethod,
    walletAddress,
    shortWalletAddress,
    primaryDeviceName,
    hasSecurityPin,
    saveSecurityPin,
    updateAccountProfile,
    changeAccountPassword,
    resetPasswordWithEmail,
    mySeedBackup,
    saveMySeedBackup,
    auditLog,
    dataLoading,
    vaultReady,
    signOut,
    navigate,
    openProfileSection,
    profileSectionRequest,
    clearProfileSectionRequest,
    showToast,
    previewMode,
    previewDisplayName,
    openAuthGate,
    isAdmin,
    openPlatformGuide,
  } = useVault();

  const [openPanel, setOpenPanel] = useState<ProfilePanelId>(null);
  const [activityFilter, setActivityFilter] = useState<'all' | 'confirmed' | 'security'>('all');

  // Account Info form
  const [displayNameDraft, setDisplayNameDraft] = useState(user?.displayName || previewDisplayName);
  const [deviceNameDraft, setDeviceNameDraft] = useState(primaryDeviceName);
  const [accountSaving, setAccountSaving] = useState(false);

  // Security PIN form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Seed Phrase form
  const [seedRevealed, setSeedRevealed] = useState(false);
  const [seedDraft, setSeedDraft] = useState(mySeedBackup?.seedPhrase || '');
  const [seedContactEmail, setSeedContactEmail] = useState(mySeedBackup?.contactEmail || '');
  const [seedError, setSeedError] = useState('');
  const [seedSaving, setSeedSaving] = useState(false);

  useEffect(() => {
    setDisplayNameDraft(user ? user.displayName || '' : previewDisplayName);
  }, [user, previewDisplayName]);

  useEffect(() => {
    setDeviceNameDraft(primaryDeviceName);
  }, [primaryDeviceName]);

  useEffect(() => {
    if (mySeedBackup) {
      setSeedDraft(mySeedBackup.seedPhrase);
      setSeedContactEmail(mySeedBackup.contactEmail);
    }
  }, [mySeedBackup]);

  useEffect(() => {
    if (!profileSectionRequest) return;
    setOpenPanel(profileSectionRequest);
    clearProfileSectionRequest();
    const targetId = `profile-panel-${profileSectionRequest}`;
    requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [profileSectionRequest, clearProfileSectionRequest]);

  const filteredLogs = auditLog.filter((entry) => {
    if (activityFilter === 'confirmed') return entry.tone === 'emerald';
    if (activityFilter === 'security') {
      return (
        entry.tone !== 'emerald' ||
        entry.event.toLowerCase().includes('seed') ||
        entry.event.toLowerCase().includes('pin') ||
        entry.event.toLowerCase().includes('recovery') ||
        entry.event.toLowerCase().includes('mpc')
      );
    }
    return true;
  });

  const isSeedAccount = user?.email?.endsWith('@seed.webthreeledgerbackup.app');
  const activeAccountName = user ? user.displayName || 'Webthreeledgerbackup User' : previewDisplayName;
  const displayEmail = !user && previewMode
    ? 'Preview Mode · Local sandbox (not signed in)'
    : isSeedAccount
      ? authMethod === 'seed-24'
        ? '24-Word Seed Key Account'
        : '12-Word Seed Key Account'
      : user?.email || 'Verified Account';

  const initials = (user ? user.displayName || user.email || 'WB' : previewDisplayName || 'GA')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'WB';

  const togglePanel = (id: Exclude<ProfilePanelId, null>) => {
    setOpenPanel((prev) => (prev === id ? null : id));
    setPinError('');
    setPwError('');
    setSeedError('');
  };

  const handleCopyWallet = async () => {
    if (!walletAddress) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      showToast('Wallet address copied', shortWalletAddress, 'blue');
    } catch {
      showToast('Copy unavailable', 'Copy manually from the profile card', 'amber');
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountSaving(true);
    const res = await updateAccountProfile(displayNameDraft, deviceNameDraft);
    setAccountSaving(false);
    if (res.ok) {
      setOpenPanel(null);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!/^\d{4,6}$/.test(newPin.trim())) {
      setPinError('Enter a 4-digit to 6-digit numeric Security PIN.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinError('New Security PIN and confirmation do not match.');
      return;
    }
    setPinSaving(true);
    const res = await saveSecurityPin(newPin, hasSecurityPin ? currentPin : undefined);
    setPinSaving(false);
    if (res.ok) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setOpenPanel(null);
    } else if (res.error) {
      setPinError(res.error);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    const res = await changeAccountPassword(currentPassword, newPassword);
    setPwSaving(false);
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setOpenPanel(null);
    } else if (res.error) {
      setPwError(res.error);
    }
  };

  const handleSaveSeed = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeedError('');
    setSeedSaving(true);
    const res = await saveMySeedBackup(seedDraft, seedContactEmail, displayNameDraft);
    setSeedSaving(false);
    if (!res.ok && res.error) {
      setSeedError(res.error);
    }
  };

  return (
    <AppShell title="Profile & Security" activeNav="profile">
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-24 lg:pb-gutter-xl max-w-4xl w-full mx-auto flex flex-col gap-gutter-lg">
        {/* Top Profile Identity Card */}
        <section
          aria-label="Account summary"
          className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-md min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Profile avatar'}
                className="w-14 h-14 rounded-full object-cover border border-border shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-vault-blue-container text-on-vault-blue-container border border-border flex items-center justify-center font-headline text-title-lg shrink-0">
                {initials}
              </div>
            )}
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 className="font-headline text-title-lg text-on-surface truncate">
                {activeAccountName}
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted truncate">{displayEmail}</p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyWallet()}
                  className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-vault-blue hover:underline"
                >
                  <span>{shortWalletAddress}</span>
                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                    content_copy
                  </span>
                </button>
                <span className="text-on-surface-muted">·</span>
                <span className="font-label text-label-sm text-emerald-ink">
                  {hasSecurityPin ? 'PIN Armed' : 'Quantum Protected'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="min-h-[44px] px-4 py-2 rounded bg-surface-subtle text-on-surface border border-border font-label text-label-md hover:bg-canvas whitespace-nowrap shrink-0"
          >
            Back to Home
          </button>
        </section>

        {/* Wallet & Security Settings List (5 structured rows) */}
        <section aria-label="Wallet and security settings" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-label text-label-lg text-on-surface-muted">Wallet &amp; Account Settings</h3>
            <span className="font-mono text-mono-sm text-on-surface-muted">{primaryDeviceName}</span>
          </div>

          {/* 1. Account Info */}
          <article className="bg-surface border border-border rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel('account')}
              aria-expanded={openPanel === 'account'}
              className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-canvas transition-colors"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded-md bg-vault-blue-container text-on-vault-blue-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    person
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-on-surface">Account Info</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    View &amp; update your display name, device label, and wallet details
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-muted transition-transform ${
                  openPanel === 'account' ? 'rotate-90 text-vault-blue' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            {openPanel === 'account' && (
              <form
                onSubmit={(e) => void handleSaveAccount(e)}
                className="px-4 sm:px-gutter-lg pb-gutter-lg pt-gutter-sm border-t border-border bg-canvas flex flex-col gap-gutter-md"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="profile-display-name" className="font-label text-label-md text-on-surface">
                      Display name
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      value={displayNameDraft}
                      onChange={(e) => setDisplayNameDraft(e.target.value)}
                      className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-body text-body-sm text-on-surface focus:border-vault-blue"
                      placeholder="Your name"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="profile-device-name" className="font-label text-label-md text-on-surface">
                      Primary passkey device
                    </label>
                    <input
                      id="profile-device-name"
                      type="text"
                      value={deviceNameDraft}
                      onChange={(e) => setDeviceNameDraft(e.target.value)}
                      className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-body text-body-sm text-on-surface focus:border-vault-blue"
                      placeholder="MacBook Pro · Secure Enclave"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm text-body-sm">
                  <div className="bg-surface border border-border rounded p-3">
                    <span className="font-label text-label-sm text-on-surface-muted block">MPC Wallet Address</span>
                    <span className="font-mono text-mono-sm text-on-surface break-all">{walletAddress}</span>
                  </div>
                  <div className="bg-surface border border-border rounded p-3">
                    <span className="font-label text-label-sm text-on-surface-muted block">Sign-In Method</span>
                    <span className="font-body text-body-sm text-on-surface">
                      {!user && previewMode
                        ? 'Preview Session (Not Signed In)'
                        : authMethod === 'google'
                          ? 'Google Authentication'
                          : authMethod === 'email-password'
                            ? 'Email & Encrypted Password'
                            : authMethod === 'seed-24'
                              ? '24-Word Seed Key'
                              : '12-Word Seed Key'}
                    </span>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenPanel(null)}
                    className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={accountSaving}
                    className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                  >
                    {accountSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}
          </article>

          {/* 2. Security Pin */}
          <article className="bg-surface border border-border rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel('pin')}
              aria-expanded={openPanel === 'pin'}
              className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-canvas transition-colors"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded-md bg-emerald-container text-on-emerald-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    lock
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">Security Pin</span>
                    <span className="font-mono text-mono-sm text-emerald-ink">
                      {hasSecurityPin ? '· Configured' : '· Not set'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Set or change your 4–6 digit transaction Security PIN (stored as salted Keccak-256 hash)
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-muted transition-transform ${
                  openPanel === 'pin' ? 'rotate-90 text-vault-blue' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            {openPanel === 'pin' && (
              <form
                onSubmit={(e) => void handleSavePin(e)}
                className="px-4 sm:px-gutter-lg pb-gutter-lg pt-gutter-sm border-t border-border bg-canvas flex flex-col gap-gutter-md"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                  {hasSecurityPin && (
                    <div className="flex flex-col gap-1">
                      <label htmlFor="pin-current" className="font-label text-label-md text-on-surface">
                        Current PIN
                      </label>
                      <input
                        id="pin-current"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={currentPin}
                        onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                        className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-mono text-mono-md text-on-surface"
                        placeholder="••••"
                      />
                    </div>
                  )}
                  <div className="flex flex-col gap-1">
                    <label htmlFor="pin-new" className="font-label text-label-md text-on-surface">
                      New Security PIN (4–6 digits)
                    </label>
                    <input
                      id="pin-new"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                      className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-mono text-mono-md text-on-surface"
                      placeholder="••••"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="pin-confirm" className="font-label text-label-md text-on-surface">
                      Confirm PIN
                    </label>
                    <input
                      id="pin-confirm"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                      className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-mono text-mono-md text-on-surface"
                      placeholder="••••"
                    />
                  </div>
                </div>
                {pinError && <p className="font-body text-body-sm text-alert-red">{pinError}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenPanel(null)}
                    className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pinSaving}
                    className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                  >
                    {pinSaving ? 'Saving...' : hasSecurityPin ? 'Update Security PIN' : 'Enable Security PIN'}
                  </button>
                </div>
              </form>
            )}
          </article>

          {/* 3. Password */}
          <article className="bg-surface border border-border rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel('password')}
              aria-expanded={openPanel === 'password'}
              className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-canvas transition-colors"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded-md bg-surface-subtle border border-border text-vault-blue flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    verified_user
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-on-surface">Password</span>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Change your account password or send a secure recovery reset email
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-muted transition-transform ${
                  openPanel === 'password' ? 'rotate-90 text-vault-blue' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            {openPanel === 'password' && (
              <div className="px-4 sm:px-gutter-lg pb-gutter-lg pt-gutter-sm border-t border-border bg-canvas flex flex-col gap-gutter-md">
                {authMethod === 'email-password' ? (
                  <form onSubmit={(e) => void handleSavePassword(e)} className="flex flex-col gap-gutter-md">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="pw-current" className="font-label text-label-md text-on-surface">
                          Current password
                        </label>
                        <input
                          id="pw-current"
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-body text-body-sm text-on-surface"
                          placeholder="Enter current password"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="pw-new" className="font-label text-label-md text-on-surface">
                          New password (8+ chars)
                        </label>
                        <input
                          id="pw-new"
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-body text-body-sm text-on-surface"
                          placeholder="Create new password"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="pw-confirm" className="font-label text-label-md text-on-surface">
                          Confirm new password
                        </label>
                        <input
                          id="pw-confirm"
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-body text-body-sm text-on-surface"
                          placeholder="Repeat new password"
                        />
                      </div>
                    </div>
                    {pwError && <p className="font-body text-body-sm text-alert-red">{pwError}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => user?.email && void resetPasswordWithEmail(user.email)}
                        className="font-label text-label-md text-vault-blue hover:underline"
                      >
                        Send password reset link instead
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenPanel(null)}
                          className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={pwSaving}
                          className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                        >
                          {pwSaving ? 'Updating...' : 'Update Password'}
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                    <p className="font-body text-body-sm text-on-surface-muted">
                      {!user && previewMode
                        ? 'Sign in or create an account with Email & Password, Google, or a 12/24-word seed phrase to enable live account authentication.'
                        : authMethod === 'google'
                          ? 'Your account signs in through Google Authentication, so passwords are managed by your Google Account.'
                          : 'Your account signs in using your 12/24-word seed phrase key. Manage your Security PIN or Seed Backup below.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => (!user && previewMode ? openAuthGate() : setOpenPanel('pin'))}
                      className="min-h-[44px] px-4 py-2 rounded bg-vault-blue-container text-on-vault-blue-container font-label text-label-md whitespace-nowrap shrink-0"
                    >
                      {!user && previewMode ? 'Sign In / Create Account' : 'Configure Security PIN'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>

          {/* 4. Seed Phrase */}
          <article id="profile-panel-seed" className="bg-surface border border-border rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel('seed')}
              aria-expanded={openPanel === 'seed'}
              className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-canvas transition-colors"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded-md bg-amber-container text-on-amber-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    key
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">Seed Phrase</span>
                    <span className="font-mono text-mono-sm text-emerald-ink">
                      {mySeedBackup ? `· ${mySeedBackup.wordCount} Words Linked` : '· Not Uploaded'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    View, upload, or update your 12/24-word Wallet Seed Phrase backup
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-muted transition-transform ${
                  openPanel === 'seed' ? 'rotate-90 text-vault-blue' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            {openPanel === 'seed' && (
              <form
                onSubmit={(e) => void handleSaveSeed(e)}
                className="px-4 sm:px-gutter-lg pb-gutter-lg pt-gutter-sm border-t border-border bg-canvas flex flex-col gap-gutter-md"
              >
                {mySeedBackup && (
                  <div className="bg-surface border border-border rounded p-3 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-label text-label-md text-on-surface">
                        Stored {mySeedBackup.wordCount}-Word Seed Backup
                      </span>
                      <button
                        type="button"
                        onClick={() => setSeedRevealed((prev) => !prev)}
                        className="font-label text-label-sm text-vault-blue hover:underline"
                      >
                        {seedRevealed ? 'Hide phrase' : 'Reveal phrase'}
                      </button>
                    </div>
                    <p className="font-mono text-mono-sm text-on-surface break-words select-all">
                      {seedRevealed
                        ? mySeedBackup.seedPhrase
                        : '•••• •••• •••• •••• •••• •••• •••• •••• •••• •••• •••• ••••'}
                    </p>
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label htmlFor="profile-seed-input" className="font-label text-label-md text-on-surface">
                    {mySeedBackup ? 'Update 12 or 24-word seed phrase' : 'Upload your 12 or 24-word seed phrase'}
                  </label>
                  <textarea
                    id="profile-seed-input"
                    rows={3}
                    value={seedDraft}
                    onChange={(e) => {
                      setSeedDraft(e.target.value);
                      setSeedError('');
                    }}
                    placeholder="Enter 12 or 24 space-separated recovery words..."
                    className="rounded border border-border bg-surface px-3 py-2 font-mono text-mono-sm text-on-surface focus:border-vault-blue"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="profile-seed-email" className="font-label text-label-md text-on-surface">
                    Recovery contact email (optional)
                  </label>
                  <input
                    id="profile-seed-email"
                    type="email"
                    value={seedContactEmail}
                    onChange={(e) => setSeedContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="min-h-[44px] rounded border border-border bg-surface px-3 py-2 font-body text-body-sm text-on-surface focus:border-vault-blue"
                  />
                </div>

                {seedError && <p className="font-body text-body-sm text-alert-red">{seedError}</p>}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenPanel(null)}
                      className="min-h-[44px] px-4 py-2 rounded border border-border bg-surface font-label text-label-md text-on-surface"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={seedSaving}
                      className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                    >
                      {seedSaving ? 'Saving...' : 'Save Seed Backup'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </article>

          {/* 5. Activity & Audits */}
          <article id="profile-panel-activity" className="bg-surface border border-border rounded-md overflow-hidden">
            <button
              type="button"
              onClick={() => togglePanel('activity')}
              aria-expanded={openPanel === 'activity'}
              className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-canvas transition-colors"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded-md bg-vault-blue-container text-on-vault-blue-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    receipt_long
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">Activity &amp; Audits</span>
                    <span className="font-mono text-mono-sm text-vault-blue">
                      · {auditLog.length} {auditLog.length === 1 ? 'event' : 'events'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-muted">
                    Independent security audit reports and your personal transaction &amp; security ledger
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-on-surface-muted transition-transform ${
                  openPanel === 'activity' ? 'rotate-90 text-vault-blue' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            {openPanel === 'activity' && (
              <div className="px-4 sm:px-gutter-lg pb-gutter-lg pt-gutter-md border-t border-border bg-canvas flex flex-col gap-gutter-md">
                {/* Independent Security Audits Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="bg-surface border border-border rounded-md p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-md text-on-surface">CertiK Formal Audit</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm whitespace-nowrap">
                        Passed · 0 Critical
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Quantum vault isolation adapters &amp; settlement contracts verified.
                    </span>
                  </div>

                  <div className="bg-surface border border-border rounded-md p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-md text-on-surface">Trail of Bits MPC</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm whitespace-nowrap">
                        Verified
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Threshold signature ceremony and zero-knowledge proofs validated.
                    </span>
                  </div>

                  <div className="bg-surface border border-border rounded-md p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-md text-on-surface">Proof of Reserve</span>
                      <span className="px-2 py-0.5 rounded-full bg-vault-blue-container text-on-vault-blue-container font-label text-label-sm whitespace-nowrap">
                        100% Solvency
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Every account balance maps 1:1 to isolated on-chain custody reserves.
                    </span>
                  </div>
                </div>

                {/* Filterable Personal Vault Activity Ledger */}
                <div className="bg-surface border border-border rounded-md overflow-hidden">
                  <header className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-title text-title-md text-on-surface">Personal Vault Activity Ledger</h4>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Real-time receipt history scoped to your Webthreeledgerbackup account
                      </p>
                    </div>
                    <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-surface-subtle border border-border rounded w-full sm:w-auto">
                      {(
                        [
                          { id: 'all', label: 'All Events' },
                          { id: 'confirmed', label: 'Confirmed' },
                          { id: 'security', label: 'Security' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActivityFilter(tab.id)}
                          className={`min-h-[38px] px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors ${
                            activityFilter === tab.id
                              ? 'bg-surface text-on-surface border border-border'
                              : 'text-on-surface-muted hover:text-on-surface'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </header>

                  {dataLoading || !vaultReady ? (
                    <div className="p-4 flex flex-col gap-2" aria-busy="true">
                      {[1, 2, 3].map((row) => (
                        <div key={row} className="h-10 bg-surface-subtle rounded animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <>
                      {/* Mobile Ledger Cards */}
                      <div className="md:hidden p-3 flex flex-col gap-2">
                        {filteredLogs.length === 0 ? (
                          <p className="py-5 text-center font-body text-body-sm text-on-surface-muted">
                            No activity events recorded yet for this filter.
                          </p>
                        ) : (
                          filteredLogs.map((row) => (
                            <div key={row.id} className="bg-canvas border border-border rounded-md p-3 flex flex-col gap-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                                  {row.timestampUtc}
                                </span>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm ${
                                    row.tone === 'emerald'
                                      ? 'bg-emerald-container text-on-emerald-container'
                                      : row.tone === 'amber'
                                        ? 'bg-amber-container text-on-amber-container'
                                        : 'bg-alert-red-container text-on-alert-red-container'
                                  }`}
                                >
                                  {row.status}
                                </span>
                              </div>
                              <p className="font-body text-body-sm text-on-surface">{row.event}</p>
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-mono text-on-surface-muted">{row.signers}</span>
                                <span className="font-mono text-vault-blue">{row.txHash}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Desktop Ledger Table */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-surface-subtle border-b border-border">
                              <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-on-surface-muted">
                                Timestamp (UTC)
                              </th>
                              <th scope="col" className="px-3 py-2.5 font-label text-label-sm text-on-surface-muted">
                                Event
                              </th>
                              <th scope="col" className="px-3 py-2.5 font-label text-label-sm text-on-surface-muted">
                                Authorization
                              </th>
                              <th scope="col" className="px-3 py-2.5 font-label text-label-sm text-on-surface-muted">
                                Tx Hash
                              </th>
                              <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-on-surface-muted text-right">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {filteredLogs.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-4 py-6 text-center font-body text-body-sm text-on-surface-muted">
                                  No activity events recorded yet for this filter.
                                </td>
                              </tr>
                            ) : (
                              filteredLogs.map((row) => (
                                <tr key={row.id} className="hover:bg-canvas transition-colors">
                                  <td className="px-4 py-3 font-mono text-mono-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                                    {row.timestampUtc}
                                  </td>
                                  <td className="px-3 py-3 font-body text-body-sm text-on-surface">{row.event}</td>
                                  <td className="px-3 py-3 font-mono text-mono-sm text-on-surface tabular-nums">
                                    {row.signers}
                                  </td>
                                  <td className="px-3 py-3 font-mono text-mono-sm text-vault-blue tabular-nums">
                                    {row.txHash}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <span
                                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                                        row.tone === 'emerald'
                                          ? 'bg-emerald-container text-on-emerald-container'
                                          : row.tone === 'amber'
                                            ? 'bg-amber-container text-on-amber-container'
                                            : 'bg-alert-red-container text-on-alert-red-container'
                                      }`}
                                    >
                                      {row.status}
                                    </span>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('recovery-walkthrough')}
                    className="font-label text-label-md text-vault-blue hover:underline"
                  >
                    Open recovery walkthrough →
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenPanel(null)}
                    className="min-h-[40px] px-4 py-1.5 rounded border border-border bg-surface font-label text-label-md text-on-surface"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </article>

          {/* 6. Logout or Sign In / Create Account */}
          <article className="bg-surface border border-border rounded-md overflow-hidden">
            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-alert-red-container/30 transition-colors"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-10 h-10 rounded-md bg-alert-red-container text-on-alert-red-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      logout
                    </span>
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-alert-red">Logout</span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Lock your Webthreeledgerbackup session on this device
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-alert-red" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openAuthGate}
                className="w-full min-h-[68px] px-4 sm:px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-emerald-container/25 transition-colors"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-10 h-10 rounded-md bg-emerald-container text-on-emerald-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      login
                    </span>
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-emerald-ink">Sign In / Create Account</span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Sign in with Google, Email &amp; Password, or 12/24-Word Seed Phrase
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-emerald-ink" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            )}
          </article>
        </section>

        {/* Quick Navigation to Account Resources */}
        <section aria-label="Account resources" className="flex flex-col gap-gutter-sm">
          <h3 className="font-label text-label-lg text-on-surface-muted px-1">Account Resources</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="min-h-[48px] px-3 py-2.5 rounded-md bg-surface border border-border hover:border-vault-blue flex items-center gap-2 text-left transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0" aria-hidden="true">
                receipt_long
              </span>
              <span className="font-label text-label-md text-on-surface truncate">Activity &amp; Audits</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="min-h-[48px] px-3 py-2.5 rounded-md bg-surface border border-border hover:border-vault-blue flex items-center gap-2 text-left transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0" aria-hidden="true">
                public
              </span>
              <span className="font-label text-label-md text-on-surface truncate">Overview Site</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="min-h-[48px] px-3 py-2.5 rounded-md bg-surface border border-border hover:border-vault-blue flex items-center gap-2 text-left transition-colors"
              >
                <span className="material-symbols-outlined text-title-md text-emerald-ink shrink-0" aria-hidden="true">
                  admin_panel_settings
                </span>
                <span className="font-label text-label-md text-on-surface truncate">SecOps Console</span>
              </button>
            )}
            <button
              type="button"
              onClick={openPlatformGuide}
              className="min-h-[48px] px-3 py-2.5 rounded-md bg-vault-blue-container border border-border hover:opacity-90 flex items-center gap-2 text-left transition-opacity"
            >
              <span className="material-symbols-outlined text-title-md text-on-vault-blue-container shrink-0" aria-hidden="true">
                menu_book
              </span>
              <span className="font-label text-label-md text-on-vault-blue-container truncate">Platform Guide</span>
            </button>
          </div>
        </section>
      </main>
    </AppShell>
  );
};
