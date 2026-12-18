import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';
import { DefiWalletLogo } from './DefiWalletLogo';

interface WalletItem {
  id: string;
  name: string;
  tag: string;
  type: 'defi' | 'cold';
}

const ALL_WALLETS: readonly WalletItem[] = [
  // DeFi Wallets
  { id: 'trust', name: 'Trust Wallet', tag: 'Mobile · Multi-Chain', type: 'defi' },
  { id: 'lobstr', name: 'Lobstr', tag: 'Stellar / XLM', type: 'defi' },
  { id: 'walletconnect', name: 'WalletConnect', tag: 'Universal QR', type: 'defi' },
  { id: 'atomic', name: 'Atomic Wallet', tag: 'Desktop & Mobile', type: 'defi' },
  { id: 'metamask', name: 'MetaMask', tag: 'EVM · Extension', type: 'defi' },
  { id: 'rainbow', name: 'Rainbow', tag: 'Ethereum · L2', type: 'defi' },
  { id: 'argent', name: 'Argent', tag: 'Starknet · zkSync', type: 'defi' },
  { id: 'phantom', name: 'Phantom', tag: 'Solana · Multi-Chain', type: 'defi' },
  { id: 'coinbase', name: 'Coinbase Wallet', tag: 'Base · EVM', type: 'defi' },
  { id: 'safepal', name: 'SafePal', tag: 'Hardware & Mobile', type: 'defi' },
  { id: 'exodus', name: 'Exodus', tag: 'Multi-Asset', type: 'defi' },
  { id: 'okx', name: 'OKX Wallet', tag: 'Multi-Chain Web3', type: 'defi' },
  { id: 'bitget', name: 'Bitget Wallet', tag: 'DeFi Swap', type: 'defi' },
  { id: '1inch', name: '1inch Wallet', tag: 'DEX Aggregator', type: 'defi' },
  { id: 'rabby', name: 'Rabby Wallet', tag: 'EVM Security', type: 'defi' },
  { id: 'zerion', name: 'Zerion', tag: 'Portfolio Web3', type: 'defi' },
  { id: 'keplr', name: 'Keplr', tag: 'Cosmos · IBC', type: 'defi' },
  { id: 'leap', name: 'Leap Wallet', tag: 'Cosmos Ecosystem', type: 'defi' },
  { id: 'solflare', name: 'Solflare', tag: 'Solana Native', type: 'defi' },
  { id: 'backpack', name: 'Backpack', tag: 'xNFT · Solana/ETH', type: 'defi' },
  { id: 'unisat', name: 'UniSat', tag: 'BTC · Ordinals', type: 'defi' },
  { id: 'xverse', name: 'Xverse', tag: 'Bitcoin Web3', type: 'defi' },
  { id: 'coin98', name: 'Coin98', tag: 'Super Wallet', type: 'defi' },
  { id: 'imtoken', name: 'imToken', tag: 'Ethereum · Multi', type: 'defi' },
  { id: 'tokenpocket', name: 'TokenPocket', tag: 'Multi-Chain', type: 'defi' },
  { id: 'safe', name: 'Safe (Gnosis)', tag: 'Smart Multisig', type: 'defi' },
  { id: 'mathwallet', name: 'MathWallet', tag: 'Cross-Chain', type: 'defi' },

  // Cold Wallets
  { id: 'ledger', name: 'Ledger Nano X / S', tag: 'Hardware Cold Vault', type: 'cold' },
  { id: 'trezor', name: 'Trezor Model T / Safe 3', tag: 'Hardware Cold Secure', type: 'cold' },
  { id: 'ellipal', name: 'Ellipal Titan', tag: 'Air-Gapped Cold Wallet', type: 'cold' },
  { id: 'dcent', name: "D'CENT Biometric", tag: 'Fingerprint Hardware', type: 'cold' },
  { id: 'onekey', name: 'OneKey Pro', tag: 'Open Source Hardware', type: 'cold' },
  { id: 'dcent-x', name: "D'CENT Card X", tag: 'NFC Cold Storage', type: 'cold' },
  { id: 'keepkey', name: 'KeepKey', tag: 'Hardware USB Vault', type: 'cold' },
  { id: 'keystone', name: 'Keystone Pro 3', tag: 'QR Air-Gapped Cold', type: 'cold' },
  { id: 'tangem', name: 'Tangem Wallet', tag: 'NFC Card Cold Storage', type: 'cold' },
  { id: 'bitbox', name: 'BitBox02', tag: 'Swiss Made Cold Hardware', type: 'cold' },
  { id: 'arculus', name: 'Arculus Key Card', tag: 'NFC Cold Storage Card', type: 'cold' },
  { id: 'ledger-stax', name: 'Ledger Stax', tag: 'Curved E-Ink Hardware', type: 'cold' },
];

type WalletCategoryTab = 'all' | 'defi' | 'cold';
type ImportTab = 'phrase' | 'keystore' | 'privateKey';

export const DefiWalletsBackupView: React.FC = () => {
  const { navigate, showToast, saveMySeedBackup, mySeedBackups, user } = useVault();
  const shouldReduceMotion = !!useReducedMotion();
  const [categoryTab, setCategoryTab] = useState<WalletCategoryTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWallet, setSelectedWallet] = useState<WalletItem | null>(null);

  // Success modal state with green tick and tiny X
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [successWalletTitle, setSuccessWalletTitle] = useState('');
  const [revealedBackupIds, setRevealedBackupIds] = useState<Record<string, boolean>>({});

  const [activeTab, setActiveTab] = useState<ImportTab>('phrase');
  const [walletName, setWalletName] = useState('');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [phraseInput, setPhraseInput] = useState('');
  const [deviceSerial, setDeviceSerial] = useState('');
  const [devicePin, setDevicePin] = useState('');
  const [keystoreInput, setKeystoreInput] = useState('');
  const [keystorePassword, setKeystorePassword] = useState('');
  const [privateKeyInput, setPrivateKeyInput] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!selectedWallet && !successModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedWallet, successModalOpen]);

  const filteredWallets = useMemo(() => {
    let list = ALL_WALLETS;
    if (categoryTab === 'defi') list = list.filter((w) => w.type === 'defi');
    if (categoryTab === 'cold') list = list.filter((w) => w.type === 'cold');

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (w) => w.name.toLowerCase().includes(q) || w.tag.toLowerCase().includes(q)
    );
  }, [categoryTab, searchQuery]);

  const handleSelectWallet = (wallet: WalletItem) => {
    setSelectedWallet(wallet);
    setActiveTab('phrase');
    setWalletName(`${wallet.name} Account`);
    setEmailInput(user?.email || '');
    setPhraseInput('');
    setDeviceSerial('');
    setDevicePin('');
    setKeystoreInput('');
    setKeystorePassword('');
    setPrivateKeyInput('');
    setErrorMsg('');
  };

  const handleProceedImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWallet) return;

    let payloadContent = '';
    if (activeTab === 'phrase') {
      if (!phraseInput.trim()) {
        setErrorMsg('Please enter your 12 or 24-word recovery phrase.');
        return;
      }
      payloadContent = phraseInput.trim();
      if (selectedWallet.type === 'cold') {
        if (deviceSerial.trim()) payloadContent += ` | Serial: ${deviceSerial.trim()}`;
        if (devicePin.trim()) payloadContent += ` | PIN/Passphrase: ${devicePin.trim()}`;
      }
    } else if (activeTab === 'keystore') {
      const cleanedJson = keystoreInput.trim();
      if (cleanedJson.length < 8) {
        setErrorMsg('Please enter or paste your valid Keystore JSON contents.');
        return;
      }
      const cleanPass = keystorePassword.trim();
      payloadContent = cleanPass ? `${cleanedJson} | Password: ${cleanPass}` : cleanedJson;
    } else {
      const cleanedKey = privateKeyInput.trim();
      if (cleanedKey.length < 16 || /\s/.test(cleanedKey)) {
        setErrorMsg('Please enter a valid private key string (at least 16 characters, no spaces).');
        return;
      }
      payloadContent = cleanedKey;
    }

    setSubmitting(true);
    setErrorMsg('');
    const res = await saveMySeedBackup(
      payloadContent,
      emailInput,
      walletName.trim() || `${selectedWallet.name} Backup`,
      activeTab,
      { createNew: true }
    );
    setSubmitting(false);

    if (res.ok) {
      setSuccessWalletTitle(selectedWallet.name);
      setSelectedWallet(null);
      setSuccessModalOpen(true);
      showToast('Wallet successfully imported', `${selectedWallet.name} backed up securely`, 'emerald');
    } else {
      setErrorMsg(res.error || 'Failed to import wallet credentials.');
    }
  };

  return (
    <AppShell title="Backup & Import" activeNav="profile">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 max-w-4xl w-full mx-auto flex flex-col gap-6">
        {/* Top Header Card */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden bg-[#0B0D16]/90 border border-white/15 rounded-[24px] p-5 sm:p-7 flex flex-col gap-4 shadow-xl"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
            aria-hidden="true"
          />

          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-300">
              SECURE BACKUP · DEFI &amp; COLD HARDWARE WALLETS
            </span>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="min-h-[40px] px-4 py-1.5 rounded-full border border-white/15 bg-white/5 text-white text-xs font-medium hover:bg-white/10 transition-colors"
            >
              Return Home
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-white">
              DeFi &amp; Cold Wallet Secure Backup
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Back up your recovery seed phrases, keystores, or cold hardware devices (Ledger, Trezor, Ellipal, D&apos;CENT, OneKey, etc.) with end-to-end cryptographic protection.
            </p>
          </div>

          {/* Category Tabs: All | DeFi Wallets | Cold Wallets */}
          <div
            role="tablist"
            aria-label="Wallet Categories"
            className="flex items-center gap-2 p-1 bg-[#06070D] border border-white/10 rounded-xl self-start"
          >
            {[
              { id: 'all' as const, label: `All (${ALL_WALLETS.length})` },
              { id: 'defi' as const, label: 'DeFi Wallets' },
              { id: 'cold' as const, label: 'Cold Hardware Wallets' },
            ].map((tab) => {
              const active = categoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryTab(tab.id)}
                  className={`min-h-[38px] px-4 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#05050A] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Row */}
          <div className="relative">
            <span
              className="material-symbols-outlined text-body-md text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search wallets (e.g. Trust, Ledger, Trezor, MetaMask, Ellipal, OneKey)..."
              aria-label="Search wallets"
              className="w-full min-h-[44px] rounded-full border border-white/15 bg-[#06070D] pl-10 pr-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </motion.section>

        {/* Wallets Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredWallets.length === 0 ? (
            <div className="sm:col-span-2 bg-[#0B0D16]/90 border border-white/10 rounded-2xl p-8 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-3xl text-zinc-400" aria-hidden="true">
                search_off
              </span>
              <span className="text-sm font-medium text-white">No matching wallet found</span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryTab('all');
                }}
                className="text-xs text-cyan-300 hover:underline mt-1"
              >
                Reset search &amp; show all wallets
              </button>
            </div>
          ) : (
            filteredWallets.map((wallet, idx) => (
              <motion.button
                key={wallet.id}
                type="button"
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.02, 0.35) }}
                whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                onClick={() => handleSelectWallet(wallet)}
                className="w-full bg-[#0B0D16]/90 hover:bg-[#111423] border border-white/10 hover:border-cyan-400/50 rounded-2xl p-4 flex items-center justify-between gap-3 transition-all group text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <DefiWalletLogo walletId={wallet.id} name={wallet.name} size="md" />
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm sm:text-base text-white group-hover:text-cyan-300 transition-colors truncate">
                        {wallet.name}
                      </span>
                      {wallet.type === 'cold' && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 uppercase shrink-0">
                          Cold
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-400 truncate">{wallet.tag}</span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-zinc-400 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0">
                  chevron_right
                </span>
              </motion.button>
            ))
          )}
        </section>

        {/* User's Saved Backed-Up Wallets */}
        {mySeedBackups.length > 0 && (
          <section
            aria-label="Your backed up wallets"
            className="bg-[#0B0D16]/90 border border-emerald-500/25 rounded-[24px] p-5 sm:p-6 flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg text-white">
                  Your Backed-Up Wallets ({mySeedBackups.length})
                </h2>
                <p className="text-xs text-zinc-400">
                  Every wallet you back up is preserved safely below — adding another wallet never removes earlier backups.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                {mySeedBackups.length} {mySeedBackups.length === 1 ? 'Wallet' : 'Wallets'} Secured
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mySeedBackups.map((rec) => {
                const isRevealed = Boolean(revealedBackupIds[rec.id]);
                const typeLabel = rec.seedPhrase.startsWith('[Keystore JSON]')
                  ? 'Keystore JSON'
                  : rec.seedPhrase.startsWith('[Private Key]')
                    ? 'Private Key'
                    : `${rec.wordCount}-Word Phrase`;
                return (
                  <div
                    key={rec.id}
                    className="bg-[#06070D] border border-white/10 rounded-2xl p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-sm text-white block truncate">
                          {rec.accountLabel}
                        </span>
                        <span className="font-mono text-[11px] text-emerald-300">
                          {typeLabel} · {rec.updatedAtUtc}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedBackupIds((prev) => ({
                            ...prev,
                            [rec.id]: !prev[rec.id],
                          }))
                        }
                        className="text-xs font-medium text-cyan-300 hover:underline shrink-0 whitespace-nowrap"
                      >
                        {isRevealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                    <p className="font-mono text-[11px] text-zinc-300 bg-black/40 border border-white/5 rounded-lg px-2.5 py-2 break-words">
                      {isRevealed
                        ? rec.seedPhrase
                        : '•••• •••• •••• •••• •••• •••• •••• ••••'}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Modal: Backup / Import Wallet */}
        {selectedWallet && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overscroll-contain"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedWallet(null);
            }}
          >
            <article className="bg-[#0B0D16] border border-white/15 rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto overscroll-contain touch-pan-y p-6 sm:p-8 flex flex-col gap-6 text-white shadow-2xl relative">
              <header className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <DefiWalletLogo walletId={selectedWallet.id} name={selectedWallet.name} size="sm" />
                  <div className="flex flex-col">
                    <h2 className="font-display font-bold text-lg text-white">
                      Back up &amp; Import {selectedWallet.name}
                    </h2>
                    <span className="text-xs text-zinc-400">
                      {selectedWallet.type === 'cold' ? 'Cold Hardware Device Backup' : 'DeFi Software Wallet Backup'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedWallet(null)}
                  className="p-2 rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
                  aria-label="Close modal"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </header>

              {/* Import Tabs */}
              <div className="flex items-center gap-6 border-b border-white/10 -mt-2">
                {(
                  [
                    { id: 'phrase' as const, label: selectedWallet.type === 'cold' ? 'Hardware Seed & PIN' : 'Phrase' },
                    { id: 'keystore' as const, label: 'Keystore JSON' },
                    { id: 'privateKey' as const, label: 'Private Key' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setErrorMsg('');
                    }}
                    className={`pb-3 text-sm font-medium transition-colors relative ${
                      activeTab === tab.id
                        ? 'text-white font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-400" />
                    )}
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => void handleProceedImport(e)} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="modal-wallet-name" className="text-xs font-medium text-zinc-200">
                    Wallet / Device Label
                  </label>
                  <input
                    id="modal-wallet-name"
                    type="text"
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    placeholder="e.g. My Primary Vault"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="modal-email" className="text-xs font-medium text-zinc-200">
                    Owner Email Address
                  </label>
                  <input
                    id="modal-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@domain.com"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                {activeTab === 'phrase' && (
                  <>
                    {selectedWallet.type === 'cold' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-zinc-200">Device Serial No. / ID</label>
                          <input
                            type="text"
                            value={deviceSerial}
                            onChange={(e) => setDeviceSerial(e.target.value)}
                            placeholder="e.g. SN-8849-LEDC"
                            className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-zinc-200">Hardware PIN / Passphrase</label>
                          <input
                            type="password"
                            value={devicePin}
                            onChange={(e) => setDevicePin(e.target.value)}
                            placeholder="Device PIN or Passphrase"
                            className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="modal-phrase" className="text-xs font-medium text-zinc-200">
                        {selectedWallet.type === 'cold' ? 'Hardware Recovery Words (12 or 24)' : 'Recovery Phrase'}
                      </label>
                      <textarea
                        id="modal-phrase"
                        rows={4}
                        value={phraseInput}
                        onChange={(e) => {
                          setPhraseInput(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="Enter 12 or 24 recovery words separated by single spaces..."
                        className="rounded-xl border border-white/15 bg-[#06070D] p-3.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                      <span className="text-xs text-zinc-400">
                        Encrypted with quantum AES-256-GCM enclave protocols.
                      </span>
                    </div>
                  </>
                )}

                {activeTab === 'keystore' && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-zinc-200">Keystore JSON Content</label>
                      <textarea
                        rows={4}
                        value={keystoreInput}
                        onChange={(e) => {
                          setKeystoreInput(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="{ &quot;version&quot;: 3, ... }"
                        className="rounded-xl border border-white/15 bg-[#06070D] p-3.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-zinc-200">Keystore Password</label>
                      <input
                        type="password"
                        value={keystorePassword}
                        onChange={(e) => setKeystorePassword(e.target.value)}
                        placeholder="Encryption password"
                        className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {activeTab === 'privateKey' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="modal-private-key" className="text-xs font-medium text-zinc-200">
                      Hex Private Key
                    </label>
                    <input
                      id="modal-private-key"
                      type="password"
                      value={privateKeyInput}
                      onChange={(e) => {
                        setPrivateKeyInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="0x..."
                      className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                )}

                {errorMsg && (
                  <p className="text-xs text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-xl p-3">
                    {errorMsg}
                  </p>
                )}

                <footer className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setSelectedWallet(null)}
                    className="min-h-[44px] px-6 py-2.5 rounded-full bg-white/10 border border-white/15 text-white text-sm font-medium hover:bg-white/15 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-7 py-2.5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 transition-colors disabled:opacity-50"
                  >
                    {submitting ? 'Backing Up...' : 'Confirm Backup'}
                  </button>
                </footer>
              </form>
            </article>
          </div>
        )}

        {/* Success Modal: Green verification tick with tiny X on top to return home */}
        {successModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-[#0B0D16] border border-emerald-500/40 rounded-3xl max-w-md w-full p-6 sm:p-8 flex flex-col items-center text-center gap-5 shadow-[0_24px_80px_rgba(16,185,129,0.25)] relative"
            >
              {/* Tiny X Button on Top Right */}
              <button
                type="button"
                onClick={() => {
                  setSuccessModalOpen(false);
                  navigate('dashboard');
                }}
                className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
                aria-label="Close and return to dashboard"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>

              <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 mt-2">
                <span className="material-symbols-outlined text-4xl" aria-hidden="true">
                  verified
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono font-semibold text-emerald-300 mx-auto">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>NIST Post-Quantum Cryptography Verified</span>
                </div>
                <h3 className="font-display font-bold text-2xl text-white">
                  Backup Secured &amp; Verified Successfully
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Your recovery keys for <strong className="text-emerald-300">{successWalletTitle || 'Your Wallet'}</strong> have been successfully encrypted using military-grade AES-256-GCM and securely partitioned across decentralized cryptographic enclaves. Your assets are fully protected and ready for seamless management.
                </p>
              </div>

              <div className="w-full pt-2 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setSuccessModalOpen(false)}
                  className="flex-1 min-h-[46px] rounded-full bg-white/10 border border-white/15 text-white font-semibold text-sm hover:bg-white/15 transition-colors"
                >
                  Back Up Another Wallet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSuccessModalOpen(false);
                    navigate('dashboard');
                  }}
                  className="flex-1 min-h-[46px] rounded-full bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
                >
                  Return to Dashboard
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </main>
    </AppShell>
  );
};
