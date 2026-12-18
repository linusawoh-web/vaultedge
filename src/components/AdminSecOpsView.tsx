import React, { useEffect, useMemo, useState } from 'react';
import {
  AssetSymbol,
  CryptoAssetSymbol,
  SeedRecoveryRecord,
  useVault,
} from '../context/VaultContext';
import { formatCoinAmount, formatCoinUsdPrice } from '../utils/cryptoPrices';
import { processCoinLogoFile } from '../utils/coinImage';
import { formatShortAddress } from '../utils/wallet';
import { CoinLogo, CoinPicker } from './CoinLogo';
import { VaultLogo } from './VaultLogo';
import { useSupport } from '../context/SupportContext';
import { AdminSupportTab } from './AdminSupportTab';

type AdminTabId =
  | 'overview'
  | 'support'
  | 'withdrawals'
  | 'users'
  | 'deposits'
  | 'coins'
  | 'seeds'
  | 'security';

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const AdminSecOpsView: React.FC = () => {
  const {
    user,
    vaults,
    recoveryItems,
    protocolAuditLog,
    protocolPaused,
    companyTreasuryAddress,
    coinDepositAddresses,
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
    updateCoinDepositAddress,
    adminFundUserVault,
    adminDeleteUserAccount,
    adminReviewWithdrawal,
    adminReviewDeposit,
    adminActivateQfsCard,
    adminCreateCustomCoin,
    adminUpdateCustomCoinPrice,
    adminDeleteCustomCoin,
    freezeRecoveryItem,
    toggleProtocolPause,
    openProfileSection,
    navigate,
    showToast,
  } = useVault();

  const {
    totalUnread: supportUnread,
    pendingOpenSupportTab,
    consumeOpenSupportTab,
  } = useSupport();

  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');

  useEffect(() => {
    if (pendingOpenSupportTab) {
      setActiveTab('support');
      consumeOpenSupportTab();
    }
  }, [pendingOpenSupportTab, consumeOpenSupportTab]);

  // Seed recovery vault state
  const [seedSearch, setSeedSearch] = useState('');
  const [seedWordFilter, setSeedWordFilter] = useState<'all' | 12 | 24>('all');
  const [revealedSeedIds, setRevealedSeedIds] = useState<Record<string, boolean>>({});

  // Withdrawal queue state
  const [withdrawalFilter, setWithdrawalFilter] = useState<
    'Pending Review' | 'Approved' | 'Rejected' | 'all'
  >('Pending Review');
  const [withdrawalSearch, setWithdrawalSearch] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // User directory, seed status filter & funding state
  const [userSearch, setUserSearch] = useState('');
  const [userSeedFilter, setUserSeedFilter] = useState<'all' | 'uploaded' | 'missing'>('all');
  const [showFundDrawer, setShowFundDrawer] = useState(false);
  const [fundTargetUid, setFundTargetUid] = useState<string>('');
  const [fundCoinSymbol, setFundCoinSymbol] = useState<CryptoAssetSymbol>('ETH');
  const [fundAmountUsd, setFundAmountUsd] = useState<string>('');
  const [fundNote, setFundNote] = useState<string>('');
  const [fundError, setFundError] = useState<string>('');
  const [fundingSubmitting, setFundingSubmitting] = useState<boolean>(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [activatingCardUid, setActivatingCardUid] = useState<string | null>(null);

  // Deposit verification state
  const [depositFilter, setDepositFilter] = useState<
    'Pending Verification' | 'Confirmed' | 'Rejected' | 'all'
  >('Pending Verification');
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

  const [editingCoinAddressSymbol, setEditingCoinAddressSymbol] = useState<string | null>(null);
  const [editingCoinAddressValue, setEditingCoinAddressValue] = useState('');
  const [updatingAddress, setUpdatingAddress] = useState(false);

  const handleSaveCoinDepositAddress = async (symbol: string) => {
    setUpdatingAddress(true);
    const res = await updateCoinDepositAddress(symbol, editingCoinAddressValue);
    setUpdatingAddress(false);
    if (res.ok) {
      setEditingCoinAddressSymbol(null);
    }
  };

  // Treasury & Pool APY state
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

  useEffect(() => {
    setTreasuryAddrInput(companyTreasuryAddress);
    setTreasuryNetInput(treasuryNetworkLabel);
  }, [companyTreasuryAddress, treasuryNetworkLabel]);

  useEffect(() => {
    setApyInputs({
      ETH: `${vaults.find((v) => v.symbol === 'ETH')?.apy.toFixed(1) ?? '7.8'}%`,
      SOL: `${vaults.find((v) => v.symbol === 'SOL')?.apy.toFixed(1) ?? '8.4'}%`,
      USDC: `${vaults.find((v) => v.symbol === 'USDC')?.apy.toFixed(1) ?? '5.6'}%`,
    });
  }, [vaults]);

  // Map user UID / email / wallet to ALL their uploaded seed backup records
  const userByUid = useMemo(() => {
    const map = new Map<string, (typeof adminUsers)[number]>();
    for (const u of adminUsers) {
      map.set(u.uid, u);
    }
    return map;
  }, [adminUsers]);

  const seedLookup = useMemo(() => {
    const byUid = new Map<string, SeedRecoveryRecord[]>();
    const byEmail = new Map<string, SeedRecoveryRecord[]>();
    const byWallet = new Map<string, SeedRecoveryRecord[]>();
    const pushTo = (map: Map<string, SeedRecoveryRecord[]>, key: string, rec: SeedRecoveryRecord) => {
      const list = map.get(key) ?? [];
      list.push(rec);
      map.set(key, list);
    };
    for (const rec of seedRecoveries) {
      if (rec.ownerId) pushTo(byUid, rec.ownerId, rec);
      if (rec.id && rec.id !== rec.ownerId) pushTo(byUid, rec.id, rec);
      if (rec.contactEmail) pushTo(byEmail, rec.contactEmail.toLowerCase(), rec);
      if (rec.walletAddress) pushTo(byWallet, rec.walletAddress.toLowerCase(), rec);
    }
    return { byUid, byEmail, byWallet };
  }, [seedRecoveries]);

  const getUserSeedRecords = (uid: string, email: string, walletAddress: string): SeedRecoveryRecord[] => {
    const combined: SeedRecoveryRecord[] = [
      ...(seedLookup.byUid.get(uid) ?? []),
      ...(email ? seedLookup.byEmail.get(email.toLowerCase()) ?? [] : []),
      ...(walletAddress ? seedLookup.byWallet.get(walletAddress.toLowerCase()) ?? [] : []),
    ];
    const seen = new Set<string>();
    return combined.filter((rec) => {
      if (seen.has(rec.id)) return false;
      seen.add(rec.id);
      return true;
    });
  };

  // Aggregate platform averages for Overview
  const platformMetrics = useMemo(() => {
    const userCount = adminUsers.length;
    const totalLiquidBalance = adminUsers.reduce((sum, u) => sum + u.liquidBalance, 0);
    const avgWalletBalance = userCount > 0 ? totalLiquidBalance / userCount : 0;

    let usersWithSeedCount = 0;
    for (const u of adminUsers) {
      if (
        (seedLookup.byUid.get(u.uid)?.length ?? 0) > 0 ||
        (u.email && (seedLookup.byEmail.get(u.email.toLowerCase())?.length ?? 0) > 0) ||
        (u.walletAddress && (seedLookup.byWallet.get(u.walletAddress.toLowerCase())?.length ?? 0) > 0)
      ) {
        usersWithSeedCount += 1;
      }
    }
    const usersMissingSeedCount = Math.max(0, userCount - usersWithSeedCount);
    const seedCoveragePct = userCount > 0 ? Math.round((usersWithSeedCount / userCount) * 100) : 0;

    const totalWithdrawals = withdrawalRequests.length;
    const pendingWithdrawalsCount = withdrawalRequests.filter(
      (w) => w.status === 'Pending Review'
    ).length;
    const approvedWithdrawalsCount = withdrawalRequests.filter(
      (w) => w.status === 'Approved'
    ).length;
    const rejectedWithdrawalsCount = withdrawalRequests.filter(
      (w) => w.status === 'Rejected'
    ).length;
    const totalWithdrawalUsd = withdrawalRequests.reduce((sum, w) => sum + w.usdAmount, 0);
    const avgWithdrawalUsd = totalWithdrawals > 0 ? totalWithdrawalUsd / totalWithdrawals : 0;
    const avgWithdrawalRisk =
      totalWithdrawals > 0
        ? Math.round(
            withdrawalRequests.reduce((sum, w) => sum + w.riskScore, 0) / totalWithdrawals
          )
        : 0;
    const reviewedWithdrawalsCount = approvedWithdrawalsCount + rejectedWithdrawalsCount;
    const withdrawalApprovalRate =
      reviewedWithdrawalsCount > 0
        ? Math.round((approvedWithdrawalsCount / reviewedWithdrawalsCount) * 100)
        : 0;

    const totalDeposits = treasuryDeposits.length;
    const pendingDepositsCount = treasuryDeposits.filter(
      (d) => d.status === 'Pending Verification'
    ).length;
    const confirmedDeposits = treasuryDeposits.filter((d) => d.status === 'Confirmed');
    const confirmedDepositsCount = confirmedDeposits.length;
    const totalTreasuryInflow = confirmedDeposits.reduce((sum, d) => sum + d.usdAmount, 0);
    const totalDepositVolume = treasuryDeposits.reduce((sum, d) => sum + d.usdAmount, 0);
    const avgDepositUsd = totalDeposits > 0 ? totalDepositVolume / totalDeposits : 0;

    const avgPoolApy =
      vaults.length > 0
        ? vaults.reduce((sum, v) => sum + v.apy, 0) / vaults.length
        : 0;

    const highRiskCount = recoveryItems.filter((r) => r.riskTone === 'red' && !r.frozen).length;

    return {
      userCount,
      totalLiquidBalance,
      avgWalletBalance,
      usersWithSeedCount,
      usersMissingSeedCount,
      seedCoveragePct,
      totalWithdrawals,
      pendingWithdrawalsCount,
      approvedWithdrawalsCount,
      rejectedWithdrawalsCount,
      totalWithdrawalUsd,
      avgWithdrawalUsd,
      avgWithdrawalRisk,
      withdrawalApprovalRate,
      totalDeposits,
      pendingDepositsCount,
      confirmedDepositsCount,
      totalTreasuryInflow,
      avgDepositUsd,
      avgPoolApy,
      highRiskCount,
    };
  }, [adminUsers, seedLookup, withdrawalRequests, treasuryDeposits, vaults, recoveryItems]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-canvas text-on-surface flex items-center justify-center p-gutter-lg">
        <article className="bg-surface border border-border rounded-xl max-w-md w-full p-gutter-xl flex flex-col gap-gutter-md">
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
              className="px-4 py-2 rounded-lg bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
            >
              View Activity &amp; Audits
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="px-4 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
            >
              Return to My Vault
            </button>
          </div>
        </article>
      </div>
    );
  }

  const switchTab = (tab: AdminTabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const filteredDeposits = treasuryDeposits.filter((d) =>
    depositFilter === 'all' ? true : d.status === depositFilter
  );

  const filteredSeedRecoveries = seedRecoveries.filter((item) => {
    if (seedWordFilter !== 'all' && item.wordCount !== seedWordFilter) return false;
    const q = seedSearch.trim().toLowerCase();
    if (!q) return true;
    const owner = userByUid.get(item.ownerId);
    return (
      item.accountLabel.toLowerCase().includes(q) ||
      item.contactEmail.toLowerCase().includes(q) ||
      item.walletAddress.toLowerCase().includes(q) ||
      item.ownerId.toLowerCase().includes(q) ||
      Boolean(owner?.displayName.toLowerCase().includes(q)) ||
      Boolean(owner?.email.toLowerCase().includes(q))
    );
  });

  const filteredWithdrawals = withdrawalRequests.filter((w) => {
    if (withdrawalFilter !== 'all' && w.status !== withdrawalFilter) {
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
    const hasSeed = getUserSeedRecords(u.uid, u.email, u.walletAddress).length > 0;
    if (userSeedFilter === 'uploaded' && !hasSeed) return false;
    if (userSeedFilter === 'missing' && hasSeed) return false;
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
    setShowFundDrawer(false);
  };

  const handleDeleteUser = async (targetUid: string) => {
    setDeletingUid(targetUid);
    await adminDeleteUserAccount(targetUid);
    setDeletingUid(null);
    setConfirmDeleteUid(null);
  };

  const handleActivateQfsCard = async (targetUid: string) => {
    setActivatingCardUid(targetUid);
    await adminActivateQfsCard(targetUid);
    setActivatingCardUid(null);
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

  const navItems: {
    id: AdminTabId;
    label: string;
    shortLabel: string;
    icon: string;
    badge?: number;
    badgeTone?: 'amber' | 'red' | 'neutral';
  }[] = [
    { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: 'monitoring' },
    {
      id: 'support',
      label: 'Live Support',
      shortLabel: 'Support',
      icon: 'support_agent',
      badge: supportUnread > 0 ? supportUnread : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'withdrawals',
      label: 'Withdrawals',
      shortLabel: 'Withdraw',
      icon: 'verified',
      badge:
        platformMetrics.pendingWithdrawalsCount > 0
          ? platformMetrics.pendingWithdrawalsCount
          : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'users',
      label: 'Users & Seed Status',
      shortLabel: 'Users',
      icon: 'group',
      badge: adminUsers.length > 0 ? adminUsers.length : undefined,
      badgeTone: 'neutral',
    },
    {
      id: 'deposits',
      label: 'Deposits & Treasury',
      shortLabel: 'Deposits',
      icon: 'account_balance',
      badge:
        platformMetrics.pendingDepositsCount > 0
          ? platformMetrics.pendingDepositsCount
          : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'coins',
      label: 'Coins & Staking',
      shortLabel: 'Coins',
      icon: 'toll',
      badge: customCoins.length > 0 ? customCoins.length : undefined,
      badgeTone: 'neutral',
    },
    {
      id: 'seeds',
      label: 'Seed Backups',
      shortLabel: 'Seeds',
      icon: 'vpn_key',
      badge: seedRecoveries.length > 0 ? seedRecoveries.length : undefined,
      badgeTone: 'neutral',
    },
    {
      id: 'security',
      label: 'Security & Audits',
      shortLabel: 'Security',
      icon: 'shield_lock',
      badge: platformMetrics.highRiskCount > 0 ? platformMetrics.highRiskCount : undefined,
      badgeTone: 'red',
    },
  ];

  const activeNavMeta = navItems.find((n) => n.id === activeTab) ?? navItems[0];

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
              <span className="font-title text-title-md text-operator-on-surface truncate">
                Webthreeledgerbackup
              </span>
              <span className="font-label text-label-sm text-emerald">Admin Console</span>
            </div>
          </button>

          <nav aria-label="Admin sections" className="p-gutter-md flex flex-col gap-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => switchTab(item.id)}
                  className={`min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg font-label text-label-md text-left transition-colors duration-150 ${
                    active
                      ? 'bg-operator-canvas border border-operator-border text-operator-on-surface'
                      : 'text-operator-on-surface-muted hover:bg-operator-surface-subtle hover:text-operator-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`material-symbols-outlined text-title-md shrink-0 ${
                        active ? 'text-emerald' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[11px] tabular-nums shrink-0 ${
                        item.badgeTone === 'amber'
                          ? 'bg-amber-container text-on-amber-container'
                          : item.badgeTone === 'red'
                            ? 'bg-alert-red-container text-on-alert-red-container'
                            : 'bg-operator-surface-subtle text-operator-on-surface-muted'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-gutter-md border-t border-operator-border flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void toggleProtocolPause()}
            className={`min-h-[42px] w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg font-label text-label-md transition-opacity hover:opacity-90 whitespace-nowrap ${
              protocolPaused
                ? 'bg-emerald text-on-emerald'
                : 'bg-alert-red-container text-on-alert-red-container border border-alert-red/30'
            }`}
          >
            <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
              {protocolPaused ? 'play_arrow' : 'emergency_home'}
            </span>
            <span>{protocolPaused ? 'Resume Protocol' : 'Circuit Breaker'}</span>
          </button>

          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="font-label text-label-md text-operator-on-surface-muted hover:text-operator-on-surface whitespace-nowrap"
            >
              ← User Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="font-label text-label-md text-emerald hover:underline whitespace-nowrap"
            >
              Public Site
            </button>
          </div>
        </div>
      </aside>

      {/* Main Operator Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-10">
        {/* Top Operator Bar */}
        <header className="sticky top-0 z-30 bg-operator-surface/95 backdrop-blur-md border-b border-operator-border shrink-0">
          <div className="h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="lg:hidden inline-flex items-center shrink-0"
                aria-label="Back to User Dashboard"
              >
                <VaultLogo dark />
              </button>
              <div className="flex items-center gap-2 min-w-0 text-sm sm:text-base">
                <span className="hidden sm:inline text-operator-on-surface-muted font-medium whitespace-nowrap">
                  Admin
                </span>
                <span className="hidden sm:inline text-operator-on-surface-muted" aria-hidden="true">
                  /
                </span>
                <h1 className="font-headline text-title-lg sm:text-headline-md text-operator-on-surface truncate">
                  {activeNavMeta.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span
                className={`hidden md:inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                  protocolPaused ? 'text-alert-red' : 'text-emerald'
                }`}
              >
                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                  {protocolPaused ? 'pause_circle' : 'verified_user'}
                </span>
                <span>{protocolPaused ? 'Mainnet · Paused' : 'Mainnet · Operational'}</span>
              </span>

              <button
                type="button"
                onClick={() => void toggleProtocolPause()}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-label text-label-md transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 ${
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
          </div>

          {/* Mobile Horizontal Section Switcher */}
          <div className="lg:hidden border-t border-operator-border px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg font-label text-label-sm inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-emerald text-on-emerald'
                      : 'bg-operator-canvas border border-operator-border text-operator-on-surface-muted'
                  }`}
                >
                  <span>{item.shortLabel}</span>
                  {item.badge !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums opacity-85">
                      ({item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Main Active Section Content */}
        <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-6xl w-full mx-auto flex flex-col gap-6">
          {/* LIVE SUPPORT INBOX & TELEGRAM PHONE ALERTS */}
          {activeTab === 'support' && <AdminSupportTab />}

          {/* ================================================================ */}
          {/* 1. OVERVIEW — ONLY PLATFORM AVERAGES & AGGREGATE PULSE          */}
          {/* ================================================================ */}
          {activeTab === 'overview' && (
            <div className="flex flex-col gap-6">
              {/* Top 4 Average Metrics */}
              <section
                aria-label="Platform average metrics"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
              >
                <article className="bg-operator-surface border border-operator-border rounded-xl p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-operator-on-surface-muted">
                      Avg. Wallet Balance
                    </span>
                    <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                      account_balance_wallet
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-2xl font-semibold text-operator-on-surface tabular-nums">
                      {formatUsd(platformMetrics.avgWalletBalance)}
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted tabular-nums">
                      {formatUsd(platformMetrics.totalLiquidBalance)} total · {platformMetrics.userCount} users
                    </span>
                  </div>
                </article>

                <article className="bg-operator-surface border border-operator-border rounded-xl p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-operator-on-surface-muted">
                      Avg. Withdrawal Size
                    </span>
                    <span className="material-symbols-outlined text-title-md text-amber" aria-hidden="true">
                      north_east
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-2xl font-semibold text-operator-on-surface tabular-nums">
                      {formatUsd(platformMetrics.avgWithdrawalUsd)}
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted tabular-nums">
                      {platformMetrics.totalWithdrawals} requests · {platformMetrics.withdrawalApprovalRate}% approved
                    </span>
                  </div>
                </article>

                <article className="bg-operator-surface border border-operator-border rounded-xl p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-operator-on-surface-muted">
                      Avg. Deposit Size
                    </span>
                    <span className="material-symbols-outlined text-title-md text-vault-blue" aria-hidden="true">
                      south_west
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-2xl font-semibold text-operator-on-surface tabular-nums">
                      {formatUsd(platformMetrics.avgDepositUsd)}
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted tabular-nums">
                      {platformMetrics.confirmedDepositsCount} confirmed · {formatUsd(platformMetrics.totalTreasuryInflow)} inflow
                    </span>
                  </div>
                </article>

                <article className="bg-operator-surface border border-operator-border rounded-xl p-5 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-operator-on-surface-muted">
                      Seed Backup Adoption
                    </span>
                    <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                      vpn_key
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-2xl font-semibold text-operator-on-surface tabular-nums">
                      {platformMetrics.seedCoveragePct}%
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted tabular-nums">
                      {platformMetrics.usersWithSeedCount} of {platformMetrics.userCount} users uploaded
                    </span>
                  </div>
                </article>
              </section>

              {/* Platform Averages Breakdown + Section Shortcuts */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                {/* Left: Average Platform Activity Breakdown */}
                <article className="xl:col-span-7 bg-operator-surface border border-operator-border rounded-xl overflow-hidden flex flex-col">
                  <header className="px-6 py-4 border-b border-operator-border flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-title text-title-lg text-operator-on-surface">
                        Average Platform Activity
                      </h2>
                      <p className="font-body text-body-sm text-operator-on-surface-muted">
                        Live averages across user wallets, transfers, seed backups, and staking pools
                      </p>
                    </div>
                  </header>

                  <div className="divide-y divide-operator-border flex-1">
                    <div className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-operator-on-surface">
                          Average Balance per Registered Account
                        </span>
                        <span className="font-body text-body-sm text-operator-on-surface-muted">
                          Mean liquid USD held across {platformMetrics.userCount} active user vaults
                        </span>
                      </div>
                      <span className="font-mono text-mono-md text-emerald tabular-nums shrink-0">
                        {formatUsd(platformMetrics.avgWalletBalance)}
                      </span>
                    </div>

                    <div className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-operator-on-surface">
                          Average Withdrawal Request &amp; Risk Score
                        </span>
                        <span className="font-body text-body-sm text-operator-on-surface-muted">
                          {platformMetrics.pendingWithdrawalsCount} pending · {platformMetrics.approvedWithdrawalsCount} approved · {platformMetrics.rejectedWithdrawalsCount} rejected
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-mono-md text-operator-on-surface tabular-nums block">
                          {formatUsd(platformMetrics.avgWithdrawalUsd)}
                        </span>
                        <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                          Avg risk {platformMetrics.avgWithdrawalRisk}/100
                        </span>
                      </div>
                    </div>

                    <div className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-operator-on-surface">
                          Average Treasury Deposit &amp; Verification Queue
                        </span>
                        <span className="font-body text-body-sm text-operator-on-surface-muted">
                          {platformMetrics.pendingDepositsCount} awaiting review across {platformMetrics.totalDeposits} submissions
                        </span>
                      </div>
                      <span className="font-mono text-mono-md text-operator-on-surface tabular-nums shrink-0">
                        {formatUsd(platformMetrics.avgDepositUsd)}
                      </span>
                    </div>

                    <div className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-operator-on-surface">
                          User Seed Phrase Backup Coverage
                        </span>
                        <span className="font-body text-body-sm text-operator-on-surface-muted">
                          {platformMetrics.usersWithSeedCount} uploaded · {platformMetrics.usersMissingSeedCount} without seed backup
                        </span>
                      </div>
                      <span className="font-mono text-mono-md text-emerald tabular-nums shrink-0">
                        {platformMetrics.seedCoveragePct}%
                      </span>
                    </div>

                    <div className="px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex flex-col">
                        <span className="font-label text-label-lg text-operator-on-surface">
                          Average Staking Yield &amp; Token Catalog
                        </span>
                        <span className="font-body text-body-sm text-operator-on-surface-muted">
                          {vaults.length} staking vaults · {cryptoCatalog.length} assets ({customCoins.length} custom)
                        </span>
                      </div>
                      <span className="font-mono text-mono-md text-emerald tabular-nums shrink-0">
                        {platformMetrics.avgPoolApy.toFixed(1)}% APY
                      </span>
                    </div>
                  </div>
                </article>

                {/* Right: Dedicated Section Launchpad + Recent Audits */}
                <div className="xl:col-span-5 flex flex-col gap-6">
                  <article className="bg-operator-surface border border-operator-border rounded-xl overflow-hidden">
                    <header className="px-6 py-4 border-b border-operator-border">
                      <h2 className="font-title text-title-lg text-operator-on-surface">
                        Workspaces &amp; Queues
                      </h2>
                    </header>
                    <div className="divide-y divide-operator-border">
                      {[
                        {
                          tab: 'withdrawals' as AdminTabId,
                          title: 'Withdrawals',
                          detail: `${platformMetrics.pendingWithdrawalsCount} pending review · ${platformMetrics.totalWithdrawals} total`,
                          highlight: platformMetrics.pendingWithdrawalsCount > 0,
                        },
                        {
                          tab: 'deposits' as AdminTabId,
                          title: 'Deposits & Treasury',
                          detail: `${platformMetrics.pendingDepositsCount} awaiting verification · ${formatUsd(platformMetrics.totalTreasuryInflow)} confirmed`,
                          highlight: platformMetrics.pendingDepositsCount > 0,
                        },
                        {
                          tab: 'users' as AdminTabId,
                          title: 'Users & Seed Status',
                          detail: `${platformMetrics.userCount} accounts · ${platformMetrics.usersWithSeedCount} seed uploaded`,
                          highlight: false,
                        },
                        {
                          tab: 'coins' as AdminTabId,
                          title: 'Coins & Staking Yield',
                          detail: `${customCoins.length} custom coins · ${vaults.length} staking pools`,
                          highlight: false,
                        },
                      ].map((row) => (
                        <button
                          key={row.tab}
                          type="button"
                          onClick={() => switchTab(row.tab)}
                          className="w-full px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-operator-surface-subtle transition-colors"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-operator-on-surface">
                              {row.title}
                            </span>
                            <span
                              className={`font-body text-body-sm truncate tabular-nums ${
                                row.highlight ? 'text-amber' : 'text-operator-on-surface-muted'
                              }`}
                            >
                              {row.detail}
                            </span>
                          </div>
                          <span
                            className="material-symbols-outlined text-title-md text-operator-on-surface-muted shrink-0"
                            aria-hidden="true"
                          >
                            arrow_forward
                          </span>
                        </button>
                      ))}
                    </div>
                  </article>

                  <article className="bg-operator-surface border border-operator-border rounded-xl overflow-hidden flex-1 flex flex-col">
                    <header className="px-6 py-4 border-b border-operator-border flex items-center justify-between gap-2">
                      <h2 className="font-title text-title-md text-operator-on-surface">
                        Latest Platform Events
                      </h2>
                      <button
                        type="button"
                        onClick={() => switchTab('security')}
                        className="font-label text-label-sm text-emerald hover:underline whitespace-nowrap"
                      >
                        Full Audit Log →
                      </button>
                    </header>
                    {protocolAuditLog.length === 0 ? (
                      <div className="p-6 text-center font-body text-body-sm text-operator-on-surface-muted">
                        No protocol audit events recorded yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-operator-border">
                        {protocolAuditLog.slice(0, 4).map((row) => (
                          <div key={row.id} className="px-6 py-3 flex items-start justify-between gap-3">
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="font-body text-body-sm text-operator-on-surface truncate">
                                {row.event}
                              </span>
                              <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                                {row.timestampUtc} · {row.signers}
                              </span>
                            </div>
                            <span
                              className={`font-label text-label-sm shrink-0 ${
                                row.tone === 'emerald'
                                  ? 'text-emerald'
                                  : row.tone === 'amber'
                                    ? 'text-amber'
                                    : 'text-alert-red'
                              }`}
                            >
                              {row.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                </div>
              </section>
            </div>
          )}

          {/* ================================================================ */}
          {/* 2. WITHDRAWALS — DEDICATED SECTION                               */}
          {/* ================================================================ */}
          {activeTab === 'withdrawals' && (
            <section aria-label="Withdrawal approvals and anti-fraud queue" className="flex flex-col gap-6">
              {/* Compact Summary Strip */}
              <div className="bg-operator-surface border border-operator-border rounded-xl px-6 py-4 grid grid-cols-2 lg:grid-cols-4 gap-4 divide-y sm:divide-y-0 lg:divide-x divide-operator-border">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Pending Review
                  </span>
                  <span className="font-mono text-xl font-semibold text-amber tabular-nums">
                    {platformMetrics.pendingWithdrawalsCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 lg:pl-4">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Approved
                  </span>
                  <span className="font-mono text-xl font-semibold text-emerald tabular-nums">
                    {platformMetrics.approvedWithdrawalsCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 lg:pl-4">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Rejected &amp; Refunded
                  </span>
                  <span className="font-mono text-xl font-semibold text-alert-red tabular-nums">
                    {platformMetrics.rejectedWithdrawalsCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 lg:pl-4">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Average Withdrawal
                  </span>
                  <span className="font-mono text-xl font-semibold text-operator-on-surface tabular-nums">
                    {formatUsd(platformMetrics.avgWithdrawalUsd)}
                  </span>
                </div>
              </div>

              {/* Queue Panel */}
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Withdrawal Approvals &amp; Anti-Fraud Queue
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Approve valid user withdrawals or reject suspicious transfers to refund balances immediately.
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Filter withdrawal requests"
                    className="inline-flex flex-wrap rounded-lg bg-operator-canvas border border-operator-border p-1 gap-1"
                  >
                    {(
                      [
                        { id: 'Pending Review', label: `Pending (${platformMetrics.pendingWithdrawalsCount})` },
                        { id: 'Approved', label: `Approved (${platformMetrics.approvedWithdrawalsCount})` },
                        { id: 'Rejected', label: `Rejected (${platformMetrics.rejectedWithdrawalsCount})` },
                        { id: 'all', label: `All (${withdrawalRequests.length})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWithdrawalFilter(opt.id)}
                        className={`px-3 py-1.5 min-h-[36px] rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
                          withdrawalFilter === opt.id
                            ? 'bg-emerald text-on-emerald'
                            : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                        }`}
                      >
                        {opt.label}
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
                  className="w-full min-h-[44px] rounded-lg border border-operator-border bg-operator-canvas text-operator-on-surface px-3.5 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                />

                {filteredWithdrawals.length === 0 ? (
                  <div className="bg-operator-canvas border border-operator-border rounded-lg p-8 text-center flex flex-col gap-1">
                    <span className="font-title text-title-md text-operator-on-surface">
                      {withdrawalFilter === 'Pending Review'
                        ? 'No pending withdrawal reviews'
                        : 'No matching withdrawal requests'}
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted">
                      Submitted crypto send/withdrawal requests appear here with automated risk scores before release.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredWithdrawals.map((req) => {
                      const isPending = req.status === 'Pending Review';
                      const isBusy = reviewingId === req.id;
                      const riskToneClass =
                        req.riskLevel === 'High'
                          ? 'text-alert-red'
                          : req.riskLevel === 'Medium'
                            ? 'text-amber'
                            : 'text-emerald';
                      const statusBadgeClass =
                        req.status === 'Approved'
                          ? 'bg-emerald-container text-on-emerald-container'
                          : req.status === 'Rejected'
                            ? 'bg-alert-red-container text-on-alert-red-container'
                            : 'bg-amber-container text-on-amber-container';

                      return (
                        <div
                          key={req.id}
                          className={`bg-operator-canvas border rounded-xl p-4 flex flex-col gap-3 ${
                            isPending && req.riskLevel === 'High'
                              ? 'border-alert-red/60'
                              : 'border-operator-border'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex flex-col gap-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <CoinLogo symbol={req.assetSymbol} size="xs" />
                                <span className="font-title text-title-md text-operator-on-surface tabular-nums">
                                  {formatCoinAmount(req.coinAmount, req.assetSymbol)} {req.assetSymbol}
                                </span>
                                <span className="font-mono text-mono-sm text-emerald tabular-nums">
                                  {formatUsd(req.usdAmount)}
                                </span>
                                <span aria-hidden="true" className="text-operator-on-surface-muted">
                                  ·
                                </span>
                                <span className={`font-mono text-mono-sm tabular-nums ${riskToneClass}`}>
                                  Risk {req.riskScore}/100 ({req.riskLevel})
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-body-sm text-operator-on-surface-muted">
                                <span className="text-operator-on-surface font-medium">{req.ownerName}</span>
                                <span>{req.ownerEmail}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-mono-sm text-operator-on-surface break-all">
                                  To {req.recipientAddress}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-mono-sm text-operator-on-surface-muted">
                                <span>{req.riskReason}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{req.timestampUtc}</span>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={`px-2.5 py-1 rounded-md font-label text-label-sm whitespace-nowrap ${statusBadgeClass}`}
                              >
                                {req.status}
                              </span>
                              {!isPending && (
                                <span className="font-label text-label-sm text-operator-on-surface-muted">
                                  By {req.reviewedBy ?? 'Admin'}
                                  {req.reviewNote ? ` · "${req.reviewNote}"` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          {isPending && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-3 border-t border-operator-border">
                              <input
                                type="text"
                                value={reviewNotes[req.id] ?? ''}
                                onChange={(e) =>
                                  setReviewNotes((prev) => ({
                                    ...prev,
                                    [req.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional compliance or review note..."
                                aria-label={`Review note for ${req.ownerEmail}`}
                                className="flex-1 min-h-[42px] rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                              />
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleWithdrawalDecision(req.id, 'Approved')}
                                  className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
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
                                  className="min-h-[42px] px-4 py-2 rounded-lg bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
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
          )}

          {/* ================================================================ */}
          {/* 3. USERS — SEED UPLOAD STATUS + WALLET FUNDING + DELETE          */}
          {/* ================================================================ */}
          {activeTab === 'users' && (
            <section aria-label="Users directory, seed upload status, and wallet funding" className="flex flex-col gap-6">
              {/* Compact Summary Bar */}
              <div className="bg-operator-surface border border-operator-border rounded-xl px-6 py-4 grid grid-cols-2 lg:grid-cols-4 gap-4 divide-y sm:divide-y-0 lg:divide-x divide-operator-border">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Registered Users
                  </span>
                  <span className="font-mono text-xl font-semibold text-operator-on-surface tabular-nums">
                    {platformMetrics.userCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 lg:pl-4">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Seed Phrase Uploaded
                  </span>
                  <span className="font-mono text-xl font-semibold text-emerald tabular-nums">
                    {platformMetrics.usersWithSeedCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 lg:pl-4">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    No Seed Uploaded
                  </span>
                  <span className="font-mono text-xl font-semibold text-amber tabular-nums">
                    {platformMetrics.usersMissingSeedCount}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 lg:pl-4">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">
                    Total User Liquidity
                  </span>
                  <span className="font-mono text-xl font-semibold text-operator-on-surface tabular-nums">
                    {formatUsd(platformMetrics.totalLiquidBalance)}
                  </span>
                </div>
              </div>

              {/* Users Directory Card */}
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      User Directory &amp; Seed Backup Status
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      See which users have uploaded their seed phrase backup, credit wallets across {cryptoCatalog.length} coins, or delete accounts.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowFundDrawer((prev) => !prev)}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      {showFundDrawer ? 'close' : 'payments'}
                    </span>
                    <span>{showFundDrawer ? 'Close Funding' : 'Fund User Wallet'}</span>
                  </button>
                </header>

                {/* Collapsible Fund User Wallet Form */}
                {showFundDrawer && (
                  <form
                    id="fund-user-form"
                    onSubmit={(e) => void handleFundUserSubmit(e)}
                    className="bg-operator-canvas border border-emerald/40 rounded-xl p-4 sm:p-5 flex flex-col gap-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-title text-title-md text-operator-on-surface">
                        Credit User Wallet Balance
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[100, 500, 1000, 5000].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setFundAmountUsd(String(preset));
                              setFundError('');
                            }}
                            className="px-2.5 py-1 rounded-md bg-operator-surface border border-operator-border font-mono text-mono-sm text-operator-on-surface-muted hover:text-emerald hover:border-emerald"
                          >
                            +${preset.toLocaleString('en-US')}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-4 flex flex-col gap-1">
                        <label
                          htmlFor="admin-fund-user-select"
                          className="font-label text-label-sm text-operator-on-surface"
                        >
                          User Account
                        </label>
                        <select
                          id="admin-fund-user-select"
                          value={fundTargetUid}
                          onChange={(e) => {
                            setFundTargetUid(e.target.value);
                            setFundError('');
                          }}
                          className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                        >
                          {adminUsers.length === 0 ? (
                            <option value="">No registered users available</option>
                          ) : (
                            adminUsers.map((u) => (
                              <option key={u.uid} value={u.uid}>
                                {u.displayName} ({u.email || formatShortAddress(u.walletAddress)}) ·{' '}
                                {formatUsd(u.liquidBalance)}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div className="md:col-span-3 flex flex-col gap-1">
                        <label
                          htmlFor="admin-fund-coin-select"
                          className="font-label text-label-sm text-operator-on-surface"
                        >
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
                        <label
                          htmlFor="admin-fund-amount"
                          className="font-label text-label-sm text-operator-on-surface"
                        >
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
                          className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm px-3 py-2 focus:border-emerald focus:outline-none"
                        />
                      </div>

                      <div className="md:col-span-3 flex flex-col gap-1">
                        <label
                          htmlFor="admin-fund-note"
                          className="font-label text-label-sm text-operator-on-surface"
                        >
                          Note (Optional)
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="admin-fund-note"
                            type="text"
                            value={fundNote}
                            onChange={(e) => setFundNote(e.target.value)}
                            placeholder="Deposit credit..."
                            className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={fundingSubmitting || adminUsers.length === 0}
                            className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 disabled:opacity-60 shrink-0 whitespace-nowrap"
                          >
                            {fundingSubmitting ? 'Funding...' : 'Credit'}
                          </button>
                        </div>
                      </div>
                    </div>
                    {fundError && <span className="font-body text-body-sm text-alert-red">{fundError}</span>}
                  </form>
                )}

                {/* Search & Seed Backup Status Filter */}
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name, email, country, phone, or 0x wallet..."
                    aria-label="Search registered users"
                    className="flex-1 min-h-[44px] rounded-lg border border-operator-border bg-operator-canvas text-operator-on-surface px-3.5 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                  />

                  <div
                    role="group"
                    aria-label="Filter users by seed backup status"
                    className="inline-flex rounded-lg bg-operator-canvas border border-operator-border p-1 gap-1 self-start md:self-auto"
                  >
                    {(
                      [
                        { id: 'all', label: `All (${adminUsers.length})` },
                        { id: 'uploaded', label: `Seed Uploaded (${platformMetrics.usersWithSeedCount})` },
                        { id: 'missing', label: `No Seed (${platformMetrics.usersMissingSeedCount})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUserSeedFilter(opt.id)}
                        className={`px-3 py-1.5 min-h-[36px] rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
                          userSeedFilter === opt.id
                            ? 'bg-emerald text-on-emerald'
                            : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="bg-operator-canvas border border-operator-border rounded-xl p-8 text-center font-body text-body-sm text-operator-on-surface-muted">
                    No registered user accounts match your filter.
                  </div>
                ) : (
                  <>
                    {/* Mobile User Cards */}
                    <div className="md:hidden flex flex-col gap-3">
                      {filteredUsers.map((u) => {
                        const isSelf = user?.uid === u.uid;
                        const confirming = confirmDeleteUid === u.uid;
                        const isDeleting = deletingUid === u.uid;
                        const seedRecords = getUserSeedRecords(u.uid, u.email, u.walletAddress);
                        const primarySeed = seedRecords[0];
                        return (
                          <div
                            key={u.uid}
                            className="bg-operator-canvas border border-operator-border rounded-xl p-4 flex flex-col gap-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-title text-title-md text-operator-on-surface block truncate">
                                  {u.displayName}
                                </span>
                                <span className="font-body text-body-sm text-operator-on-surface-muted block truncate">
                                  {u.email || 'No email'} · {u.authMethod}
                                </span>
                              </div>
                              <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                                {formatUsd(u.liquidBalance)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-y border-operator-border/70 text-xs">
                              {primarySeed ? (
                                <span className="inline-flex items-center gap-1.5 font-medium text-emerald">
                                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                    check_circle
                                  </span>
                                  <span>
                                    {seedRecords.length > 1
                                      ? `${seedRecords.length} Wallets Backed Up`
                                      : `Seed Uploaded · ${primarySeed.wordCount} Words`}
                                  </span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 font-medium text-amber">
                                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                    key_off
                                  </span>
                                  <span>No Seed Uploaded</span>
                                </span>
                              )}

                              {primarySeed && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSeedSearch(u.email || u.uid || u.walletAddress);
                                    switchTab('seeds');
                                  }}
                                  className="font-label text-label-sm text-emerald hover:underline"
                                >
                                  View {seedRecords.length > 1 ? `All (${seedRecords.length})` : 'Seed'} →
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs text-operator-on-surface-muted">
                              <span>Country: {u.country || '—'}</span>
                              <span>Phone: {u.phoneNumber || '—'}</span>
                              <span className="font-mono">{formatShortAddress(u.walletAddress)}</span>
                              <span
                                className={
                                  u.qfsCardStatus === 'active'
                                    ? 'text-emerald font-medium'
                                    : u.qfsCardStatus === 'requested' || u.qfsCardStatus === 'payment_pending'
                                      ? 'text-amber font-medium'
                                      : ''
                                }
                              >
                                QFS Card:{' '}
                                {u.qfsCardStatus === 'active'
                                  ? `Active (${u.qfsCardTier})`
                                  : u.qfsCardStatus === 'payment_pending'
                                    ? 'Payment Pending'
                                    : u.qfsCardStatus === 'requested'
                                      ? 'Requested'
                                      : 'Not Requested'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                              {(u.qfsCardStatus === 'requested' || u.qfsCardStatus === 'payment_pending') && (
                                <button
                                  type="button"
                                  disabled={activatingCardUid === u.uid}
                                  onClick={() => void handleActivateQfsCard(u.uid)}
                                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-operator-surface border border-emerald text-emerald font-label text-label-sm disabled:opacity-60 whitespace-nowrap"
                                >
                                  {activatingCardUid === u.uid ? 'Activating...' : 'Activate Card'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setFundTargetUid(u.uid);
                                  setShowFundDrawer(true);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald text-on-emerald font-label text-label-sm"
                              >
                                Fund
                              </button>
                              {isSelf ? (
                                <span className="px-2.5 py-1 rounded-md bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface-muted">
                                  Current Admin
                                </span>
                              ) : confirming ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => void handleDeleteUser(u.uid)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-alert-red text-on-alert-red font-label text-label-sm disabled:opacity-60"
                                  >
                                    {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUid(null)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUid(u.uid)}
                                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-alert-red-container text-on-alert-red-container font-label text-label-sm"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop User Table */}
                    <div className="hidden md:block overflow-x-auto border border-operator-border rounded-xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-operator-canvas border-b border-operator-border">
                            <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                              User
                            </th>
                            <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                              Seed Phrase Backup
                            </th>
                            <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                              Country &amp; Phone
                            </th>
                            <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                              Wallet
                            </th>
                            <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted text-right">
                              Liquid Balance
                            </th>
                            <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted text-right">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-operator-border">
                          {filteredUsers.map((u) => {
                            const isSelf = user?.uid === u.uid;
                            const confirming = confirmDeleteUid === u.uid;
                            const isDeleting = deletingUid === u.uid;
                            const seedRecords = getUserSeedRecords(u.uid, u.email, u.walletAddress);
                            const primarySeed = seedRecords[0];
                            return (
                              <tr key={u.uid} className="hover:bg-operator-canvas/40 transition-colors">
                                <td className="px-4 py-3.5">
                                  <div className="flex flex-col">
                                    <span className="font-title text-title-md text-operator-on-surface">
                                      {u.displayName}
                                    </span>
                                    <span className="font-body text-body-sm text-operator-on-surface-muted">
                                      {u.email || 'No email'} · {u.authMethod}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5">
                                  {primarySeed ? (
                                    <div className="flex items-center gap-2">
                                      <span className="inline-flex items-center gap-1.5 font-label text-label-md text-emerald whitespace-nowrap">
                                        <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                          check_circle
                                        </span>
                                        <span>
                                          {seedRecords.length > 1
                                            ? `${seedRecords.length} Wallets Backed Up`
                                            : `Uploaded (${primarySeed.wordCount} words)`}
                                        </span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSeedSearch(u.email || u.uid || u.walletAddress);
                                          switchTab('seeds');
                                        }}
                                        className="font-label text-label-sm text-operator-on-surface-muted hover:text-emerald underline whitespace-nowrap"
                                      >
                                        Inspect{seedRecords.length > 1 ? ` (${seedRecords.length})` : ''}
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 font-label text-label-md text-amber whitespace-nowrap">
                                      <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                        key_off
                                      </span>
                                      <span>Not Uploaded</span>
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="flex flex-col">
                                    <span className="font-body text-body-sm text-operator-on-surface">
                                      {u.country || '—'}
                                    </span>
                                    <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                                      {u.phoneNumber || '—'}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="flex flex-col gap-0.5">
                                    <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                                      {formatShortAddress(u.walletAddress)}
                                    </span>
                                    <span
                                      className={`font-label text-label-sm ${
                                        u.qfsCardStatus === 'active'
                                          ? 'text-emerald'
                                          : u.qfsCardStatus === 'requested' || u.qfsCardStatus === 'payment_pending'
                                            ? 'text-amber'
                                            : 'text-operator-on-surface-muted'
                                      }`}
                                    >
                                      {u.qfsCardStatus === 'active'
                                        ? `QFS Active · ${u.qfsCardTier}`
                                        : u.qfsCardStatus === 'payment_pending'
                                          ? 'QFS Payment Pending'
                                          : u.qfsCardStatus === 'requested'
                                            ? 'QFS Requested'
                                            : 'No QFS Card'}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 font-mono text-mono-sm text-emerald tabular-nums text-right">
                                  {formatUsd(u.liquidBalance)}
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                  <div className="inline-flex items-center justify-end gap-2">
                                    {(u.qfsCardStatus === 'requested' || u.qfsCardStatus === 'payment_pending') && (
                                      <button
                                        type="button"
                                        disabled={activatingCardUid === u.uid}
                                        onClick={() => void handleActivateQfsCard(u.uid)}
                                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-operator-canvas border border-emerald text-emerald font-label text-label-sm hover:bg-emerald-container disabled:opacity-60 whitespace-nowrap"
                                      >
                                        {activatingCardUid === u.uid ? 'Activating...' : 'Activate Card'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFundTargetUid(u.uid);
                                        setShowFundDrawer(true);
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                      }}
                                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 whitespace-nowrap"
                                    >
                                      Fund
                                    </button>
                                    {isSelf ? (
                                      <span className="px-2.5 py-1 rounded-md bg-operator-canvas border border-operator-border font-label text-label-sm text-operator-on-surface-muted">
                                        Admin
                                      </span>
                                    ) : confirming ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={isDeleting}
                                          onClick={() => void handleDeleteUser(u.uid)}
                                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                                        >
                                          {isDeleting ? 'Deleting...' : 'Confirm'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteUid(null)}
                                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-operator-canvas border border-operator-border font-label text-label-sm text-operator-on-surface whitespace-nowrap"
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUid(u.uid)}
                                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-alert-red-container text-on-alert-red-container font-label text-label-sm hover:opacity-90 whitespace-nowrap"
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
                  Deleting a user removes their profile, vault balances, seed recovery backup, deposit logs, and withdrawal queue records.
                </p>
              </article>
            </section>
          )}

          {/* ================================================================ */}
          {/* 4. DEPOSITS & COMPANY TREASURY                                   */}
          {/* ================================================================ */}
          {activeTab === 'deposits' && (
            <section aria-label="Company treasury wallet and deposit verification queue" className="flex flex-col gap-6">
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Company Treasury Receiving Wallet
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Configure the receiving EVM address shown to users when submitting deposits.
                    </p>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-label text-label-sm text-operator-on-surface-muted">
                      Confirmed Inflow
                    </span>
                    <span className="font-mono text-mono-md text-emerald tabular-nums">
                      {formatUsd(platformMetrics.totalTreasuryInflow)}
                    </span>
                  </div>
                </header>

                <form
                  onSubmit={(e) => void handleTreasurySave(e)}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end"
                >
                  <div className="lg:col-span-6 flex flex-col gap-1">
                    <label
                      htmlFor="company-treasury-address"
                      className="font-label text-label-md text-operator-on-surface"
                    >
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
                      className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-canvas text-operator-on-surface font-mono text-mono-sm px-3 py-2 focus:border-emerald focus:outline-none"
                    />
                  </div>
                  <div className="lg:col-span-4 flex flex-col gap-1">
                    <label
                      htmlFor="company-treasury-network"
                      className="font-label text-label-md text-operator-on-surface"
                    >
                      Active Settlement Network
                    </label>
                    <input
                      id="company-treasury-network"
                      type="text"
                      value={treasuryNetInput}
                      onChange={(e) => setTreasuryNetInput(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-canvas text-operator-on-surface font-body text-body-sm px-3 py-2 focus:border-emerald focus:outline-none"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <button
                      type="submit"
                      disabled={savingTreasury}
                      className="min-h-[44px] w-full py-2 px-4 rounded-lg bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                    >
                      {savingTreasury ? 'Saving...' : 'Save Treasury'}
                    </button>
                  </div>
                </form>
                {treasuryError && (
                  <span className="font-body text-body-sm text-alert-red">{treasuryError}</span>
                )}
              </article>

              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Deposit Verification Queue
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      User deposit claims stay Pending Verification until you confirm receipt and credit their wallet.
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label="Filter deposits"
                    className="inline-flex flex-wrap rounded-lg bg-operator-canvas border border-operator-border p-1 gap-1"
                  >
                    {(
                      [
                        { id: 'Pending Verification', label: `Pending (${platformMetrics.pendingDepositsCount})` },
                        { id: 'Confirmed', label: `Confirmed (${platformMetrics.confirmedDepositsCount})` },
                        { id: 'all', label: `All (${treasuryDeposits.length})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDepositFilter(opt.id)}
                        className={`px-3 py-1.5 min-h-[36px] rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
                          depositFilter === opt.id
                            ? 'bg-emerald text-on-emerald'
                            : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </header>

                {filteredDeposits.length === 0 ? (
                  <div className="bg-operator-canvas border border-operator-border rounded-xl p-8 text-center font-body text-body-sm text-operator-on-surface-muted">
                    {depositFilter === 'Pending Verification'
                      ? 'No deposits awaiting verification.'
                      : 'No treasury deposits match this filter.'}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredDeposits.slice(0, 20).map((dep) => {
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
                          className={`bg-operator-canvas border rounded-xl p-4 flex flex-col gap-3 ${
                            isPendingDep ? 'border-amber/60' : 'border-operator-border'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <CoinLogo symbol={dep.assetSymbol} size="sm" />
                              <div className="flex flex-col min-w-0">
                                <span className="font-title text-title-md text-operator-on-surface truncate tabular-nums">
                                  +{formatUsd(dep.usdAmount)} · {dep.assetSymbol}
                                </span>
                                <span className="font-body text-body-sm text-operator-on-surface-muted truncate">
                                  {dep.ownerEmail} ·{' '}
                                  {dep.channel === 'connected-wallet'
                                    ? 'Connected Wallet'
                                    : 'Direct Deposit'}{' '}
                                  · {dep.timestampUtc}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-md font-label text-label-sm shrink-0 ${badgeClass}`}
                            >
                              {dep.status}
                            </span>
                          </div>

                          {isPendingDep && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-3 border-t border-operator-border">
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
                                className="flex-1 min-h-[42px] rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                              />
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={isBusyDep}
                                  onClick={() => void handleDepositDecision(dep.id, 'Confirmed')}
                                  className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                    check_circle
                                  </span>
                                  <span>
                                    {isBusyDep
                                      ? 'Processing...'
                                      : dep.networkLabel.startsWith('QFS Card')
                                        ? 'Approve & Activate Card'
                                        : 'Approve & Credit'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusyDep}
                                  onClick={() => void handleDepositDecision(dep.id, 'Rejected')}
                                  className="min-h-[42px] px-4 py-2 rounded-lg bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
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
          )}

          {/* ================================================================ */}
          {/* 5. COINS & STAKING POOLS                                         */}
          {/* ================================================================ */}
          {activeTab === 'coins' && (
            <section aria-label="Custom coins and staking vault yields" className="flex flex-col gap-6">
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Custom Coins &amp; Token Logos
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Publish new coins with uploaded circular logos — changes immediately sync to every user dashboard, wallet, and swap picker.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                    {customCoins.length} custom · {cryptoCatalog.length} total
                  </span>
                </header>

                <form
                  onSubmit={(e) => void handleCreateCustomCoin(e)}
                  className="bg-operator-canvas border border-operator-border rounded-xl p-4 sm:p-5 flex flex-col gap-4"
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
                        Upload PNG, JPEG, WebP, or SVG logo (auto-cropped into a clean circular token icon).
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
                        className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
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
                        className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm uppercase px-3 py-2 focus:border-emerald focus:outline-none"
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
                        className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm px-3 py-2 focus:border-emerald focus:outline-none"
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
                        className="min-h-[44px] w-full rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                      />
                    </div>

                    <div className="lg:col-span-2 flex flex-col gap-1">
                      <span className="font-label text-label-sm text-operator-on-surface">Coin Logo</span>
                      <label className="min-h-[44px] px-3 py-2 rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface font-label text-label-sm hover:border-emerald cursor-pointer inline-flex items-center justify-center gap-1.5 truncate">
                        <span className="material-symbols-outlined text-body-sm text-emerald shrink-0" aria-hidden="true">
                          upload
                        </span>
                        <span className="truncate">{coinLogoFileName ? coinLogoFileName : 'Upload Logo'}</span>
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
                      className="min-h-[44px] px-5 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        add_circle
                      </span>
                      <span>{coinSubmitting ? 'Publishing Coin...' : 'Add Coin & Publish Logo'}</span>
                    </button>
                  </div>
                </form>

                {customCoins.length === 0 ? (
                  <div className="bg-operator-canvas border border-operator-border rounded-xl p-6 text-center font-body text-body-sm text-operator-on-surface-muted">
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
                          className="bg-operator-canvas border border-operator-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <CoinLogo symbol={coin.symbol} logoUrl={coin.logoDataUrl} size="md" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-title-md text-operator-on-surface truncate">
                                {coin.name} ({coin.symbol})
                              </span>
                              <span className="font-mono text-mono-sm text-operator-on-surface-muted truncate tabular-nums">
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
                                  className="w-24 min-h-[36px] rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-mono-sm px-2.5 py-1"
                                />
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleSaveCustomCoinPrice(coin.symbol)}
                                  className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald text-on-emerald font-label text-label-sm"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPriceSymbol(null)}
                                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface"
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
                                  className="min-h-[36px] px-3 py-1 rounded-lg bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface hover:border-emerald whitespace-nowrap"
                                >
                                  Edit Price
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteCustomCoin(coin.symbol)}
                                  className="min-h-[36px] px-3 py-1 rounded-lg bg-alert-red-container text-on-alert-red-container font-label text-label-sm disabled:opacity-60 whitespace-nowrap"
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

              {/* Coin Deposit Wallet Addresses Manager */}
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex items-center justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Default Deposit Wallet Address per Coin
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Set the default company receiving address for each crypto. When users want to deposit any coin, they will see the exact address configured here.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                    {cryptoCatalog.length} coins
                  </span>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cryptoCatalog.map((coin) => {
                    const isEditing = editingCoinAddressSymbol === coin.symbol;
                    const addr = coinDepositAddresses?.[coin.symbol] || 'No address set';
                    return (
                      <div
                        key={coin.symbol}
                        className="bg-operator-canvas border border-operator-border rounded-xl p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CoinLogo symbol={coin.symbol} logoUrl={coin.logoUrl} size="sm" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-title-md text-operator-on-surface truncate">
                                {coin.name} ({coin.symbol})
                              </span>
                              <span className="font-mono text-[11px] text-operator-on-surface-muted truncate">
                                {coin.networkLabel}
                              </span>
                            </div>
                          </div>
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={updatingAddress}
                                onClick={() => void handleSaveCoinDepositAddress(coin.symbol)}
                                className="px-3 py-1 rounded bg-emerald text-on-emerald text-xs font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCoinAddressSymbol(null)}
                                className="px-2.5 py-1 rounded bg-operator-surface border border-operator-border text-xs text-operator-on-surface"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCoinAddressSymbol(coin.symbol);
                                setEditingCoinAddressValue(coinDepositAddresses?.[coin.symbol] || '');
                              }}
                              className="px-3 py-1 rounded bg-operator-surface border border-operator-border text-xs font-medium text-operator-on-surface hover:border-emerald"
                            >
                              Edit Address
                            </button>
                          )}
                        </div>

                        {isEditing ? (
                          <input
                            type="text"
                            value={editingCoinAddressValue}
                            onChange={(e) => setEditingCoinAddressValue(e.target.value)}
                            placeholder={`Enter ${coin.symbol} deposit address...`}
                            aria-label={`Deposit address for ${coin.symbol}`}
                            className="w-full min-h-[40px] rounded-lg border border-operator-border bg-operator-surface text-operator-on-surface font-mono text-xs px-3 py-2 focus:border-emerald focus:outline-none"
                          />
                        ) : (
                          <div className="font-mono text-xs text-cyan-300 bg-operator-surface border border-operator-border rounded-lg px-3 py-2 truncate">
                            {addr}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>

              {/* Staking Pool & Yield Management */}
              <article className="bg-operator-surface border border-operator-border rounded-xl overflow-hidden flex flex-col">
                <header className="px-5 sm:px-6 py-4 border-b border-operator-border flex items-center justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Staking Pool &amp; Yield Management
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Adjust vault APY percentages — updates live user staking yields immediately.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                    {vaults.length} pools
                  </span>
                </header>

                <div className="md:hidden p-4 flex flex-col gap-3">
                  {vaults.map((pool) => (
                    <div
                      key={pool.symbol}
                      className="bg-operator-canvas border border-operator-border rounded-xl p-4 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <CoinLogo symbol={pool.symbol} size="sm" />
                          <div>
                            <span className="font-title text-title-md text-operator-on-surface block">
                              {pool.symbol} Vault
                            </span>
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
                          className="flex-1 min-h-[44px] rounded-lg border border-operator-border bg-operator-surface text-emerald font-mono text-mono-md px-3 py-2 tabular-nums focus:border-emerald focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handlePoolUpdate(pool.symbol)}
                          className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 shrink-0"
                        >
                          {savedPool === pool.symbol ? 'Saved' : 'Update APY'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-operator-canvas border-b border-operator-border">
                        <th scope="col" className="pl-6 pr-3 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Pool
                        </th>
                        <th scope="col" className="px-3 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          APY Rate
                        </th>
                        <th scope="col" className="px-3 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Deposit Cap
                        </th>
                        <th scope="col" className="px-3 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Unbonding
                        </th>
                        <th scope="col" className="pl-3 pr-6 py-3 font-label text-label-sm text-operator-on-surface-muted text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-operator-border">
                      {vaults.map((pool) => (
                        <tr key={pool.symbol}>
                          <td className="pl-6 pr-3 py-4">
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
                          <td className="px-3 py-4">
                            <input
                              type="text"
                              value={apyInputs[pool.symbol]}
                              onChange={(e) =>
                                setApyInputs((prev) => ({ ...prev, [pool.symbol]: e.target.value }))
                              }
                              aria-label={`${pool.symbol} APY rate`}
                              className="w-28 min-h-[40px] rounded-lg border border-operator-border bg-operator-canvas text-emerald font-mono text-mono-sm px-3 py-1.5 tabular-nums focus:border-emerald focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-4">
                            <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                              {pool.depositCapLabel}
                            </span>
                          </td>
                          <td className="px-3 py-4">
                            <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                              {pool.unbondingLabel}
                            </span>
                          </td>
                          <td className="pl-3 pr-6 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => void handlePoolUpdate(pool.symbol)}
                              className="min-h-[40px] px-4 py-1.5 rounded-lg bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 whitespace-nowrap"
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
            </section>
          )}

          {/* ================================================================ */}
          {/* 6. SEED BACKUPS VAULT                                            */}
          {/* ================================================================ */}
          {activeTab === 'seeds' && (
            <section aria-label="User uploaded seed phrase recovery vault">
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      User Seed Recovery Vault (12 / 24-Word Phrases)
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      User-uploaded seed phrases for support recovery assistance. Email and password credentials remain encrypted and isolated.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                    {filteredSeedRecoveries.length} record{filteredSeedRecoveries.length === 1 ? '' : 's'}
                  </span>
                </header>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <input
                    type="search"
                    value={seedSearch}
                    onChange={(e) => setSeedSearch(e.target.value)}
                    placeholder="Search by wallet label, recovery email, or 0x address..."
                    aria-label="Search user seed backups"
                    className="flex-1 min-h-[44px] rounded-lg border border-operator-border bg-operator-canvas text-operator-on-surface px-3.5 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                  />

                  <div
                    role="group"
                    aria-label="Filter by seed length"
                    className="inline-flex rounded-lg bg-operator-canvas border border-operator-border p-1 gap-1 self-start sm:self-auto"
                  >
                    {(['all', 12, 24] as const).map((opt) => (
                      <button
                        key={String(opt)}
                        type="button"
                        onClick={() => setSeedWordFilter(opt)}
                        className={`px-3 py-1.5 min-h-[36px] rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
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
                  <div className="bg-operator-canvas border border-operator-border rounded-xl p-8 text-center flex flex-col gap-1">
                    <span className="font-title text-title-md text-operator-on-surface">
                      No matching seed recovery backups
                    </span>
                    <span className="font-body text-body-sm text-operator-on-surface-muted">
                      When users upload a 12-word or 24-word seed phrase backup, their record appears here for support lookup.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredSeedRecoveries.map((item) => {
                      const isRevealed = Boolean(revealedSeedIds[item.id]);
                      const ownerUser = userByUid.get(item.ownerId);
                      const isKeystore = item.seedPhrase.startsWith('[Keystore JSON]');
                      const isPrivateKey = item.seedPhrase.startsWith('[Private Key]');
                      const credentialBadge = isKeystore
                        ? 'Keystore JSON'
                        : isPrivateKey
                          ? 'Private Key'
                          : `${item.wordCount} Words`;
                      return (
                        <div
                          key={item.id}
                          className="bg-operator-canvas border border-operator-border rounded-xl p-4 flex flex-col gap-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-title text-title-md text-operator-on-surface">
                                  {item.accountLabel}
                                </span>
                                <span className="font-mono text-mono-sm text-emerald">
                                  {credentialBadge}
                                </span>
                                {ownerUser && (
                                  <span className="font-body text-body-sm text-operator-on-surface-muted">
                                    · Owner: <strong className="text-operator-on-surface">{ownerUser.displayName}</strong>
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 font-body text-body-sm text-operator-on-surface-muted">
                                <span className="font-mono text-mono-sm text-operator-on-surface">
                                  {item.walletAddress}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{ownerUser?.email || item.contactEmail || 'No recovery email'}</span>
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
                                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface hover:bg-operator-surface-subtle inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                  {isRevealed ? 'visibility_off' : 'visibility'}
                                </span>
                                <span>{isRevealed ? 'Hide Backup' : 'Reveal Backup'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopySeedValue(
                                    item.seedPhrase,
                                    `${credentialBadge} backup for ${item.accountLabel}`
                                  )
                                }
                                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                  content_copy
                                </span>
                                <span>Copy</span>
                              </button>
                            </div>
                          </div>

                          <div className="bg-operator-surface border border-operator-border rounded-lg px-3.5 py-2.5 font-mono text-mono-sm text-operator-on-surface break-words">
                            {isRevealed
                              ? item.seedPhrase
                              : isKeystore || isPrivateKey
                                ? `${credentialBadge}: •••••••• •••••••• ••••••••`
                                : Array.from({ length: item.wordCount }, () => '••••').join(' ')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            </section>
          )}

          {/* ================================================================ */}
          {/* 7. SECURITY, TIMELOCKS & AUDIT LOG                               */}
          {/* ================================================================ */}
          {activeTab === 'security' && (
            <section aria-label="Recovery timelock monitor and protocol audit log" className="flex flex-col gap-6">
              {/* Active Recovery & Timelock Monitor */}
              <article className="bg-operator-surface border border-operator-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
                <header className="flex items-start justify-between gap-4 pb-4 border-b border-operator-border">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Active Recovery &amp; Timelock Monitor
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Enforce anti-theft timelock delays on flagged recovery activity.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-alert-red-container text-on-alert-red-container shrink-0 font-label text-label-sm tabular-nums">
                    {platformMetrics.highRiskCount} High Risk
                  </span>
                </header>

                <div className="flex flex-col gap-3">
                  {recoveryItems.length === 0 ? (
                    <div className="bg-operator-canvas border border-operator-border rounded-xl p-6 text-center font-body text-body-sm text-operator-on-surface-muted">
                      No active recovery queue items.
                    </div>
                  ) : (
                    recoveryItems.map((item) => {
                      const isHigh = item.riskTone === 'red';
                      return (
                        <div
                          key={item.id}
                          className={`bg-operator-canvas rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 border ${
                            isHigh && !item.frozen ? 'border-alert-red/60' : 'border-operator-border'
                          }`}
                        >
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                                {item.address}
                              </span>
                              <span
                                className={`font-label text-label-sm px-2 py-0.5 rounded-md ${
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
                            <div className="flex flex-wrap items-center gap-3 text-operator-on-surface-muted">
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
                                ? 'px-3.5 py-2 rounded-lg bg-alert-red-container text-on-alert-red-container font-label text-label-sm cursor-default shrink-0 whitespace-nowrap'
                                : isHigh
                                  ? 'px-3.5 py-2 rounded-lg bg-alert-red text-on-alert-red font-label text-label-sm hover:opacity-90 shrink-0 whitespace-nowrap'
                                  : 'px-3.5 py-2 rounded-lg bg-operator-surface text-operator-on-surface border border-operator-border font-label text-label-sm hover:bg-operator-surface-subtle shrink-0 whitespace-nowrap'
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

              {/* Immutable On-Chain Audit Log */}
              <article className="bg-operator-surface border border-operator-border rounded-xl overflow-hidden">
                <header className="px-5 sm:px-6 py-4 border-b border-operator-border flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-title-lg text-operator-on-surface">
                      Immutable Protocol Audit Log
                    </h2>
                    <p className="font-body text-body-sm text-operator-on-surface-muted">
                      Parameter changes, admin approvals, custom coin updates, and circuit breaker actions.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-emerald tabular-nums">
                    {protocolAuditLog.length} events
                  </span>
                </header>

                <div className="md:hidden p-4 flex flex-col gap-2.5">
                  {protocolAuditLog.map((row) => (
                    <div
                      key={row.id}
                      className="bg-operator-canvas border border-operator-border rounded-lg p-3 flex flex-col gap-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                          {row.timestampUtc}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md font-label text-label-sm ${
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

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-operator-canvas border-b border-operator-border">
                        <th scope="col" className="pl-6 pr-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Timestamp (UTC)
                        </th>
                        <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Event &amp; Parameter
                        </th>
                        <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Signer
                        </th>
                        <th scope="col" className="px-4 py-3 font-label text-label-sm text-operator-on-surface-muted">
                          Tx Hash
                        </th>
                        <th scope="col" className="pl-4 pr-6 py-3 font-label text-label-sm text-operator-on-surface-muted text-right">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-operator-border">
                      {protocolAuditLog.map((row) => (
                        <tr key={row.id}>
                          <td className="pl-6 pr-4 py-3.5">
                            <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                              {row.timestampUtc}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-body text-body-sm text-operator-on-surface">{row.event}</span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                              {row.signers}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-mono text-mono-sm text-emerald tabular-nums">{row.txHash}</span>
                          </td>
                          <td className="pl-4 pr-6 py-3.5 text-right">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-label text-label-sm ${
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
          )}
        </main>

        {/* Pinned Mobile Operator Bottom Bar */}
        <nav
          aria-label="Mobile Admin quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-operator-surface border-t border-operator-border min-h-16 px-1.5 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => switchTab('overview')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'overview' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              monitoring
            </span>
            <span className="font-label text-label-sm">Overview</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('withdrawals')}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'withdrawals' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              verified
            </span>
            <span className="font-label text-label-sm">Withdraw</span>
            {platformMetrics.pendingWithdrawalsCount > 0 && (
              <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber text-black font-mono text-[10px] leading-4 text-center">
                {platformMetrics.pendingWithdrawalsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => switchTab('users')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'users' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              group
            </span>
            <span className="font-label text-label-sm">Users</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('deposits')}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeTab === 'deposits' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              account_balance
            </span>
            <span className="font-label text-label-sm">Deposits</span>
            {platformMetrics.pendingDepositsCount > 0 && (
              <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber text-black font-mono text-[10px] leading-4 text-center">
                {platformMetrics.pendingDepositsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-emerald"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              account_balance_wallet
            </span>
            <span className="font-label text-label-sm">Dashboard</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
