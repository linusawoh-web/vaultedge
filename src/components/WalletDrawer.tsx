import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CryptoAssetSymbol, useVault } from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
import { formatShortAddress, isValidRecipientAddress } from '../utils/wallet';
import { getChainMeta, getWalletDeepLinks, SUPPORTED_CHAINS } from '../utils/web3Wallet';
import { CoinLogo, CoinPicker } from './CoinLogo';
import { QrScannerBox } from './QrScannerBox';

export const WalletDrawer: React.FC = () => {
  const {
    walletDrawerOpen,
    walletDrawerTab,
    setWalletDrawerTab,
    closeWalletDrawer,
    cryptoCatalog,
    companyTreasuryAddress,
    treasuryNetworkLabel,
    treasuryDeposits,
    withdrawalRequests,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    discoveredWallets,
    connectedWalletSession,
    connectedExternalWallet,
    connectedWalletLabel,
    refreshDiscoveredWallets,
    connectExternalWallet,
    disconnectExternalWallet,
    switchConnectedChain,
    depositFromConnectedWallet,
    fundWallet,
    sendAsset,
    showToast,
    livePrices,
    coinDepositAddresses,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [depositCoin, setDepositCoin] = useState<CryptoAssetSymbol>('USDC');
  const [depositAmount, setDepositAmount] = useState<string>('2500');
  const [nativeAmount, setNativeAmount] = useState<string>('0.05');
  const [depositError, setDepositError] = useState<string>('');
  const [connectError, setConnectError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const activeDepositAddress = coinDepositAddresses?.[depositCoin] || companyTreasuryAddress;

  // Send flow state: Step 1 = Select Crypto -> Step 2 = Address (Paste/QR) -> Step 3 = Coin Amount
  const [sendSymbol, setSendSymbol] = useState<CryptoAssetSymbol>('ETH');
  const [recipientAddress, setRecipientAddress] = useState<string>('');
  const [sendCoinAmount, setSendCoinAmount] = useState<string>('');
  const [sendError, setSendError] = useState<string>('');
  const [scannerOpen, setScannerOpen] = useState<boolean>(false);

  const deepLinks = useMemo(() => {
    const href = typeof window !== 'undefined' ? window.location.origin : 'https://webthreeledgerbackup.app';
    return getWalletDeepLinks(href);
  }, []);

  useEffect(() => {
    if (!walletDrawerOpen) {
      setScannerOpen(false);
      return;
    }
    void refreshDiscoveredWallets();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWalletDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [walletDrawerOpen, closeWalletDrawer, refreshDiscoveredWallets]);

  if (!walletDrawerOpen) return null;

  const selectedSendCoin = cryptoCatalog.find((c) => c.symbol === sendSymbol) ?? cryptoCatalog[1] ?? cryptoCatalog[0];
  const effectiveSendSymbol = selectedSendCoin.symbol;
  const selectedSendPrice = selectedSendCoin.priceUsd > 0 ? selectedSendCoin.priceUsd : livePrices?.[effectiveSendSymbol]?.usd ?? 0;
  const maxSendCoins = selectedSendPrice > 0 ? liquidBalance / selectedSendPrice : 0;
  const parsedCoinAmount = parseFloat(sendCoinAmount);
  const sendUsdEquivalent =
    Number.isFinite(parsedCoinAmount) && parsedCoinAmount > 0 && selectedSendPrice > 0
      ? parsedCoinAmount * selectedSendPrice
      : 0;

  const handlePasteRecipient = async () => {
    setSendError('');
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.trim();
      if (!cleaned) {
        setSendError('Your clipboard is empty. Copy a wallet address first or scan a QR code.');
        return;
      }
      setRecipientAddress(cleaned);
    } catch {
      setSendError('Clipboard permission blocked. Tap the address box and paste manually, or scan a QR code.');
    }
  };

  const handleDirectDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(depositAmount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 1000000) {
      setDepositError('Enter an amount between $1.00 and $1,000,000.00.');
      return;
    }
    setDepositError('');
    setSubmitting(true);
    const chosenMeta = cryptoCatalog.find((c) => c.symbol === depositCoin);
    const res = await fundWallet(numeric, `Quantum Treasury Deposit (${depositCoin})`, {
      channel: 'generated-address',
      sourceAddress: companyTreasuryAddress,
      assetSymbol: depositCoin,
      networkLabel: chosenMeta?.networkLabel || treasuryNetworkLabel,
    });
    setSubmitting(false);
    if (!res.ok && res.error) {
      setDepositError(res.error);
    }
  };

  const handleConnectDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(nativeAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setConnectError('Enter a token amount greater than 0.');
      return;
    }
    setConnectError('');
    setSubmitting(true);
    const res = await depositFromConnectedWallet(numeric);
    setSubmitting(false);
    if (!res.ok && res.error) {
      setConnectError(res.error);
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedAddr = recipientAddress.trim();
    if (!isValidRecipientAddress(effectiveSendSymbol, cleanedAddr)) {
      setSendError(`Paste or scan a valid ${effectiveSendSymbol} destination wallet address.`);
      return;
    }
    if (!Number.isFinite(parsedCoinAmount) || parsedCoinAmount <= 0) {
      setSendError(`Enter how much ${effectiveSendSymbol} you want to send.`);
      return;
    }
    if (sendUsdEquivalent > liquidBalance) {
      setSendError(
        `Amount exceeds your liquid balance (${formatCoinAmount(maxSendCoins, effectiveSendSymbol)} ${effectiveSendSymbol} available).`
      );
      return;
    }

    setSendError('');
    setSubmitting(true);
    const res = await sendAsset(effectiveSendSymbol, parsedCoinAmount, cleanedAddr);
    setSubmitting(false);
    if (res.ok) {
      setRecipientAddress('');
      setSendCoinAmount('');
      setScannerOpen(false);
    } else if (res.error) {
      setSendError(res.error);
    }
  };

  const chainMeta = connectedWalletSession
    ? getChainMeta(connectedWalletSession.chainIdHex)
    : null;
  const liveChainRate = chainMeta
    ? chainMeta.nativeSymbol === 'BNB'
      ? livePrices?.BNB?.usd ?? chainMeta.approxUsdRate
      : livePrices?.ETH?.usd ?? chainMeta.approxUsdRate
    : 0;
  const parsedNative = parseFloat(nativeAmount) || 0;
  const estimatedUsdCredit = chainMeta ? parsedNative * liveChainRate : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWalletDrawer();
      }}
    >
      <motion.div
        initial={shouldReduceMotion ? false : { x: 40, opacity: 0.7 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="bg-[#0B0D16] border-l border-white/15 w-full max-w-md h-full flex flex-col justify-between overflow-y-auto overscroll-contain text-white shadow-2xl"
      >
        <div className="flex flex-col">
          {/* Drawer Header */}
          <header className="px-4 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3 sticky top-0 bg-[#0B0D16]/95 backdrop-blur-xl z-10">
            <div className="flex flex-col min-w-0">
              <h2 id="wallet-drawer-title" className="font-display font-bold text-lg text-white truncate">
                Vault Wallet: Deposit &amp; Send
              </h2>
              <span className="text-xs text-zinc-400 truncate">
                {treasuryNetworkLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={closeWalletDrawer}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white shrink-0"
              aria-label="Close wallet drawer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </header>

          <div className="p-4 sm:p-6 flex flex-col gap-5">
            {/* Balance Split */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-3.5 flex flex-col gap-1">
                <span className="text-xs text-zinc-400">Available Liquid</span>
                <span className="font-mono text-base font-semibold text-white tabular-nums">
                  ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[11px] text-zinc-500">Ready to send / swap</span>
              </div>
              <div className="bg-[#06070D] border border-white/10 rounded-2xl p-3.5 flex flex-col gap-1">
                <span className="text-xs text-zinc-400">Reserved Yield</span>
                <span className="font-mono text-base font-semibold text-emerald-400 tabular-nums">
                  ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[11px] text-zinc-500">
                  +${accruedYield < 1 && accruedYield > 0 ? accruedYield.toFixed(4) : accruedYield.toFixed(2)} yield
                </span>
              </div>
            </div>

            {/* Channel Tabs */}
            <div role="tablist" className="grid grid-cols-3 p-1 bg-[#06070D] border border-white/10 rounded-xl gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={walletDrawerTab === 'generated'}
                onClick={() => setWalletDrawerTab('generated')}
                className={`min-h-[42px] px-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                  walletDrawerTab === 'generated'
                    ? 'bg-white text-[#05050A] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Deposit
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={walletDrawerTab === 'connect'}
                onClick={() => setWalletDrawerTab('connect')}
                className={`min-h-[42px] px-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                  walletDrawerTab === 'connect'
                    ? 'bg-white text-[#05050A] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Connect Wallet
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={walletDrawerTab === 'send'}
                onClick={() => setWalletDrawerTab('send')}
                className={`min-h-[42px] px-2 py-2 rounded-lg text-xs font-medium transition-colors ${
                  walletDrawerTab === 'send'
                    ? 'bg-white text-[#05050A] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Send Crypto
              </button>
            </div>

            {walletDrawerTab === 'generated' ? (
              <div className="flex flex-col gap-4">
                <div className="bg-gradient-to-br from-violet-950/60 via-[#0C1020] to-cyan-950/50 border border-white/15 rounded-2xl p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-cyan-300">Quantum Treasury Settlement</span>
                    <span className="text-[11px] font-medium text-amber-300">Admin Verified</span>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Submit a treasury deposit request or transfer from an external Web3 wallet. Funds are credited to your balance once verified by Admin SecOps.
                  </p>
                </div>

                {/* Direct Deposit Form */}
                <form onSubmit={handleDirectDepositSubmit} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="wallet-deposit-coin" className="text-xs font-medium text-zinc-200">
                      Target Asset
                    </label>
                    <CoinPicker
                      id="wallet-deposit-coin"
                      ariaLabel="Target Asset"
                      value={depositCoin}
                      onChange={setDepositCoin}
                      coins={cryptoCatalog}
                    />
                  </div>
                  <label htmlFor="wallet-deposit-amount" className="text-xs font-medium text-zinc-200">
                    Deposit Amount (USD)
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 font-mono text-sm text-zinc-400" aria-hidden="true">
                      $
                    </span>
                    <input
                      id="wallet-deposit-amount"
                      type="number"
                      min="1"
                      step="any"
                      value={depositAmount}
                      onChange={(e) => {
                        setDepositAmount(e.target.value);
                        setDepositError('');
                      }}
                      className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#06070D] text-white font-mono text-base pl-8 pr-3.5 py-2 tabular-nums focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  {depositError && <span className="text-xs text-rose-400">{depositError}</span>}
                  <div className="grid grid-cols-3 gap-2">
                    {[1000, 5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDepositAmount(String(preset));
                          setDepositError('');
                        }}
                        className="min-h-[42px] py-1.5 px-2 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-zinc-200 hover:bg-white/10 hover:border-cyan-400/50 transition-colors"
                      >
                        +${preset.toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>
                  <div className="bg-[#06070D] border border-cyan-400/30 rounded-2xl p-4 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-cyan-300">Company {depositCoin} Deposit Address</span>
                      <span className="font-mono text-[11px] text-zinc-400">{treasuryNetworkLabel}</span>
                    </div>
                    <div className="bg-[#0B0D16] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-2 font-mono text-xs text-white break-all">
                      <span className="truncate">{activeDepositAddress}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(activeDepositAddress);
                          showToast('Copied address', `${depositCoin} deposit address copied to clipboard`, 'emerald');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 text-xs font-semibold shrink-0"
                      >
                        Copy
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Send your deposit to the company wallet address above. Once transferred, click below to submit for verification.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] py-2.5 px-5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 transition-all"
                  >
                    {submitting ? 'Submitting for verification...' : 'I Have Made This Transfer (Submit Deposit for Verification)'}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setWalletDrawerTab('connect')}
                  className="w-full min-h-[44px] py-2 px-4 rounded-full border border-white/15 bg-white/5 text-xs font-medium text-cyan-300 hover:bg-white/10 transition-colors"
                >
                  Connect Trust Wallet or MetaMask Instead →
                </button>
              </div>
            ) : walletDrawerTab === 'connect' ? (
              <div className="flex flex-col gap-4">
                <div className="bg-cyan-950/40 border border-cyan-400/25 rounded-2xl p-4 flex flex-col gap-1">
                  <span className="text-xs font-semibold text-cyan-300">
                    One-Click DeFi Wallet Deposit
                  </span>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Connect Trust Wallet, MetaMask, or Coinbase Wallet to transfer directly into your account.
                  </p>
                </div>

                {connectedWalletSession ? (
                  <div className="bg-[#06070D] border border-emerald-400/40 rounded-2xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-white">
                        {connectedWalletSession.walletLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => void disconnectExternalWallet()}
                        className="min-h-[36px] px-2.5 text-xs font-medium text-rose-400 hover:underline"
                      >
                        Disconnect
                      </button>
                    </div>

                    <div className="font-mono text-xs text-zinc-200 break-all bg-[#0B0D16] border border-white/10 rounded-xl px-3 py-2">
                      {connectedWalletSession.address}
                    </div>

                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span>Wallet balance:</span>
                      <span className="font-mono text-white">
                        {connectedWalletSession.nativeBalance.toFixed(4)} {connectedWalletSession.nativeSymbol}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1 pt-1">
                      <label htmlFor="wallet-chain-select" className="text-xs text-zinc-400">
                        Active EVM Network
                      </label>
                      <select
                        id="wallet-chain-select"
                        value={connectedWalletSession.chainIdHex}
                        onChange={(e) => void switchConnectedChain(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] text-white text-xs px-3 py-2"
                      >
                        {Object.values(SUPPORTED_CHAINS).map((c) => (
                          <option key={c.chainIdHex} value={c.chainIdHex}>
                            {c.name} ({c.nativeSymbol})
                          </option>
                        ))}
                      </select>
                    </div>

                    <form onSubmit={handleConnectDepositSubmit} className="flex flex-col gap-3 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <label htmlFor="connect-native-amount" className="text-xs font-medium text-white">
                          Deposit Amount ({connectedWalletSession.nativeSymbol})
                        </label>
                        <span className="font-mono text-xs text-emerald-400">
                          ≈ ${estimatedUsdCredit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <input
                        id="connect-native-amount"
                        type="number"
                        step="any"
                        min="0.0001"
                        value={nativeAmount}
                        onChange={(e) => {
                          setNativeAmount(e.target.value);
                          setConnectError('');
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#0B0D16] text-white font-mono text-sm px-3 py-2 tabular-nums focus:border-cyan-400 focus:outline-none"
                      />
                      {connectError && <span className="text-xs text-rose-400">{connectError}</span>}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full min-h-[46px] py-2.5 px-5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60"
                      >
                        {submitting
                          ? 'Awaiting wallet confirmation...'
                          : `Submit ${parsedNative || 0} ${connectedWalletSession.nativeSymbol} Deposit Request`}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {connectedExternalWallet && (
                      <div className="bg-[#06070D] border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-400">
                        Previously linked: {connectedWalletLabel || 'DeFi Wallet'} ({formatShortAddress(connectedExternalWallet)})
                      </div>
                    )}

                    {discoveredWallets.length > 0 ? (
                      <div className="flex flex-col gap-2.5">
                        <span className="text-xs font-medium text-zinc-300">Detected Browser Wallets</span>
                        {discoveredWallets.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => void connectExternalWallet(w)}
                            className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#06070D] border border-white/15 hover:border-cyan-400/60 flex items-center justify-between gap-2 text-left transition-colors"
                          >
                            <span className="font-semibold text-sm text-white">{w.name}</span>
                            <span className="text-xs font-semibold text-cyan-300">Connect →</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-[#06070D] border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                        <span className="font-semibold text-sm text-white">
                          Connect Trust Wallet or MetaMask
                        </span>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          No browser wallet extension was detected in this tab. Scan for an injected provider or open in your mobile wallet app:
                        </p>
                        <button
                          type="button"
                          onClick={() => void connectExternalWallet()}
                          className="w-full min-h-[46px] py-2.5 px-4 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100"
                        >
                          Scan for Browser Wallet
                        </button>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <a
                            href={deepLinks.trustWallet}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[42px] py-2 px-3 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-xs font-medium text-cyan-300 hover:bg-white/10"
                          >
                            Trust Wallet ↗
                          </a>
                          <a
                            href={deepLinks.metaMask}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[42px] py-2 px-3 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-xs font-medium text-cyan-300 hover:bg-white/10"
                          >
                            MetaMask ↗
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* SEND CRYPTO TAB */
              <form onSubmit={handleSendSubmit} className="flex flex-col gap-4">
                <div className="bg-[#06070D] border border-white/10 rounded-2xl p-3.5 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-title-md text-cyan-300 shrink-0" aria-hidden="true">
                    send
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-semibold text-white">
                      Send Funds to Any External Wallet
                    </span>
                    <span className="text-xs text-zinc-400">
                      1. Pick the coin · 2. Paste or scan recipient QR · 3. Enter coin amount.
                    </span>
                  </div>
                </div>

                {/* Step 1: Select Crypto */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="send-coin-select" className="text-xs font-medium text-zinc-200">
                      1. Select Cryptocurrency ({cryptoCatalog.length} Coins)
                    </label>
                    <span className="font-mono text-xs text-cyan-300">
                      {formatCoinUsdPrice(selectedSendPrice)}
                    </span>
                  </div>
                  <CoinPicker
                    id="send-coin-select"
                    ariaLabel="Select cryptocurrency to send"
                    value={effectiveSendSymbol}
                    onChange={(sym) => {
                      setSendSymbol(sym);
                      setSendError('');
                    }}
                    coins={cryptoCatalog}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    {(['BTC', 'ETH', 'SOL', 'USDC', 'USDT', 'XRP'] as CryptoAssetSymbol[]).map((sym) => {
                      const active = effectiveSendSymbol === sym;
                      const coinMeta = cryptoCatalog.find((c) => c.symbol === sym);
                      const availCoins =
                        coinMeta && coinMeta.priceUsd > 0 ? liquidBalance / coinMeta.priceUsd : 0;
                      return (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => {
                            setSendSymbol(sym);
                            setSendError('');
                          }}
                          className={`min-h-[54px] p-2 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                            active
                              ? 'bg-emerald-950/60 border-emerald-400 text-white'
                              : 'bg-[#06070D] border-white/10 text-zinc-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <CoinLogo symbol={sym} size="xs" />
                              <span className="font-semibold text-xs">{sym}</span>
                            </span>
                            {active && (
                              <span className="material-symbols-outlined text-body-sm text-emerald-400 shrink-0" aria-hidden="true">
                                check_circle
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                            {coinMeta && coinMeta.priceUsd > 0 ? formatCoinAmount(availCoins, sym) : '--'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Paste or Scan QR Recipient Address */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="send-recipient-address" className="text-xs font-medium text-zinc-200">
                      2. Recipient {effectiveSendSymbol} Address
                    </label>
                    <span className="text-xs text-zinc-500">Paste or scan QR</span>
                  </div>

                  <input
                    id="send-recipient-address"
                    type="text"
                    value={recipientAddress}
                    onChange={(e) => {
                      setRecipientAddress(e.target.value);
                      setSendError('');
                    }}
                    placeholder={`Paste ${effectiveSendSymbol} destination wallet address...`}
                    className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#06070D] text-white font-mono text-xs px-3.5 py-2 placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePasteRecipient()}
                      className="min-h-[42px] px-3 py-2 rounded-full bg-white/5 border border-white/15 text-xs font-medium text-white hover:bg-white/10 inline-flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        content_paste
                      </span>
                      <span>Paste Address</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScannerOpen((prev) => !prev)}
                      className={`min-h-[42px] px-3 py-2 rounded-full border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
                        scannerOpen
                          ? 'bg-cyan-400 text-[#05050A] border-cyan-400 font-semibold'
                          : 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30 hover:bg-cyan-500/25'
                      }`}
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        qr_code_scanner
                      </span>
                      <span>{scannerOpen ? 'Hide Scanner' : 'Scan QR Code'}</span>
                    </button>
                  </div>

                  {scannerOpen && (
                    <QrScannerBox
                      onDetected={(scannedAddr) => {
                        setRecipientAddress(scannedAddr);
                        setScannerOpen(false);
                        setSendError('');
                        showToast('QR code scanned', formatShortAddress(scannedAddr), 'blue');
                      }}
                      onClose={() => setScannerOpen(false)}
                    />
                  )}
                </div>

                {/* Step 3: Amount of Coin */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="send-coin-amount" className="text-xs font-medium text-zinc-200">
                      3. Amount of {effectiveSendSymbol} to Send
                    </label>
                    <span className="font-mono text-xs text-emerald-400 tabular-nums">
                      ≈ ${sendUsdEquivalent.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="relative flex items-center">
                    <input
                      id="send-coin-amount"
                      type="number"
                      step="any"
                      min="0"
                      value={sendCoinAmount}
                      onChange={(e) => {
                        setSendCoinAmount(e.target.value);
                        setSendError('');
                      }}
                      placeholder={`0.00 ${effectiveSendSymbol}`}
                      className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#06070D] text-white font-mono text-sm pl-3.5 pr-16 py-2 tabular-nums focus:border-cyan-400 focus:outline-none"
                    />
                    <span className="absolute right-3.5 text-xs font-medium text-zinc-400 pointer-events-none">
                      {effectiveSendSymbol}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: '25%', pct: 0.25 },
                      { label: '50%', pct: 0.5 },
                      { label: '75%', pct: 0.75 },
                      { label: 'Max', pct: 1 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={maxSendCoins <= 0}
                        onClick={() => {
                          const calc = maxSendCoins * preset.pct;
                          setSendCoinAmount(
                            calc.toFixed(effectiveSendSymbol === 'USDC' || effectiveSendSymbol === 'USDT' ? 2 : 6).replace(/\.?0+$/, '') || '0'
                          );
                          setSendError('');
                        }}
                        className="min-h-[40px] py-1.5 px-2 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-zinc-200 hover:bg-white/10 disabled:opacity-40"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <span className="text-xs text-zinc-400">
                    Available to send:{' '}
                    <span className="font-mono text-white">
                      {formatCoinAmount(maxSendCoins, effectiveSendSymbol)} {effectiveSendSymbol}
                    </span>{' '}
                    (${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                  </span>
                </div>

                {liquidBalance <= 0 && (
                  <div className="bg-amber-950/50 border border-amber-500/30 rounded-2xl p-3.5 flex flex-col gap-2">
                    <span className="text-xs font-semibold text-amber-300">
                      No available funds to send yet
                    </span>
                    <span className="text-xs text-amber-100/80">
                      Deposit funds into your account first, then send them to any address anytime.
                    </span>
                    <button
                      type="button"
                      onClick={() => setWalletDrawerTab('generated')}
                      className="min-h-[38px] px-4 py-1.5 rounded-full bg-white text-[#05050A] text-xs font-semibold self-start"
                    >
                      Go to Deposit →
                    </button>
                  </div>
                )}

                <div className="bg-[#06070D] border border-cyan-400/20 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
                  <span className="material-symbols-outlined text-body-md text-cyan-300 shrink-0" aria-hidden="true">
                    verified_user
                  </span>
                  <span className="text-[11px] text-zinc-400 leading-relaxed">
                    Anti-Fraud Protection: Withdrawals enter SecOps review before release. If rejected, funds are returned immediately.
                  </span>
                </div>

                {sendError && (
                  <span className="text-xs text-rose-200 bg-rose-950/60 border border-rose-500/30 rounded-xl px-3 py-2">
                    {sendError}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={submitting || liquidBalance <= 0}
                  className="w-full min-h-[48px] py-3 px-5 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-all"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    send
                  </span>
                  <span>
                    {submitting
                      ? 'Submitting Anti-Fraud Screening...'
                      : Number.isFinite(parsedCoinAmount) && parsedCoinAmount > 0
                        ? `Request Withdrawal: ${parsedCoinAmount} ${effectiveSendSymbol}`
                        : `Request ${effectiveSendSymbol} Withdrawal`}
                  </span>
                </button>

                {withdrawalRequests.length > 0 && (
                  <div className="border-t border-white/10 pt-3 flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-zinc-400">
                      Recent Withdrawal Requests ({withdrawalRequests.length})
                    </span>
                    <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto">
                      {withdrawalRequests.slice(0, 4).map((wd) => (
                        <div
                          key={wd.id}
                          className="bg-[#06070D] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CoinLogo symbol={wd.assetSymbol} size="xs" />
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-white block truncate">
                                {formatCoinAmount(wd.coinAmount, wd.assetSymbol)} {wd.assetSymbol} → {formatShortAddress(wd.recipientAddress)}
                              </span>
                              <span className="font-mono text-[11px] text-zinc-400">
                                ${wd.usdAmount.toFixed(2)}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                              wd.status === 'Approved'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : wd.status === 'Rejected'
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'bg-amber-500/15 text-amber-300'
                            }`}
                          >
                            {wd.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* Recent Treasury-Routed Deposits */}
            {treasuryDeposits.length > 0 && walletDrawerTab !== 'send' && (
              <div className="border-t border-white/10 pt-4 flex flex-col gap-2">
                <span className="text-xs font-medium text-zinc-400">
                  Recent Deposits ({treasuryDeposits.length})
                </span>
                <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                  {treasuryDeposits.slice(0, 5).map((dep) => (
                    <div
                      key={dep.id}
                      className="bg-[#06070D] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CoinLogo symbol={dep.assetSymbol} size="xs" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-medium text-white truncate">
                            {dep.channel === 'connected-wallet' ? 'Connected Wallet' : 'Direct Deposit'} · {dep.assetSymbol}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400 truncate">
                            {dep.txHash.slice(0, 14)}...
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                        <span
                          className={`font-mono text-xs ${
                            dep.status === 'Confirmed'
                              ? 'text-emerald-400'
                              : dep.status === 'Rejected'
                                ? 'text-rose-400 line-through'
                                : 'text-amber-300'
                          }`}
                        >
                          +${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                            dep.status === 'Confirmed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : dep.status === 'Rejected'
                                ? 'bg-rose-500/15 text-rose-300'
                                : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {dep.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="px-4 sm:px-6 py-4 border-t border-white/10 bg-[#06070D] flex items-center justify-between gap-3">
          <span className="text-xs text-zinc-500 truncate">
            Post-Quantum Protected
          </span>
          <button
            type="button"
            onClick={closeWalletDrawer}
            className="min-h-[42px] px-5 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white/15 shrink-0"
          >
            Done
          </button>
        </footer>
      </motion.div>
    </div>
  );
};
