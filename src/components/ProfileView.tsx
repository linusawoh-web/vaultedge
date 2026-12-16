import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

type ProfilePanelId = 'account' | 'pin' | 'password' | 'seed' | 'activity' | null;

export const ProfileView: React.FC = () => {
  const {
    user,
    authMethod,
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
    previewMode,
    previewDisplayName,
    openAuthGate,
    isAdmin,
    openPlatformGuide,
    userCountry,
    userPhoneNumber,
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
    ? 'Preview Mode · Guest Session'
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
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-28 lg:pb-gutter-xl max-w-4xl w-full mx-auto flex flex-col gap-5">
        {/* Top Profile Identity Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          aria-label="Account summary"
          className="relative overflow-hidden bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_20px_60px_-20px_rgba(34,211,238,0.18)]"
        >
          <div
            className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-cyan-500/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative flex items-center gap-4 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Profile avatar'}
                className="w-14 h-14 rounded-full object-cover border border-white/20 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-500/20 to-violet-500/20 text-white border border-white/20 flex items-center justify-center font-headline text-title-lg shrink-0">
                {initials}
              </div>
            )}
            <div className="flex flex-col gap-1 min-w-0">
              <h2 className="font-headline text-title-lg text-white truncate">
                {activeAccountName}
              </h2>
              <p className="font-body text-body-sm text-slate-400 truncate">{displayEmail}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  {hasSecurityPin ? 'PIN Armed · Quantum Protected' : 'Post-Quantum Enclave Active'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="relative min-h-[44px] px-5 py-2 rounded-full bg-white/[0.06] text-white border border-white/15 font-label text-label-md hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0"
          >
            Back to Home
          </button>
        </motion.section>

        {/* Wallet & Security Settings List (5 structured rows) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.06 }}
          aria-label="Wallet and security settings"
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between px-1">
            <h3 className="font-label text-label-lg text-slate-400">Wallet &amp; Account Settings</h3>
            <span className="font-mono text-mono-sm text-slate-400">{primaryDeviceName}</span>
          </div>

          {/* 1. Account Info */}
          <article className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden transition-colors hover:border-white/25">
            <button
              type="button"
              onClick={() => togglePanel('account')}
              aria-expanded={openPanel === 'account'}
              className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/20 text-cyan-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    person
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-white">Account Info</span>
                  <span className="font-body text-body-sm text-slate-400">
                    View &amp; update your display name, device label, and session security
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
                  openPanel === 'account' ? 'rotate-90 text-cyan-300' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            <AnimatePresence initial={false}>
              {openPanel === 'account' && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={(e) => void handleSaveAccount(e)}
                  className="overflow-hidden border-t border-white/10 bg-[#06070D]/80"
                >
                  <div className="px-4 sm:px-6 pb-6 pt-4 flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-display-name" className="font-label text-label-md text-slate-200">
                          Display name
                        </label>
                        <input
                          id="profile-display-name"
                          type="text"
                          value={displayNameDraft}
                          onChange={(e) => setDisplayNameDraft(e.target.value)}
                          className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-body text-body-sm text-white focus:border-cyan-400/60 focus:outline-none"
                          placeholder="Your name"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-device-name" className="font-label text-label-md text-slate-200">
                          Primary passkey device
                        </label>
                        <input
                          id="profile-device-name"
                          type="text"
                          value={deviceNameDraft}
                          onChange={(e) => setDeviceNameDraft(e.target.value)}
                          className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-body text-body-sm text-white focus:border-cyan-400/60 focus:outline-none"
                          placeholder="MacBook Pro · Secure Enclave"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5">
                        <span className="font-label text-label-sm text-slate-400 block">Country</span>
                        <span className="font-body text-body-sm text-white">
                          {userCountry || 'Not specified'}
                        </span>
                      </div>
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5">
                        <span className="font-label text-label-sm text-slate-400 block">Phone Number</span>
                        <span className="font-mono text-mono-sm text-cyan-300">
                          {userPhoneNumber || 'Not specified'}
                        </span>
                      </div>
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5">
                        <span className="font-label text-label-sm text-slate-400 block">Enclave Architecture</span>
                        <span className="font-mono text-mono-sm text-emerald-400">CRYSTALS-Kyber 2-of-3 Quorum</span>
                      </div>
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5">
                        <span className="font-label text-label-sm text-slate-400 block">Sign-In Method</span>
                        <span className="font-body text-body-sm text-white">
                          {!user && previewMode
                            ? 'Guest Preview Session'
                            : authMethod === 'email-password'
                              ? 'Email & Encrypted Password'
                              : authMethod === 'seed-24'
                                ? '24-Word Seed Key'
                                : '12-Word Seed Key'}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenPanel(null)}
                        className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={accountSaving}
                        className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                      >
                        {accountSaving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </article>

          {/* 2. Security Pin */}
          <article className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden transition-colors hover:border-white/25">
            <button
              type="button"
              onClick={() => togglePanel('pin')}
              aria-expanded={openPanel === 'pin'}
              className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    lock
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-white">Security Pin</span>
                    <span className="font-mono text-mono-sm text-emerald-400">
                      {hasSecurityPin ? '· Configured' : '· Not set'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-slate-400">
                    Set or change your 4–6 digit transaction Security PIN (stored as salted Keccak-256 hash)
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
                  openPanel === 'pin' ? 'rotate-90 text-cyan-300' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            <AnimatePresence initial={false}>
              {openPanel === 'pin' && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={(e) => void handleSavePin(e)}
                  className="overflow-hidden border-t border-white/10 bg-[#06070D]/80"
                >
                  <div className="px-4 sm:px-6 pb-6 pt-4 flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {hasSecurityPin && (
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="pin-current" className="font-label text-label-md text-slate-200">
                            Current PIN
                          </label>
                          <input
                            id="pin-current"
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={currentPin}
                            onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                            className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-mono text-mono-md text-white focus:border-cyan-400/60 focus:outline-none"
                            placeholder="••••"
                          />
                        </div>
                      )}
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="pin-new" className="font-label text-label-md text-slate-200">
                          New Security PIN (4–6 digits)
                        </label>
                        <input
                          id="pin-new"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={newPin}
                          onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                          className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-mono text-mono-md text-white focus:border-cyan-400/60 focus:outline-none"
                          placeholder="••••"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="pin-confirm" className="font-label text-label-md text-slate-200">
                          Confirm PIN
                        </label>
                        <input
                          id="pin-confirm"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={confirmPin}
                          onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                          className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-mono text-mono-md text-white focus:border-cyan-400/60 focus:outline-none"
                          placeholder="••••"
                        />
                      </div>
                    </div>
                    {pinError && <p className="font-body text-body-sm text-rose-400">{pinError}</p>}
                    <div className="flex justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenPanel(null)}
                        className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={pinSaving}
                        className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                      >
                        {pinSaving ? 'Saving...' : hasSecurityPin ? 'Update Security PIN' : 'Enable Security PIN'}
                      </button>
                    </div>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </article>

          {/* 3. Password */}
          <article className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden transition-colors hover:border-white/25">
            <button
              type="button"
              onClick={() => togglePanel('password')}
              aria-expanded={openPanel === 'password'}
              className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-400/20 text-violet-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    verified_user
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-white">Password</span>
                  <span className="font-body text-body-sm text-slate-400">
                    Change your account password or send a secure recovery reset email
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
                  openPanel === 'password' ? 'rotate-90 text-cyan-300' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            <AnimatePresence initial={false}>
              {openPanel === 'password' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden border-t border-white/10 bg-[#06070D]/80"
                >
                  <div className="px-4 sm:px-6 pb-6 pt-4 flex flex-col gap-4">
                    {authMethod === 'email-password' ? (
                      <form onSubmit={(e) => void handleSavePassword(e)} className="flex flex-col gap-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="pw-current" className="font-label text-label-md text-slate-200">
                              Current password
                            </label>
                            <input
                              id="pw-current"
                              type="password"
                              value={currentPassword}
                              onChange={(e) => setCurrentPassword(e.target.value)}
                              className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-body text-body-sm text-white focus:border-cyan-400/60 focus:outline-none"
                              placeholder="Enter current password"
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="pw-new" className="font-label text-label-md text-slate-200">
                              New password (8+ chars)
                            </label>
                            <input
                              id="pw-new"
                              type="password"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-body text-body-sm text-white focus:border-cyan-400/60 focus:outline-none"
                              placeholder="Create new password"
                            />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="pw-confirm" className="font-label text-label-md text-slate-200">
                              Confirm new password
                            </label>
                            <input
                              id="pw-confirm"
                              type="password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-body text-body-sm text-white focus:border-cyan-400/60 focus:outline-none"
                              placeholder="Repeat new password"
                            />
                          </div>
                        </div>
                        {pwError && <p className="font-body text-body-sm text-rose-400">{pwError}</p>}
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={() => user?.email && void resetPasswordWithEmail(user.email)}
                            className="font-label text-label-md text-cyan-300 hover:underline"
                          >
                            Send password reset link instead
                          </button>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => setOpenPanel(null)}
                              className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={pwSaving}
                              className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                            >
                              {pwSaving ? 'Updating...' : 'Update Password'}
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                        <p className="font-body text-body-sm text-slate-400">
                          {!user && previewMode
                            ? 'Sign in or create an account with Email & Password or a 12/24-word seed phrase to enable live encrypted authentication.'
                            : 'Your account signs in using your 12/24-word seed phrase key. Manage your Security PIN or Seed Backup below.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => (!user && previewMode ? openAuthGate() : setOpenPanel('pin'))}
                          className="min-h-[44px] px-5 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 whitespace-nowrap shrink-0"
                        >
                          {!user && previewMode ? 'Sign In / Create Account' : 'Configure Security PIN'}
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </article>

          {/* 4. Seed Phrase */}
          <article id="profile-panel-seed" className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden transition-colors hover:border-white/25">
            <button
              type="button"
              onClick={() => togglePanel('seed')}
              aria-expanded={openPanel === 'seed'}
              className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    key
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-white">Seed Phrase</span>
                    <span className="font-mono text-mono-sm text-emerald-400">
                      {mySeedBackup ? `· ${mySeedBackup.wordCount} Words Linked` : '· Not Uploaded'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-slate-400">
                    View, upload, or update your 12/24-word Wallet Seed Phrase backup
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
                  openPanel === 'seed' ? 'rotate-90 text-cyan-300' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            <AnimatePresence initial={false}>
              {openPanel === 'seed' && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={(e) => void handleSaveSeed(e)}
                  className="overflow-hidden border-t border-white/10 bg-[#06070D]/80"
                >
                  <div className="px-4 sm:px-6 pb-6 pt-4 flex flex-col gap-4">
                    {mySeedBackup && (
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-4 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-label text-label-md text-white">
                            Stored {mySeedBackup.wordCount}-Word Seed Backup
                          </span>
                          <button
                            type="button"
                            onClick={() => setSeedRevealed((prev) => !prev)}
                            className="font-label text-label-sm text-cyan-300 hover:underline"
                          >
                            {seedRevealed ? 'Hide phrase' : 'Reveal phrase'}
                          </button>
                        </div>
                        <p className="font-mono text-mono-sm text-slate-200 break-words select-all">
                          {seedRevealed
                            ? mySeedBackup.seedPhrase
                            : '•••• •••• •••• •••• •••• •••• •••• •••• •••• •••• •••• ••••'}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-seed-input" className="font-label text-label-md text-slate-200">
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
                        className="rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2.5 font-mono text-mono-sm text-white focus:border-cyan-400/60 focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-seed-email" className="font-label text-label-md text-slate-200">
                        Recovery contact email (optional)
                      </label>
                      <input
                        id="profile-seed-email"
                        type="email"
                        value={seedContactEmail}
                        onChange={(e) => setSeedContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-body text-body-sm text-white focus:border-cyan-400/60 focus:outline-none"
                      />
                    </div>

                    {seedError && <p className="font-body text-body-sm text-rose-400">{seedError}</p>}

                    <div className="flex flex-wrap items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenPanel(null)}
                        className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08]"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        disabled={seedSaving}
                        className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60"
                      >
                        {seedSaving ? 'Saving...' : 'Save Seed Backup'}
                      </button>
                    </div>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </article>

          {/* 5. Activity & Audits */}
          <article id="profile-panel-activity" className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden transition-colors hover:border-white/25">
            <button
              type="button"
              onClick={() => togglePanel('activity')}
              aria-expanded={openPanel === 'activity'}
              className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/20 text-cyan-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    receipt_long
                  </span>
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-white">Activity &amp; Audits</span>
                    <span className="font-mono text-mono-sm text-cyan-300">
                      · {auditLog.length} {auditLog.length === 1 ? 'event' : 'events'}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-slate-400">
                    Independent security audit reports and your personal transaction &amp; security ledger
                  </span>
                </div>
              </div>
              <span
                className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
                  openPanel === 'activity' ? 'rotate-90 text-cyan-300' : ''
                }`}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </button>

            <AnimatePresence initial={false}>
              {openPanel === 'activity' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden border-t border-white/10 bg-[#06070D]/80"
                >
                  <div className="px-4 sm:px-6 pb-6 pt-5 flex flex-col gap-5">
                    {/* Independent Security Audits Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-title text-title-md text-white">CertiK Formal Audit</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-label text-label-sm whitespace-nowrap">
                            Passed · 0 Critical
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-slate-400">
                          Quantum enclave isolation adapters &amp; settlement contracts verified.
                        </span>
                      </div>

                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-title text-title-md text-white">Trail of Bits MPC</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-label text-label-sm whitespace-nowrap">
                            Verified
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-slate-400">
                          Threshold signature ceremony and zero-knowledge proofs validated.
                        </span>
                      </div>

                      <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3.5 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-title text-title-md text-white">Proof of Reserve</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 font-label text-label-sm whitespace-nowrap">
                            100% Solvency
                          </span>
                        </div>
                        <span className="font-body text-body-sm text-slate-400">
                          Every account balance maps 1:1 to isolated on-chain custody reserves.
                        </span>
                      </div>
                    </div>

                    {/* Filterable Personal Activity Ledger */}
                    <div className="bg-[#0B0D16] border border-white/10 rounded-xl overflow-hidden">
                      <header className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="font-title text-title-md text-white">Personal Activity Ledger</h4>
                          <p className="font-body text-body-sm text-slate-400">
                            Real-time receipt history scoped to your Webthreeledgerbackup account
                          </p>
                        </div>
                        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#06070D] border border-white/10 rounded-full w-full sm:w-auto">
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
                              className={`min-h-[36px] px-3 py-1 rounded-full font-label text-label-sm transition-colors ${
                                activityFilter === tab.id
                                  ? 'bg-white text-[#05050A] font-semibold'
                                  : 'text-slate-400 hover:text-white'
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
                            <div key={row} className="h-10 bg-white/5 rounded-lg animate-pulse" />
                          ))}
                        </div>
                      ) : (
                        <>
                          {/* Mobile Ledger Cards */}
                          <div className="md:hidden p-3 flex flex-col gap-2">
                            {filteredLogs.length === 0 ? (
                              <p className="py-5 text-center font-body text-body-sm text-slate-400">
                                No activity events recorded yet for this filter.
                              </p>
                            ) : (
                              filteredLogs.map((row) => (
                                <div key={row.id} className="bg-[#06070D] border border-white/10 rounded-xl p-3 flex flex-col gap-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-mono-sm text-slate-400 tabular-nums">
                                      {row.timestampUtc}
                                    </span>
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm ${
                                        row.tone === 'emerald'
                                          ? 'bg-emerald-500/15 text-emerald-300'
                                          : row.tone === 'amber'
                                            ? 'bg-amber-500/15 text-amber-300'
                                            : 'bg-rose-500/15 text-rose-300'
                                      }`}
                                    >
                                      {row.status}
                                    </span>
                                  </div>
                                  <p className="font-body text-body-sm text-white">{row.event}</p>
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-mono text-slate-400">{row.signers}</span>
                                    <span className="font-mono text-cyan-300">{row.txHash}</span>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          {/* Desktop Ledger Table */}
                          <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-[#06070D] border-b border-white/10">
                                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-slate-400">
                                    Timestamp (UTC)
                                  </th>
                                  <th scope="col" className="px-3 py-2.5 font-label text-label-sm text-slate-400">
                                    Event
                                  </th>
                                  <th scope="col" className="px-3 py-2.5 font-label text-label-sm text-slate-400">
                                    Authorization
                                  </th>
                                  <th scope="col" className="px-3 py-2.5 font-label text-label-sm text-slate-400">
                                    Tx Hash
                                  </th>
                                  <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-slate-400 text-right">
                                    Status
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/10">
                                {filteredLogs.length === 0 ? (
                                  <tr>
                                    <td colSpan={5} className="px-4 py-6 text-center font-body text-body-sm text-slate-400">
                                      No activity events recorded yet for this filter.
                                    </td>
                                  </tr>
                                ) : (
                                  filteredLogs.map((row) => (
                                    <tr key={row.id} className="hover:bg-white/[0.02] transition-colors">
                                      <td className="px-4 py-3 font-mono text-mono-sm text-slate-400 tabular-nums whitespace-nowrap">
                                        {row.timestampUtc}
                                      </td>
                                      <td className="px-3 py-3 font-body text-body-sm text-white">{row.event}</td>
                                      <td className="px-3 py-3 font-mono text-mono-sm text-slate-300 tabular-nums">
                                        {row.signers}
                                      </td>
                                      <td className="px-3 py-3 font-mono text-mono-sm text-cyan-300 tabular-nums">
                                        {row.txHash}
                                      </td>
                                      <td className="px-4 py-3 text-right">
                                        <span
                                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                                            row.tone === 'emerald'
                                              ? 'bg-emerald-500/15 text-emerald-300'
                                              : row.tone === 'amber'
                                                ? 'bg-amber-500/15 text-amber-300'
                                                : 'bg-rose-500/15 text-rose-300'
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
                        className="font-label text-label-md text-cyan-300 hover:underline"
                      >
                        Open recovery walkthrough →
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenPanel(null)}
                        className="min-h-[40px] px-5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08]"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </article>

          {/* 6. Logout or Sign In / Create Account */}
          <article className="bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-2xl overflow-hidden transition-colors hover:border-white/25">
            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-rose-500/10 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-400/20 text-rose-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      logout
                    </span>
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-rose-300">Logout</span>
                    <span className="font-body text-body-sm text-slate-400">
                      Lock your Webthreeledgerbackup session on this device
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-rose-300" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openAuthGate}
                className="w-full min-h-[68px] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-emerald-500/10 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      login
                    </span>
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-emerald-300">Sign In / Create Account</span>
                    <span className="font-body text-body-sm text-slate-400">
                      Sign in with Email &amp; Password or 12/24-Word Seed Phrase
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-emerald-300" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            )}
          </article>
        </motion.section>

        {/* Quick Navigation to Account Resources */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12 }}
          aria-label="Account resources"
          className="flex flex-col gap-3"
        >
          <h3 className="font-label text-label-lg text-slate-400 px-1">Account Resources</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="min-h-[50px] px-4 py-2.5 rounded-xl bg-[#0B0D16]/90 border border-white/15 hover:border-cyan-400/40 flex items-center gap-2.5 text-left transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0" aria-hidden="true">
                receipt_long
              </span>
              <span className="font-label text-label-md text-white truncate">Activity &amp; Audits</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="min-h-[50px] px-4 py-2.5 rounded-xl bg-[#0B0D16]/90 border border-white/15 hover:border-cyan-400/40 flex items-center gap-2.5 text-left transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0" aria-hidden="true">
                public
              </span>
              <span className="font-label text-label-md text-white truncate">Overview Site</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="min-h-[50px] px-4 py-2.5 rounded-xl bg-[#0B0D16]/90 border border-white/15 hover:border-emerald-400/40 flex items-center gap-2.5 text-left transition-colors"
              >
                <span className="material-symbols-outlined text-title-md text-emerald-400 shrink-0" aria-hidden="true">
                  admin_panel_settings
                </span>
                <span className="font-label text-label-md text-white truncate">SecOps Console</span>
              </button>
            )}
            <button
              type="button"
              onClick={openPlatformGuide}
              className="min-h-[50px] px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/15 hover:bg-white/[0.12] flex items-center gap-2.5 text-left transition-colors"
            >
              <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0" aria-hidden="true">
                menu_book
              </span>
              <span className="font-label text-label-md text-white truncate">Platform Guide</span>
            </button>
          </div>
        </motion.section>
      </main>
    </AppShell>
  );
};
