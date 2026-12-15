import React, { useEffect, useMemo, useState } from 'react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { formatShortAddress, isValidRecipientAddress, keccak256Hex } from '../utils/wallet';
import { getChainMeta, getWalletDeepLinks, SUPPORTED_CHAINS } from '../utils/web3Wallet';
import { QrScannerBox } from './QrScannerBox';

function buildDeterministicQrMatrix(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const drawFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const outer = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[top + r][left + c] = outer || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  const hash = keccak256Hex(seed || 'webthreeledgerbackup') + keccak256Hex(`qr:${seed}`);
  let bitIdx = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      const charCode = parseInt(hash[bitIdx % hash.length], 16);
      grid[r][c] = ((charCode >> (bitIdx % 4)) & 1) === 1;
      bitIdx++;
    }
  }
  return grid;
}

export const WalletDrawer: React.FC = () => {
  const {
    walletDrawerOpen,
    walletDrawerTab,
    setWalletDrawerTab,
    closeWalletDrawer,
    navigate,
    vaults,
    walletAddress,
    shortWalletAddress,
    companyTreasuryAddress,
    treasuryNetworkLabel,
    treasuryDeposits,
    liquidBalance,
    totalStakedUsd,
    accruedYield,
    shardFingerprints,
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
    loadDemoSandboxFunds,
    resetDemoState,
    showToast,
    livePrices,
  } = useVault();

  const [depositAmount, setDepositAmount] = useState<string>('2500');
  const [nativeAmount, setNativeAmount] = useState<string>('0.05');
  const [depositError, setDepositError] = useState<string>('');
  const [connectError, setConnectError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  // Send flow state: Step 1 = Select Crypto initially -> Step 2 = Address (Paste/QR) -> Step 3 = Coin Amount
  const [sendSymbol, setSendSymbol] = useState<AssetSymbol>('ETH');
  const [recipientAddress, setRecipientAddress] = useState<string>('');
  const [sendCoinAmount, setSendCoinAmount] = useState<string>('');
  const [sendError, setSendError] = useState<string>('');
  const [scannerOpen, setScannerOpen] = useState<boolean>(false);

  const qrMatrix = useMemo(() => buildDeterministicQrMatrix(walletAddress), [walletAddress]);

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

  const selectedSendVault = vaults.find((v) => v.symbol === sendSymbol) ?? vaults[0];
  const maxSendCoins =
    selectedSendVault && selectedSendVault.tokenPriceUsd > 0
      ? liquidBalance / selectedSendVault.tokenPriceUsd
      : 0;
  const parsedCoinAmount = parseFloat(sendCoinAmount);
  const sendUsdEquivalent =
    Number.isFinite(parsedCoinAmount) &&
    parsedCoinAmount > 0 &&
    selectedSendVault &&
    selectedSendVault.tokenPriceUsd > 0
      ? parsedCoinAmount * selectedSendVault.tokenPriceUsd
      : 0;

  const handleCopyAddress = async () => {
    if (!walletAddress) return;
    try {
      await navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      showToast('Deposit address copied', shortWalletAddress, 'blue');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy address', walletAddress, 'blue');
    }
  };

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

  const handleGeneratedDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(depositAmount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 1000000) {
      setDepositError('Enter an amount between $1.00 and $1,000,000.00.');
      return;
    }
    setDepositError('');
    setSubmitting(true);
    const res = await fundWallet(numeric, `Personal Address (${shortWalletAddress})`, {
      channel: 'generated-address',
      sourceAddress: walletAddress,
      assetSymbol: 'USDC',
      networkLabel: treasuryNetworkLabel,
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
    if (!isValidRecipientAddress(sendSymbol, cleanedAddr)) {
      setSendError(
        sendSymbol === 'SOL'
          ? 'Paste or scan a valid Solana address (or 0x EVM address).'
          : `Paste or scan a valid 42-character 0x ${sendSymbol} wallet address.`
      );
      return;
    }
    if (!Number.isFinite(parsedCoinAmount) || parsedCoinAmount <= 0) {
      setSendError(`Enter how much ${sendSymbol} you want to send.`);
      return;
    }
    if (sendUsdEquivalent > liquidBalance) {
      setSendError(
        `Amount exceeds your liquid balance (${maxSendCoins.toFixed(sendSymbol === 'USDC' ? 2 : 4)} ${sendSymbol} available).`
      );
      return;
    }

    setSendError('');
    setSubmitting(true);
    const res = await sendAsset(sendSymbol, parsedCoinAmount, cleanedAddr);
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
      className="fixed inset-0 z-50 bg-on-surface/50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWalletDrawer();
      }}
    >
      <div className="bg-surface border-l border-border w-full max-w-md h-full flex flex-col justify-between overflow-y-auto">
        <div className="flex flex-col">
          {/* Drawer Header */}
          <header className="px-4 sm:px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between gap-gutter-md sticky top-0 bg-surface z-10">
            <div className="flex flex-col min-w-0">
              <h2 id="wallet-drawer-title" className="font-title text-title-lg text-on-surface truncate">
                Vault Wallet: Receive &amp; Send
              </h2>
              <span className="font-body text-body-sm text-on-surface-muted truncate">
                Treasury routing → {formatShortAddress(companyTreasuryAddress)}
              </span>
            </div>
            <button
              type="button"
              onClick={closeWalletDrawer}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface shrink-0"
              aria-label="Close wallet drawer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </header>

          <div className="p-4 sm:p-gutter-lg flex flex-col gap-gutter-md sm:gap-gutter-lg">
            {/* Balance Split */}
            <div className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md">
              <div className="bg-canvas border border-border rounded-md p-3 sm:p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm sm:text-label-md text-on-surface-muted">
                  Ready to Stake / Send
                </span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">Liquid wallet</span>
              </div>
              <div className="bg-canvas border border-border rounded-md p-3 sm:p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-sm sm:text-label-md text-on-surface-muted">
                  Earning Yield
                </span>
                <span className="font-mono text-mono-md text-emerald-ink tabular-nums">
                  ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  +${accruedYield < 1 && accruedYield > 0 ? accruedYield.toFixed(4) : accruedYield.toFixed(2)} yield
                </span>
              </div>
            </div>

            {/* Channel Tabs */}
            <div role="tablist" className="grid grid-cols-3 p-1 bg-surface-subtle border border-border rounded gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={walletDrawerTab === 'generated'}
                onClick={() => setWalletDrawerTab('generated')}
                className={`min-h-[44px] px-2 py-2 rounded-sm font-label text-label-sm sm:text-label-md transition-colors ${
                  walletDrawerTab === 'generated'
                    ? 'bg-surface text-on-surface border border-border'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Deposit Address
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={walletDrawerTab === 'connect'}
                onClick={() => setWalletDrawerTab('connect')}
                className={`min-h-[44px] px-2 py-2 rounded-sm font-label text-label-sm sm:text-label-md transition-colors ${
                  walletDrawerTab === 'connect'
                    ? 'bg-surface text-on-surface border border-border'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Connect Wallet
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={walletDrawerTab === 'send'}
                onClick={() => setWalletDrawerTab('send')}
                className={`min-h-[44px] px-2 py-2 rounded-sm font-label text-label-sm sm:text-label-md transition-colors ${
                  walletDrawerTab === 'send'
                    ? 'bg-surface text-emerald-ink border border-border'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Send Crypto
              </button>
            </div>

            {walletDrawerTab === 'generated' ? (
              <div className="flex flex-col gap-gutter-md">
                {/* Personal Generated Address Card */}
                <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-on-surface-muted">
                      Your Personal Deposit Address
                    </span>
                    <span className="font-label text-label-sm text-emerald-ink">Auto-Sweep Active</span>
                  </div>
                  <div className="font-mono text-mono-sm text-on-surface break-all bg-surface border border-border rounded px-3 py-2 select-all">
                    {walletAddress || 'Generating...'}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1">
                    <span className="font-mono text-mono-sm text-vault-blue">{shardFingerprints.device}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyAddress()}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle transition-colors"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        {copied ? 'check' : 'content_copy'}
                      </span>
                      <span>{copied ? 'Copied' : 'Copy address'}</span>
                    </button>
                  </div>
                </div>

                {/* QR Matrix */}
                <div className="flex flex-col items-center gap-gutter-sm bg-canvas border border-border rounded-md p-gutter-md">
                  <div className="bg-surface p-2.5 rounded border border-border" aria-label="Wallet address QR matrix">
                    <svg width="126" height="126" viewBox="0 0 21 21" shapeRendering="crispEdges">
                      <rect width="21" height="21" fill="#FFFFFF" />
                      {qrMatrix.map((row, r) =>
                        row.map((on, c) =>
                          on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0F172A" /> : null
                        )
                      )}
                    </svg>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-muted text-center">
                    Transfers to this address sweep automatically to company treasury{' '}
                    <span className="font-mono">{formatShortAddress(companyTreasuryAddress)}</span> and credit your dashboard.
                  </p>
                </div>

                {/* Simulate / Record Generated Address Deposit */}
                <form onSubmit={handleGeneratedDepositSubmit} className="flex flex-col gap-gutter-sm">
                  <label htmlFor="wallet-deposit-amount" className="font-label text-label-md text-on-surface">
                    Credit Deposit to Your Balance (USD)
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 font-mono text-mono-md text-on-surface-muted" aria-hidden="true">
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
                      className="w-full min-h-[44px] rounded border border-border bg-surface text-on-surface font-mono text-mono-md pl-7 pr-3 py-2 tabular-nums focus:border-vault-blue focus:outline-none"
                    />
                  </div>
                  {depositError && <span className="font-body text-body-sm text-alert-red">{depositError}</span>}
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    {[1000, 5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDepositAmount(String(preset));
                          setDepositError('');
                        }}
                        className="min-h-[44px] py-1.5 px-2 rounded bg-surface-subtle border border-border font-mono text-mono-sm text-on-surface hover:bg-surface"
                      >
                        +${preset.toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                  >
                    {submitting ? 'Confirming deposit...' : 'Confirm Address Deposit'}
                  </button>
                </form>

                <div className="border-t border-border pt-gutter-md flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-muted">Sandbox Controls</span>
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => void loadDemoSandboxFunds()}
                      className="min-h-[44px] py-2 px-3 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90"
                    >
                      Load $25k Sandbox
                    </button>
                    <button
                      type="button"
                      onClick={() => void resetDemoState()}
                      className="min-h-[44px] py-2 px-3 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
                    >
                      Reset to $0.00
                    </button>
                  </div>
                </div>
              </div>
            ) : walletDrawerTab === 'connect' ? (
              <div className="flex flex-col gap-gutter-md">
                <div className="bg-vault-blue-container border border-border rounded-md p-gutter-md flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-vault-blue-container">
                    One-Click DeFi Wallet Deposit
                  </span>
                  <p className="font-body text-body-sm text-on-vault-blue-container">
                    Connect Trust Wallet, MetaMask, or Coinbase Wallet to transfer directly into your vault without copying any address.
                  </p>
                </div>

                {connectedWalletSession ? (
                  <div className="bg-canvas border border-emerald rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald" aria-hidden="true" />
                        <span className="font-title text-title-md text-on-surface">
                          {connectedWalletSession.walletLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void disconnectExternalWallet()}
                        className="min-h-[44px] px-2 font-label text-label-sm text-alert-red hover:underline"
                      >
                        Disconnect
                      </button>
                    </div>

                    <div className="font-mono text-mono-sm text-on-surface break-all bg-surface border border-border rounded px-2.5 py-1.5">
                      {connectedWalletSession.address}
                    </div>

                    <div className="flex items-center justify-between text-body-sm text-on-surface-muted">
                      <span>Wallet balance:</span>
                      <span className="font-mono text-on-surface">
                        {connectedWalletSession.nativeBalance.toFixed(4)} {connectedWalletSession.nativeSymbol}
                      </span>
                    </div>

                    {/* Network Switcher */}
                    <div className="flex flex-col gap-1 pt-1">
                      <label htmlFor="wallet-chain-select" className="font-label text-label-sm text-on-surface-muted">
                        Active EVM Network
                      </label>
                      <select
                        id="wallet-chain-select"
                        value={connectedWalletSession.chainIdHex}
                        onChange={(e) => void switchConnectedChain(e.target.value)}
                        className="w-full min-h-[44px] rounded border border-border bg-surface text-on-surface font-body text-body-sm px-2.5 py-2"
                      >
                        {Object.values(SUPPORTED_CHAINS).map((c) => (
                          <option key={c.chainIdHex} value={c.chainIdHex}>
                            {c.name} ({c.nativeSymbol})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* One-Click Deposit Form */}
                    <form onSubmit={handleConnectDepositSubmit} className="flex flex-col gap-gutter-sm pt-2 border-t border-border">
                      <div className="flex items-center justify-between">
                        <label htmlFor="connect-native-amount" className="font-label text-label-md text-on-surface">
                          Deposit Amount ({connectedWalletSession.nativeSymbol})
                        </label>
                        <span className="font-mono text-mono-sm text-emerald-ink">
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
                        className="w-full min-h-[44px] rounded border border-border bg-surface text-on-surface font-mono text-mono-md px-3 py-2 tabular-nums focus:border-vault-blue focus:outline-none"
                      />
                      {connectError && <span className="font-body text-body-sm text-alert-red">{connectError}</span>}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full min-h-[46px] py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                      >
                        {submitting
                          ? 'Awaiting wallet confirmation...'
                          : `Deposit ${parsedNative || 0} ${connectedWalletSession.nativeSymbol} to Platform`}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {connectedExternalWallet && (
                      <div className="bg-surface-subtle border border-border rounded px-3 py-2 font-body text-body-sm text-on-surface-muted">
                        Previously linked: {connectedWalletLabel || 'DeFi Wallet'} ({formatShortAddress(connectedExternalWallet)})
                      </div>
                    )}

                    {discoveredWallets.length > 0 ? (
                      <div className="flex flex-col gap-gutter-sm">
                        <span className="font-label text-label-md text-on-surface">Detected Browser Wallets</span>
                        {discoveredWallets.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => void connectExternalWallet(w)}
                            className="w-full min-h-[48px] px-4 py-3 rounded bg-canvas border border-border hover:border-vault-blue flex items-center justify-between gap-gutter-sm text-left"
                          >
                            <span className="font-title text-title-md text-on-surface">{w.name}</span>
                            <span className="font-label text-label-md text-vault-blue">Connect →</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                        <span className="font-title text-title-md text-on-surface">
                          Connect Trust Wallet or MetaMask
                        </span>
                        <p className="font-body text-body-sm text-on-surface-muted">
                          No browser wallet extension was detected in this tab. Open with your mobile wallet app or deposit via your personal address:
                        </p>
                        <button
                          type="button"
                          onClick={() => void connectExternalWallet()}
                          className="w-full min-h-[46px] py-2.5 px-4 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                        >
                          Scan for Browser Wallet
                        </button>
                        <div className="grid grid-cols-2 gap-gutter-sm pt-1">
                          <a
                            href={deepLinks.trustWallet}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[44px] py-2 px-3 rounded bg-surface border border-border flex items-center justify-center font-label text-label-md text-vault-blue hover:bg-surface-subtle"
                          >
                            Trust Wallet ↗
                          </a>
                          <a
                            href={deepLinks.metaMask}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[44px] py-2 px-3 rounded bg-surface border border-border flex items-center justify-center font-label text-label-md text-vault-blue hover:bg-surface-subtle"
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
              /* SEND CRYPTO TAB: 1. Select Crypto Initially -> 2. Paste/QR Recipient Address -> 3. Amount of Coin */
              <form onSubmit={handleSendSubmit} className="flex flex-col gap-gutter-md">
                <div className="bg-canvas border border-border rounded-md p-3 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-title-md text-vault-blue shrink-0" aria-hidden="true">
                    send
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-on-surface">
                      Send Funds to Any External Wallet
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      1. Pick the coin first · 2. Paste or scan recipient QR · 3. Enter coin amount to send.
                    </span>
                  </div>
                </div>

                {/* Step 1: Select Crypto Initially */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-on-surface">
                    1. Select Cryptocurrency First
                  </span>
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    {vaults.map((v) => {
                      const active = sendSymbol === v.symbol;
                      const availCoins = v.tokenPriceUsd > 0 ? liquidBalance / v.tokenPriceUsd : 0;
                      return (
                        <button
                          key={v.symbol}
                          type="button"
                          onClick={() => {
                            setSendSymbol(v.symbol);
                            setSendError('');
                          }}
                          className={`min-h-[60px] p-2.5 rounded-md border text-left flex flex-col justify-between transition-colors ${
                            active
                              ? 'bg-emerald-container border-emerald text-on-emerald-container'
                              : 'bg-canvas border-border text-on-surface hover:bg-surface-subtle'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-title text-title-md">{v.symbol}</span>
                            {active && (
                              <span className="material-symbols-outlined text-body-md text-emerald-ink" aria-hidden="true">
                                check_circle
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-mono-sm opacity-80 tabular-nums">
                            {v.tokenPriceUsd > 0 ? availCoins.toFixed(v.symbol === 'USDC' ? 2 : 3) : '--'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Paste or Scan QR Recipient Address */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="send-recipient-address" className="font-label text-label-md text-on-surface">
                      2. Recipient {sendSymbol} Address
                    </label>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      Paste or scan QR
                    </span>
                  </div>

                  <input
                    id="send-recipient-address"
                    type="text"
                    value={recipientAddress}
                    onChange={(e) => {
                      setRecipientAddress(e.target.value);
                      setSendError('');
                    }}
                    placeholder={
                      sendSymbol === 'SOL'
                        ? 'Paste Solana address or 0x wallet...'
                        : 'Paste 0x recipient address...'
                    }
                    className="w-full min-h-[44px] rounded border border-border bg-surface text-on-surface font-mono text-mono-sm px-3 py-2 focus:border-vault-blue focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => void handlePasteRecipient()}
                      className="min-h-[44px] px-3 py-2 rounded bg-surface-subtle border border-border font-label text-label-md text-on-surface hover:bg-surface inline-flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        content_paste
                      </span>
                      <span>Paste Address</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScannerOpen((prev) => !prev)}
                      className={`min-h-[44px] px-3 py-2 rounded border font-label text-label-md inline-flex items-center justify-center gap-1.5 ${
                        scannerOpen
                          ? 'bg-vault-blue text-on-vault-blue border-vault-blue'
                          : 'bg-vault-blue-container text-on-vault-blue-container border-border hover:opacity-90'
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

                {/* Step 3: Amount of Coin to Send */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="send-coin-amount" className="font-label text-label-md text-on-surface">
                      3. Amount of {sendSymbol} to Send
                    </label>
                    <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">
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
                      placeholder={`0.00 ${sendSymbol}`}
                      className="w-full min-h-[46px] rounded border border-border bg-surface text-on-surface font-mono text-mono-md pl-3 pr-16 py-2 tabular-nums focus:border-vault-blue focus:outline-none"
                    />
                    <span className="absolute right-3 font-label text-label-md text-on-surface-muted pointer-events-none">
                      {sendSymbol}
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
                            calc.toFixed(sendSymbol === 'USDC' ? 2 : 4).replace(/\.?0+$/, '') || '0'
                          );
                          setSendError('');
                        }}
                        className="min-h-[44px] py-1.5 px-2 rounded bg-surface-subtle border border-border font-mono text-mono-sm text-on-surface hover:bg-surface disabled:opacity-40"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <span className="font-body text-body-sm text-on-surface-muted">
                    Available to send:{' '}
                    <span className="font-mono text-on-surface">
                      {maxSendCoins.toFixed(sendSymbol === 'USDC' ? 2 : 4)} {sendSymbol}
                    </span>{' '}
                    (${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                  </span>
                </div>

                {liquidBalance <= 0 && (
                  <div className="bg-amber-container border border-border rounded-md p-3 flex flex-col gap-2">
                    <span className="font-label text-label-sm text-on-amber-container">
                      No available funds to send yet
                    </span>
                    <span className="font-body text-body-sm text-on-amber-container">
                      Deposit funds into your personal wallet first, then send them to any address anytime.
                    </span>
                    <button
                      type="button"
                      onClick={() => setWalletDrawerTab('generated')}
                      className="min-h-[44px] px-3 py-1.5 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle self-start"
                    >
                      Go to Deposit →
                    </button>
                  </div>
                )}

                {sendError && (
                  <span className="font-body text-body-sm text-alert-red bg-alert-red-container/20 border border-alert-red/30 rounded px-3 py-2">
                    {sendError}
                  </span>
                )}

                <button
                  type="submit"
                  disabled={submitting || liquidBalance <= 0}
                  className="w-full min-h-[48px] py-3 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    send
                  </span>
                  <span>
                    {submitting
                      ? 'Signing 2-of-3 MPC Transfer...'
                      : Number.isFinite(parsedCoinAmount) && parsedCoinAmount > 0
                        ? `Send ${parsedCoinAmount} ${sendSymbol}`
                        : `Send ${sendSymbol}`}
                  </span>
                </button>
              </form>
            )}

            {/* Recent Treasury-Routed Deposits */}
            {treasuryDeposits.length > 0 && walletDrawerTab !== 'send' && (
              <div className="border-t border-border pt-gutter-md flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-muted">
                  Recent Treasury Deposits ({treasuryDeposits.length})
                </span>
                <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                  {treasuryDeposits.slice(0, 5).map((dep) => (
                    <div
                      key={dep.id}
                      className="bg-canvas border border-border rounded px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-sm text-on-surface truncate">
                          {dep.channel === 'connected-wallet' ? 'Connected Wallet' : 'Personal Address'} · {dep.assetSymbol}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-muted truncate">
                          {dep.txHash.slice(0, 14)}... → {formatShortAddress(dep.treasuryAddress)}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-emerald-ink shrink-0">
                        +${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="px-4 sm:px-gutter-lg py-gutter-md border-t border-border bg-canvas flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-on-surface-muted truncate">
            Treasury: {formatShortAddress(companyTreasuryAddress)}
          </span>
          <button
            type="button"
            onClick={closeWalletDrawer}
            className="min-h-[44px] px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle shrink-0"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
};
