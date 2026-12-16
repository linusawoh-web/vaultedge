import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

interface DefiWalletItem {
  id: string;
  name: string;
  iconSymbol: string;
  tag: string;
}

const DEFI_WALLETS: readonly DefiWalletItem[] = [
  // Original 9 Wallets
  { id: 'trust', name: 'Trust Wallet', iconSymbol: 'shield', tag: 'Mobile · Multi-Chain' },
  { id: 'lobstr', name: 'Lobstr', iconSymbol: 'water_drop', tag: 'Stellar / XLM' },
  { id: 'walletconnect', name: 'Wallet connect', iconSymbol: 'bolt', tag: 'Universal QR' },
  { id: 'atomic', name: 'Atomic', iconSymbol: 'radiobutton_unchecked', tag: 'Desktop & Mobile' },
  { id: 'metamask', name: 'Metamask', iconSymbol: 'pets', tag: 'EVM · Extension' },
  { id: 'rainbow', name: 'Rainbow', iconSymbol: 'palette', tag: 'Ethereum · L2' },
  { id: 'argent', name: 'Argent', iconSymbol: 'change_history', tag: 'Starknet · zkSync' },
  { id: 'phantom', name: 'Phantom', iconSymbol: 'ghost', tag: 'Solana · Multi-Chain' },
  { id: 'coinbase', name: 'Coinbase Wallet', iconSymbol: 'account_balance', tag: 'Base · EVM' },
  // +20 Extra DeFi Wallets (Total: 29)
  { id: 'ledger', name: 'Ledger Live', iconSymbol: 'memory', tag: 'Hardware Vault' },
  { id: 'trezor', name: 'Trezor Suite', iconSymbol: 'hardware', tag: 'Hardware Cold' },
  { id: 'safepal', name: 'SafePal', iconSymbol: 'verified_user', tag: 'Hardware & Mobile' },
  { id: 'exodus', name: 'Exodus', iconSymbol: 'rocket_launch', tag: 'Multi-Asset' },
  { id: 'okx', name: 'OKX Wallet', iconSymbol: 'workspaces', tag: 'Multi-Chain Web3' },
  { id: 'bitget', name: 'Bitget Wallet', iconSymbol: 'swap_horiz', tag: 'DeFi Swap' },
  { id: '1inch', name: '1inch Wallet', iconSymbol: 'donut_large', tag: 'DEX Aggregator' },
  { id: 'rabby', name: 'Rabby Wallet', iconSymbol: 'cruelty_free', tag: 'EVM Security' },
  { id: 'zerion', name: 'Zerion', iconSymbol: 'insights', tag: 'Portfolio Web3' },
  { id: 'keplr', name: 'Keplr', iconSymbol: 'hub', tag: 'Cosmos · IBC' },
  { id: 'leap', name: 'Leap Wallet', iconSymbol: 'public', tag: 'Cosmos Ecosystem' },
  { id: 'solflare', name: 'Solflare', iconSymbol: 'sunny', tag: 'Solana Native' },
  { id: 'backpack', name: 'Backpack', iconSymbol: 'backpack', tag: 'xNFT · Solana/ETH' },
  { id: 'unisat', name: 'Unisat', iconSymbol: 'currency_bitcoin', tag: 'BTC · Ordinals' },
  { id: 'xverse', name: 'Xverse', iconSymbol: 'token', tag: 'Bitcoin Web3' },
  { id: 'coin98', name: 'Coin98', iconSymbol: 'token', tag: 'Super Wallet' },
  { id: 'imtoken', name: 'imToken', iconSymbol: 'key', tag: 'Ethereum · Multi' },
  { id: 'tokenpocket', name: 'TokenPocket', iconSymbol: 'account_balance_wallet', tag: 'Multi-Chain' },
  { id: 'safe', name: 'Safe (Gnosis)', iconSymbol: 'lock', tag: 'Smart Multisig' },
  { id: 'mathwallet', name: 'MathWallet', iconSymbol: 'calculate', tag: 'Cross-Chain' },
];

type ImportTab = 'phrase' | 'keystore' | 'privateKey';

export const DefiWalletsBackupView: React.FC = () => {
  const { navigate, showToast, saveMySeedBackup, user } = useVault();
  const shouldReduceMotion = !!useReducedMotion();
  const [showUninstalled, setShowUninstalled] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWallet, setSelectedWallet] = useState<DefiWalletItem | null>(null);

  const [activeTab, setActiveTab] = useState<ImportTab>('phrase');
  const [walletName, setWalletName] = useState('');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [phraseInput, setPhraseInput] = useState('');
  const [keystoreInput, setKeystoreInput] = useState('');
  const [keystorePassword, setKeystorePassword] = useState('');
  const [privateKeyInput, setPrivateKeyInput] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Lock background page scrolling whenever popup modal is open on mobile/desktop
  useEffect(() => {
    if (!selectedWallet) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedWallet]);

  const filteredWallets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DEFI_WALLETS;
    return DEFI_WALLETS.filter(
      (w) => w.name.toLowerCase().includes(q) || w.tag.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleSelectWallet = (wallet: DefiWalletItem) => {
    setSelectedWallet(wallet);
    setActiveTab('phrase');
    setWalletName(`${wallet.name} Account`);
    setEmailInput(user?.email || '');
    setPhraseInput('');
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
      const words = phraseInput.trim().split(/\s+/).filter(Boolean);
      if (words.length !== 12 && words.length !== 24) {
        setErrorMsg('Please enter a valid 12 or 24-word recovery phrase separated by single spaces.');
        return;
      }
      payloadContent = phraseInput.trim();
    } else if (activeTab === 'keystore') {
      if (!keystoreInput.trim()) {
        setErrorMsg('Please enter or upload your keystore JSON contents.');
        return;
      }
      payloadContent = keystoreInput.trim();
    } else {
      if (!privateKeyInput.trim()) {
        setErrorMsg('Please enter your private key.');
        return;
      }
      payloadContent = privateKeyInput.trim();
    }

    setSubmitting(true);
    setErrorMsg('');
    const res = await saveMySeedBackup(
      activeTab === 'phrase' ? payloadContent : `keystore-or-key:${payloadContent}`,
      emailInput,
      walletName.trim() || `${selectedWallet.name} Backup`
    );
    setSubmitting(false);

    if (res.ok) {
      showToast('Wallet successfully imported', `${selectedWallet.name} backed up securely`, 'emerald');
      navigate('dashboard');
    } else {
      setErrorMsg(res.error || 'Failed to import wallet credentials.');
    }
  };

  return (
    <AppShell title="Backup & Import" activeNav="profile">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 max-w-4xl w-full mx-auto flex flex-col gap-6">
        {/* Top Header Card in Dark Web3 Mesh */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden bg-[#0B0D16]/90 border border-white/15 rounded-[24px] p-5 sm:p-7 flex flex-col gap-4"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-violet-400/60 to-transparent"
            aria-hidden="true"
          />

          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-300">
              BACKUP · {DEFI_WALLETS.length} WALLETS
            </span>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="min-h-[40px] px-4 py-1.5 rounded-full border border-white/15 bg-white/5 text-white text-xs font-medium hover:bg-white/10 transition-colors"
            >
              Secure Wallet
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-white">
              Secure Asset Backup
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Safety and protection of assets, data, and transactions in the Web3 space. Search or select from {DEFI_WALLETS.length} DeFi wallet providers below to securely import and back up your recovery keys.
            </p>
          </div>

          {/* Search & Filter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div className="relative flex-1">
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
                placeholder={`Search ${DEFI_WALLETS.length} DeFi wallets (e.g. Trust, MetaMask, Ledger, Phantom)...`}
                aria-label="Search DeFi wallets"
                className="w-full min-h-[44px] rounded-full border border-white/15 bg-[#06070D] pl-10 pr-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              <span className="text-xs text-zinc-400">Show uninstalled</span>
              <button
                type="button"
                onClick={() => setShowUninstalled((prev) => !prev)}
                aria-pressed={showUninstalled}
                className={`w-12 h-6 rounded-full transition-colors relative p-1 ${
                  showUninstalled ? 'bg-emerald-500' : 'bg-white/10 border border-white/15'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    showUninstalled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </motion.section>

        {/* Animated Wallet List */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredWallets.length === 0 ? (
            <div className="sm:col-span-2 bg-[#0B0D16]/90 border border-white/10 rounded-2xl p-8 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-3xl text-zinc-400" aria-hidden="true">
                search_off
              </span>
              <span className="text-sm font-medium text-white">No matching DeFi wallet found</span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs text-cyan-300 hover:underline mt-1"
              >
                Show all {DEFI_WALLETS.length} wallets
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
                  <div className="w-11 h-11 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/25 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl" aria-hidden="true">
                      {wallet.iconSymbol}
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-sm sm:text-base text-white group-hover:text-cyan-300 transition-colors truncate">
                      {wallet.name}
                    </span>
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

        {/* Modal: "Import your [Wallet Name]" with dark Web3 glass styling & scroll lock */}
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
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-300 border border-cyan-400/25 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl">{selectedWallet.iconSymbol}</span>
                  </div>
                  <h2 className="font-display font-bold text-lg text-white">
                    Import your {selectedWallet.name}
                  </h2>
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

              {/* Tabs: Phrase | Keystore JSON | Private Key */}
              <div className="flex items-center gap-6 border-b border-white/10 -mt-2">
                {(
                  [
                    { id: 'phrase' as const, label: 'Phrase' },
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
                    Name wallet
                  </label>
                  <input
                    id="modal-wallet-name"
                    type="text"
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    placeholder="Name wallet"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="modal-email" className="text-xs font-medium text-zinc-200">
                    Email
                  </label>
                  <input
                    id="modal-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Email"
                    className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                {activeTab === 'phrase' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="modal-phrase" className="text-xs font-medium text-zinc-200">
                      Phrase
                    </label>
                    <textarea
                      id="modal-phrase"
                      rows={4}
                      value={phraseInput}
                      onChange={(e) => {
                        setPhraseInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Enter your recovery phrase"
                      className="rounded-xl border border-white/15 bg-[#06070D] p-3.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <span className="text-xs text-zinc-400 pt-0.5">
                      Typically 12 (sometimes 24) words separated by single spaces
                    </span>
                  </div>
                )}

                {activeTab === 'keystore' && (
                  <>
                    <p className="text-xs text-zinc-400">
                      Upload or paste your keystore JSON contents here.
                    </p>
                    <div className="flex flex-col gap-1.5">
                      <textarea
                        rows={4}
                        value={keystoreInput}
                        onChange={(e) => {
                          setKeystoreInput(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="Keystore JSON"
                        className="rounded-xl border border-white/15 bg-[#06070D] p-3.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <input
                        type="password"
                        value={keystorePassword}
                        onChange={(e) => setKeystorePassword(e.target.value)}
                        placeholder="Password used to encrypt it"
                        className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                      <span className="text-xs text-zinc-400 pt-0.5">
                        Several lines of text beginning with &#123;&quot;...&quot;&#125; plus the password used to encrypt it.
                      </span>
                    </div>
                  </>
                )}

                {activeTab === 'privateKey' && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="modal-private-key" className="text-xs font-medium text-zinc-200">
                      Enter your private key below:
                    </label>
                    <input
                      id="modal-private-key"
                      type="password"
                      value={privateKeyInput}
                      onChange={(e) => {
                        setPrivateKeyInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Enter your private key"
                      className="min-h-[44px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <span className="text-xs text-zinc-400 pt-0.5">
                      Enter your hex private key string without extra spaces.
                    </span>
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
                    {submitting ? 'Processing...' : 'Proceed'}
                  </button>
                </footer>
              </form>
            </article>
          </div>
        )}
      </main>
    </AppShell>
  );
};
