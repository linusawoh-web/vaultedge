import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import {
  evaluatePasswordStrength,
  parseAndValidateAuthSeedPhrase,
} from '../utils/authCrypto';
import { COUNTRY_DIAL_OPTIONS } from '../utils/countries';
import { VaultLogo } from './VaultLogo';

interface AuthGateViewProps {
  targetTitle?: string;
}

type AuthOptionTab = 'email' | 'seed';
type EmailMode = 'signup' | 'signin' | 'reset';
type SeedMode = 'signup' | 'signin';

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  targetTitle = 'Create or access your Webthreeledgerbackup account',
}) => {
  const {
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

  const shouldReduceMotion = !!useReducedMotion();
  const [activeTab, setActiveTab] = useState<AuthOptionTab>('email');

  // Email & Password state
  const [emailMode, setEmailMode] = useState<EmailMode>('signup');
  const [accountName, setAccountName] = useState('');
  const [countryCode, setCountryCode] = useState('US');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [email, setEmail] = useState(pendingSignupEmail || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFormError, setEmailFormError] = useState('');

  // 12 / 24 Seed Phrase state (user-supplied / uploaded only)
  const [seedMode, setSeedMode] = useState<SeedMode>('signup');
  const [seedWordCount, setSeedWordCount] = useState<12 | 24>(12);
  const [seedInput, setSeedInput] = useState('');
  const [showSeedInput, setShowSeedInput] = useState(false);
  const [seedLabel, setSeedLabel] = useState('');
  const [seedRecoveryEmail, setSeedRecoveryEmail] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [seedError, setSeedError] = useState('');

  const selectedCountry = useMemo(
    () => COUNTRY_DIAL_OPTIONS.find((c) => c.code === countryCode) ?? COUNTRY_DIAL_OPTIONS[0],
    [countryCode]
  );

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
      const cleanedDigits = phoneLocal.replace(/[^\d\s-]/g, '').trim();
      if (cleanedDigits.replace(/\D/g, '').length < 6) {
        setEmailFormError('Enter a valid phone number including your local digits.');
        return;
      }
      if (!passwordStrength.valid) {
        setEmailFormError(passwordStrength.hint || 'Choose a stronger password.');
        return;
      }
      if (password !== confirmPassword) {
        setEmailFormError('Passwords do not match.');
        return;
      }
      const fullPhone = `${selectedCountry.dialCode} ${cleanedDigits}`;
      const countryDisplay = `${selectedCountry.name} (${selectedCountry.dialCode})`;
      const res = await signUpWithEmail(email, password, accountName, countryDisplay, fullPhone);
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

    if (seedMode === 'signup') {
      const cleanedDigits = phoneLocal.replace(/[^\d\s-]/g, '').trim();
      if (cleanedDigits.replace(/\D/g, '').length < 6) {
        setSeedError('Enter your country and a valid phone number before registering.');
        return;
      }
    }

    const detectedLength = check.detectedCount === 24 ? 24 : 12;
    const cleanedDigits = phoneLocal.replace(/[^\d\s-]/g, '').trim();
    const fullPhone = `${selectedCountry.dialCode} ${cleanedDigits}`;
    const countryDisplay = `${selectedCountry.name} (${selectedCountry.dialCode})`;

    const res = await authenticateWithSeedPhrase(
      seedInput,
      seedMode,
      detectedLength,
      seedMode === 'signup' ? seedLabel : undefined,
      seedMode === 'signup' ? seedRecoveryEmail : undefined,
      seedMode === 'signup' ? countryDisplay : undefined,
      seedMode === 'signup' ? fullPhone : undefined
    );
    if (!res.ok) {
      setSeedError(res.error || 'Could not process this seed phrase.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white relative overflow-x-clip">
      {/* Ambient Web3 Background Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute left-1/4 -top-40 w-[640px] h-[420px] rounded-full bg-violet-600/15 blur-[130px]" />
        <div className="absolute right-1/4 bottom-0 w-[560px] h-[380px] rounded-full bg-cyan-500/12 blur-[130px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />
      </div>

      <header className="sticky top-0 z-30 bg-[#05050A]/80 backdrop-blur-xl border-b border-white/10 h-16 sm:h-20 px-4 sm:px-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded min-h-[44px] min-w-0"
        >
          <VaultLogo dark />
          <span className="font-display font-bold text-base sm:text-lg text-white truncate">
            Webthreeledgerbackup
          </span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => enterPreviewMode('dashboard')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-full bg-white/10 border border-white/15 text-sm font-medium text-white hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md text-cyan-300" aria-hidden="true">
              visibility
            </span>
            <span className="hidden sm:inline">Preview Wallet</span>
            <span className="sm:hidden">Preview</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('landing')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-full border border-white/15 bg-transparent text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden sm:inline">Overview</span>
            <span className="sm:hidden">Back</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <motion.article
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-[24px] max-w-xl w-full p-5 sm:p-8 flex flex-col gap-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden"
        >
          {/* Subtle top mesh gradient ribbon */}
          <div
            className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-violet-500 to-rose-500"
            aria-hidden="true"
          />

          {/* Header & Title */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-cyan-300">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                shield_lock
              </span>
              <span>Post-Quantum MPC · CRYSTALS-Kyber Enclaves</span>
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-white text-balance">
              {targetTitle}
            </h1>
            <p className="text-sm text-zinc-400">
              Choose encrypted Email &amp; Password, or upload your own 12-word / 24-word seed phrase.
            </p>
          </div>

          {pendingSimulatorPlan && (
            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-3.5 flex flex-col gap-1">
              <span className="text-xs font-semibold text-emerald-300">
                Configuration saved
              </span>
              <span className="text-xs text-emerald-100">
                {pendingSimulatorPlan.asset} Vault · $
                {pendingSimulatorPlan.amount.toLocaleString('en-US')} ·{' '}
                {pendingSimulatorPlan.tier === 'inheritance'
                  ? 'Inheritance + Timelock'
                  : 'Standard 2-of-3 Shard'}
              </span>
            </div>
          )}

          {/* 2 Sign-Up / Sign-In Method Tabs (Email & Password | 12 / 24 Seed Phrase) */}
          <div
            role="tablist"
            aria-label="Sign up and sign in methods"
            className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 bg-[#06070D] border border-white/10 rounded-xl"
          >
            {[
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
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#05050A] shadow-sm font-semibold'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {/* OPTION 1: EMAIL & PASSWORD (ENCRYPTED / HASHED) */}
            {activeTab === 'email' && (
              <motion.form
                key="auth-email"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                onSubmit={handleEmailSubmit}
                className="flex flex-col gap-4"
                noValidate
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="inline-flex rounded-full bg-[#06070D] border border-white/10 p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode('signup');
                        setEmailFormError('');
                      }}
                      className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                        emailMode === 'signup'
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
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
                      className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                        emailMode === 'signin'
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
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
                      className="text-xs font-medium text-cyan-300 hover:underline whitespace-nowrap"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                {emailMode === 'signup' && (
                  <>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-zinc-200">
                        Account display name <span className="text-zinc-500">(optional)</span>
                      </span>
                      <input
                        type="text"
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        placeholder="e.g. Alex Treasury"
                        maxLength={80}
                        className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none transition-colors"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-zinc-200">Country</span>
                        <select
                          aria-label="Country"
                          value={countryCode}
                          onChange={(e) => {
                            setCountryCode(e.target.value);
                            if (emailFormError) setEmailFormError('');
                          }}
                          className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none transition-colors"
                        >
                          {COUNTRY_DIAL_OPTIONS.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.dialCode})
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-zinc-200">Phone number</span>
                        <div className="flex items-center min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] overflow-hidden focus-within:border-cyan-400 transition-colors">
                          <span className="px-3 py-2 bg-white/5 border-r border-white/10 font-mono text-xs text-cyan-300 shrink-0 whitespace-nowrap">
                            {selectedCountry.code} {selectedCountry.dialCode}
                          </span>
                          <input
                            type="tel"
                            required
                            autoComplete="tel-national"
                            value={phoneLocal}
                            onChange={(e) => {
                              setPhoneLocal(e.target.value.replace(/[^\d\s-]/g, ''));
                              if (emailFormError) setEmailFormError('');
                            }}
                            placeholder="e.g. 801 234 5678"
                            maxLength={22}
                            className="w-full bg-transparent px-3 py-2 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                          />
                        </div>
                      </label>
                    </div>
                  </>
                )}

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-zinc-200">Email address</span>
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
                    className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none transition-colors"
                  />
                </label>

                {emailMode !== 'reset' && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-zinc-200">Password</span>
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
                        className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] pl-3.5 pr-12 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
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
                                    ? 'bg-emerald-400'
                                    : passwordStrength.score === 2
                                      ? 'bg-amber-400'
                                      : 'bg-rose-500'
                                  : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-zinc-400">
                          Strength: <strong className="text-white">{passwordStrength.label}</strong>
                          {passwordStrength.hint ? ` · ${passwordStrength.hint}` : ''}
                        </span>
                      </div>
                    )}
                  </label>
                )}

                {emailMode === 'signup' && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-zinc-200">Confirm password</span>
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
                      className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none transition-colors"
                    />
                  </label>
                )}

                <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-title-md text-emerald-400 shrink-0" aria-hidden="true">
                    enhanced_encryption
                  </span>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Your password is encrypted end-to-end with salted Scrypt hashing inside isolated authentication enclaves. <strong className="text-white">Admins cannot view or export your password.</strong>
                  </p>
                </div>

                {emailFormError && (
                  <div
                    role="alert"
                    className="bg-rose-950/60 text-rose-200 border border-rose-500/40 rounded-xl p-3 text-xs"
                  >
                    {emailFormError}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_24px_rgba(255,255,255,0.28)] disabled:opacity-60 whitespace-nowrap"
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
                      className="w-full min-h-[44px] px-4 py-2 rounded-full border border-white/15 bg-white/5 text-sm font-medium text-white hover:bg-white/10 whitespace-nowrap"
                    >
                      Back to Sign In
                    </button>
                  )}
                </div>
              </motion.form>
            )}

            {/* OPTION 2: USER-UPLOADED 12-WORD / 24-WORD SEED PHRASE */}
            {activeTab === 'seed' && (
              <motion.form
                key="auth-seed"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                onSubmit={handleSeedSubmit}
                className="flex flex-col gap-4"
                noValidate
              >
                {/* Mode + Word Count Selectors */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="inline-flex rounded-full bg-[#06070D] border border-white/10 p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSeedMode('signup');
                        setSeedError('');
                      }}
                      className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-medium whitespace-nowrap ${
                        seedMode === 'signup'
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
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
                      className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-medium whitespace-nowrap ${
                        seedMode === 'signin'
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      Sign In with Seed
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-label="Seed phrase word length"
                    className="inline-flex rounded-full bg-[#06070D] border border-white/10 p-1 gap-1 self-start sm:self-auto"
                  >
                    {([12, 24] as const).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => {
                          setSeedWordCount(len);
                          setSeedError('');
                        }}
                        className={`px-3 py-1.5 min-h-[34px] rounded-full font-mono text-xs whitespace-nowrap transition-colors ${
                          seedWordCount === len
                            ? 'bg-cyan-400 text-[#05050A] font-semibold'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {len} Words
                      </button>
                    ))}
                  </div>
                </div>

                {seedMode === 'signup' && (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-zinc-200">
                          Wallet label <span className="text-zinc-500">(optional)</span>
                        </span>
                        <input
                          type="text"
                          value={seedLabel}
                          onChange={(e) => setSeedLabel(e.target.value)}
                          placeholder="e.g. Hardware Ledger Seed"
                          maxLength={80}
                          className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-zinc-200">
                          Recovery email <span className="text-zinc-500">(recommended)</span>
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
                          className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-zinc-200">Country</span>
                        <select
                          aria-label="Country"
                          value={countryCode}
                          onChange={(e) => {
                            setCountryCode(e.target.value);
                            if (seedError) setSeedError('');
                          }}
                          className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                        >
                          {COUNTRY_DIAL_OPTIONS.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.dialCode})
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium text-zinc-200">Phone number</span>
                        <div className="flex items-center min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] overflow-hidden focus-within:border-cyan-400">
                          <span className="px-3 py-2 bg-white/5 border-r border-white/10 font-mono text-xs text-cyan-300 shrink-0 whitespace-nowrap">
                            {selectedCountry.code} {selectedCountry.dialCode}
                          </span>
                          <input
                            type="tel"
                            required
                            autoComplete="tel-national"
                            value={phoneLocal}
                            onChange={(e) => {
                              setPhoneLocal(e.target.value.replace(/[^\d\s-]/g, ''));
                              if (seedError) setSeedError('');
                            }}
                            placeholder="e.g. 801 234 5678"
                            maxLength={22}
                            className="w-full bg-transparent px-3 py-2 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                          />
                        </div>
                      </label>
                    </div>
                  </div>
                )}

                {/* Upload or Enter Own 12 / 24-Word Seed Phrase */}
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-200">
                      Upload or enter your own {seedWordCount}-word phrase
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-zinc-400 tabular-nums">
                        {parsedSeedPreview.detectedCount} / {seedWordCount} words
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowSeedInput((v) => !v)}
                        className="px-2.5 py-1 min-h-[30px] rounded-full bg-white/10 border border-white/10 text-xs font-medium text-white hover:bg-white/15 whitespace-nowrap"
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
                    className="w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full bg-white/5 border border-white/15 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer whitespace-nowrap">
                      <span className="material-symbols-outlined text-body-sm text-cyan-300" aria-hidden="true">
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
                      <span className="text-xs font-medium text-emerald-400 inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                          check_circle
                        </span>
                        <span>Valid {parsedSeedPreview.detectedCount}-word phrase ready</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Admin-Assisted Recovery Notice */}
                <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0" aria-hidden="true">
                    support_agent
                  </span>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Your personal {seedWordCount}-word phrase is securely backed up for Support Admin recovery verification—if you ever miss a word or enter a word in the wrong order, our verified admin team can help restore your access.
                  </p>
                </div>

                {seedError && (
                  <div
                    role="alert"
                    className="bg-rose-950/60 text-rose-200 border border-rose-500/40 rounded-xl p-3 text-xs"
                  >
                    {seedError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_24px_rgba(255,255,255,0.28)] disabled:opacity-60 whitespace-nowrap"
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
              </motion.form>
            )}
          </AnimatePresence>

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs text-zinc-400">
              Want to inspect the Home Wallet UI before creating an account?
            </span>
            <button
              type="button"
              onClick={() => enterPreviewMode('dashboard')}
              className="min-h-[40px] px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-cyan-300 hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              Preview Home Page →
            </button>
          </div>
        </motion.article>
      </main>
    </div>
  );
};
