import React, { useEffect, useMemo, useState } from 'react';
import { useVault } from '../context/VaultContext';
import { formatShortAddress, keccak256Hex } from '../utils/wallet';
import { getChainMeta, getWalletDeepLinks, SUPPORTED_CHAINS } from '../utils/web3Wallet';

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

  const hash = keccak256Hex(seed || 'vaultguard') + keccak256Hex(`qr:${seed}`);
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
    closeWalletDrawer,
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
    loadDemoSandboxFunds,
    resetDemoState,
    showToast,
  } = useVault();

  const [tab, setTab] = useState<'generated' | 'connect'>('generated');
  const [depositAmount, setDepositAmount] = useState<string>('2500');
  const [nativeAmount, setNativeAmount] = useState<string>('0.05');
  const [depositError, setDepositError] = useState<string>('');
  const [connectError, setConnectError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const qrMatrix = useMemo(() => buildDeterministicQrMatrix(walletAddress), [walletAddress]);

  const deepLinks = useMemo(() => {
    const href = typeof window !== 'undefined' ? window.location.origin : 'https://vaultguard.app';
    return getWalletDeepLinks(href);
  }, []);

  useEffect(() => {
    if (!walletDrawerOpen) return;
    void refreshDiscoveredWallets();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWalletDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [walletDrawerOpen, closeWalletDrawer, refreshDiscoveredWallets]);

  if (!walletDrawerOpen) return null;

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

  const chainMeta = connectedWalletSession
    ? getChainMeta(connectedWalletSession.chainIdHex)
    : null;
  const parsedNative = parseFloat(nativeAmount) || 0;
  const estimatedUsdCredit = chainMeta ? parsedNative * chainMeta.approxUsdRate : 0;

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
          <header className="px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between gap-gutter-md sticky top-0 bg-surface z-10">
            <div className="flex flex-col">
              <h2 id="wallet-drawer-title" className="font-title text-title-lg text-on-surface">
                Vault Wallet &amp; Deposits
              </h2>
              <span className="font-body text-body-sm text-on-surface-muted">
                Dual-channel routing → Company Treasury {formatShortAddress(companyTreasuryAddress)}
              </span>
            </div>
            <button
              type="button"
              onClick={closeWalletDrawer}
              className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface"
              aria-label="Close wallet drawer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </header>

          <div className="p-gutter-lg flex flex-col gap-gutter-lg">
            {/* Balance Split */}
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-muted">Dashboard Balance</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  ${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">Liquid &amp; ready to stake</span>
              </div>
              <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface-muted">Staked Principal</span>
                <span className="font-mono text-mono-md text-emerald-ink tabular-nums">
                  ${totalStakedUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  +${accruedYield.toFixed(2)} yield
                </span>
              </div>
            </div>

            {/* Channel Tabs */}
            <div role="tablist" className="grid grid-cols-2 p-1 bg-surface-subtle border border-border rounded gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'generated'}
                onClick={() => setTab('generated')}
                className={`px-3 py-2 rounded-sm font-label text-label-md transition-colors ${
                  tab === 'generated'
                    ? 'bg-surface text-on-surface border border-border'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                My Deposit Address
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'connect'}
                onClick={() => setTab('connect')}
                className={`px-3 py-2 rounded-sm font-label text-label-md transition-colors ${
                  tab === 'connect'
                    ? 'bg-surface text-on-surface border border-border'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Connect DeFi Wallet
              </button>
            </div>

            {tab === 'generated' ? (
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
                  <div className="flex items-center justify-between gap-gutter-sm pt-1">
                    <span className="font-mono text-mono-sm text-vault-blue">{shardFingerprints.device}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyAddress()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle transition-colors"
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
                    <span className="font-mono">{formatShortAddress(companyTreasuryAddress)}</span> and reflect on your dashboard.
                  </p>
                </div>

                {/* Simulate / Record Generated Address Deposit */}
                <form onSubmit={handleGeneratedDepositSubmit} className="flex flex-col gap-gutter-sm">
                  <label htmlFor="wallet-deposit-amount" className="font-label text-label-md text-on-surface">
                    Simulate / Credit Transfer to Personal Address (USD)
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
                      className="w-full rounded border border-border bg-surface text-on-surface font-mono text-mono-md pl-7 pr-3 py-2 tabular-nums focus:border-vault-blue focus:outline-none"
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
                        className="py-1.5 px-2 rounded bg-surface-subtle border border-border font-mono text-mono-sm text-on-surface hover:bg-surface"
                      >
                        +${preset.toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                  >
                    {submitting ? 'Confirming sweep...' : 'Confirm Address Deposit'}
                  </button>
                </form>

                <div className="border-t border-border pt-gutter-md flex flex-col gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-muted">Sandbox Controls</span>
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => void loadDemoSandboxFunds()}
                      className="py-2 px-3 rounded bg-vault-blue-container text-on-vault-blue-container border border-border font-label text-label-md hover:opacity-90"
                    >
                      Load $25k Sandbox
                    </button>
                    <button
                      type="button"
                      onClick={() => void resetDemoState()}
                      className="py-2 px-3 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
                    >
                      Reset to $0.00
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                <div className="bg-vault-blue-container border border-border rounded-md p-gutter-md flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-vault-blue-container">
                    One-Click DeFi Wallet Deposit
                  </span>
                  <p className="font-body text-body-sm text-on-vault-blue-container">
                    Connect Trust Wallet, MetaMask, or Coinbase Wallet. Clicking deposit sends directly to the company treasury without copying any wallet address, and credits your dashboard immediately.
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
                        className="font-label text-label-sm text-alert-red hover:underline"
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
                        className="w-full rounded border border-border bg-surface text-on-surface font-body text-body-sm px-2.5 py-2"
                      >
                        {Object.values(SUPPORTED_CHAINS).map((c) => (
                          <option key={c.chainIdHex} value={c.chainIdHex}>
                            {c.name} ({c.nativeSymbol})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* One-Click Send Form */}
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
                        className="w-full rounded border border-border bg-surface text-on-surface font-mono text-mono-md px-3 py-2 tabular-nums focus:border-vault-blue focus:outline-none"
                      />
                      {connectError && <span className="font-body text-body-sm text-alert-red">{connectError}</span>}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                      >
                        {submitting
                          ? 'Awaiting wallet confirmation...'
                          : `Send ${parsedNative || 0} ${connectedWalletSession.nativeSymbol} to Platform`}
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
                            className="w-full px-4 py-3 rounded bg-canvas border border-border hover:border-vault-blue flex items-center justify-between gap-gutter-sm text-left"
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
                          No browser wallet extension was detected in this browser window. Install Trust Wallet / MetaMask extension or open directly on mobile:
                        </p>
                        <button
                          type="button"
                          onClick={() => void connectExternalWallet()}
                          className="w-full py-2.5 px-4 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                        >
                          Scan for Browser Wallet
                        </button>
                        <div className="grid grid-cols-2 gap-gutter-sm pt-1">
                          <a
                            href={deepLinks.trustWallet}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2 px-3 rounded bg-surface border border-border text-center font-label text-label-md text-vault-blue hover:bg-surface-subtle"
                          >
                            Trust Wallet App ↗
                          </a>
                          <a
                            href={deepLinks.metaMask}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2 px-3 rounded bg-surface border border-border text-center font-label text-label-md text-vault-blue hover:bg-surface-subtle"
                          >
                            MetaMask App ↗
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Recent Treasury-Routed Deposits */}
            {treasuryDeposits.length > 0 && (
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

        <footer className="px-gutter-lg py-gutter-md border-t border-border bg-canvas flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-on-surface-muted">
            Company treasury: {formatShortAddress(companyTreasuryAddress)}
          </span>
          <button
            type="button"
            onClick={closeWalletDrawer}
            className="px-3.5 py-1.5 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
};
