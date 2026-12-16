import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CryptoAssetSymbol, useVault } from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';

export const FeatureModals: React.FC = () => {
  const {
    cryptoCatalog,
    activeFeatureModal,
    closeFeatureModal,
    user,
    walletAddress,
    liquidBalance,
    totalStakedUsd,
    inheritanceEnabled,
    inactivityMonths,
    fundWallet,
    navigate,
    openWalletDrawer,
    showToast,
  } = useVault();

  const [buyAsset, setBuyAsset] = useState<CryptoAssetSymbol>('BTC');
  const [buyUsd, setBuyUsd] = useState('250');
  const [buySubmitting, setBuySubmitting] = useState(false);

  const [medbedGoal, setMedbedGoal] = useState('5000');

  const referralCode = (user?.uid || 'WTLB').slice(0, 8).toUpperCase();
  const referralUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://webthreeledgerbackup.app'}/?ref=${referralCode}`;

  const selectedBuyAsset = cryptoCatalog.find((c) => c.symbol === buyAsset) ?? cryptoCatalog[0];
  const parsedBuyUsd = parseFloat(buyUsd) || 0;
  const estCoins = parsedBuyUsd > 0 && selectedBuyAsset.priceUsd > 0 ? parsedBuyUsd / selectedBuyAsset.priceUsd : 0;

  const handleBuySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedBuyUsd) || parsedBuyUsd <= 0) {
      showToast('Invalid amount', 'Enter an amount greater than $0.00.', 'amber');
      return;
    }
    setBuySubmitting(true);
    const res = await fundWallet(parsedBuyUsd, `Instant On-Ramp (${buyAsset})`, {
      channel: 'generated-address',
      sourceAddress: walletAddress,
      assetSymbol: buyAsset,
      networkLabel: selectedBuyAsset.networkLabel,
    });
    setBuySubmitting(false);
    if (res.ok) {
      closeFeatureModal();
    }
  };

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      showToast('Referral link copied', `Invite code ${referralCode} ready to share`, 'emerald');
    } catch {
      showToast('Copy unavailable', referralUrl, 'amber');
    }
  };

  return (
    <AnimatePresence>
      {activeFeatureModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-[#05050A]/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFeatureModal();
          }}
        >
          <motion.article
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden bg-[#0B0D16] border border-white/15 rounded-2xl max-w-lg w-full p-5 sm:p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto shadow-[0_24px_80px_-16px_rgba(34,211,238,0.22)]"
          >
            <div
              className="pointer-events-none absolute -top-24 -right-24 w-48 h-48 rounded-full bg-cyan-500/10 blur-3xl"
              aria-hidden="true"
            />

            {activeFeatureModal === 'buy-crypto' && (
              <>
                <header className="relative flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h2 className="font-headline text-title-lg text-white">Buy Crypto</h2>
                    <p className="font-body text-body-sm text-slate-400">
                      Purchase across {cryptoCatalog.length} live cryptocurrencies directly into your quantum-secured account
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeFeatureModal}
                    className="p-2 rounded-full text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                    aria-label="Close modal"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </header>

                <form onSubmit={(e) => void handleBuySubmit(e)} className="relative flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="buy-crypto-asset" className="font-label text-label-md text-slate-200">
                      Select Cryptocurrency
                    </label>
                    <select
                      id="buy-crypto-asset"
                      value={buyAsset}
                      onChange={(e) => setBuyAsset(e.target.value as CryptoAssetSymbol)}
                      className="min-h-[46px] rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 font-label text-label-md text-white focus:border-cyan-400/60 focus:outline-none"
                    >
                      {cryptoCatalog.map((c) => (
                        <option key={c.symbol} value={c.symbol}>
                          {c.symbol} — {c.name} ({formatCoinUsdPrice(c.priceUsd)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="buy-crypto-usd" className="font-label text-label-md text-slate-200">
                      Purchase Amount (USD)
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 font-mono text-mono-md text-slate-400">$</span>
                      <input
                        id="buy-crypto-usd"
                        type="number"
                        min="1"
                        step="any"
                        value={buyUsd}
                        onChange={(e) => setBuyUsd(e.target.value)}
                        className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#06070D] pl-8 pr-3.5 py-2 font-mono text-mono-md text-white tabular-nums focus:border-cyan-400/60 focus:outline-none"
                      />
                    </div>
                    <span className="font-mono text-mono-sm text-emerald-400 tabular-nums pt-0.5">
                      You receive ≈ {formatCoinAmount(estCoins, buyAsset)} {buyAsset}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {['100', '250', '500', '1000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBuyUsd(preset)}
                        className={`min-h-[40px] rounded-full border font-mono text-mono-sm transition-colors ${
                          buyUsd === preset
                            ? 'bg-white text-[#05050A] border-white font-semibold'
                            : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        ${preset}
                      </button>
                    ))}
                  </div>

                  <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        closeFeatureModal();
                        openWalletDrawer('connect');
                      }}
                      className="font-label text-label-md text-cyan-300 hover:underline"
                    >
                      Use External Wallet instead
                    </button>
                    <button
                      type="submit"
                      disabled={buySubmitting}
                      className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 disabled:opacity-60 transition-colors"
                    >
                      {buySubmitting ? 'Processing...' : `Buy ${buyAsset}`}
                    </button>
                  </footer>
                </form>
              </>
            )}

            {activeFeatureModal === 'referrals' && (
              <>
                <header className="relative flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h2 className="font-headline text-title-lg text-white">Webthreeledgerbackup Referrals</h2>
                    <p className="font-body text-body-sm text-slate-400">
                      Invite trusted contacts to create a quantum-secured account and earn priority staking fee rebates
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeFeatureModal}
                    className="p-2 rounded-full text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                    aria-label="Close modal"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </header>

                <div className="relative bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-2">
                  <span className="font-label text-label-sm text-slate-400">Your Personal Invite Code</span>
                  <span className="font-mono text-mono-lg text-cyan-300">{referralCode}</span>
                  <span className="font-mono text-mono-sm text-slate-300 break-all">{referralUrl}</span>
                </div>

                <div className="relative grid grid-cols-2 gap-3">
                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5">
                    <span className="font-label text-label-sm text-slate-400 block">Tier Status</span>
                    <span className="font-title text-title-md text-emerald-400">Quantum Partner</span>
                  </div>
                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-3.5">
                    <span className="font-label text-label-sm text-slate-400 block">Reward Share</span>
                    <span className="font-mono text-mono-md text-white">15% Fee Rebate</span>
                  </div>
                </div>

                <footer className="relative flex justify-end gap-2.5 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={closeFeatureModal}
                    className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08] transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyReferral()}
                    className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 transition-colors"
                  >
                    Copy Invite Link
                  </button>
                </footer>
              </>
            )}

            {activeFeatureModal === 'medbed' && (
              <>
                <header className="relative flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h2 className="font-headline text-title-lg text-white">Medbed Healthcare Reserve</h2>
                    <p className="font-body text-body-sm text-slate-400">
                      Ring-fence a dedicated quantum-protected balance for medical longevity &amp; family healthcare access
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeFeatureModal}
                    className="p-2 rounded-full text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                    aria-label="Close modal"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </header>

                <div className="relative bg-[#06070D] border border-white/10 rounded-xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-slate-200">Target Healthcare Reserve</span>
                    <span className="font-mono text-mono-sm text-cyan-300">
                      Coverage: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <input
                    type="number"
                    min="100"
                    step="100"
                    value={medbedGoal}
                    onChange={(e) => setMedbedGoal(e.target.value)}
                    aria-label="Medbed reserve target USD"
                    className="min-h-[46px] rounded-xl border border-white/15 bg-[#0B0D16] px-3.5 py-2 font-mono text-mono-md text-white focus:border-cyan-400/60 focus:outline-none"
                  />
                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round(((liquidBalance + totalStakedUsd) / Math.max(1, parseFloat(medbedGoal) || 5000)) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="font-body text-body-sm text-slate-400">
                    Protected by post-quantum enclaves with instant USDC settlement when authorized.
                  </span>
                </div>

                <footer className="relative flex flex-wrap justify-end gap-2.5 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      closeFeatureModal();
                      openWalletDrawer('generated');
                    }}
                    className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 transition-colors"
                  >
                    Fund Healthcare Reserve
                  </button>
                </footer>
              </>
            )}

            {activeFeatureModal === 'retirement-401k' && (
              <>
                <header className="relative flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                  <div>
                    <h2 className="font-headline text-title-lg text-white">Quantum 401(k) Retirement Vault</h2>
                    <p className="font-body text-body-sm text-slate-400">
                      Long-term post-quantum retirement reserve backed by your Seed Phrase and Security PIN
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeFeatureModal}
                    className="p-2 rounded-full text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                    aria-label="Close modal"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </header>

                <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4">
                    <span className="font-label text-label-sm text-slate-400 block">401(k) Reserve Balance</span>
                    <span className="font-mono text-mono-lg text-white tabular-nums">
                      ${(liquidBalance + totalStakedUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="bg-[#06070D] border border-white/10 rounded-xl p-4">
                    <span className="font-label text-label-sm text-slate-400 block">Quantum Custody</span>
                    <span className="font-title text-title-md text-emerald-400">
                      {inheritanceEnabled ? `Armed (${inactivityMonths} mo)` : 'Active Protection'}
                    </span>
                  </div>
                </div>

                <footer className="relative flex flex-wrap justify-end gap-2.5 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      closeFeatureModal();
                      openWalletDrawer('generated');
                    }}
                    className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/[0.04] font-label text-label-md text-white hover:bg-white/[0.08] transition-colors"
                  >
                    Deposit to 401(k) Reserve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeFeatureModal();
                      navigate('profile');
                    }}
                    className="min-h-[44px] px-6 py-2 rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-white/90 transition-colors"
                  >
                    Manage Security in Profile
                  </button>
                </footer>
              </>
            )}
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
