import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';
import { CoinLogo } from './CoinLogo';

export const StakeView: React.FC = () => {
  const {
    vaults,
    cryptoCatalog,
    assetAllocations,
    liquidBalance,
    stakeAsset,
    openWalletDrawer,
    navigate,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [selectedAsset, setSelectedAsset] = useState<AssetSymbol>('ETH');
  const [stakingPlan, setStakingPlan] = useState<'flexible' | '30day' | '90day'>('30day');
  const [stakeAmountUsd, setStakeAmountUsd] = useState('1000');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [stakedResultInfo, setStakedResultInfo] = useState<{ symbol: AssetSymbol; amount: number; apy: number }>({
    symbol: 'ETH',
    amount: 0,
    apy: 8.5,
  });

  const stakeableCoins = cryptoCatalog.filter(
    (c): c is typeof c & { stakeableSymbol: AssetSymbol } => Boolean(c.stakeableSymbol)
  );

  const availableUsd = assetAllocations[selectedAsset] ?? liquidBalance;
  const parsedUsd = parseFloat(stakeAmountUsd) || 0;

  const plans = [
    { id: 'flexible', name: 'Flexible Yield', apy: 5.6, lockup: '1-day unbonding', badge: 'Daily Payout' },
    { id: '30day', name: '30-Day Lock', apy: 8.5, lockup: '30 days locked', badge: '1.2x Boost' },
    { id: '90day', name: '90-Day Quorum', apy: 12.0, lockup: '90 days locked', badge: '1.5x Premium' },
  ];

  const activePlan = plans.find((p) => p.id === stakingPlan) ?? plans[1];

  const handleStakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (parsedUsd <= 0) {
      setErrorMsg('Enter a valid staking amount greater than $0.');
      return;
    }
    if (parsedUsd > liquidBalance) {
      setErrorMsg(`Insufficient liquid balance ($${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} available). Deposit funds first.`);
      return;
    }

    setSubmitting(true);
    const res = await stakeAsset(selectedAsset, parsedUsd);
    setSubmitting(false);

    if (res.ok) {
      setStakedResultInfo({
        symbol: selectedAsset,
        amount: parsedUsd,
        apy: activePlan.apy,
      });
      setSuccessModalOpen(true);
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <AppShell title="Quantum Staking" activeNav="stake">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-4xl w-full mx-auto flex flex-col gap-6">
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden bg-[#0B0D16]/90 backdrop-blur-xl border border-white/15 rounded-[24px] p-5 sm:p-8 flex flex-col gap-6 shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent"
            aria-hidden="true"
          />

          <header className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div>
              <h2 className="font-display font-bold text-xl text-white">Quantum Proof-of-Stake Vaults</h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
                Lock your assets in validator quorums and earn automated daily yield credited directly to your account
              </p>
            </div>
            <span className="font-mono text-xs sm:text-sm text-emerald-400 tabular-nums">
              Liquid Available: ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </header>

          {liquidBalance <= 0 ? (
            <div className="bg-[#06070D] border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-semibold text-base text-white">No liquid balance available to stake</span>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Deposit funds or connect your external wallet first to participate in validator staking.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openWalletDrawer('generated')}
                className="min-h-[44px] px-5 py-2 rounded-full bg-white text-[#05050A] text-xs sm:text-sm font-semibold hover:bg-zinc-100 transition-colors shrink-0"
              >
                Deposit Funds
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleStakeSubmit(e)} className="flex flex-col gap-6">
              {/* Asset Selector */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">Select Asset to Stake</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {stakeableCoins.map((asset) => {
                    const sym = asset.stakeableSymbol;
                    const isSelected = selectedAsset === sym;
                    const holding = assetAllocations[sym] ?? 0;
                    const pool = vaults.find((v) => v.symbol === sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => {
                          setSelectedAsset(sym);
                          setErrorMsg('');
                        }}
                        className={`p-3.5 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                          isSelected
                            ? 'bg-emerald-500/15 border-emerald-400/60 shadow-[0_0_20px_rgba(16,185,129,0.2)]'
                            : 'bg-[#06070D] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <CoinLogo symbol={sym} size="sm" />
                          <span className="font-mono text-xs text-emerald-400 font-semibold">{sym}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-sm text-white block truncate">{asset.name}</span>
                          <span className="font-mono text-xs text-zinc-400 tabular-nums block">
                            Wallet: ${holding.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          {pool && pool.usdBalance > 0 && (
                            <span className="font-mono text-[11px] text-emerald-400 tabular-nums block">
                              Staked: ${pool.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Staking Plans */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">Choose Staking Plan &amp; APY</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {plans.map((p) => {
                    const isSelected = stakingPlan === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setStakingPlan(p.id as 'flexible' | '30day' | '90day')}
                        className={`p-4 rounded-2xl border text-left flex flex-col justify-between gap-3 transition-all ${
                          isSelected
                            ? 'bg-cyan-500/15 border-cyan-400/60 shadow-[0_0_20px_rgba(56,189,248,0.2)]'
                            : 'bg-[#06070D] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-white">{p.name}</span>
                          <span className="text-[11px] font-medium text-cyan-300 whitespace-nowrap">
                            {p.badge}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between">
                          <span className="font-mono font-bold text-2xl text-emerald-400 tabular-nums">{p.apy}% APY</span>
                          <span className="text-xs text-zinc-400">{p.lockup}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Amount Input */}
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Staking Amount ({selectedAsset})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setStakeAmountUsd(String(availableUsd > 0 ? availableUsd : liquidBalance));
                      setErrorMsg('');
                    }}
                    className="font-mono text-xs text-cyan-300 hover:underline"
                  >
                    Max Available: ${(availableUsd > 0 ? availableUsd : liquidBalance).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </button>
                </div>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 font-mono text-sm text-zinc-400">$</span>
                  <input
                    aria-label="Staking USD amount"
                    type="number"
                    min="1"
                    step="any"
                    value={stakeAmountUsd}
                    onChange={(e) => {
                      setStakeAmountUsd(e.target.value);
                      setErrorMsg('');
                    }}
                    className="w-full min-h-[48px] rounded-xl border border-white/15 bg-[#0B0D16] pl-8 pr-3.5 py-2 font-mono text-base text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                    placeholder="0.00"
                  />
                </div>
                <div className="flex items-center justify-between font-mono text-xs text-zinc-400 pt-1">
                  <span>
                    Estimated Daily Yield:{' +'}
                    <strong className="text-emerald-400">
                      ${((parsedUsd * (activePlan.apy / 100)) / 365).toFixed(4)} / day
                    </strong>
                  </span>
                  <span>
                    Estimated Annual:{' +'}
                    <strong className="text-emerald-400">
                      ${((parsedUsd * (activePlan.apy / 100))).toFixed(2)} / yr
                    </strong>
                  </span>
                </div>
              </div>

              {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[44px] px-5 py-2 rounded-full border border-white/15 bg-white/5 text-xs sm:text-sm font-medium text-white hover:bg-white/10"
                >
                  Back to Home
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] px-8 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-[#05050A] text-sm font-bold hover:opacity-90 disabled:opacity-60 transition-all shadow-lg"
                >
                  {submitting ? 'Locking Stake...' : `Stake $${parsedUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} in ${selectedAsset}`}
                </button>
              </div>
            </form>
          )}
        </motion.section>

        {/* Success Modal */}
        {successModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staking-success-title"
          >
            <motion.div
              initial={shouldReduceMotion ? false : { scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-[#0B0D16] border border-emerald-400/40 rounded-3xl max-w-md w-full p-6 sm:p-8 flex flex-col items-center text-center gap-5 shadow-[0_0_60px_rgba(16,185,129,0.3)] relative"
            >
              <button
                type="button"
                onClick={() => {
                  setSuccessModalOpen(false);
                  navigate('dashboard');
                }}
                aria-label="Close success popup"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 text-zinc-300 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-body-md">close</span>
              </button>

              <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-400">
                <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                  check_circle
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <h3 id="staking-success-title" className="font-display font-bold text-2xl text-white">
                  Successfully Staked!
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  Your <strong className="text-emerald-400">${stakedResultInfo.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong> in <strong className="text-white">{stakedResultInfo.symbol}</strong> has been securely locked in quantum validator staking at <strong className="text-emerald-400">{stakedResultInfo.apy}% APY</strong>. Automated daily yield compounding is now active and credited directly to your account balance.
                </p>
              </div>

              <div className="w-full bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-1.5 text-left font-mono text-xs">
                <div className="flex justify-between text-zinc-400">
                  <span>Network Quorum:</span>
                  <span className="text-emerald-400">2-of-3 MPC Verified</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Daily Payout:</span>
                  <span className="text-white">+${(((stakedResultInfo.amount * stakedResultInfo.apy) / 100) / 365).toFixed(4)} / day</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>Status:</span>
                  <span className="text-emerald-400">Earning Yield</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSuccessModalOpen(false);
                  navigate('dashboard');
                }}
                className="w-full min-h-[48px] rounded-full bg-white text-[#05050A] font-semibold text-sm hover:bg-zinc-100 transition-colors"
              >
                Go to Home Dashboard
              </button>
            </motion.div>
          </div>
        )}
      </main>
    </AppShell>
  );
};
