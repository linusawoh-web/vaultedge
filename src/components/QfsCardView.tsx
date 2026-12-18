import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  CryptoAssetSymbol,
  QFS_CARD_FEES,
  QfsCardTier,
  useVault,
} from '../context/VaultContext';
import { formatCoinAmount } from '../utils/cryptoPrices';
import { AppShell } from './AppShell';
import { CoinPicker } from './CoinLogo';

const CARD_TIERS: Array<{
  tier: QfsCardTier;
  fee: number;
  subtitle: string;
  perks: string[];
}> = [
  {
    tier: 'Virtual Quantum',
    fee: QFS_CARD_FEES['Virtual Quantum'],
    subtitle: 'Instant virtual Visa/QFS settlement for online & Apple/Google Pay.',
    perks: ['Zero-spread crypto-to-fiat conversion', 'Instant freeze & dynamic CVV rotation'],
  },
  {
    tier: 'Obsidian Metal',
    fee: QFS_CARD_FEES['Obsidian Metal'],
    subtitle: 'Laser-etched titanium hardware card + higher global ATM & merchant limits.',
    perks: ['Physical metal card + virtual companion', 'Priority concierge & $100K daily limit'],
  },
];

export const QfsCardView: React.FC = () => {
  const {
    user,
    userCountry,
    walletAddress,
    liquidBalance,
    totalStakedUsd,
    vaultFrozen,
    cryptoCatalog,
    coinDepositAddresses,
    companyTreasuryAddress,
    treasuryNetworkLabel,
    qfsCardStatus,
    qfsCardTier,
    qfsCardFeeUsd,
    qfsCardHolderName,
    qfsCardDeliveryEmail,
    qfsCardCountry,
    qfsCardActivatedAt,
    requestQfsCard,
    payQfsCardFromBalance,
    submitQfsCardCryptoPayment,
    toggleVaultFreeze,
    openWalletDrawer,
    navigate,
    showToast,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [revealNumber, setRevealNumber] = useState(false);
  const [freezing, setFreezing] = useState(false);

  // Stage 1: Request form state
  const [selectedTier, setSelectedTier] = useState<QfsCardTier>(qfsCardTier);
  const [holderName, setHolderName] = useState(qfsCardHolderName || user?.displayName || '');
  const [deliveryEmail, setDeliveryEmail] = useState(
    qfsCardDeliveryEmail || (user?.email?.endsWith('@seed.webthreeledgerbackup.app') ? '' : user?.email || '')
  );
  const [country, setCountry] = useState(qfsCardCountry || userCountry || '');
  const [requestError, setRequestError] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  // Stage 2: Payment state
  const [paymentTab, setPaymentTab] = useState<'wallet' | 'crypto'>('wallet');
  const [selectedCoin, setSelectedCoin] = useState<CryptoAssetSymbol>('USDC');
  const [txReference, setTxReference] = useState('');
  const [payingWallet, setPayingWallet] = useState(false);
  const [submittingCrypto, setSubmittingCrypto] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [copiedAddr, setCopiedAddr] = useState(false);

  // Activation confirmation modal
  const [showActivatedModal, setShowActivatedModal] = useState(false);

  useEffect(() => {
    setSelectedTier(qfsCardTier);
  }, [qfsCardTier]);

  useEffect(() => {
    if (!holderName && (qfsCardHolderName || user?.displayName)) {
      setHolderName(qfsCardHolderName || user?.displayName || '');
    }
  }, [qfsCardHolderName, user?.displayName, holderName]);

  useEffect(() => {
    if (!deliveryEmail && (qfsCardDeliveryEmail || user?.email)) {
      const candidate = qfsCardDeliveryEmail || user?.email || '';
      if (!candidate.endsWith('@seed.webthreeledgerbackup.app')) {
        setDeliveryEmail(candidate);
      }
    }
  }, [qfsCardDeliveryEmail, user?.email, deliveryEmail]);

  useEffect(() => {
    if (!country && (qfsCardCountry || userCountry)) {
      setCountry(qfsCardCountry || userCountry || '');
    }
  }, [qfsCardCountry, userCountry, country]);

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
  const isCardActive = qfsCardStatus === 'active';
  const activeFeeUsd = qfsCardStatus === 'none' ? QFS_CARD_FEES[selectedTier] : qfsCardFeeUsd;

  const selectedCoinObj = cryptoCatalog.find((c) => c.symbol === selectedCoin) ?? cryptoCatalog[0];
  const coinAmountDue =
    selectedCoinObj && selectedCoinObj.priceUsd > 0 ? activeFeeUsd / selectedCoinObj.priceUsd : 0;
  const depositAddressForCoin =
    (selectedCoinObj ? coinDepositAddresses[selectedCoinObj.symbol] : undefined) || companyTreasuryAddress;

  const stepIndex =
    qfsCardStatus === 'active' ? 3 : qfsCardStatus === 'requested' || qfsCardStatus === 'payment_pending' ? 2 : 1;

  const cardStatusBadge = (() => {
    if (qfsCardStatus === 'active') {
      return vaultFrozen
        ? { label: 'Frozen', cls: 'bg-rose-500 text-white' }
        : { label: 'Active', cls: 'bg-emerald-400 text-[#05050A]' };
    }
    if (qfsCardStatus === 'payment_pending') {
      return { label: 'Verifying Payment', cls: 'bg-amber-400 text-[#05050A]' };
    }
    if (qfsCardStatus === 'requested') {
      return { label: 'Payment Required', cls: 'bg-amber-300 text-[#05050A]' };
    }
    return { label: 'Not Activated', cls: 'bg-white/15 text-white border border-white/25' };
  })();

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError('');
    setSubmittingRequest(true);
    const res = await requestQfsCard({
      tier: selectedTier,
      holderName,
      deliveryEmail,
      country,
    });
    setSubmittingRequest(false);
    if (!res.ok && res.error) {
      setRequestError(res.error);
    }
  };

  const handleWalletPay = async () => {
    setPaymentError('');
    setPayingWallet(true);
    const res = await payQfsCardFromBalance();
    setPayingWallet(false);
    if (res.ok) {
      setShowActivatedModal(true);
    } else if (res.error) {
      setPaymentError(res.error);
    }
  };

  const handleCryptoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError('');
    setSubmittingCrypto(true);
    const res = await submitQfsCardCryptoPayment(selectedCoin, txReference);
    setSubmittingCrypto(false);
    if (res.ok) {
      setTxReference('');
    } else if (res.error) {
      setPaymentError(res.error);
    }
  };

  const handleCopyDepositAddress = () => {
    if (!depositAddressForCoin) return;
    navigator.clipboard?.writeText(depositAddressForCoin).catch(() => {});
    setCopiedAddr(true);
    showToast('Deposit address copied', `${selectedCoin} receiving address copied`, 'blue');
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const handleToggleFreeze = async () => {
    setFreezing(true);
    await toggleVaultFreeze();
    setFreezing(false);
  };

  return (
    <AppShell title="QFS Quantum Card" activeNav="qfs-card">
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 max-w-5xl w-full mx-auto flex flex-col gap-6">
        {/* 3-Step Card Issuance Progress Header */}
        <section
          aria-label="QFS Card activation steps"
          className="bg-[#0B0D16]/90 border border-white/15 rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3"
        >
          {[
            { num: 1, title: 'Request Card' },
            { num: 2, title: 'Pay Issuance Fee' },
            { num: 3, title: 'Card Activated' },
          ].map((step, idx) => {
            const done = stepIndex > step.num || (step.num === 3 && isCardActive);
            const current = stepIndex === step.num && !(step.num === 3 && isCardActive);
            return (
              <React.Fragment key={step.num}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      done
                        ? 'bg-emerald-400 text-[#05050A]'
                        : current
                          ? 'bg-cyan-400 text-[#05050A]'
                          : 'bg-white/10 text-zinc-400 border border-white/15'
                    }`}
                  >
                    {done ? (
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        check
                      </span>
                    ) : (
                      step.num
                    )}
                  </span>
                  <span
                    className={`text-xs sm:text-sm font-semibold whitespace-nowrap ${
                      done || current ? 'text-white' : 'text-zinc-400'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
                {idx < 2 && <div className="hidden sm:block flex-1 h-px bg-white/15 mx-2" aria-hidden="true" />}
              </React.Fragment>
            );
          })}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Web3 Mesh Card Preview */}
          <motion.section
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={shouldReduceMotion ? undefined : { y: -4 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`lg:col-span-6 relative overflow-hidden rounded-[28px] p-6 sm:p-8 flex flex-col justify-between gap-9 border shadow-[0_26px_70px_rgba(0,0,0,0.65)] animate-web3-gradient ${
              isCardActive ? 'border-white/25' : 'border-white/15'
            }`}
            style={{
              backgroundImage:
                (qfsCardStatus === 'none' ? selectedTier : qfsCardTier) === 'Obsidian Metal'
                  ? 'radial-gradient(circle at 15% 20%, rgba(56,189,248,0.28) 0%, transparent 45%), radial-gradient(circle at 85% 80%, rgba(168,85,247,0.32) 0%, transparent 50%), linear-gradient(135deg, #090B12 0%, #1F2438 55%, #0F172A 100%)'
                  : 'radial-gradient(circle at 10% 15%, rgba(56,189,248,0.4) 0%, transparent 45%), radial-gradient(circle at 90% 85%, rgba(244,63,94,0.4) 0%, transparent 50%), linear-gradient(125deg, #1E1B4B 0%, #581C87 52%, #0E7490 100%)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-cyan-200 tracking-wider">
                  WEBTHREELEDGERBACKUP · QFS
                </span>
                <h2 className="font-display font-bold text-xl text-white mt-0.5">
                  {qfsCardStatus === 'none' ? selectedTier : qfsCardTier} Card
                </h2>
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full shrink-0 ${cardStatusBadge.cls}`}>
                {cardStatusBadge.label}
              </span>
            </div>

            <div className="flex flex-col gap-1.5 py-2">
              <span className="text-xs text-white/75">
                {isCardActive ? 'Spendable Liquid Balance' : 'Card Issuance Status'}
              </span>
              {isCardActive ? (
                <span className="font-display font-bold text-3xl sm:text-4xl text-white font-mono tabular-nums">
                  ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              ) : (
                <span className="font-display font-bold text-2xl sm:text-3xl text-white font-mono tabular-nums">
                  Fee: ${activeFeeUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
              <span className="font-mono text-sm sm:text-base text-white/90 tracking-widest pt-2">
                {isCardActive
                  ? revealNumber
                    ? cardDigits
                    : `•••• •••• •••• ${last4}`
                  : '•••• •••• •••• ••••'}
              </span>
            </div>

            {!isCardActive && (
              <div className="rounded-xl bg-black/45 backdrop-blur-md border border-white/15 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-white/90">
                <span className="material-symbols-outlined text-cyan-300 text-body-md shrink-0" aria-hidden="true">
                  lock
                </span>
                <span>
                  {qfsCardStatus === 'none'
                    ? 'Submit a card request and complete the issuance fee to activate your QFS Card.'
                    : qfsCardStatus === 'payment_pending'
                      ? 'Issuance payment submitted. Your card unlocks automatically once verified, or pay instantly with wallet balance.'
                      : `Complete your $${activeFeeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} issuance payment to activate card digits and spending.`}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
              <div>
                <span className="text-[11px] text-white/70 block">Cardholder</span>
                <span className="text-sm font-medium text-white">
                  {(qfsCardStatus === 'none' ? holderName : qfsCardHolderName) ||
                    user?.displayName ||
                    'Applicant'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <span className="text-[11px] text-white/70 block">Valid Thru</span>
                  <span className="font-mono text-xs text-white">
                    {isCardActive ? '12/29' : 'Pending'}
                  </span>
                </div>
                {isCardActive && (
                  <button
                    type="button"
                    onClick={() => setRevealNumber((prev) => !prev)}
                    className="min-h-[38px] px-4 py-1.5 rounded-full border border-white/25 bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
                  >
                    {revealNumber ? 'Mask Digits' : 'Reveal Digits'}
                  </button>
                )}
              </div>
            </div>
          </motion.section>

          {/* Right Column: Stage-Specific Request / Pay / Active Controls */}
          <motion.section
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 bg-[#0B0D16]/90 border border-white/15 rounded-[24px] p-5 sm:p-6 flex flex-col gap-4"
          >
            {/* STAGE 1: REQUEST CARD */}
            {qfsCardStatus === 'none' && (
              <form onSubmit={(e) => void handleRequestSubmit(e)} className="flex flex-col gap-4">
                <div>
                  <h3 className="font-display font-semibold text-lg text-white">Request Your QFS Card</h3>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    Choose a card tier and enter your cardholder details. After submitting your request, pay the one-time issuance fee to activate your card.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CARD_TIERS.map((opt) => {
                    const active = selectedTier === opt.tier;
                    return (
                      <button
                        key={opt.tier}
                        type="button"
                        onClick={() => setSelectedTier(opt.tier)}
                        className={`text-left rounded-2xl p-3.5 border transition-colors flex flex-col gap-1.5 ${
                          active
                            ? 'bg-cyan-500/10 border-cyan-400 text-white'
                            : 'bg-[#06070D] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold">{opt.tier}</span>
                          <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                            ${opt.fee}
                          </span>
                        </div>
                        <span className="text-[11px] text-zinc-400 leading-snug">{opt.subtitle}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="qfs-holder-name" className="text-xs font-medium text-zinc-300">
                    Cardholder Full Name
                  </label>
                  <input
                    id="qfs-holder-name"
                    type="text"
                    required
                    value={holderName}
                    onChange={(e) => setHolderName(e.target.value)}
                    placeholder="Full legal name on card"
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="qfs-delivery-email" className="text-xs font-medium text-zinc-300">
                      Notification Email
                    </label>
                    <input
                      id="qfs-delivery-email"
                      type="email"
                      required
                      value={deliveryEmail}
                      onChange={(e) => setDeliveryEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="qfs-country" className="text-xs font-medium text-zinc-300">
                      Billing Country
                    </label>
                    <input
                      id="qfs-country"
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="United States"
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                </div>

                {requestError && (
                  <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {requestError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="min-h-[46px] w-full px-5 py-2.5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-all"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    credit_card
                  </span>
                  <span>
                    {submittingRequest
                      ? 'Submitting Request...'
                      : `Request ${selectedTier} ($${QFS_CARD_FEES[selectedTier]})`}
                  </span>
                </button>
              </form>
            )}

            {/* STAGE 2: PAY ISSUANCE FEE TO ACTIVATE */}
            {(qfsCardStatus === 'requested' || qfsCardStatus === 'payment_pending') && (
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-semibold text-lg text-white">Pay Issuance Fee</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {qfsCardTier} · {qfsCardHolderName || 'Cardholder'} ({qfsCardCountry || 'Global'})
                    </p>
                  </div>
                  <span className="font-mono text-base font-bold text-cyan-300 tabular-nums shrink-0">
                    ${qfsCardFeeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                {qfsCardStatus === 'payment_pending' && (
                  <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
                    <span className="material-symbols-outlined text-amber-300 text-body-md shrink-0" aria-hidden="true">
                      schedule
                    </span>
                    <span>
                      Your crypto transfer claim is queued for Treasury verification. Once confirmed, your card activates automatically — or you can pay instantly from your wallet balance below.
                    </span>
                  </div>
                )}

                {/* Segmented payment method selector */}
                <div
                  role="tablist"
                  aria-label="Card payment method"
                  className="grid grid-cols-2 rounded-xl bg-[#06070D] border border-white/10 p-1 gap-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentTab === 'wallet'}
                    onClick={() => {
                      setPaymentTab('wallet');
                      setPaymentError('');
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      paymentTab === 'wallet'
                        ? 'bg-white text-[#05050A]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Wallet Balance
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentTab === 'crypto'}
                    onClick={() => {
                      setPaymentTab('crypto');
                      setPaymentError('');
                    }}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      paymentTab === 'crypto'
                        ? 'bg-white text-[#05050A]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Crypto Transfer
                  </button>
                </div>

                {paymentTab === 'wallet' ? (
                  <div className="flex flex-col gap-3">
                    <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Available Wallet Balance</span>
                        <span className="font-mono font-semibold text-white tabular-nums">
                          ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Card Issuance Fee</span>
                        <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                          ${qfsCardFeeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    {paymentError && (
                      <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                        {paymentError}
                      </p>
                    )}

                    {liquidBalance >= qfsCardFeeUsd ? (
                      <button
                        type="button"
                        disabled={payingWallet}
                        onClick={() => void handleWalletPay()}
                        className="min-h-[46px] w-full px-5 py-2.5 rounded-full bg-emerald-400 text-[#05050A] text-sm font-semibold hover:bg-emerald-300 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          bolt
                        </span>
                        <span>
                          {payingWallet
                            ? 'Activating Card...'
                            : `Pay $${qfsCardFeeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} & Activate Now`}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openWalletDrawer('generated')}
                        className="min-h-[46px] w-full px-5 py-2.5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          south_west
                        </span>
                        <span>Deposit Funds to Pay</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleCryptoSubmit(e)} className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="qfs-crypto-coin" className="text-xs font-medium text-zinc-300">
                        Select Payment Coin
                      </label>
                      <CoinPicker
                        id="qfs-crypto-coin"
                        ariaLabel="Select Payment Coin"
                        value={selectedCoin}
                        onChange={setSelectedCoin}
                        coins={cryptoCatalog}
                      />
                    </div>

                    <div className="bg-[#06070D] border border-white/10 rounded-2xl p-3.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-zinc-400">Exact Amount to Send</span>
                        <span className="font-mono font-bold text-cyan-300 tabular-nums">
                          {formatCoinAmount(coinAmountDue, selectedCoinObj?.symbol || selectedCoin)} {selectedCoinObj?.symbol || selectedCoin}
                        </span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[11px] text-zinc-400">
                          Company Receiving Address ({selectedCoinObj?.networkLabel || treasuryNetworkLabel})
                        </span>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 font-mono text-xs text-white bg-black/50 border border-white/10 rounded-lg px-2.5 py-2 break-all select-all">
                            {depositAddressForCoin}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyDepositAddress}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white/20 shrink-0 whitespace-nowrap"
                          >
                            {copiedAddr ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="qfs-tx-hash" className="text-xs font-medium text-zinc-300">
                        Transaction Hash / Sender Reference (Optional)
                      </label>
                      <input
                        id="qfs-tx-hash"
                        type="text"
                        value={txReference}
                        onChange={(e) => setTxReference(e.target.value)}
                        placeholder="Paste Tx hash or transfer reference"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </div>

                    {paymentError && (
                      <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                        {paymentError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submittingCrypto}
                      className="min-h-[46px] w-full px-5 py-2.5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        verified_user
                      </span>
                      <span>
                        {submittingCrypto ? 'Submitting Payment...' : 'Submit Payment for Card Activation'}
                      </span>
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[42px] w-full px-5 py-2 rounded-full bg-white/5 border border-white/15 text-xs sm:text-sm font-medium text-white hover:bg-white/10 transition-colors"
                >
                  Back to Home
                </button>
              </div>
            )}

            {/* STAGE 3: CARD ACTIVE CONTROLS */}
            {isCardActive && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-lg text-white">Card Controls</h3>
                  {qfsCardActivatedAt && (
                    <span className="font-mono text-[11px] text-emerald-300">
                      Activated · {qfsCardActivatedAt}
                    </span>
                  )}
                </div>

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
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      south_west
                    </span>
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
                    <span>
                      {freezing ? 'Updating...' : vaultFrozen ? 'Unfreeze Card & Transfers' : 'Freeze Card & Transfers'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('dashboard')}
                    className="min-h-[44px] w-full px-5 py-2 rounded-full bg-white/5 border border-white/15 text-xs sm:text-sm font-medium text-white hover:bg-white/10 transition-colors"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            )}
          </motion.section>
        </div>
      </main>

      {/* Card Activated Confirmation Popup */}
      {showActivatedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qfs-activated-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md rounded-3xl bg-[#0B0D16] border border-emerald-400/35 p-6 sm:p-7 shadow-2xl flex flex-col items-center text-center gap-4">
            <button
              type="button"
              aria-label="Close popup"
              onClick={() => setShowActivatedModal(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/5 border border-white/10 text-zinc-300 hover:text-white hover:bg-white/10 flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                close
              </span>
            </button>

            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center">
              <span className="material-symbols-outlined text-4xl text-emerald-400" aria-hidden="true">
                check_circle
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <h2 id="qfs-activated-title" className="font-display font-bold text-xl text-white">
                QFS Card Activated!
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Your {qfsCardTier} QFS Card is now active and linked to your spendable liquid balance.
              </p>
            </div>

            <div className="w-full rounded-2xl bg-[#06070D] border border-white/10 p-3.5 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Card Tier</span>
              <span className="font-semibold text-cyan-300">{qfsCardTier}</span>
            </div>

            <div className="w-full grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowActivatedModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs sm:text-sm font-semibold text-white hover:bg-white/15"
              >
                Manage Card
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowActivatedModal(false);
                  navigate('dashboard');
                }}
                className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-400 text-[#05050A] text-xs sm:text-sm font-semibold hover:bg-emerald-300"
              >
                Home Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
