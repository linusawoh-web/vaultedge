import React, { useEffect, useState } from 'react';
import {
  AssetSymbol,
  CryptoAssetSymbol,
  useVault,
} from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
import { processCoinLogoFile } from '../utils/coinImage';
import { formatShortAddress } from '../utils/wallet';
import { CoinLogo, CoinPicker } from './CoinLogo';
import { VaultLogo } from './VaultLogo';

export const AdminSecOpsView: React.FC = () => {
  const {
    user,
    vaults,
    recoveryItems,
    protocolAuditLog,
    protocolPaused,
    companyTreasuryAddress,
    treasuryNetworkLabel,
    treasuryDeposits,
    seedRecoveries,
    adminUsers,
    withdrawalRequests,
    cryptoCatalog,
    customCoins,
    isAdmin,
    updatePoolApy,
    updateCompanyTreasury,
    adminFundUserVault,
    adminDeleteUserAccount,
    adminReviewWithdrawal,
    adminReviewDeposit,
    adminCreateCustomCoin,
    adminUpdateCustomCoinPrice,
    adminDeleteCustomCoin,
    freezeRecoveryItem,
    toggleProtocolPause,
    openProfileSection,
    navigate,
    showToast,
  } = useVault();

  const [activeSection, setActiveSection] = useState<string>('protocol-overview');
  const [seedSearch, setSeedSearch] = useState('');
  const [seedWordFilter, setSeedWordFilter] = useState<'all' | 12 | 24>('all');
  const [revealedSeedIds, setRevealedSeedIds] = useState<Record<string, boolean>>({});

  // Withdrawal approval queue state
  const [withdrawalFilter, setWithdrawalFilter] = useState<'Pending Review' | 'all'>('Pending Review');
  const [withdrawalSearch, setWithdrawalSearch] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // User management & funding state
  const [userSearch, setUserSearch] = useState('');
  const [fundTargetUid, setFundTargetUid] = useState<string>('');
  const [fundCoinSymbol, setFundCoinSymbol] = useState<CryptoAssetSymbol>('ETH');
  const [fundAmountUsd, setFundAmountUsd] = useState<string>('');
  const [fundNote, setFundNote] = useState<string>('');
  const [fundError, setFundError] = useState<string>('');
  const [fundingSubmitting, setFundingSubmitting] = useState<boolean>(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);

  // Pending deposit approval state
  const [depositFilter, setDepositFilter] = useState<'Pending Verification' | 'all'>('Pending Verification');
  const [depositNotes, setDepositNotes] = useState<Record<string, string>>({});
  const [depositReviewingId, setDepositReviewingId] = useState<string | null>(null);

  // Custom coins management state
  const [coinName, setCoinName] = useState('');
  const [coinSymbol, setCoinSymbol] = useState('');
  const [coinPrice, setCoinPrice] = useState('1.00');
  const [coinNetwork, setCoinNetwork] = useState('Ethereum · ERC-20');
  const [coinLogoUrl, setCoinLogoUrl] = useState('');
  const [coinLogoFileName, setCoinLogoFileName] = useState('');
  const [coinFormError, setCoinFormError] = useState('');
  const [coinSubmitting, setCoinSubmitting] = useState(false);
  const [editingPriceSymbol, setEditingPriceSymbol] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');
  const [coinBusySymbol, setCoinBusySymbol] = useState<string | null>(null);

  const [treasuryAddrInput, setTreasuryAddrInput] = useState(companyTreasuryAddress);
  const [treasuryNetInput, setTreasuryNetInput] = useState(treasuryNetworkLabel);
  const [treasuryError, setTreasuryError] = useState('');
  const [savingTreasury, setSavingTreasury] = useState(false);

  const [apyInputs, setApyInputs] = useState<Record<AssetSymbol, string>>({
    ETH: `${vaults.find((v) => v.symbol === 'ETH')?.apy.toFixed(1) ?? '7.8'}%`,
    SOL: `${vaults.find((v) => v.symbol === 'SOL')?.apy.toFixed(1) ?? '8.4'}%`,
    USDC: `${vaults.find((v) => v.symbol === 'USDC')?.apy.toFixed(1) ?? '5.6'}%`,
  });

  const [savedPool, setSavedPool] = useState<AssetSymbol | null>(null);

  useEffect(() => {
    if (!fundTargetUid && adminUsers.length > 0) {
      setFundTargetUid(adminUsers[0].uid);
    } else if (fundTargetUid && !adminUsers.some((u) => u.uid === fundTargetUid)) {
      setFundTargetUid(adminUsers[0]?.uid ?? '');
    }
  }, [adminUsers, fundTargetUid]);

  React.useEffect(() => {
    setTreasuryAddrInput(companyTreasuryAddress);
    setTreasuryNetInput(treasuryNetworkLabel);
  }, [companyTreasuryAddress, treasuryNetworkLabel]);

  React.useEffect(() => {
    setApyInputs({
      ETH: `${vaults.find((v) => v.symbol === 'ETH')?.apy.toFixed(1) ?? '7.8'}%`,
      SOL: `${vaults.find((v) => v.symbol === 'SOL')?.apy.toFixed(1) ?? '8.4'}%`,
      USDC: `${vaults.find((v) => v.symbol === 'USDC')?.apy.toFixed(1) ?? '5.6'}%`,
    });
  }, [vaults]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-canvas text-on-surface flex items-center justify-center p-gutter-lg">
        <article className="bg-surface border border-border rounded-md max-w-md w-full p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-sm text-vault-blue">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              lock
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              SecOps Access Restricted
            </h1>
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            The Security Operations console is restricted to verified Webthreeledgerbackup multisig operators. Your personal account and public audit reports remain accessible from your dashboard.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
            >
              View Activity &amp; Audits
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
            >
              Return to My Vault
            </button>
          </div>
        </article>
      </div>
    );
  }

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePoolUpdate = async (symbol: AssetSymbol) => {
    const raw = apyInputs[symbol].replace('%', '').trim();
    const numeric = parseFloat(raw);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      showToast('Invalid APY value', 'Enter any positive percentage greater than 0%', 'red');
      return;
    }
    const res = await updatePoolApy(symbol, numeric);
    if (res.ok) {
      setApyInputs((prev) => ({ ...prev, [symbol]: `${numeric.toFixed(1)}%` }));
      setSavedPool(symbol);
      setTimeout(() => setSavedPool(null), 1500);
    }
  };

  const handleTreasurySave = async (e: React.FormEvent) => {
    e.preventDefault();
    setTreasuryError('');
    setSavingTreasury(true);
    const res = await updateCompanyTreasury(treasuryAddrInput, treasuryNetInput);
    setSavingTreasury(false);
    if (!res.ok && res.error) {
      setTreasuryError(res.error);
    }
  };

  const totalTreasuryInflow = treasuryDeposits
    .filter((d) => d.status === 'Confirmed')
    .reduce((sum, d) => sum + d.usdAmount, 0);
  const pendingDepositsCount = treasuryDeposits.filter(
    (d) => d.status === 'Pending Verification'
  ).length;
  const filteredDeposits = treasuryDeposits.filter((d) =>
    depositFilter === 'Pending Verification' ? d.status === 'Pending Verification' : true
  );
  const highRiskCount = recoveryItems.filter((r) => r.riskTone === 'red' && !r.frozen).length;

  const filteredSeedRecoveries = seedRecoveries.filter((item) => {
    if (seedWordFilter !== 'all' && item.wordCount !== seedWordFilter) return false;
    const q = seedSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.accountLabel.toLowerCase().includes(q) ||
      item.contactEmail.toLowerCase().includes(q) ||
      item.walletAddress.toLowerCase().includes(q) ||
      item.ownerId.toLowerCase().includes(q)
    );
  });

  const pendingWithdrawalsCount = withdrawalRequests.filter(
    (w) => w.status === 'Pending Review'
  ).length;

  const filteredWithdrawals = withdrawalRequests.filter((w) => {
    if (withdrawalFilter === 'Pending Review' && w.status !== 'Pending Review') {
      return false;
    }
    const q = withdrawalSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      w.ownerEmail.toLowerCase().includes(q) ||
      w.ownerName.toLowerCase().includes(q) ||
      w.assetSymbol.toLowerCase().includes(q) ||
      w.recipientAddress.toLowerCase().includes(q) ||
      w.riskReason.toLowerCase().includes(q)
    );
  });

  const filteredUsers = adminUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.country.toLowerCase().includes(q) ||
      u.phoneNumber.toLowerCase().includes(q) ||
      u.walletAddress.toLowerCase().includes(q)
    );
  });

  const handleFundUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFundError('');
    if (!fundTargetUid) {
      setFundError('Please choose a registered user account to credit.');
      return;
    }
    const usdNum = parseFloat(fundAmountUsd);
    if (!Number.isFinite(usdNum) || usdNum <= 0) {
      setFundError('Enter a valid USD amount greater than $0.00.');
      return;
    }
    setFundingSubmitting(true);
    const res = await adminFundUserVault(
      fundTargetUid,
      usdNum,
      fundCoinSymbol,
      fundNote.trim() || undefined
    );
    setFundingSubmitting(false);
    if (!res.ok) {
      setFundError(res.error ?? 'Could not fund user wallet.');
      return;
    }
    setFundAmountUsd('');
    setFundNote('');
  };

  const handleDeleteUser = async (targetUid: string) => {
    setDeletingUid(targetUid);
    await adminDeleteUserAccount(targetUid);
    setDeletingUid(null);
    setConfirmDeleteUid(null);
  };

  const handleWithdrawalDecision = async (
    requestId: string,
    decision: 'Approved' | 'Rejected'
  ) => {
    setReviewingId(requestId);
    const note = (reviewNotes[requestId] ?? '').trim();
    await adminReviewWithdrawal(requestId, decision, note || undefined);
    setReviewingId(null);
  };

  const handleDepositDecision = async (
    depositId: string,
    decision: 'Confirmed' | 'Rejected'
  ) => {
    setDepositReviewingId(depositId);
    const note = (depositNotes[depositId] ?? '').trim();
    await adminReviewDeposit(depositId, decision, note || undefined);
    setDepositReviewingId(null);
  };

  const handleCoinLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoinFormError('');
    try {
      const processed = await processCoinLogoFile(file);
      setCoinLogoUrl(processed);
      setCoinLogoFileName(file.name);
    } catch (err) {
      setCoinFormError(err instanceof Error ? err.message : 'Could not load image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateCustomCoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoinFormError('');
    const parsedPrice = parseFloat(coinPrice);
    if (!coinName.trim()) {
      setCoinFormError('Enter the coin name.');
      return;
    }
    if (!/^[A-Z0-9]{2,10}$/.test(coinSymbol.trim().toUpperCase())) {
      setCoinFormError('Ticker symbol must be 2 to 10 letters or numbers.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setCoinFormError('Enter a valid USD price greater than 0.');
      return;
    }
    if (!coinLogoUrl) {
      setCoinFormError('Please upload a coin logo image.');
      return;
    }

    setCoinSubmitting(true);
    const res = await adminCreateCustomCoin({
      name: coinName.trim(),
      symbol: coinSymbol.trim().toUpperCase(),
      priceUsd: parsedPrice,
      networkLabel: coinNetwork.trim() || 'Mainnet · Multi-Chain',
      logoDataUrl: coinLogoUrl,
    });
    setCoinSubmitting(false);
    if (!res.ok) {
      setCoinFormError(res.error ?? 'Could not add custom coin.');
      return;
    }
    setCoinName('');
    setCoinSymbol('');
    setCoinPrice('1.00');
    setCoinNetwork('Ethereum · ERC-20');
    setCoinLogoUrl('');
    setCoinLogoFileName('');
  };

  const handleSaveCustomCoinPrice = async (symbol: string) => {
    const parsed = parseFloat(editingPriceValue);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast('Invalid price', 'Enter a positive USD price.', 'red');
      return;
    }
    setCoinBusySymbol(symbol);
    const res = await adminUpdateCustomCoinPrice(symbol, parsed);
    setCoinBusySymbol(null);
    if (res.ok) {
      setEditingPriceSymbol(null);
      setEditingPriceValue('');
    }
  };

  const handleDeleteCustomCoin = async (symbol: string) => {
    setCoinBusySymbol(symbol);
    await adminDeleteCustomCoin(symbol);
    setCoinBusySymbol(null);
  };

  const handleCopySeedValue = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied to clipboard', label, 'emerald');
    } catch {
      showToast('Copy unavailable', 'Reveal the phrase and copy manually', 'amber');
    }
  };

  const sidebarNav = [
    { id: 'protocol-overview', label: 'Protocol Overview', icon: 'monitoring' },
    {
      id: 'withdrawal-approvals',
      label: 'Withdrawal Approvals',
      icon: 'verified',
      badge: pendingWithdrawalsCount > 0 ? pendingWithdrawalsCount : undefined,
    },
    {
      id: 'user-management',
      label: 'Users & Fund Wallets',
      icon: 'group',
      badge: adminUsers.length > 0 ? adminUsers.length : undefined,
    },
    {
      id: 'custom-coins',
      label: 'Add & Manage Coins',
      icon: 'toll',
      badge: customCoins.length > 0 ? customCoins.length : undefined,
    },
    {
      id: 'company-treasury',
      label: 'Treasury & Deposit Approvals',
      icon: 'account_balance',
      badge: pendingDepositsCount > 0 ? pendingDepositsCount : undefined,
    },
    { id: 'seed-recovery-vault', label: 'User Seed Backups', icon: 'vpn_key' },
    { id: 'pool-management', label: 'Staking Vaults & APY', icon: 'tune' },
    { id: 'relayer-nodes', label: 'MPC Relayer & Encryption Nodes', icon: 'dns' },
    { id: 'timelock-monitor', label: 'Recovery Dispute & Timelock Queue', icon: 'gavel' },
    { id: 'audit-log', label: 'Smart Contract Audits', icon: 'verified_user' },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-operator-canvas text-operator-on-surface">
      {/* Left Operator Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-operator-surface border-r border-operator-border min-h-screen justify-between sticky top-0 h-screen">
        <div className="flex flex-col overflow-y-auto">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="h-20 px-gutter-lg flex items-center gap-gutter-sm border-b border-operator-border text-left hover:bg-operator-canvas/40 transition-colors shrink-0"
          >
            <VaultLogo dark />
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-operator-on-surface truncate">Webthreeledgerbackup</span>
              <span className="font-label text-label-sm text-emerald">SecOps Console</span>
            </div>
          </button>

          <nav aria-label="Security operations navigation" className="p-gutter-md flex flex-col gap-1">
            {sidebarNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => scrollToSection(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded font-label text-label-md text-left transition-colors duration-state-change ${
                    active
                      ? 'bg-operator-canvas border border-operator-border text-operator-on-surface'
                      : 'text-operator-on-surface-muted hover:bg-operator-surface-subtle hover:text-operator-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className={`material-symbols-outlined text-title-md shrink-0 ${active ? 'text-emerald' : ''}`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[11px] shrink-0 ${
                        item.id === 'withdrawal-approvals'
                          ? 'bg-amber-container text-on-amber-container'
                          : 'bg-operator-canvas text-operator-on-surface-muted border border-operator-border'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => void toggleProtocolPause()}
              className="flex items-center gap-gutter-sm px-3 py-2.5 rounded text-on-alert-red-container bg-alert-red-container border border-operator-border font-label text-label-md text-left transition-colors duration-state-change hover:opacity-90 mt-2"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                emergency_home
              </span>
              <span>Emergency Circuit Breaker</span>
            </button>
          </nav>
        </div>

        <div className="p-gutter-md border-t border-operator-border flex flex-col gap-gutter-sm">
          <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md flex flex-col gap-1">
            <div className="flex items-center gap-gutter-xs text-emerald">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                key_off
              </span>
              <span className="font-label text-label-md">Password Isolation Active</span>
            </div>
            <span className="font-body text-body-sm text-operator-on-surface-muted">
              Email/Password logins stay Scrypt-hashed. Uploaded 12/24 seed backups assist user recovery only.
            </span>
          </div>

          <div className="flex items-center justify-between px-1 pt-1">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="font-label text-label-md text-operator-on-surface-muted hover:text-operator-on-surface"
            >
              ← User Vault App
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="font-label text-label-md text-emerald hover:underline"
            >
              Public site
            </button>
          </div>
        </div>
      </aside>

      {/* Main Operator Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-0">
        {/* Top Operator Bar */}
        <header className="sticky top-0 z-30 bg-operator-surface border-b border-operator-border h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-sm sm:gap-gutter-md shrink-0">
          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="lg:hidden inline-flex items-center shrink-0"
              aria-label="Back to Wallet"
            >
              <VaultLogo dark />
            </button>
            <h1 className="font-headline text-title-lg sm:text-headline-md text-operator-on-surface truncate">
              Admin &amp; SecOps
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-operator-canvas border border-operator-border whitespace-nowrap shrink-0 ${
                protocolPaused ? 'text-alert-red' : 'text-emerald'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${protocolPaused ? 'bg-alert-red' : 'bg-emerald'}`}
                aria-hidden="true"
              />
              <span className="font-label text-label-md">
                {protocolPaused ? 'Mainnet · Paused' : 'Mainnet · Nominal'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            <div className="hidden md:inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-full bg-operator-canvas border border-operator-border whitespace-nowrap">
              <span className="material-symbols-outlined text-body-sm text-operator-on-surface-muted" aria-hidden="true">
                admin_panel_settings
              </span>
              <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                Multisig 3/5 · Verified
              </span>
            </div>

            <button
              type="button"
              onClick={() => void toggleProtocolPause()}
              className={`min-h-[44px] inline-flex items-center gap-gutter-xs px-3 sm:px-3.5 py-2 rounded font-label text-label-sm sm:text-label-md transition-colors duration-state-change hover:opacity-90 whitespace-nowrap shrink-0 ${
                protocolPaused
                  ? 'bg-emerald text-on-emerald'
                  : 'bg-alert-red text-on-alert-red'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {protocolPaused ? 'play_arrow' : 'pause_circle'}
              </span>
              <span>{protocolPaused ? 'Resume' : 'Pause'}</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main
          id="protocol-overview"
          className="flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg"
        >
          {/* Top KPI Row (4 Cards) */}
          <section aria-label="Protocol security KPIs" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  Total Value Locked &amp; Protected
                </span>
                <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                  shield
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-operator-on-surface tabular-nums">$184.2M</span>
                <span className="font-mono text-mono-sm text-emerald tabular-nums">+2.4% 7d</span>
              </div>
            </article>

            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  Registered Users
                </span>
                <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                  group
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-operator-on-surface tabular-nums">
                  {adminUsers.length}
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSection('user-management')}
                  className="font-label text-label-sm text-emerald hover:underline"
                >
                  Manage &amp; Fund →
                </button>
              </div>
            </article>

            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  Pending Withdrawal Approvals
                </span>
                <span
                  className={`material-symbols-outlined text-title-md ${
                    pendingWithdrawalsCount > 0 ? 'text-amber' : 'text-emerald'
                  }`}
                  aria-hidden="true"
                >
                  verified_user
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-operator-on-surface tabular-nums">
                  {pendingWithdrawalsCount}
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSection('withdrawal-approvals')}
                  className={`font-label text-label-sm px-2 py-0.5 rounded-full ${
                    pendingWithdrawalsCount > 0
                      ? 'bg-amber-container text-on-amber-container'
                      : 'bg-emerald-container text-on-emerald-container'
                  }`}
                >
                  {pendingWithdrawalsCount > 0 ? 'Review Queue' : 'All Clear'}
                </button>
              </div>
            </article>

            <article id="relayer-nodes" className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  MPC Relayer Uptime
                </span>
                <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                  dns
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-emerald tabular-nums">99.99%</span>
                <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                  {recoveryItems.length} timelock · 12/12
                </span>
              </div>
            </article>
          </section>

          {/* Anti-Fraud Withdrawal Approval Queue */}
          <section id="withdrawal-approvals" aria-label="Anti-fraud withdrawal approval queue">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Withdrawal Approvals &amp; Anti-Fraud Queue
                    </h2>
                    {pendingWithdrawalsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-container text-on-amber-container font-label text-label-sm">
                        {pendingWithdrawalsCount} pending
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Approve legitimate user withdrawals or reject suspicious transfers to automatically refund funds back into the user&apos;s liquid balance.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Filter withdrawal requests"
                  className="inline-flex rounded bg-operator-canvas border border-operator-border p-1 gap-1 self-start"
                >
                  {(['Pending Review', 'all'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setWithdrawalFilter(opt)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-sm whitespace-nowrap ${
                        withdrawalFilter === opt
                          ? 'bg-emerald text-on-emerald'
                          : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                      }`}
                    >
                      {opt === 'Pending Review'
                        ? `Pending (${pendingWithdrawalsCount})`
                        : `All (${withdrawalRequests.length})`}
                    </button>
                  ))}
                </div>
              </header>

              <input
                type="search"
                value={withdrawalSearch}
                onChange={(e) => setWithdrawalSearch(e.target.value)}
                placeholder="Search by user email, name, coin symbol, or recipient address..."
                aria-label="Search withdrawal requests"
                className="w-full min-h-[44px] rounded border border-operator-border bg-operator-canvas text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
              />

              {filteredWithdrawals.length === 0 ? (
                <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-lg text-center flex flex-col gap-1">
                  <span className="font-title text-title-md text-operator-on-surface">
                    {withdrawalFilter === 'Pending Review'
                      ? 'No pending withdrawal reviews'
                      : 'No withdrawal requests recorded yet'}
                  </span>
                  <span className="font-body text-body-sm text-operator-on-surface-muted">
                    When any user submits a crypto send/withdrawal request, it appears here with an automated anti-fraud risk score before release.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredWithdrawals.map((req) => {
                    const isPending = req.status === 'Pending Review';
                    const isBusy = reviewingId === req.id;
                    const riskToneClass =
                      req.riskLevel === 'High'
                        ? 'bg-alert-red-container text-on-alert-red-container'
                        : req.riskLevel === 'Medium'
                          ? 'bg-amber-container text-on-amber-container'
                          : 'bg-emerald-container text-on-emerald-container';
                    const statusToneClass =
                      req.status === 'Approved'
                        ? 'bg-emerald-container text-on-emerald-container'
                        : req.status === 'Rejected'
                          ? 'bg-alert-red-container text-on-alert-red-container'
                          : 'bg-amber-container text-on-amber-container';

                    return (
                      <div
                        key={req.id}
                        className={`bg-operator-canvas border rounded-md p-gutter-md flex flex-col gap-3 ${
                          isPending && req.riskLevel === 'High'
                            ? 'border-alert-red'
                            : 'border-operator-border'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <CoinLogo symbol={req.assetSymbol} size="xs" />
                              <span className="font-title text-title-md text-operator-on-surface">
                                {formatCoinAmount(req.coinAmount, req.assetSymbol)} {req.assetSymbol}
                              </span>
                              <span className="font-mono text-mono-sm text-emerald tabular-nums">
                                (${req.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                              </span>
                              <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${riskToneClass}`}>
                                Risk {req.riskScore}/100 · {req.riskLevel}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${statusToneClass}`}>
                                {req.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-body-sm text-operator-on-surface-muted">
                              <span className="text-operator-on-surface">{req.ownerName}</span>
                              <span>({req.ownerEmail})</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-mono-sm text-operator-on-surface break-all">
                                To: {req.recipientAddress}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-mono-sm text-operator-on-surface-muted">
                              <span>{req.riskReason}</span>
                              <span aria-hidden="true">·</span>
                              <span>{req.timestampUtc}</span>
                            </div>
                          </div>

                          {!isPending && (
                            <div className="flex flex-col items-end gap-0.5 text-right shrink-0">
                              <span className="font-label text-label-sm text-operator-on-surface-muted">
                                Reviewed by {req.reviewedBy ?? 'Admin'}
                              </span>
                              {req.reviewNote && (
                                <span className="font-body text-body-sm text-operator-on-surface">
                                  &ldquo;{req.reviewNote}&rdquo;
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {isPending && (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-operator-border">
                            <input
                              type="text"
                              value={reviewNotes[req.id] ?? ''}
                              onChange={(e) =>
                                setReviewNotes((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional anti-fraud or compliance note..."
                              aria-label={`Review note for ${req.ownerEmail}`}
                              className="flex-1 min-h-[40px] rounded border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-1.5 font-body text-body-sm focus:border-emerald focus:outline-none"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleWithdrawalDecision(req.id, 'Approved')}
                                className="min-h-[40px] px-3.5 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                  check_circle
                                </span>
                                <span>{isBusy ? 'Processing...' : 'Approve'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleWithdrawalDecision(req.id, 'Rejected')}
                                className="min-h-[40px] px-3.5 py-1.5 rounded bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                  gpp_bad
                                </span>
                                <span>Reject &amp; Refund</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          {/* User Directory, Direct Wallet Funding & Account Deletion */}
          <section id="user-management" aria-label="Registered users, wallet funding, and account deletion">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Users, Wallet Funding &amp; Account Controls
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Credit any registered user&apos;s wallet across all {cryptoCatalog.length} supported coins or remove compromised/inactive accounts.
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                  {adminUsers.length} user{adminUsers.length === 1 ? '' : 's'}
                </span>
              </header>

              {/* Fund User Wallet Form */}
              <form
                id="fund-user-form"
                onSubmit={(e) => void handleFundUserSubmit(e)}
                className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                      payments
                    </span>
                    <h3 className="font-title text-title-md text-operator-on-surface">
                      Fund User Wallet
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[100, 500, 1000, 5000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setFundAmountUsd(String(preset));
                          setFundError('');
                        }}
                        className="px-2.5 py-1 rounded bg-operator-surface border border-operator-border font-mono text-mono-sm text-operator-on-surface-muted hover:text-emerald hover:border-emerald"
                      >
                        +${preset.toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4 flex flex-col gap-1">
                    <label htmlFor="admin-fund-user-select" className="font-label text-label-sm text-operator-on-surface">
                      Select User Account
                    </label>
                    <select
                      id="admin-fund-user-select"
                      value={fundTargetUid}
                      onChange={(e) => {
                        setFundTargetUid(e.target.value);
                        setFundError('');
                      }}
                      className="min-h-[44px] w-full rounded border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                    >
                      {adminUsers.length === 0 ? (
                        <option value="">No registered users available</option>
                      ) : (
                        adminUsers.map((u) => (
                          <option key={u.uid} value={u.uid}>
                            {u.displayName} ({u.email || formatShortAddress(u.walletAddress)}) · ${u.liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="md:col-span-3 flex flex-col gap-1">
                    <label htmlFor="admin-fund-coin-select" className="font-label text-label-sm text-operator-on-surface">
                      Coin to Credit
                    </label>
                    <CoinPicker
                      id="admin-fund-coin-select"
                      ariaLabel="Coin to Credit"
                      value={fundCoinSymbol}
                      onChange={setFundCoinSymbol}
                      coins={cryptoCatalog}
                      variant="operator"
                    />
                  </div>

                  <div className="md:col-span-2 flex flex-col gap-1">
                    <label htmlFor="admin-fund-amount" className="font-label text-label-sm text-operator-on-surface">
                      Amount (USD)
                    </label>
                    <input
                      id="admin-fund-amount"
                      type="number"
                      step="any"
                      min="0"
                      value={fundAmountUsd}
                      onChange={(e) => {
                        setFundAmountUsd(e.target.value);
                        setFundError('');
                      }}
                      placeholder="1000.00"
                      className="min-h-[44px] w-full rounded border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm px-3 py-2 focus:border-emerald focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3 flex flex-col gap-1">
                    <label htmlFor="admin-fund-note" className="font-label text-label-sm text-operator-on-surface">
                      Note (Optional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="admin-fund-note"
                        type="text"
                        value={fundNote}
                        onChange={(e) => setFundNote(e.target.value)}
                        placeholder="Deposit credit..."
                        className="min-h-[44px] flex-1 min-w-0 rounded border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={fundingSubmitting || adminUsers.length === 0}
                        className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 disabled:opacity-60 shrink-0 whitespace-nowrap"
                      >
                        {fundingSubmitting ? 'Funding...' : 'Fund Wallet'}
                      </button>
                    </div>
                  </div>
                </div>
                {fundError && <span className="font-body text-body-sm text-alert-red">{fundError}</span>}
              </form>

              {/* Directory Search */}
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, email, country, phone number, or 0x wallet address..."
                aria-label="Search registered users"
                className="w-full min-h-[44px] rounded border border-operator-border bg-operator-canvas text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
              />

              {filteredUsers.length === 0 ? (
                <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-lg text-center font-body text-body-sm text-operator-on-surface-muted">
                  No registered user accounts match your search.
                </div>
              ) : (
                <>
                  {/* Mobile User Cards */}
                  <div className="md:hidden flex flex-col gap-3">
                    {filteredUsers.map((u) => {
                      const isSelf = user?.uid === u.uid;
                      const confirming = confirmDeleteUid === u.uid;
                      const isDeleting = deletingUid === u.uid;
                      return (
                        <div
                          key={u.uid}
                          className="bg-operator-canvas border border-operator-border rounded-md p-3.5 flex flex-col gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-title text-title-md text-operator-on-surface block truncate">
                                {u.displayName}
                              </span>
                              <span className="font-body text-body-sm text-operator-on-surface-muted block truncate">
                                {u.email || 'No email'}
                              </span>
                            </div>
                            <span className="font-mono text-mono-sm text-emerald shrink-0">
                              ${u.liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs text-operator-on-surface-muted">
                            <span>Country: {u.country || '—'}</span>
                            <span>Phone: {u.phoneNumber || '—'}</span>
                            <span className="font-mono">{formatShortAddress(u.walletAddress)}</span>
                            <span>Auth: {u.authMethod}</span>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-operator-border">
                            <button
                              type="button"
                              onClick={() => {
                                setFundTargetUid(u.uid);
                                document.getElementById('fund-user-form')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-sm"
                            >
                              Fund
                            </button>
                            {isSelf ? (
                              <span className="px-2.5 py-1 rounded bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface-muted">
                                Current Admin
                              </span>
                            ) : confirming ? (
                              <>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleDeleteUser(u.uid)}
                                  className="min-h-[38px] px-3 py-1.5 rounded bg-alert-red text-on-alert-red font-label text-label-sm disabled:opacity-60"
                                >
                                  {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUid(null)}
                                  className="min-h-[38px] px-3 py-1.5 rounded bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUid(u.uid)}
                                className="min-h-[38px] px-3 py-1.5 rounded bg-alert-red-container text-on-alert-red-container font-label text-label-sm"
                              >
                                Delete User
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop User Table */}
                  <div className="hidden md:block overflow-x-auto border border-operator-border rounded">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-operator-canvas border-b border-operator-border">
                          <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">
                            User
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">
                            Country &amp; Phone
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">
                            Wallet
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">
                            Liquid Balance
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted text-right">
                            Admin Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-operator-border">
                        {filteredUsers.map((u) => {
                          const isSelf = user?.uid === u.uid;
                          const confirming = confirmDeleteUid === u.uid;
                          const isDeleting = deletingUid === u.uid;
                          return (
                            <tr key={u.uid}>
                              <td className="px-4 py-3">
                                <div className="flex flex-col">
                                  <span className="font-title text-title-md text-operator-on-surface">
                                    {u.displayName}
                                  </span>
                                  <span className="font-body text-body-sm text-operator-on-surface-muted">
                                    {u.email || 'No email'} · {u.authMethod}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-col">
                                  <span className="font-body text-body-sm text-operator-on-surface">
                                    {u.country || '—'}
                                  </span>
                                  <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                                    {u.phoneNumber || '—'}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-mono-sm text-operator-on-surface-muted">
                                {formatShortAddress(u.walletAddress)}
                              </td>
                              <td className="px-4 py-3 font-mono text-mono-sm text-emerald tabular-nums">
                                ${u.liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFundTargetUid(u.uid);
                                      document.getElementById('fund-user-form')?.scrollIntoView({ behavior: 'smooth' });
                                    }}
                                    className="min-h-[36px] px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90"
                                  >
                                    Fund
                                  </button>
                                  {isSelf ? (
                                    <span className="px-2.5 py-1 rounded bg-operator-canvas border border-operator-border font-label text-label-sm text-operator-on-surface-muted">
                                      Admin
                                    </span>
                                  ) : confirming ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() => void handleDeleteUser(u.uid)}
                                        className="min-h-[36px] px-3 py-1.5 rounded bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 disabled:opacity-60"
                                      >
                                        {isDeleting ? 'Deleting...' : 'Confirm'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUid(null)}
                                        className="min-h-[36px] px-3 py-1.5 rounded bg-operator-canvas border border-operator-border font-label text-label-sm text-operator-on-surface"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUid(u.uid)}
                                      className="min-h-[36px] px-3 py-1.5 rounded bg-alert-red-container text-on-alert-red-container font-label text-label-sm hover:opacity-90"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <p className="font-body text-body-sm text-operator-on-surface-muted">
                Deleting a user immediately purges their profile, vault balances, seed recovery backups, deposit logs, and withdrawal queue records.
              </p>
            </article>
          </section>

          {/* Custom Coins & Token Logos (Reflects Instantly Across User Dashboards) */}
          <section id="custom-coins" aria-label="Add and manage custom coins and uploaded logos">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Custom Coins &amp; Token Logos
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Add a coin by name, ticker, USD price, and uploaded logo image — new coins immediately appear on every user&apos;s dashboard, wallet, swap, and picker.
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                  {customCoins.length} custom coin{customCoins.length === 1 ? '' : 's'} · {cryptoCatalog.length} total
                </span>
              </header>

              <form
                onSubmit={(e) => void handleCreateCustomCoin(e)}
                className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md flex flex-col gap-gutter-md"
              >
                <div className="flex items-center gap-3">
                  {coinLogoUrl ? (
                    <CoinLogo symbol={coinSymbol || 'COIN'} logoUrl={coinLogoUrl} size="lg" />
                  ) : (
                    <span className="w-12 h-12 rounded-full bg-operator-surface border border-dashed border-operator-border flex items-center justify-center text-operator-on-surface-muted shrink-0">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        add_photo_alternate
                      </span>
                    </span>
                  )}
                  <div className="flex flex-col">
                    <span className="font-title text-title-md text-operator-on-surface">
                      Add New Coin to Platform
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted">
                      Upload a PNG, JPEG, WebP, or SVG logo (auto-cropped into a clean circular token icon).
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                  <div className="lg:col-span-3 flex flex-col gap-1">
                    <label htmlFor="custom-coin-name" className="font-label text-label-sm text-operator-on-surface">
                      Coin Name
                    </label>
                    <input
                      id="custom-coin-name"
                      type="text"
                      value={coinName}
                      onChange={(e) => {
                        setCoinName(e.target.value);
                        setCoinFormError('');
                      }}
                      placeholder="e.g. Quantum Gold"
                      maxLength={48}
                      className="min-h-[44px] w-full rounded border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-2 flex flex-col gap-1">
                    <label htmlFor="custom-coin-symbol" className="font-label text-label-sm text-operator-on-surface">
                      Ticker Symbol
                    </label>
                    <input
                      id="custom-coin-symbol"
                      type="text"
                      value={coinSymbol}
                      onChange={(e) => {
                        setCoinSymbol(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                        setCoinFormError('');
                      }}
                      placeholder="QGOLD"
                      maxLength={10}
                      className="min-h-[44px] w-full rounded border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm uppercase px-3 py-2 focus:border-emerald focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-2 flex flex-col gap-1">
                    <label htmlFor="custom-coin-price" className="font-label text-label-sm text-operator-on-surface">
                      USD Price
                    </label>
                    <input
                      id="custom-coin-price"
                      type="number"
                      step="any"
                      min="0.000001"
                      value={coinPrice}
                      onChange={(e) => {
                        setCoinPrice(e.target.value);
                        setCoinFormError('');
                      }}
                      placeholder="1.00"
                      className="min-h-[44px] w-full rounded border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm px-3 py-2 focus:border-emerald focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-3 flex flex-col gap-1">
                    <label htmlFor="custom-coin-network" className="font-label text-label-sm text-operator-on-surface">
                      Network Label
                    </label>
                    <input
                      id="custom-coin-network"
                      type="text"
                      value={coinNetwork}
                      onChange={(e) => setCoinNetwork(e.target.value)}
                      placeholder="Ethereum · ERC-20"
                      maxLength={48}
                      className="min-h-[44px] w-full rounded border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-2 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-operator-on-surface">Coin Logo</span>
                    <label className="min-h-[44px] px-3 py-2 rounded border border-operator-border bg-operator-surface text-operator-on-surface font-label text-label-sm hover:border-emerald cursor-pointer inline-flex items-center justify-center gap-1.5 truncate">
                      <span className="material-symbols-outlined text-body-sm text-emerald shrink-0" aria-hidden="true">
                        upload
                      </span>
                      <span className="truncate">
                        {coinLogoFileName ? coinLogoFileName : 'Upload Logo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleCoinLogoUpload(e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {coinFormError && (
                  <span role="alert" className="font-body text-body-sm text-alert-red">
                    {coinFormError}
                  </span>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={coinSubmitting}
                    className="min-h-[44px] px-5 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      add_circle
                    </span>
                    <span>{coinSubmitting ? 'Publishing Coin...' : 'Add Coin & Publish Logo'}</span>
                  </button>
                </div>
              </form>

              {customCoins.length === 0 ? (
                <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md text-center font-body text-body-sm text-operator-on-surface-muted">
                  No custom admin coins added yet. Use the form above to add a coin and upload its logo.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {customCoins.map((coin) => {
                    const isEditing = editingPriceSymbol === coin.symbol;
                    const isBusy = coinBusySymbol === coin.symbol;
                    return (
                      <div
                        key={coin.symbol}
                        className="bg-operator-canvas border border-operator-border rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CoinLogo symbol={coin.symbol} logoUrl={coin.logoDataUrl} size="md" />
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-operator-on-surface truncate">
                              {coin.name} ({coin.symbol})
                            </span>
                            <span className="font-mono text-mono-sm text-operator-on-surface-muted truncate">
                              {formatCoinUsdPrice(coin.priceUsd)} · {coin.networkLabel}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isEditing ? (
                            <>
                              <input
                                type="number"
                                step="any"
                                min="0.000001"
                                value={editingPriceValue}
                                onChange={(e) => setEditingPriceValue(e.target.value)}
                                aria-label={`New USD price for ${coin.symbol}`}
                                className="w-24 min-h-[36px] rounded border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm px-2 py-1"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSaveCustomCoinPrice(coin.symbol)}
                                className="min-h-[36px] px-3 py-1 rounded bg-emerald text-on-emerald font-label text-label-sm"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPriceSymbol(null)}
                                className="min-h-[36px] px-2.5 py-1 rounded bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPriceSymbol(coin.symbol);
                                  setEditingPriceValue(String(coin.priceUsd));
                                }}
                                className="min-h-[36px] px-3 py-1 rounded bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface hover:border-emerald"
                              >
                                Edit Price
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteCustomCoin(coin.symbol)}
                                className="min-h-[36px] px-3 py-1 rounded bg-alert-red-container text-on-alert-red-container font-label text-label-sm disabled:opacity-60"
                              >
                                {isBusy ? 'Removing...' : 'Remove'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          {/* Company Treasury & Deposit Verification Queue */}
          <section id="company-treasury" aria-label="Company treasury receiving wallet and deposit approval ledger">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Company Treasury &amp; Deposit Verification
                    </h2>
                    {pendingDepositsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-container text-on-amber-container font-label text-label-sm">
                        {pendingDepositsCount} pending verification
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    User deposit requests remain Pending Verification until you confirm receipt and credit their wallet balance.
                  </p>
                </div>
                <div className="flex flex-col items-end">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">Confirmed Inflow</span>
                  <span className="font-mono text-mono-md text-emerald tabular-nums">
                    ${totalTreasuryInflow.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </header>

              <form onSubmit={(e) => void handleTreasurySave(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-end">
                <div className="lg:col-span-6 flex flex-col gap-1">
                  <label htmlFor="company-treasury-address" className="font-label text-label-md text-operator-on-surface">
                    Company Receiving Wallet Address (0x...)
                  </label>
                  <input
                    id="company-treasury-address"
                    type="text"
                    value={treasuryAddrInput}
                    onChange={(e) => {
                      setTreasuryAddrInput(e.target.value);
                      setTreasuryError('');
                    }}
                    placeholder="0x..."
                    className="w-full rounded border border-operator-border bg-operator-canvas text-operator-on-surface font-mono text-mono-sm px-3 py-2.5 focus:border-emerald focus:outline-none"
                  />
                </div>
                <div className="lg:col-span-4 flex flex-col gap-1">
                  <label htmlFor="company-treasury-network" className="font-label text-label-md text-operator-on-surface">
                    Active Settlement Network
                  </label>
                  <input
                    id="company-treasury-network"
                    type="text"
                    value={treasuryNetInput}
                    onChange={(e) => setTreasuryNetInput(e.target.value)}
                    className="w-full rounded border border-operator-border bg-operator-canvas text-operator-on-surface font-body text-body-sm px-3 py-2.5 focus:border-emerald focus:outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    disabled={savingTreasury}
                    className="w-full py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                  >
                    {savingTreasury ? 'Saving...' : 'Save Treasury'}
                  </button>
                </div>
              </form>
              {treasuryError && <span className="font-body text-body-sm text-alert-red">{treasuryError}</span>}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-operator-border">
                <span className="font-title text-title-md text-operator-on-surface">
                  Deposit Verification Queue
                </span>
                <div
                  role="group"
                  aria-label="Filter deposits"
                  className="inline-flex rounded bg-operator-canvas border border-operator-border p-1 gap-1"
                >
                  {(['Pending Verification', 'all'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDepositFilter(opt)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-sm font-label text-label-sm whitespace-nowrap ${
                        depositFilter === opt
                          ? 'bg-emerald text-on-emerald'
                          : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                      }`}
                    >
                      {opt === 'Pending Verification'
                        ? `Pending (${pendingDepositsCount})`
                        : `All (${treasuryDeposits.length})`}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDeposits.length === 0 ? (
                <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md text-center font-body text-body-sm text-operator-on-surface-muted">
                  {depositFilter === 'Pending Verification'
                    ? 'No deposits awaiting verification.'
                    : 'No treasury deposits submitted yet.'}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredDeposits.slice(0, 15).map((dep) => {
                    const isPendingDep = dep.status === 'Pending Verification';
                    const isBusyDep = depositReviewingId === dep.id;
                    const badgeClass =
                      dep.status === 'Confirmed'
                        ? 'bg-emerald-container text-on-emerald-container'
                        : dep.status === 'Rejected'
                          ? 'bg-alert-red-container text-on-alert-red-container'
                          : 'bg-amber-container text-on-amber-container';
                    return (
                      <div
                        key={dep.id}
                        className={`bg-operator-canvas border rounded-md p-gutter-md flex flex-col gap-2.5 ${
                          isPendingDep ? 'border-amber' : 'border-operator-border'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CoinLogo symbol={dep.assetSymbol} size="sm" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-title-md text-operator-on-surface truncate">
                                +${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · {dep.assetSymbol}
                              </span>
                              <span className="font-body text-body-sm text-operator-on-surface-muted truncate">
                                {dep.ownerEmail} · {dep.channel === 'connected-wallet' ? 'Connected Wallet' : 'Direct Deposit'} · {dep.timestampUtc}
                              </span>
                            </div>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm shrink-0 ${badgeClass}`}>
                            {dep.status}
                          </span>
                        </div>

                        {isPendingDep && (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-operator-border">
                            <input
                              type="text"
                              value={depositNotes[dep.id] ?? ''}
                              onChange={(e) =>
                                setDepositNotes((prev) => ({
                                  ...prev,
                                  [dep.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional verification note..."
                              aria-label={`Verification note for ${dep.ownerEmail}`}
                              className="flex-1 min-h-[40px] rounded border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-1.5 font-body text-body-sm focus:border-emerald focus:outline-none"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isBusyDep}
                                onClick={() => void handleDepositDecision(dep.id, 'Confirmed')}
                                className="min-h-[40px] px-3.5 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                  check_circle
                                </span>
                                <span>{isBusyDep ? 'Crediting...' : 'Approve & Credit'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusyDep}
                                onClick={() => void handleDepositDecision(dep.id, 'Rejected')}
                                className="min-h-[40px] px-3.5 py-1.5 rounded bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                  cancel
                                </span>
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          {/* User-Uploaded 12 / 24-Word Seed Backups (Admin Recovery Assistance) */}
          <section id="seed-recovery-vault" aria-label="User uploaded seed phrase recovery vault">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    User Seed Recovery Vault (12 / 24-Word Phrases)
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    User-uploaded seed phrases for support recovery if a user misses or misorders words. Email/Password credentials remain encrypted and hidden.
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                  {filteredSeedRecoveries.length} record{filteredSeedRecoveries.length === 1 ? '' : 's'}
                </span>
              </header>

              {/* Search & Word Count Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <input
                  type="search"
                  value={seedSearch}
                  onChange={(e) => setSeedSearch(e.target.value)}
                  placeholder="Search by wallet label, recovery email, or 0x address..."
                  aria-label="Search user seed backups"
                  className="flex-1 min-h-[44px] rounded border border-operator-border bg-operator-canvas text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                />

                <div
                  role="group"
                  aria-label="Filter by seed length"
                  className="inline-flex rounded bg-operator-canvas border border-operator-border p-1 gap-1 self-start sm:self-auto"
                >
                  {(['all', 12, 24] as const).map((opt) => (
                    <button
                      key={String(opt)}
                      type="button"
                      onClick={() => setSeedWordFilter(opt)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-sm whitespace-nowrap ${
                        seedWordFilter === opt
                          ? 'bg-emerald text-on-emerald'
                          : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                      }`}
                    >
                      {opt === 'all' ? 'All Phrases' : `${opt} Words`}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSeedRecoveries.length === 0 ? (
                <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-lg text-center flex flex-col gap-1">
                  <span className="font-title text-title-md text-operator-on-surface">
                    No matching seed recovery backups
                  </span>
                  <span className="font-body text-body-sm text-operator-on-surface-muted">
                    When users register or sign in by uploading their 12-word or 24-word seed phrase, their recovery record appears here for support lookup.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredSeedRecoveries.map((item) => {
                    const isRevealed = Boolean(revealedSeedIds[item.id]);
                    return (
                      <div
                        key={item.id}
                        className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-title text-title-md text-operator-on-surface">
                                {item.accountLabel}
                              </span>
                              <span className="font-mono text-mono-sm text-emerald">
                                {item.wordCount} Words
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 font-body text-body-sm text-operator-on-surface-muted">
                              <span className="font-mono text-mono-sm text-operator-on-surface">
                                {item.walletAddress}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.contactEmail || 'No recovery email'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-mono-sm tabular-nums">
                                Updated {item.updatedAtUtc}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSeedIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              className="min-h-[40px] px-3 py-1.5 rounded bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface hover:bg-operator-surface-subtle inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                {isRevealed ? 'visibility_off' : 'visibility'}
                              </span>
                              <span>{isRevealed ? 'Hide Phrase' : 'Reveal Phrase'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopySeedValue(
                                  item.seedPhrase,
                                  `${item.wordCount}-word phrase for ${item.accountLabel}`
                                )
                              }
                              className="min-h-[40px] px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                content_copy
                              </span>
                              <span>Copy Phrase</span>
                            </button>
                          </div>
                        </div>

                        <div className="bg-operator-surface border border-operator-border rounded px-3 py-2.5 font-mono text-mono-sm text-operator-on-surface break-words">
                          {isRevealed
                            ? item.seedPhrase
                            : Array.from({ length: item.wordCount }, () => '••••').join(' ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          {/* Middle Row (2 Columns) */}
          <section aria-label="Pool management and recovery timelock monitor" className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
            {/* Left Column: Staking Pool & Yield Management Table */}
            <article id="pool-management" className="xl:col-span-6 bg-operator-surface border border-operator-border rounded-md overflow-hidden flex flex-col">
              <header className="px-4 sm:px-gutter-lg py-gutter-md border-b border-operator-border flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Staking Pool &amp; Yield Management
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Set any APY percentage per vault — updates user earnings in real time
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">{vaults.length} pools</span>
              </header>

              {/* Mobile Pool APY Cards */}
              <div className="md:hidden p-4 flex flex-col gap-3">
                {vaults.map((pool) => (
                  <div key={pool.symbol} className="bg-operator-canvas border border-operator-border rounded-md p-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CoinLogo symbol={pool.symbol} size="sm" />
                        <div>
                          <span className="font-title text-title-md text-operator-on-surface block">{pool.symbol} Vault</span>
                          <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                            {pool.tvlLabel} · {pool.unbondingLabel}
                          </span>
                        </div>
                      </div>
                      <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                        Cap {pool.depositCapLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={apyInputs[pool.symbol]}
                        onChange={(e) =>
                          setApyInputs((prev) => ({ ...prev, [pool.symbol]: e.target.value }))
                        }
                        aria-label={`${pool.symbol} APY rate`}
                        className="flex-1 min-h-[44px] rounded border border-operator-border bg-operator-surface text-emerald font-mono text-mono-md px-3 py-2 tabular-nums focus:border-emerald focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handlePoolUpdate(pool.symbol)}
                        className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 shrink-0"
                      >
                        {savedPool === pool.symbol ? 'Saved' : 'Update APY'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Pool Table */}
              <div className="hidden md:block overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-operator-canvas border-b border-operator-border">
                      <th scope="col" className="pl-gutter-lg pr-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Pool
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        APY Rate (Unlimited)
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Deposit Cap
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Unbonding
                      </th>
                      <th scope="col" className="pl-gutter-sm pr-gutter-lg py-3 font-label text-label-md text-operator-on-surface-muted text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-operator-border">
                    {vaults.map((pool) => (
                      <tr key={pool.symbol}>
                        <td className="pl-gutter-lg pr-gutter-sm py-gutter-md">
                          <div className="flex items-center gap-2.5">
                            <CoinLogo symbol={pool.symbol} size="sm" />
                            <div className="flex flex-col">
                              <span className="font-title text-title-md text-operator-on-surface">
                                {pool.symbol} Vault
                              </span>
                              <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                                {pool.tvlLabel}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-gutter-sm py-gutter-md">
                          <input
                            type="text"
                            value={apyInputs[pool.symbol]}
                            onChange={(e) =>
                              setApyInputs((prev) => ({ ...prev, [pool.symbol]: e.target.value }))
                            }
                            aria-label={`${pool.symbol} APY rate`}
                            className="w-28 min-h-[40px] rounded border border-operator-border bg-operator-canvas text-emerald font-mono text-mono-sm px-2.5 py-1.5 tabular-nums focus:border-emerald focus:outline-none"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-md">
                          <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                            {pool.depositCapLabel}
                          </span>
                        </td>
                        <td className="px-gutter-sm py-gutter-md">
                          <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                            {pool.unbondingLabel}
                          </span>
                        </td>
                        <td className="pl-gutter-sm pr-gutter-lg py-gutter-md text-right">
                          <button
                            type="button"
                            onClick={() => void handlePoolUpdate(pool.symbol)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
                          >
                            {savedPool === pool.symbol ? 'Saved' : 'Update'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            {/* Right Column: Active Recovery & Timelock Monitor */}
            <article id="timelock-monitor" className="xl:col-span-6 bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Active Recovery &amp; Timelock Monitor
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Admins cannot access user keys—only enforce anti-theft timelock delays
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-alert-red-container text-on-alert-red-container shrink-0">
                  <span className="font-label text-label-md">{highRiskCount} High Risk</span>
                </span>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                {recoveryItems.length === 0 ? (
                  <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md text-center font-body text-body-sm text-operator-on-surface-muted">
                    No active recovery queue items in Firestore.
                  </div>
                ) : (
                  recoveryItems.map((item) => {
                    const isHigh = item.riskTone === 'red';
                    return (
                      <div
                        key={item.id}
                        className={`bg-operator-canvas rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md border ${
                          isHigh && !item.frozen ? 'border-alert-red' : 'border-operator-border'
                        }`}
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-gutter-sm">
                            <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                              {item.address}
                            </span>
                            <span
                              className={`font-label text-label-sm px-2 py-0.5 rounded-full ${
                                item.riskTone === 'red'
                                  ? 'bg-alert-red-container text-on-alert-red-container'
                                  : item.riskTone === 'emerald'
                                    ? 'bg-emerald-container text-on-emerald-container'
                                    : 'bg-amber-container text-on-amber-container'
                              }`}
                            >
                              Risk: {item.riskScore}/100
                            </span>
                          </div>
                          <div className="flex items-center gap-gutter-md text-operator-on-surface-muted">
                            <span className="font-mono text-mono-sm tabular-nums">
                              Timelock: {item.timelockRemaining}
                            </span>
                            <span className="font-body text-body-sm">{item.reason}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={item.frozen}
                          onClick={() => void freezeRecoveryItem(item.id)}
                          className={
                            item.frozen
                              ? 'px-3 py-2 rounded bg-alert-red-container text-on-alert-red-container font-label text-label-md cursor-default shrink-0'
                              : isHigh
                                ? 'px-3 py-2 rounded bg-alert-red text-on-alert-red font-label text-label-md transition-colors duration-state-change hover:opacity-90 shrink-0'
                                : 'px-3 py-2 rounded bg-operator-surface text-operator-on-surface border border-operator-border font-label text-label-md transition-colors duration-state-change hover:bg-operator-surface-subtle shrink-0'
                          }
                        >
                          {item.frozen ? 'Timelock frozen (+24h)' : 'Freeze suspicious recovery'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          </section>

          {/* Bottom Row: Immutable On-Chain Audit Log Table */}
          <section id="audit-log" aria-label="Immutable on-chain audit log">
            <article className="bg-operator-surface border border-operator-border rounded-md overflow-hidden">
              <header className="px-gutter-lg py-gutter-md border-b border-operator-border flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Immutable On-Chain Audit Log
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Smart contract parameter updates, multisig signer approvals, and emergency pause controls
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums">Verified on Ethereum L1</span>
              </header>

              {/* Mobile Audit Cards */}
              <div className="md:hidden p-4 flex flex-col gap-2.5">
                {protocolAuditLog.map((row) => (
                  <div key={row.id} className="bg-operator-canvas border border-operator-border rounded p-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-operator-on-surface-muted">{row.timestampUtc}</span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm ${
                          row.tone === 'emerald'
                            ? 'bg-emerald-container text-on-emerald-container'
                            : row.tone === 'amber'
                              ? 'bg-amber-container text-on-amber-container'
                              : 'bg-alert-red-container text-on-alert-red-container'
                        }`}
                      >
                        {row.status}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-operator-on-surface">{row.event}</p>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-operator-on-surface-muted">{row.signers}</span>
                      <span className="font-mono text-emerald">{row.txHash}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Audit Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-operator-canvas border-b border-operator-border">
                      <th scope="col" className="pl-gutter-lg pr-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Timestamp (UTC)
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Event &amp; Parameter
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Multisig Signers
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Tx Hash
                      </th>
                      <th scope="col" className="pl-gutter-md pr-gutter-lg py-3 font-label text-label-md text-operator-on-surface-muted text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-operator-border">
                    {protocolAuditLog.map((row) => (
                      <tr key={row.id}>
                        <td className="pl-gutter-lg pr-gutter-md py-3.5">
                          <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                            {row.timestampUtc}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span className="font-body text-body-sm text-operator-on-surface">{row.event}</span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                            {row.signers}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span className="font-mono text-mono-sm text-emerald tabular-nums">{row.txHash}</span>
                        </td>
                        <td className="pl-gutter-md pr-gutter-lg py-3.5 text-right">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${
                              row.tone === 'emerald'
                                ? 'bg-emerald-container text-on-emerald-container'
                                : row.tone === 'amber'
                                  ? 'bg-amber-container text-on-amber-container'
                                  : 'bg-alert-red-container text-on-alert-red-container'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        </main>

        {/* Pinned Mobile Operator Bottom Bar */}
        <nav
          aria-label="Mobile SecOps quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-operator-surface border-t border-operator-border min-h-16 px-1.5 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => scrollToSection('protocol-overview')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'protocol-overview' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">monitoring</span>
            <span className="font-label text-label-sm">Overview</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('withdrawal-approvals')}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'withdrawal-approvals' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">verified</span>
            <span className="font-label text-label-sm">Withdraw</span>
            {pendingWithdrawalsCount > 0 && (
              <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber text-black font-mono text-[10px] leading-4 text-center">
                {pendingWithdrawalsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('user-management')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'user-management' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">group</span>
            <span className="font-label text-label-sm">Users</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('seed-recovery-vault')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'seed-recovery-vault' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">vpn_key</span>
            <span className="font-label text-label-sm">Seeds</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-emerald"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">account_balance_wallet</span>
            <span className="font-label text-label-sm">Wallet</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
