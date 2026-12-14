import React, { useEffect, useMemo, useState } from 'react';
import { useVault } from '../context/VaultContext';
import {
  evaluatePasswordStrength,
  parseAndValidateAuthSeedPhrase,
} from '../utils/authCrypto';
import { VaultLogo } from './VaultLogo';

interface AuthGateViewProps {
  targetTitle?: string;
}

type AuthOptionTab = 'google' | 'email' | 'seed';
type EmailMode = 'signup' | 'signin' | 'reset';
type SeedMode = 'signup' | 'signin';

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  targetTitle = 'Create or access your Webthreeledgerbackup account',
}) => {
  const {
    signIn,
    signUpWithEmail,
    signInWithEmail,
    resetPasswordWithEmail,
    authenticateWithSeedPhrase,
    authLoading,
    navigate,
    pendingSimulatorPlan,
    pendingSignupEmail,
    showToast,
    enterPreviewMode,
  } = useVault();

  const [activeTab, setActiveTab] = useState<AuthOptionTab>(() =>
    pendingSignupEmail ? 'email' : 'google'
  );

  // Email & Password state
  const [emailMode, setEmailMode] = useState<EmailMode>('signup');
  const [accountName, setAccountName] = useState('');
  const [email, setEmail] = useState(pendingSignupEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFormError, setEmailFormError] = useState('');

  // 12 / 24 Seed Phrase state (user-supplied / uploaded only — never pre-filled)
  const [seedMode, setSeedMode] = useState<SeedMode>('signup');
  const [seedWordCount, setSeedWordCount] = useState<12 | 24>(12);
  const [seedInput, setSeedInput] = useState('');
  const [showSeedInput, setShowSeedInput] = useState(false);
  const [seedLabel, setSeedLabel] = useState('');
  const [seedRecoveryEmail, setSeedRecoveryEmail] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [seedError, setSeedError] = useState('');

  useEffect(() => {
    if (pendingSignupEmail) {
      setActiveTab('email');
      setEmailMode('signup');
      setEmail(pendingSignupEmail);
    }
  }, [pendingSignupEmail]);

  const passwordStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const parsedSeedPreview = useMemo(
    () => parseAndValidateAuthSeedPhrase(seedInput),
    [seedInput]
  );

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailFormError('');

    if (emailMode === 'reset') {
      const res = await resetPasswordWithEmail(email);
      if (!res.ok) {
        setEmailFormError(res.error || 'Could not send reset email.');
      } else {
        setEmailMode('signin');
      }
      return;
    }

    if (emailMode === 'signup') {
      if (!passwordStrength.valid) {
        setEmailFormError(passwordStrength.hint || 'Choose a stronger password.');
        return;
      }
      if (password !== confirmPassword) {
        setEmailFormError('Passwords do not match.');
        return;
      }
      const res = await signUpWithEmail(email, password, accountName);
      if (!res.ok) {
        setEmailFormError(res.error || 'Could not create account.');
      }
      return;
    }

    const res = await signInWithEmail(email, password);
    if (!res.ok) {
      setEmailFormError(res.error || 'Sign in failed.');
    }
  };

  const handleSeedInputChange = (val: string) => {
    setSeedInput(val);
    setSeedError('');
    const tokens = val
      .trim()
      .toLowerCase()
      .replace(/[\r\n,;]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 12) setSeedWordCount(12);
    if (tokens.length === 24) setSeedWordCount(24);
  };

  const handleSeedFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let extracted = text;
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text) as { phrase?: string; seedPhrase?: string; words?: string[] };
        if (typeof parsed.phrase === 'string') extracted = parsed.phrase;
        else if (typeof parsed.seedPhrase === 'string') extracted = parsed.seedPhrase;
        else if (Array.isArray(parsed.words)) extracted = parsed.words.join(' ');
      }
      setUploadedFileName(file.name);
      handleSeedInputChange(extracted);
      showToast('Seed file loaded', `Imported recovery words from ${file.name}`, 'blue');
    } catch {
      setSeedError('Could not read seed words from file. Upload a plain .txt or .json file or paste your 12 or 24 words directly.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSeedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeedError('');

    const check = parseAndValidateAuthSeedPhrase(seedInput);
    if (!check.valid) {
      setSeedError(check.error || 'Enter or upload your 12-word or 24-word seed phrase.');
      return;
    }

    const detectedLength = check.detectedCount === 24 ? 24 : 12;
    const res = await authenticateWithSeedPhrase(
      seedInput,
      seedMode,
      detectedLength,
      seedMode === 'signup' ? seedLabel : undefined,
      seedMode === 'signup' ? seedRecoveryEmail : undefined
    );
    if (!res.ok) {
      setSeedError(res.error || 'Could not process this seed phrase.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-on-surface">
      <header className="bg-surface border-b border-border h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-page-margin flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue rounded min-h-[44px] min-w-0"
        >
          <VaultLogo />
          <span className="font-title text-title-md sm:text-title-lg text-on-surface truncate">
            Webthreeledgerbackup
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => enterPreviewMode('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[44px] rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90 shrink-0 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              visibility
            </span>
            <span className="hidden sm:inline">Preview Home</span>
            <span className="sm:hidden">Preview</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('landing')}
            className="inline-flex items-center gap-gutter-xs px-3 sm:px-3.5 py-2 min-h-[44px] rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle shrink-0 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden sm:inline">Back to overview</span>
            <span className="sm:hidden">Back</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-gutter-lg">
        <article className="bg-surface border border-border rounded-md max-w-xl w-full p-4 sm:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Header & Title */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-2 font-label text-label-md text-vault-blue">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                shield_lock
              </span>
              <span>Post-Quantum MPC · CRYSTALS-Kyber Enclaves</span>
            </div>
            <h1 className="font-headline text-headline-md text-on-surface text-balance">{targetTitle}</h1>
            <p className="font-body text-body-sm text-on-surface-muted">
              Choose Google, encrypted Email &amp; Password, or upload your own 12-word / 24-word seed phrase.
            </p>
          </div>

          {pendingSimulatorPlan && (
            <div className="bg-emerald-container border border-emerald rounded-md p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-on-emerald-container">
                Simulator configuration saved
              </span>
              <span className="font-body text-body-sm text-on-emerald-container">
                {pendingSimulatorPlan.asset} Vault · $
                {pendingSimulatorPlan.amount.toLocaleString('en-US')} ·{' '}
                {pendingSimulatorPlan.tier === 'inheritance'
                  ? 'Inheritance + Timelock'
                  : 'Standard 2-of-3 Shard'}
              </span>
            </div>
          )}

          {/* 3 Sign-Up / Sign-In Method Tabs */}
          <div
            role="tablist"
            aria-label="Sign up and sign in methods"
            className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-surface-subtle border border-border rounded-md"
          >
            {[
              { id: 'google' as const, label: 'Google', icon: 'account_circle' },
              { id: 'email' as const, label: 'Email & Password', icon: 'lock' },
              { id: 'seed' as const, label: '12 / 24 Seed Phrase', icon: 'upload_file' },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-3 py-2 rounded font-label text-label-md inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-surface text-on-surface border border-border shadow-sm'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-body-md ${active ? 'text-vault-blue' : ''}`}
                    aria-hidden="true"
                  >
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* OPTION 1: GOOGLE AUTHENTICATION */}
          {activeTab === 'google' && (
            <section className="flex flex-col gap-gutter-md" aria-label="Google authentication">
              <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-2.5">
                <div className="flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-md text-emerald-ink" aria-hidden="true">
                    verified_user
                  </span>
                  <span className="font-label text-label-md text-on-surface">
                    Instant 1-Click OAuth Protection
                  </span>
                </div>
                <ol className="flex flex-col gap-1.5 font-body text-body-sm text-on-surface-muted list-decimal list-inside">
                  <li>Connects via encrypted Google OAuth 2.0 session.</li>
                  <li>Your personal 0x quantum deposit address is generated automatically.</li>
                  <li>Deposit, stake for yield, or Send crypto across 100+ assets.</li>
                </ol>
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signIn()}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded bg-emerald text-on-emerald font-label text-label-lg transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  login
                </span>
                <span>{authLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
              </button>
            </section>
          )}

          {/* OPTION 2: EMAIL & PASSWORD (ENCRYPTED / HASHED) */}
          {activeTab === 'email' && (
            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <div className="flex items-center justify-between gap-2 pb-gutter-xs border-b border-border">
                <div className="inline-flex rounded bg-surface-subtle border border-border p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('signup');
                      setEmailFormError('');
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-md whitespace-nowrap ${
                      emailMode === 'signup'
                        ? 'bg-surface text-on-surface border border-border'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('signin');
                      setEmailFormError('');
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-md whitespace-nowrap ${
                      emailMode === 'signin'
                        ? 'bg-surface text-on-surface border border-border'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Sign In
                  </button>
                </div>

                {emailMode !== 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('reset');
                      setEmailFormError('');
                    }}
                    className="font-label text-label-md text-vault-blue hover:underline whitespace-nowrap"
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              {emailMode === 'signup' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Account display name <span className="text-on-surface-muted">(optional)</span>
                  </span>
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="e.g. Alex Treasury"
                    maxLength={80}
                    className="min-h-[44px] w-full rounded border border-border bg-canvas px-3 py-2 font-body text-body-md text-on-surface focus:border-vault-blue focus:outline-none"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Email address</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailFormError) setEmailFormError('');
                  }}
                  placeholder="you@domain.com"
                  className="min-h-[44px] w-full rounded border border-border bg-canvas px-3 py-2 font-body text-body-md text-on-surface focus:border-vault-blue focus:outline-none"
                />
              </label>

              {emailMode !== 'reset' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Password</span>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={emailMode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (emailFormError) setEmailFormError('');
                      }}
                      placeholder={
                        emailMode === 'signup' ? 'Min. 8 chars (upper, lower, number)' : 'Enter password'
                      }
                      className="min-h-[44px] w-full rounded border border-border bg-canvas pl-3 pr-12 py-2 font-body text-body-md text-on-surface focus:border-vault-blue focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded text-on-surface-muted hover:text-on-surface"
                    >
                      <span className="material-symbols-outlined text-title-md">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>

                  {emailMode === 'signup' && password.length > 0 && (
                    <div className="flex flex-col gap-1 pt-1">
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((lvl) => (
                          <span
                            key={lvl}
                            className={`h-1.5 rounded-full ${
                              passwordStrength.score >= lvl
                                ? passwordStrength.score >= 3
                                  ? 'bg-emerald'
                                  : passwordStrength.score === 2
                                    ? 'bg-amber'
                                    : 'bg-alert-red'
                                : 'bg-surface-subtle'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-body text-body-sm text-on-surface-muted">
                        Strength: <strong className="text-on-surface">{passwordStrength.label}</strong>
                        {passwordStrength.hint ? ` · ${passwordStrength.hint}` : ''}
                      </span>
                    </div>
                  )}
                </label>
              )}

              {emailMode === 'signup' && (
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Confirm password</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (emailFormError) setEmailFormError('');
                    }}
                    placeholder="Re-enter your password"
                    className="min-h-[44px] w-full rounded border border-border bg-canvas px-3 py-2 font-body text-body-md text-on-surface focus:border-vault-blue focus:outline-none"
                  />
                </label>
              )}

              <div className="bg-canvas border border-border rounded-md p-3 flex items-start gap-2.5">
                <span className="material-symbols-outlined text-title-md text-emerald-ink shrink-0" aria-hidden="true">
                  enhanced_encryption
                </span>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Your password is encrypted end-to-end with salted Scrypt hashing inside isolated authentication enclaves. <strong className="text-on-surface">Admins cannot view or export your password.</strong>
                </p>
              </div>

              {emailFormError && (
                <div
                  role="alert"
                  className="bg-alert-red-container text-on-alert-red-container border border-alert-red rounded-md p-3 font-body text-body-sm"
                >
                  {emailFormError}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded bg-emerald text-on-emerald font-label text-label-lg transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {emailMode === 'signup' ? 'person_add' : emailMode === 'reset' ? 'mail' : 'login'}
                  </span>
                  <span>
                    {authLoading
                      ? 'Encrypting & authenticating...'
                      : emailMode === 'signup'
                        ? 'Create Quantum Account'
                        : emailMode === 'reset'
                          ? 'Send Password Reset Link'
                          : 'Sign In to Account'}
                  </span>
                </button>

                {emailMode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailMode('signin');
                      setEmailFormError('');
                    }}
                    className="w-full min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle whitespace-nowrap"
                  >
                    Back to Sign In
                  </button>
                )}
              </div>
            </form>
          )}

          {/* OPTION 3: USER-UPLOADED 12-WORD / 24-WORD SEED PHRASE */}
          {activeTab === 'seed' && (
            <form onSubmit={handleSeedSubmit} className="flex flex-col gap-gutter-md" noValidate>
              {/* Mode + Word Count Selectors */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-gutter-xs border-b border-border">
                <div className="inline-flex rounded bg-surface-subtle border border-border p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSeedMode('signup');
                      setSeedError('');
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-md whitespace-nowrap ${
                      seedMode === 'signup'
                        ? 'bg-surface text-on-surface border border-border'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Register Seed Wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSeedMode('signin');
                      setSeedError('');
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-md whitespace-nowrap ${
                      seedMode === 'signin'
                        ? 'bg-surface text-on-surface border border-border'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Sign In with Seed
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Seed phrase word length"
                  className="inline-flex rounded bg-surface-subtle border border-border p-0.5 gap-0.5 self-start sm:self-auto"
                >
                  {([12, 24] as const).map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => {
                        setSeedWordCount(len);
                        setSeedError('');
                      }}
                      className={`px-3 py-1.5 min-h-[36px] rounded-sm font-mono text-mono-sm whitespace-nowrap ${
                        seedWordCount === len
                          ? 'bg-vault-blue text-on-vault-blue'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {len} Words
                    </button>
                  ))}
                </div>
              </div>

              {seedMode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Wallet label <span className="text-on-surface-muted">(optional)</span>
                    </span>
                    <input
                      type="text"
                      value={seedLabel}
                      onChange={(e) => setSeedLabel(e.target.value)}
                      placeholder="e.g. Hardware Ledger Seed"
                      maxLength={80}
                      className="min-h-[44px] w-full rounded border border-border bg-canvas px-3 py-2 font-body text-body-md text-on-surface focus:border-vault-blue focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Recovery email <span className="text-on-surface-muted">(recommended)</span>
                    </span>
                    <input
                      type="email"
                      value={seedRecoveryEmail}
                      onChange={(e) => {
                        setSeedRecoveryEmail(e.target.value);
                        if (seedError) setSeedError('');
                      }}
                      placeholder="you@domain.com"
                      maxLength={120}
                      className="min-h-[44px] w-full rounded border border-border bg-canvas px-3 py-2 font-body text-body-md text-on-surface focus:border-vault-blue focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {/* Upload or Enter Own 12 / 24-Word Seed Phrase */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-surface">
                    Upload or enter your own {seedWordCount}-word phrase
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {parsedSeedPreview.detectedCount} / {seedWordCount} words
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSeedInput((v) => !v)}
                      className="px-2.5 py-1 min-h-[32px] rounded bg-surface border border-border font-label text-label-sm text-on-surface hover:bg-surface-subtle whitespace-nowrap"
                    >
                      {showSeedInput ? 'Mask' : 'Reveal'}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={seedWordCount === 24 ? 4 : 3}
                  value={seedInput}
                  onChange={(e) => handleSeedInputChange(e.target.value)}
                  placeholder={`Enter or paste your personal ${seedWordCount} recovery words separated by spaces (auto-detects 12 or 24 words)...`}
                  style={
                    showSeedInput
                      ? undefined
                      : ({ WebkitTextSecurity: 'disc' } as React.CSSProperties)
                  }
                  className="w-full rounded border border-border bg-canvas px-3 py-2.5 font-mono text-mono-sm text-on-surface focus:border-vault-blue focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded bg-surface border border-border font-label text-label-sm text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap">
                    <span className="material-symbols-outlined text-body-sm text-vault-blue" aria-hidden="true">
                      upload_file
                    </span>
                    <span>
                      {uploadedFileName ? `Uploaded: ${uploadedFileName}` : 'Upload seed file (.txt / .json)'}
                    </span>
                    <input
                      type="file"
                      accept=".json,.txt"
                      onChange={(e) => void handleSeedFileUpload(e)}
                      className="sr-only"
                    />
                  </label>

                  {parsedSeedPreview.valid && (
                    <span className="font-label text-label-sm text-emerald-ink inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                        check_circle
                      </span>
                      <span>Valid {parsedSeedPreview.detectedCount}-word phrase ready</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Admin-Assisted Recovery Notice */}
              <div className="bg-canvas border border-border rounded-md p-3 flex items-start gap-2.5">
                <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0" aria-hidden="true">
                  support_agent
                </span>
                <p className="font-body text-body-sm text-on-surface-muted">
                  Your personal {seedWordCount}-word phrase is securely backed up for Support Admin recovery verification—if you ever miss a word or enter a word in the wrong order, our verified admin team can help restore your access.
                </p>
              </div>

              {seedError && (
                <div
                  role="alert"
                  className="bg-alert-red-container text-on-alert-red-container border border-alert-red rounded-md p-3 font-body text-body-sm"
                >
                  {seedError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded bg-emerald text-on-emerald font-label text-label-lg transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {seedMode === 'signup' ? 'vpn_key' : 'lock_open'}
                </span>
                <span>
                  {authLoading
                    ? 'Verifying recovery phrase...'
                    : seedMode === 'signup'
                      ? `Register Wallet with ${seedWordCount}-Word Seed`
                      : `Sign In with ${seedWordCount}-Word Seed`}
                </span>
              </button>
            </form>
          )}
          <div className="pt-gutter-sm border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="font-body text-body-sm text-on-surface-muted">
              Want to inspect the Home Wallet UI before creating an account?
            </span>
            <button
              type="button"
              onClick={() => enterPreviewMode('dashboard')}
              className="min-h-[40px] px-3.5 py-2 rounded bg-surface-subtle border border-border font-label text-label-md text-vault-blue hover:bg-canvas whitespace-nowrap shrink-0"
            >
              Preview Home Page Without Signing In →
            </button>
          </div>
        </article>
      </main>
    </div>
  );
};
