import React, { useState } from 'react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

interface DefiWalletItem {
  id: string;
  name: string;
  iconSymbol: string;
}

const DEFI_WALLETS: readonly DefiWalletItem[] = [
  { id: 'trust', name: 'Trust Wallet', iconSymbol: 'shield' },
  { id: 'lobstr', name: 'Lobstr', iconSymbol: 'water_drop' },
  { id: 'walletconnect', name: 'Wallet connect', iconSymbol: 'bolt' },
  { id: 'atomic', name: 'Atomic', iconSymbol: 'radiobutton_unchecked' },
  { id: 'metamask', name: 'Metamask', iconSymbol: 'pets' },
  { id: 'rainbow', name: 'Rainbow', iconSymbol: 'palette' },
  { id: 'argent', name: 'Argent', iconSymbol: 'change_history' },
  { id: 'phantom', name: 'Phantom', iconSymbol: 'ghost' },
  { id: 'coinbase', name: 'Coinbase Wallet', iconSymbol: 'account_balance' },
];

type ImportTab = 'phrase' | 'keystore' | 'privateKey';

export const DefiWalletsBackupView: React.FC = () => {
  const { navigate, showToast, saveMySeedBackup, user } = useVault();
  const [showUninstalled, setShowUninstalled] = useState(true);
  const [selectedWallet, setSelectedWallet] = useState<DefiWalletItem | null>(null);

  // Modal form state matching user screenshots
  const [activeTab, setActiveTab] = useState<ImportTab>('phrase');
  const [walletName, setWalletName] = useState('');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [phraseInput, setPhraseInput] = useState('');
  const [keystoreInput, setKeystoreInput] = useState('');
  const [keystorePassword, setKeystorePassword] = useState('');
  const [privateKeyInput, setPrivateKeyInput] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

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
      showToast('Wallet successfully imported', `${selectedWallet.name} connected securely`, 'emerald');
      navigate('dashboard');
    } else {
      setErrorMsg(res.error || 'Failed to import wallet credentials.');
    }
  };

  return (
    <AppShell title="Backup & Import" activeNav="profile">
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl pb-28 max-w-4xl w-full mx-auto flex flex-col gap-6">
        {/* Top Header Card matching Webthreeledgerbackup Design System */}
        <section className="bg-surface border border-border rounded-md p-4 sm:p-gutter-lg flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-widest text-on-surface-muted">BACKUP</span>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="min-h-[40px] px-4 py-1.5 rounded-full border border-border bg-surface-subtle text-on-surface font-label text-sm hover:bg-canvas transition-colors"
            >
              Secure Wallet
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-2xl sm:text-3xl text-on-surface">
              Secure Asset Backup
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Safety and protection of assets, data, and transactions in the crypto space. Select your Web3 wallet provider below to securely import and back up your recovery keys.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="font-label text-label-lg text-on-surface">Choose wallet</span>
            <div className="flex items-center gap-3">
              <span className="font-body text-body-sm text-on-surface-muted">Show uninstalled</span>
              <button
                type="button"
                onClick={() => setShowUninstalled((prev) => !prev)}
                aria-pressed={showUninstalled}
                className={`w-12 h-6 rounded-full transition-colors relative p-1 ${
                  showUninstalled ? 'bg-emerald' : 'bg-surface-subtle border border-border'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-surface shadow transition-transform ${
                    showUninstalled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Wallet List */}
        <section className="flex flex-col gap-3">
          {DEFI_WALLETS.map((wallet) => (
            <button
              key={wallet.id}
              type="button"
              onClick={() => handleSelectWallet(wallet)}
              className="w-full bg-surface hover:bg-surface-subtle border border-border hover:border-vault-blue rounded-md p-4 sm:p-5 flex items-center justify-between transition-all group text-left"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-md bg-vault-blue-container text-vault-blue border border-border flex items-center justify-center font-bold text-lg">
                  <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                    {wallet.iconSymbol}
                  </span>
                </div>
                <span className="font-title text-title-lg text-on-surface group-hover:text-vault-blue transition-colors">
                  {wallet.name}
                </span>
              </div>
              <span className="material-symbols-outlined text-on-surface-muted group-hover:translate-x-1 transition-transform">
                chevron_right
              </span>
            </button>
          ))}
        </section>

        {/* Modal matching user reference screenshots: "Import your [Wallet Name]" with tabs for Phrase, Keystore JSON, Private Key */}
        {selectedWallet && (
          <div
            className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedWallet(null);
            }}
          >
            <article className="bg-surface border border-border rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto overscroll-contain p-6 sm:p-8 flex flex-col gap-6 text-on-surface shadow-2xl relative">
              {/* Modal Header */}
              <header className="flex items-center justify-between pb-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-vault-blue-container text-vault-blue border border-border flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl">{selectedWallet.iconSymbol}</span>
                  </div>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    Import your {selectedWallet.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedWallet(null)}
                  className="p-2 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface transition-colors"
                  aria-label="Close modal"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </header>

              {/* Tabs: Phrase | Keystore JSON | Private Key */}
              <div className="flex items-center gap-6 border-b border-border -mt-2">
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
                    className={`pb-3 font-label text-label-lg transition-colors relative ${
                      activeTab === tab.id
                        ? 'text-on-surface font-semibold'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-vault-blue" />
                    )}
                  </button>
                ))}
              </div>

              {/* Form Content */}
              <form onSubmit={(e) => void handleProceedImport(e)} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="modal-wallet-name" className="font-label text-label-md text-on-surface">
                    Name wallet
                  </label>
                  <input
                    id="modal-wallet-name"
                    type="text"
                    value={walletName}
                    onChange={(e) => setWalletName(e.target.value)}
                    placeholder="Name wallet"
                    className="min-h-[44px] rounded border border-border bg-[#F0F6FC] px-3.5 py-2 font-body text-body-sm text-on-surface focus:border-vault-blue focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="modal-email" className="font-label text-label-md text-on-surface">
                    Email
                  </label>
                  <input
                    id="modal-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Email"
                    className="min-h-[44px] rounded border border-border bg-[#F0F6FC] px-3.5 py-2 font-body text-body-sm text-on-surface focus:border-vault-blue focus:outline-none"
                  />
                </div>

                {activeTab === 'phrase' && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="modal-phrase" className="font-label text-label-md text-on-surface">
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
                      className="rounded border border-border bg-[#F0F6FC] p-3.5 font-mono text-mono-sm text-on-surface placeholder:text-on-surface-muted focus:border-vault-blue focus:outline-none"
                    />
                    <span className="font-body text-body-sm text-on-surface-muted pt-0.5">
                      Typically 12 (sometimes 24) words separated by single spaces
                    </span>
                  </div>
                )}

                {activeTab === 'keystore' && (
                  <>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      Upload or paste your keystore JSON contents here.
                    </p>
                    <div className="flex flex-col gap-1">
                      <textarea
                        rows={4}
                        value={keystoreInput}
                        onChange={(e) => {
                          setKeystoreInput(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="Keystore JSON"
                        className="rounded border border-border bg-[#F0F6FC] p-3.5 font-mono text-mono-sm text-on-surface placeholder:text-on-surface-muted focus:border-vault-blue focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <input
                        type="password"
                        value={keystorePassword}
                        onChange={(e) => setKeystorePassword(e.target.value)}
                        placeholder="Password used to encrypt it"
                        className="min-h-[44px] rounded border border-border bg-[#F0F6FC] px-3.5 py-2 font-body text-body-sm text-on-surface focus:border-vault-blue focus:outline-none"
                      />
                      <span className="font-body text-body-sm text-on-surface-muted pt-0.5">
                        Several lines of text beginning with &#123;&quot;...&quot;&#125; plus the password used to encrypt it.
                      </span>
                    </div>
                  </>
                )}

                {activeTab === 'privateKey' && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="modal-private-key" className="font-label text-label-md text-on-surface">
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
                      className="min-h-[44px] rounded border border-border bg-[#F0F6FC] px-3.5 py-2 font-mono text-mono-sm text-on-surface placeholder:text-on-surface-muted focus:border-vault-blue focus:outline-none"
                    />
                    <span className="font-body text-body-sm text-on-surface-muted pt-0.5">
                      Typically 12 (sometimes 24) words separated by a single space.
                    </span>
                  </div>
                )}

                {errorMsg && (
                  <p className="font-body text-body-sm text-alert-red bg-alert-red-container/20 border border-alert-red/30 rounded p-3">
                    {errorMsg}
                  </p>
                )}

                <footer className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setSelectedWallet(null)}
                    className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#D946EF] text-white font-label text-label-lg hover:opacity-90 transition-opacity"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#00778C] text-white font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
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
