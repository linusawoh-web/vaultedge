import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

export const QfsCardView: React.FC = () => {
  const {
    user,
    walletAddress,
    liquidBalance,
    totalStakedUsd,
    vaultFrozen,
    toggleVaultFreeze,
    openWalletDrawer,
    navigate,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [revealNumber, setRevealNumber] = useState(false);
  const [freezing, setFreezing] = useState(false);

  const hexDigits = walletAddress.replace(/^0x/, '').replace(/[^0-9a-fA-F]/g, '').padEnd(16, '4');
  const cardDigits = `${parseInt(hexDigits.slice(0, 4), 16).toString().slice(0, 4).padStart(4, '4')} ${parseInt(
    hexDigits.slice(4, 8),
    16
  )
    .toString()
    .slice(0, 4)
    .padStart(4, '8')} ${parseInt(hexDigits.slice(8, 12), 16)
    .toString()
    .slice(0, 4)
    .padStart(4, '2')} ${parseInt(hexDigits.slice(12, 16), 16).toString().slice(0, 4).padStart(4, '9')}`;

  const last4 = cardDigits.slice(-4);

  const handleToggleFreeze = async () => {
    setFreezing(true);
    await toggleVaultFreeze();
    setFreezing(false);
  };

  return (
    <AppShell title="QFS Quantum Card" activeNav="qfs-card">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-4xl w-full mx-auto flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Web3 Mesh Card Preview */}
          <motion.section
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={shouldReduceMotion ? undefined : { y: -4 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 relative overflow-hidden rounded-[28px] p-6 sm:p-8 flex flex-col justify-between gap-10 border border-white/20 shadow-[0_26px_70px_rgba(0,0,0,0.65)] animate-web3-gradient"
            style={{
              backgroundImage:
                'radial-gradient(circle at 10% 15%, rgba(56,189,248,0.4) 0%, transparent 45%), radial-gradient(circle at 90% 85%, rgba(244,63,94,0.4) 0%, transparent 50%), linear-gradient(125deg, #1E1B4B 0%, #581C87 52%, #0E7490 100%)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-cyan-200 tracking-wider">
                  WEBTHREELEDGERBACKUP · QFS
                </span>
                <h2 className="font-display font-bold text-xl text-white mt-0.5">Quantum Debit Card</h2>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                  vaultFrozen ? 'bg-rose-500 text-white' : 'bg-white text-[#05050A]'
                }`}
              >
                {vaultFrozen ? 'Frozen' : 'Active'}
              </span>
            </div>

            <div className="flex flex-col gap-1.5 py-2">
              <span className="text-xs text-white/75">Spendable Liquid Balance</span>
              <span className="font-display font-bold text-3xl sm:text-4xl text-white font-mono tabular-nums">
                ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="font-mono text-sm sm:text-base text-white/90 tracking-widest pt-2">
                {revealNumber ? cardDigits : `•••• •••• •••• ${last4}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
              <div>
                <span className="text-[11px] text-white/70 block">Cardholder</span>
                <span className="text-sm font-medium text-white">
                  {user?.displayName || 'Verified Account Holder'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <span className="text-[11px] text-white/70 block">Valid Thru</span>
                  <span className="font-mono text-xs text-white">12/29</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealNumber((prev) => !prev)}
                  className="min-h-[38px] px-4 py-1.5 rounded-full border border-white/25 bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors"
                >
                  {revealNumber ? 'Mask Digits' : 'Reveal Digits'}
                </button>
              </div>
            </div>
          </motion.section>

          {/* Controls & Funding Info (no virtual wallet address) */}
          <motion.section
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 bg-[#0B0D16]/90 border border-white/15 rounded-[24px] p-5 sm:p-6 flex flex-col gap-4"
          >
            <h3 className="font-display font-semibold text-lg text-white">Card Controls</h3>

            <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-zinc-400">Linked Settlement Source</span>
              <span className="text-sm font-semibold text-cyan-300">
                Post-Quantum Multi-Currency Account
              </span>
              <span className="text-xs text-zinc-400 leading-relaxed">
                Staked reserves (${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}) stay isolated and protected from card spending.
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => openWalletDrawer('generated')}
                className="min-h-[46px] w-full px-5 py-2.5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 inline-flex items-center justify-center gap-2 transition-all"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">south_west</span>
                <span>Top Up Card (Deposit)</span>
              </button>

              <button
                type="button"
                disabled={freezing}
                onClick={() => void handleToggleFreeze()}
                className={`min-h-[44px] w-full px-5 py-2 rounded-full border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  vaultFrozen
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-400/50'
                    : 'bg-rose-950/50 text-rose-200 border-rose-500/40 hover:bg-rose-950/80'
                }`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {vaultFrozen ? 'lock_open' : 'ac_unit'}
                </span>
                <span>{freezing ? 'Updating...' : vaultFrozen ? 'Unfreeze Card & Transfers' : 'Freeze Card & Transfers'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="min-h-[44px] w-full px-5 py-2 rounded-full bg-white/5 border border-white/15 text-xs sm:text-sm font-medium text-white hover:bg-white/10 transition-colors"
              >
                Back to Home
              </button>
            </div>
          </motion.section>
        </div>
      </main>
    </AppShell>
  );
};
