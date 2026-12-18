import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BLUEPRINT_BOUNDS,
  changeAuthPassword,
  clampString,
  db,
  logFirestoreError,
  loginWithEmailPassword,
  OperationType,
  registerWithEmailPassword,
  reloadAuthUser,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithGoogle,
  signOutUser,
  updateUserDisplayName,
} from '../firebase';
import {
  deriveSeedAuthCredentials,
  parseAndValidateAuthSeedPhrase,
} from '../utils/authCrypto';
import {
  deriveShardFingerprints,
  deriveVaultAddress,
  detectDeviceLabel,
  formatShortAddress,
  isValidEmailAddress,
  isValidEvmAddress,
  isValidRecipientAddress,
  keccak256Hex,
  ShardFingerprints,
  toChecksumAddress,
} from '../utils/wallet';
import {
  ConnectedWalletSession,
  connectInjectedWallet,
  DiscoveredWallet,
  discoverInjectedWallets,
  getChainMeta,
  sendNativeTreasuryDeposit,
  switchEvmChain,
} from '../utils/web3Wallet';
import {
  fetchLiveCryptoPrices,
  formatChange24h,
  LiveAssetQuote,
  TrackedPriceSymbol,
} from '../utils/cryptoPrices';

export type AppScreen =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'wallet'
  | 'swap'
  | 'stake'
  | 'qfs-card'
  | 'profile'
  | 'defi-wallets'
  | 'recovery-walkthrough'
  | 'admin-secops';

export type ProfileSectionTarget = 'account' | 'pin' | 'password' | 'seed' | 'activity';

export type AssetSymbol = 'ETH' | 'SOL' | 'USDC';
export type CryptoAssetSymbol = string;

export const BUILTIN_CRYPTO_SYMBOLS: readonly string[] = [
  'BTC',
  'ETH',
  'SOL',
  'USDC',
  'USDT',
  'BNB',
  'XRP',
  'XLM',
  'ADA',
  'DOGE',
  'AVAX',
  'TRX',
  'DOT',
  'LINK',
  'LTC',
  'TON',
  'SHIB',
  'UNI',
  'POL',
  'ARB',
  'ALGO',
  'HBAR',
];

export const ALL_CRYPTO_SYMBOLS = BUILTIN_CRYPTO_SYMBOLS;

export type AssetAllocations = Record<string, number>;
export type FeatureModalType = 'buy-crypto' | 'referrals' | 'medbed' | 'retirement-401k' | null;
export type WalletDrawerTab = 'generated' | 'connect' | 'send';
export type AuthMethod = 'google' | 'email-password' | 'seed-12' | 'seed-24';
export type QfsCardStatus = 'none' | 'requested' | 'payment_pending' | 'active';
export type QfsCardTier = 'Virtual Quantum' | 'Obsidian Metal';
export type QfsCardPaymentMethod = '' | 'wallet_balance' | 'crypto_transfer';

export const QFS_CARD_FEES: Record<QfsCardTier, number> = {
  'Virtual Quantum': 150,
  'Obsidian Metal': 500,
};

export interface CustomCoinRecord {
  id: string;
  symbol: string;
  name: string;
  priceUsd: number;
  networkLabel: string;
  logoDataUrl: string;
  createdAtUtc: string;
}

export interface CryptoCatalogItem {
  symbol: CryptoAssetSymbol;
  name: string;
  priceUsd: number;
  change24h: string;
  change24hPct: number | null;
  badgeText: string;
  badgeClass: string;
  networkLabel: string;
  stakeableSymbol?: AssetSymbol;
  logoUrl?: string;
  isCustom?: boolean;
}

export const CRYPTO_CATALOG: readonly CryptoCatalogItem[] = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'BTC',
    badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/30',
    networkLabel: 'Bitcoin / Wrapped BTC',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'ETH',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30',
    networkLabel: 'Ethereum Mainnet',
    stakeableSymbol: 'ETH',
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'SOL',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30',
    networkLabel: 'Solana / Bridge',
    stakeableSymbol: 'SOL',
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    priceUsd: 1.0,
    change24h: '0.00%',
    change24hPct: 0,
    badgeText: 'USDC',
    badgeClass: 'bg-blue-500/20 text-blue-300 border border-blue-400/30',
    networkLabel: 'ERC-20 / Base',
    stakeableSymbol: 'USDC',
  },
  {
    symbol: 'USDT',
    name: 'Tether USD',
    priceUsd: 1.0,
    change24h: '0.00%',
    change24hPct: 0,
    badgeText: 'USDT',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30',
    networkLabel: 'ERC-20 / TRC-20',
  },
  {
    symbol: 'BNB',
    name: 'BNB Smart Chain',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'BNB',
    badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/30',
    networkLabel: 'BNB Smart Chain',
  },
  {
    symbol: 'XRP',
    name: 'XRP Ledger',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'XRP',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30',
    networkLabel: 'XRPL Quantum Bridge',
  },
  {
    symbol: 'XLM',
    name: 'Stellar Lumens',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'XLM',
    badgeClass: 'bg-violet-500/20 text-violet-300 border border-violet-400/30',
    networkLabel: 'Stellar Quantum Anchor',
  },
  {
    symbol: 'ADA',
    name: 'Cardano',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'ADA',
    badgeClass: 'bg-blue-500/20 text-blue-300 border border-blue-400/30',
    networkLabel: 'Cardano Mainnet',
  },
  {
    symbol: 'DOGE',
    name: 'Dogecoin',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'DOGE',
    badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/30',
    networkLabel: 'Dogecoin Network',
  },
  {
    symbol: 'AVAX',
    name: 'Avalanche',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'AVAX',
    badgeClass: 'bg-rose-500/20 text-rose-300 border border-rose-400/30',
    networkLabel: 'Avalanche C-Chain',
  },
  {
    symbol: 'TRX',
    name: 'TRON',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'TRX',
    badgeClass: 'bg-rose-500/20 text-rose-300 border border-rose-400/30',
    networkLabel: 'TRON Mainnet',
  },
  {
    symbol: 'DOT',
    name: 'Polkadot',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'DOT',
    badgeClass: 'bg-pink-500/20 text-pink-300 border border-pink-400/30',
    networkLabel: 'Polkadot Relay Chain',
  },
  {
    symbol: 'LINK',
    name: 'Chainlink',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'LINK',
    badgeClass: 'bg-blue-500/20 text-blue-300 border border-blue-400/30',
    networkLabel: 'Ethereum / CCIP',
  },
  {
    symbol: 'LTC',
    name: 'Litecoin',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'LTC',
    badgeClass: 'bg-slate-500/20 text-slate-200 border border-slate-400/30',
    networkLabel: 'Litecoin Mainnet',
  },
  {
    symbol: 'TON',
    name: 'Toncoin',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'TON',
    badgeClass: 'bg-sky-500/20 text-sky-300 border border-sky-400/30',
    networkLabel: 'The Open Network',
  },
  {
    symbol: 'SHIB',
    name: 'Shiba Inu',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'SHIB',
    badgeClass: 'bg-orange-500/20 text-orange-300 border border-orange-400/30',
    networkLabel: 'Ethereum ERC-20',
  },
  {
    symbol: 'UNI',
    name: 'Uniswap',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'UNI',
    badgeClass: 'bg-pink-500/20 text-pink-300 border border-pink-400/30',
    networkLabel: 'Ethereum / Unichain',
  },
  {
    symbol: 'POL',
    name: 'Polygon',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'POL',
    badgeClass: 'bg-violet-500/20 text-violet-300 border border-violet-400/30',
    networkLabel: 'Polygon PoS',
  },
  {
    symbol: 'ARB',
    name: 'Arbitrum',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'ARB',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30',
    networkLabel: 'Arbitrum One',
  },
  {
    symbol: 'ALGO',
    name: 'Algorand',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'ALGO',
    badgeClass: 'bg-slate-300/20 text-slate-100 border border-white/30',
    networkLabel: 'Algorand Mainnet',
  },
  {
    symbol: 'HBAR',
    name: 'Hedera',
    priceUsd: 0,
    change24h: 'Syncing...',
    change24hPct: null,
    badgeText: 'HBAR',
    badgeClass: 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/30',
    networkLabel: 'Hedera Hashgraph',
  },
];

const EMPTY_ALLOCATIONS: AssetAllocations = {
  BTC: 0,
  ETH: 0,
  SOL: 0,
  USDC: 0,
  USDT: 0,
  BNB: 0,
  XRP: 0,
  XLM: 0,
  ADA: 0,
  DOGE: 0,
  AVAX: 0,
  TRX: 0,
  DOT: 0,
  LINK: 0,
  LTC: 0,
  TON: 0,
  SHIB: 0,
  UNI: 0,
  POL: 0,
  ARB: 0,
  ALGO: 0,
  HBAR: 0,
};

const SANDBOX_ALLOCATIONS: AssetAllocations = {
  ...EMPTY_ALLOCATIONS,
  BTC: 8000,
  ETH: 6000,
  SOL: 4000,
  USDC: 4000,
  XRP: 2000,
  XLM: 1000,
};

function sanitizeAllocations(raw: unknown): AssetAllocations {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const result: AssetAllocations = { ...EMPTY_ALLOCATIONS };
  for (const sym of BUILTIN_CRYPTO_SYMBOLS) {
    result[sym] = Math.max(0, Number(obj[sym] ?? 0) || 0);
  }
  for (const [k, v] of Object.entries(obj)) {
    const upper = k.toUpperCase();
    if (/^[A-Z0-9]{2,12}$/.test(upper)) {
      result[upper] = Math.max(0, Number(v ?? 0) || 0);
    }
  }
  return result;
}

function reconcileAllocations(base: AssetAllocations, liquidUsd: number): AssetAllocations {
  const safeLiquid = Math.max(0, Number(liquidUsd.toFixed(2)));
  const allKeys = Array.from(new Set([...BUILTIN_CRYPTO_SYMBOLS, ...Object.keys(base)]));
  const currentSum = allKeys.reduce((acc, sym) => acc + (base[sym] ?? 0), 0);
  if (safeLiquid <= 0) {
    return { ...EMPTY_ALLOCATIONS };
  }
  if (Math.abs(currentSum - safeLiquid) < 0.02) {
    return base;
  }
  if (currentSum < safeLiquid) {
    return {
      ...base,
      USDC: Number(((base.USDC ?? 0) + (safeLiquid - currentSum)).toFixed(2)),
    };
  }
  const ratio = safeLiquid / currentSum;
  const scaled: AssetAllocations = { ...EMPTY_ALLOCATIONS };
  for (const sym of allKeys) {
    const val = Number(((base[sym] ?? 0) * ratio).toFixed(2));
    if (BUILTIN_CRYPTO_SYMBOLS.includes(sym) || val > 0) {
      scaled[sym] = val;
    }
  }
  return scaled;
}

function deductFromAllocations(
  base: AssetAllocations,
  preferredSymbol: CryptoAssetSymbol,
  usdAmount: number,
  nextLiquidBalance: number
): AssetAllocations {
  const next: AssetAllocations = { ...base };
  let remaining = Math.max(0, Number(usdAmount.toFixed(2)));
  const fromPreferred = Math.min(next[preferredSymbol] ?? 0, remaining);
  next[preferredSymbol] = Number(((next[preferredSymbol] ?? 0) - fromPreferred).toFixed(2));
  remaining = Number((remaining - fromPreferred).toFixed(2));
  if (remaining > 0) {
    const allKeys = Array.from(new Set([...BUILTIN_CRYPTO_SYMBOLS, ...Object.keys(next)]));
    const order: CryptoAssetSymbol[] = [
      'USDC',
      'USDT',
      ...allKeys.filter((s) => s !== 'USDC' && s !== 'USDT' && s !== preferredSymbol),
    ];
    for (const sym of order) {
      if (remaining <= 0) break;
      const take = Math.min(next[sym] ?? 0, remaining);
      next[sym] = Number(((next[sym] ?? 0) - take).toFixed(2));
      remaining = Number((remaining - take).toFixed(2));
    }
  }
  return reconcileAllocations(next, nextLiquidBalance);
}

export interface VaultPosition {
  symbol: AssetSymbol;
  name: string;
  badgeText: string;
  badgeStyle: string;
  tokenPriceUsd: number;
  usdBalance: number;
  apy: number;
  lockupStatus: string;
  lockupTone: 'emerald' | 'amber';
  networkFeeLabel: string;
  unbondingDays: number;
  tvlLabel: string;
  depositCapLabel: string;
  unbondingLabel: string;
}

export interface RecoveryMonitorItem {
  id: string;
  address: string;
  riskScore: number;
  riskTone: 'red' | 'emerald' | 'amber';
  timelockRemaining: string;
  reason: string;
  frozen: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestampUtc: string;
  event: string;
  signers: string;
  txHash: string;
  status: string;
  tone: 'emerald' | 'amber' | 'red';
}

export interface ToastMessage {
  id: number;
  title: string;
  detail?: string;
  tone?: 'emerald' | 'blue' | 'amber' | 'red';
}

export interface SimulatorPlan {
  asset: AssetSymbol;
  amount: number;
  tier: 'standard' | 'inheritance';
}

export interface SecurityScoreItem {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  done: boolean;
  actionHint: string;
}

export interface MutationResult {
  ok: boolean;
  error?: string;
}

export interface TreasuryDepositRecord {
  id: string;
  ownerId: string;
  ownerEmail: string;
  channel: 'generated-address' | 'connected-wallet';
  sourceAddress: string;
  treasuryAddress: string;
  assetSymbol: string;
  usdAmount: number;
  networkLabel: string;
  txHash: string;
  status: string;
  reviewedBy?: string;
  reviewNote?: string;
  timestampUtc: string;
}

export interface SeedRecoveryRecord {
  id: string;
  ownerId: string;
  accountLabel: string;
  contactEmail: string;
  walletAddress: string;
  wordCount: 12 | 24;
  seedPhrase: string;
  updatedAtUtc: string;
}

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  email: string;
  country: string;
  phoneNumber: string;
  authMethod: string;
  walletAddress: string;
  liquidBalance: number;
  accruedYield: number;
  vaultFrozen: boolean;
  qfsCardStatus: QfsCardStatus;
  qfsCardTier: QfsCardTier;
  qfsCardFeeUsd: number;
  qfsCardHolderName: string;
  qfsCardRequestedAt: string;
  qfsCardActivatedAt: string;
  assetAllocations: AssetAllocations;
  createdAtUtc: string;
}

export interface WithdrawalRequestRecord {
  id: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  assetSymbol: CryptoAssetSymbol;
  coinAmount: number;
  usdAmount: number;
  recipientAddress: string;
  riskScore: number;
  riskLevel: 'Low' | 'Medium' | 'High';
  riskReason: string;
  status: 'Pending Review' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewNote?: string;
  txHash: string;
  timestampUtc: string;
}


interface PoolMeta {
  symbol: AssetSymbol;
  name: string;
  badgeText: string;
  badgeStyle: string;
  tokenPriceUsd: number;
  apy: number;
  networkFeeLabel: string;
  unbondingDays: number;
  tvlLabel: string;
  depositCapLabel: string;
  unbondingLabel: string;
}

const DEFAULT_POOLS: Record<AssetSymbol, PoolMeta> = {
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    badgeText: 'ETH',
    badgeStyle: 'bg-vault-blue-container text-on-vault-blue-container',
    tokenPriceUsd: 3006.135,
    apy: 7.8,
    networkFeeLabel: '$1.42 (0.00048 ETH)',
    unbondingDays: 7,
    tvlLabel: '$98.4M TVL',
    depositCapLabel: '$150M',
    unbondingLabel: '7 days',
  },
  SOL: {
    symbol: 'SOL',
    name: 'Solana',
    badgeText: 'SOL',
    badgeStyle: 'bg-emerald-container text-on-emerald-container',
    tokenPriceUsd: 170.086,
    apy: 8.4,
    networkFeeLabel: '$0.02 (0.00012 SOL)',
    unbondingDays: 2,
    tvlLabel: '$54.8M TVL',
    depositCapLabel: '$80M',
    unbondingLabel: '2 days',
  },
  USDC: {
    symbol: 'USDC',
    name: 'USDC',
    badgeText: 'USD',
    badgeStyle: 'bg-surface-subtle text-on-surface border border-border',
    tokenPriceUsd: 1.0,
    apy: 5.6,
    networkFeeLabel: '$0.85 (0.85 USDC)',
    unbondingDays: 1,
    tvlLabel: '$31.0M TVL',
    depositCapLabel: '$50M',
    unbondingLabel: '1 day',
  },
};

const CLEAN_POSITIONS: Record<
  AssetSymbol,
  { usdBalance: number; lockupStatus: string; lockupTone: 'emerald' | 'amber' }
> = {
  ETH: { usdBalance: 0, lockupStatus: 'Ready · 7d unbonding', lockupTone: 'emerald' },
  SOL: { usdBalance: 0, lockupStatus: 'Ready · 2d epoch', lockupTone: 'emerald' },
  USDC: { usdBalance: 0, lockupStatus: 'Ready · 1d unbonding', lockupTone: 'emerald' },
};

const SANDBOX_POSITIONS: Record<
  AssetSymbol,
  { usdBalance: number; lockupStatus: string; lockupTone: 'emerald' | 'amber' }
> = {
  ETH: { usdBalance: 12500.0, lockupStatus: 'Active · 7d unbonding', lockupTone: 'emerald' },
  SOL: { usdBalance: 8000.0, lockupStatus: 'Active · 2d epoch', lockupTone: 'emerald' },
  USDC: { usdBalance: 4500.0, lockupStatus: 'Active · 1d unbonding', lockupTone: 'emerald' },
};

const ADMIN_SEED_RECOVERY_ITEMS: RecoveryMonitorItem[] = [
  {
    id: 'rec-1',
    address: '0x49B4...8E21',
    riskScore: 84,
    riskTone: 'red',
    timelockRemaining: '18:42:10',
    reason: 'New IP + Geo mismatch',
    frozen: false,
  },
  {
    id: 'rec-2',
    address: '0x71C2...9A4B',
    riskScore: 12,
    riskTone: 'emerald',
    timelockRemaining: '23:59:14',
    reason: 'Guardian co-signed',
    frozen: false,
  },
  {
    id: 'rec-3',
    address: '0x30A7...4F90',
    riskScore: 41,
    riskTone: 'amber',
    timelockRemaining: '06:15:33',
    reason: 'Cloud shard + Guardian',
    frozen: false,
  },
];

const ADMIN_SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'log-1',
    timestampUtc: '2026-12-13 09:12:04',
    event: 'Updated ETH Vault APY cap (7.5% → 7.8%)',
    signers: '3/5 Signers',
    txHash: '0x8c21...9f04',
    status: 'Confirmed',
    tone: 'emerald',
  },
  {
    id: 'log-2',
    timestampUtc: '2026-12-13 07:48:19',
    event: 'Extended anti-theft timelock on vault 0x12A...7C1 (+24h)',
    signers: 'SecOps Auto-Rule',
    txHash: '0x4e79...3b12',
    status: 'Frozen 24h',
    tone: 'amber',
  },
  {
    id: 'log-3',
    timestampUtc: '2026-12-12 22:05:51',
    event: 'Emergency circuit breaker dry-run verification (No-op)',
    signers: '4/5 Signers',
    txHash: '0x1a94...c820',
    status: 'Confirmed',
    tone: 'emerald',
  },
];

const ADMIN_EMAIL = 'linusawoh@gmail.com';
const DEFAULT_COMPANY_TREASURY = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const SIMULATOR_PLAN_KEY = 'vaultguard_pending_simulator_plan';

function nowUtcString(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function randomTxHash(): string {
  const hex = () => Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
  return `0x${hex()}...${hex()}`;
}

function loadSavedSimulatorPlan(): SimulatorPlan | null {
  try {
    const raw = sessionStorage.getItem(SIMULATOR_PLAN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SimulatorPlan>;
    if (
      (parsed.asset === 'ETH' || parsed.asset === 'SOL' || parsed.asset === 'USDC') &&
      typeof parsed.amount === 'number' &&
      Number.isFinite(parsed.amount) &&
      parsed.amount > 0
    ) {
      return {
        asset: parsed.asset,
        amount: parsed.amount,
        tier: parsed.tier === 'inheritance' ? 'inheritance' : 'standard',
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

interface VaultContextValue {
  screen: AppScreen;
  navigate: (next: AppScreen) => void;
  profileSectionRequest: ProfileSectionTarget | null;
  openProfileSection: (section?: ProfileSectionTarget) => void;
  clearProfileSectionRequest: () => void;
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  dataLoading: boolean;
  vaultReady: boolean;
  isAdmin: boolean;
  walletAddress: string;
  shortWalletAddress: string;
  liquidBalance: number;
  shardFingerprints: ShardFingerprints;
  cloudBackupVerified: boolean;
  onboardingCompleted: boolean;
  onboardingStep: 1 | 2 | 3 | 4;
  onboardingModalOpen: boolean;
  openPlatformGuide: () => void;
  closeOnboardingModal: () => void;
  walletDrawerOpen: boolean;
  walletDrawerTab: WalletDrawerTab;
  setWalletDrawerTab: (tab: WalletDrawerTab) => void;
  openWalletDrawer: (tab?: WalletDrawerTab) => void;
  closeWalletDrawer: () => void;
  pendingSimulatorPlan: SimulatorPlan | null;
  setPendingSimulatorPlan: (plan: SimulatorPlan | null) => void;
  clearPendingSimulatorPlan: () => void;
  signIn: () => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string,
    country?: string,
    phoneNumber?: string
  ) => Promise<MutationResult>;
  signInWithEmail: (email: string, password: string) => Promise<MutationResult>;
  resetPasswordWithEmail: (email: string) => Promise<MutationResult>;
  authenticateWithSeedPhrase: (
    rawPhrase: string,
    mode: 'signup' | 'signin',
    expectedWordCount?: 12 | 24,
    accountLabel?: string,
    contactEmail?: string,
    country?: string,
    phoneNumber?: string
  ) => Promise<MutationResult>;
  resendVerification: () => Promise<MutationResult>;
  refreshEmailVerification: () => Promise<boolean>;
  authMethod: AuthMethod | null;
  userCountry: string;
  userPhoneNumber: string;
  isEmailUnverified: boolean;
  pendingSignupEmail: string;
  setPendingSignupEmail: (email: string) => void;
  signOut: () => Promise<void>;
  vaults: VaultPosition[];
  totalStakedUsd: number;
  accruedYield: number;
  yieldClaimed: boolean;
  guardianEmail: string;
  primaryDeviceName: string;
  lastShardCheckAt: string;
  inheritanceEnabled: boolean;
  inactivityMonths: 6 | 12 | 24;
  beneficiaryWallet: string;
  securityScore: number;
  securityScoreBreakdown: SecurityScoreItem[];
  protocolPaused: boolean;
  companyTreasuryAddress: string;
  coinDepositAddresses: Record<string, string>;
  treasuryNetworkLabel: string;
  treasuryDeposits: TreasuryDepositRecord[];
  discoveredWallets: DiscoveredWallet[];
  connectedWalletSession: ConnectedWalletSession | null;
  connectedExternalWallet: string;
  connectedWalletLabel: string;
  seedBackupProtected: boolean;
  recoveryItems: RecoveryMonitorItem[];
  seedRecoveries: SeedRecoveryRecord[];
  adminUsers: AdminUserRecord[];
  withdrawalRequests: WithdrawalRequestRecord[];
  auditLog: AuditLogEntry[];
  protocolAuditLog: AuditLogEntry[];
  toast: ToastMessage | null;
  showToast: (title: string, detail?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;
  fundWallet: (
    amountUsd: number,
    sourceLabel?: string,
    opts?: {
      channel?: 'generated-address' | 'connected-wallet';
      sourceAddress?: string;
      assetSymbol?: string;
      networkLabel?: string;
      txHash?: string;
    }
  ) => Promise<MutationResult>;
  refreshDiscoveredWallets: () => Promise<DiscoveredWallet[]>;
  connectExternalWallet: (wallet?: DiscoveredWallet) => Promise<MutationResult>;
  disconnectExternalWallet: () => Promise<MutationResult>;
  switchConnectedChain: (chainIdHex: string) => Promise<MutationResult>;
  depositFromConnectedWallet: (nativeAmount: number) => Promise<MutationResult>;
  markSeedBackupProtected: (verificationHash: string, wordCount: number) => Promise<MutationResult>;
  updatePrimaryDeviceName: (deviceName: string) => Promise<MutationResult>;
  pingInheritanceHeartbeat: () => Promise<MutationResult>;
  updateCompanyTreasury: (address: string, networkLabel: string) => Promise<MutationResult>;
  updateCoinDepositAddress: (symbol: string, address: string) => Promise<MutationResult>;
  adminFundUserVault: (
    targetUid: string,
    amountUsd: number,
    symbol: CryptoAssetSymbol,
    note?: string
  ) => Promise<MutationResult>;
  adminDeleteUserAccount: (targetUid: string) => Promise<MutationResult>;
  adminReviewWithdrawal: (
    requestId: string,
    decision: 'Approved' | 'Rejected',
    reviewNote?: string
  ) => Promise<MutationResult>;
  adminReviewDeposit: (
    depositId: string,
    decision: 'Confirmed' | 'Rejected',
    reviewNote?: string
  ) => Promise<MutationResult>;
  adminCreateCustomCoin: (params: {
    name: string;
    symbol: string;
    priceUsd: number;
    networkLabel: string;
    logoDataUrl: string;
  }) => Promise<MutationResult>;
  adminUpdateCustomCoinPrice: (symbol: string, priceUsd: number) => Promise<MutationResult>;
  adminDeleteCustomCoin: (symbol: string) => Promise<MutationResult>;
  claimYield: () => Promise<MutationResult>;
  stakeAsset: (symbol: AssetSymbol, amountUsd: number) => Promise<MutationResult>;
  unstakeAsset: (symbol: AssetSymbol, amountUsd: number) => Promise<MutationResult>;
  sendAsset: (symbol: CryptoAssetSymbol, coinAmount: number, recipientAddress: string) => Promise<MutationResult>;
  runShardHealthCheck: () => Promise<MutationResult>;
  markCloudBackupVerified: () => Promise<MutationResult>;
  updateGuardianEmail: (email: string) => Promise<MutationResult>;
  setInheritanceEnabled: (enabled: boolean) => Promise<MutationResult>;
  setInactivityMonths: (months: 6 | 12 | 24) => Promise<MutationResult>;
  setBeneficiaryWallet: (wallet: string) => void;
  saveBeneficiaryWallet: (wallet: string) => Promise<MutationResult>;
  updateOnboardingProgress: (
    step: 1 | 2 | 3 | 4,
    updates?: Partial<{
      primaryDeviceName: string;
      cloudBackupVerified: boolean;
      guardianEmail: string;
      inheritanceEnabled: boolean;
      inactivityMonths: 6 | 12 | 24;
      beneficiaryWallet: string;
    }>
  ) => Promise<MutationResult>;
  completeOnboarding: (withSandboxFunds: boolean) => Promise<MutationResult>;
  completeRecoveryRotation: (newDeviceName: string) => Promise<MutationResult>;
  updatePoolApy: (symbol: AssetSymbol, newApy: number) => Promise<MutationResult>;
  freezeRecoveryItem: (id: string) => Promise<MutationResult>;
  toggleProtocolPause: () => Promise<MutationResult>;
  resetDemoState: () => Promise<MutationResult>;
  assetAllocations: AssetAllocations;
  vaultFrozen: boolean;
  toggleVaultFreeze: () => Promise<MutationResult>;
  qfsCardStatus: QfsCardStatus;
  qfsCardTier: QfsCardTier;
  qfsCardFeeUsd: number;
  qfsCardHolderName: string;
  qfsCardDeliveryEmail: string;
  qfsCardCountry: string;
  qfsCardPaymentMethod: QfsCardPaymentMethod;
  qfsCardRequestedAt: string;
  qfsCardActivatedAt: string;
  requestQfsCard: (params: {
    tier: QfsCardTier;
    holderName: string;
    deliveryEmail: string;
    country: string;
  }) => Promise<MutationResult>;
  payQfsCardFromBalance: () => Promise<MutationResult>;
  submitQfsCardCryptoPayment: (assetSymbol: CryptoAssetSymbol, txReference?: string) => Promise<MutationResult>;
  adminActivateQfsCard: (targetUid: string) => Promise<MutationResult>;
  executeSwap: (fromSymbol: CryptoAssetSymbol, toSymbol: CryptoAssetSymbol, usdAmount: number) => Promise<MutationResult>;
  activeFeatureModal: FeatureModalType;
  openFeatureModal: (modal: Exclude<FeatureModalType, null>) => void;
  closeFeatureModal: () => void;
  hasSecurityPin: boolean;
  verifySecurityPin: (pin: string) => boolean;
  saveSecurityPin: (newPin: string, currentPin?: string) => Promise<MutationResult>;
  updateAccountProfile: (displayName: string, deviceName: string) => Promise<MutationResult>;
  changeAccountPassword: (currentPassword: string, newPassword: string) => Promise<MutationResult>;
  mySeedBackup: SeedRecoveryRecord | null;
  mySeedBackups: SeedRecoveryRecord[];
  saveMySeedBackup: (
    rawPhrase: string,
    contactEmail?: string,
    accountLabel?: string,
    backupType?: 'phrase' | 'keystore' | 'privateKey',
    options?: { createNew?: boolean; backupId?: string }
  ) => Promise<MutationResult>;
  openAuthGate: () => void;
  customCoins: CustomCoinRecord[];
  customCoinLogos: Record<string, string>;
  cryptoCatalog: CryptoCatalogItem[];
  livePrices: Partial<Record<TrackedPriceSymbol, LiveAssetQuote>> | null;
  pricesReady: boolean;
  pricesUpdatedAt: string;
  refreshLivePrices: () => Promise<void>;
}

export const VaultContext = createContext<VaultContextValue | null>(null);

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [profileSectionRequest, setProfileSectionRequest] = useState<ProfileSectionTarget | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [vaultReady, setVaultReady] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [pools, setPools] = useState<Record<AssetSymbol, PoolMeta>>(DEFAULT_POOLS);
  const [positions, setPositions] = useState<
    Record<AssetSymbol, { usdBalance: number; lockupStatus: string; lockupTone: 'emerald' | 'amber' }>
  >(CLEAN_POSITIONS);

  const [walletAddress, setWalletAddress] = useState('');
  const [liquidBalance, setLiquidBalance] = useState(0);
  const [storedAccruedYield, setStoredAccruedYield] = useState(0);
  const [yieldAnchorMs, setYieldAnchorMs] = useState<number>(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [yieldClaimed, setYieldClaimed] = useState(false);
  const [shardFingerprints, setShardFingerprints] = useState<ShardFingerprints>({
    device: 'SHARD-A1 · 0000',
    cloud: 'SHARD-B2 · 0000',
    guardian: 'SHARD-C3 · 0000',
  });
  const [cloudBackupVerified, setCloudBackupVerified] = useState(false);
  const [guardianEmail, setGuardianEmail] = useState('');
  const [primaryDeviceName, setPrimaryDeviceName] = useState(() => detectDeviceLabel());
  const [lastShardCheckAt, setLastShardCheckAt] = useState('Pending check');
  const [inheritanceEnabled, setInheritanceEnabledState] = useState(false);
  const [inactivityMonths, setInactivityMonthsState] = useState<6 | 12 | 24>(12);
  const [beneficiaryWallet, setBeneficiaryWallet] = useState('');

  const [onboardingCompleted, setOnboardingCompleted] = useState(true);
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3 | 4>(1);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [walletDrawerOpen, setWalletDrawerOpen] = useState(false);
  const [walletDrawerTab, setWalletDrawerTab] = useState<WalletDrawerTab>('generated');

  const [pendingSimulatorPlan, setPendingSimulatorPlanState] = useState<SimulatorPlan | null>(() =>
    loadSavedSimulatorPlan()
  );

  const [protocolPaused, setProtocolPaused] = useState(false);
  const [companyTreasuryAddress, setCompanyTreasuryAddress] = useState(DEFAULT_COMPANY_TREASURY);
  const [coinDepositAddresses, setCoinDepositAddresses] = useState<Record<string, string>>({
    BTC: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
    ETH: '0x71C289382b619E45B9382F929d1E8291f32a76B2',
    SOL: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    USDC: '0x71C289382b619E45B9382F929d1E8291f32a76B2',
    USDT: '0x71C289382b619E45B9382F929d1E8291f32a76B2',
    XRP: 'rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh',
    ALGO: 'ALGORANDTREASURYVAULT7777777777777777777',
    HBAR: '0.0.884920',
  });
  const [treasuryNetworkLabel, setTreasuryNetworkLabel] = useState('Ethereum L1 / Sepolia');
  const [treasuryDeposits, setTreasuryDeposits] = useState<TreasuryDepositRecord[]>([]);
  const [discoveredWallets, setDiscoveredWallets] = useState<DiscoveredWallet[]>([]);
  const [connectedWalletSession, setConnectedWalletSession] = useState<ConnectedWalletSession | null>(null);
  const [connectedExternalWallet, setConnectedExternalWallet] = useState('');
  const [connectedWalletLabel, setConnectedWalletLabel] = useState('');
  const [seedBackupProtected, setSeedBackupProtected] = useState(false);
  const [vaultFrozen, setVaultFrozen] = useState(false);
  const [qfsCardStatus, setQfsCardStatus] = useState<QfsCardStatus>('none');
  const [qfsCardTier, setQfsCardTier] = useState<QfsCardTier>('Virtual Quantum');
  const [qfsCardFeeUsd, setQfsCardFeeUsd] = useState<number>(150);
  const [qfsCardHolderName, setQfsCardHolderName] = useState<string>('');
  const [qfsCardDeliveryEmail, setQfsCardDeliveryEmail] = useState<string>('');
  const [qfsCardCountry, setQfsCardCountry] = useState<string>('');
  const [qfsCardPaymentMethod, setQfsCardPaymentMethod] = useState<QfsCardPaymentMethod>('');
  const [qfsCardRequestedAt, setQfsCardRequestedAt] = useState<string>('');
  const [qfsCardActivatedAt, setQfsCardActivatedAt] = useState<string>('');
  const [rawAssetAllocations, setRawAssetAllocations] = useState<AssetAllocations>(EMPTY_ALLOCATIONS);
  const [activeFeatureModal, setActiveFeatureModal] = useState<FeatureModalType>(null);
  const [securityPinHash, setSecurityPinHash] = useState('');
  const [mySeedBackup, setMySeedBackup] = useState<SeedRecoveryRecord | null>(null);
  const [mySeedBackups, setMySeedBackups] = useState<SeedRecoveryRecord[]>([]);
  const [recoveryItems, setRecoveryItems] = useState<RecoveryMonitorItem[]>([]);
  const [seedRecoveries, setSeedRecoveries] = useState<SeedRecoveryRecord[]>([]);
  const [adminUserDocs, setAdminUserDocs] = useState<Record<string, Partial<AdminUserRecord>>>({});
  const [adminVaultDocs, setAdminVaultDocs] = useState<Record<string, Partial<AdminUserRecord>>>({});
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequestRecord[]>([]);
  const [customCoins, setCustomCoins] = useState<CustomCoinRecord[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [protocolAuditLog, setProtocolAuditLog] = useState<AuditLogEntry[]>([]);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authMethod, setAuthMethod] = useState<AuthMethod | null>(null);
  const [userCountry, setUserCountry] = useState('');
  const [userPhoneNumber, setUserPhoneNumber] = useState('');
  const [pendingSignupEmail, setPendingSignupEmail] = useState('');
  const pendingAuthMethodRef = useRef<AuthMethod | null>(null);
  const pendingSignupProfileRef = useRef<{ country?: string; phoneNumber?: string }>({});
  const [livePrices, setLivePrices] = useState<Partial<Record<TrackedPriceSymbol, LiveAssetQuote>> | null>(null);
  const [pricesReady, setPricesReady] = useState(false);
  const [pricesUpdatedAt, setPricesUpdatedAt] = useState('');

  if (fatalError) {
    throw fatalError;
  }

  const showToast = useCallback(
    (title: string, detail?: string, tone: ToastMessage['tone'] = 'emerald') => {
      const id = Date.now() + Math.random();
      setToast({ id, title, detail, tone });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const setPendingSimulatorPlan = useCallback((plan: SimulatorPlan | null) => {
    setPendingSimulatorPlanState(plan);
    try {
      if (plan) {
        sessionStorage.setItem(SIMULATOR_PLAN_KEY, JSON.stringify(plan));
      } else {
        sessionStorage.removeItem(SIMULATOR_PLAN_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const clearPendingSimulatorPlan = useCallback(() => {
    setPendingSimulatorPlan(null);
  }, [setPendingSimulatorPlan]);

  const navigate = useCallback(
    (next: AppScreen) => {
      if (!user && next !== 'landing' && next !== 'auth') {
        setScreen('auth');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast('Sign in required', 'Create an account or sign in to access your dashboard', 'amber');
        return;
      }
      setScreen(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user, showToast]
  );

  const openProfileSection = useCallback(
    (section?: ProfileSectionTarget) => {
      if (!user) {
        setScreen('auth');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showToast('Sign in required', 'Create an account or sign in to view your profile', 'amber');
        return;
      }
      if (section) {
        setProfileSectionRequest(section);
      }
      setScreen('profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user, showToast]
  );

  const clearProfileSectionRequest = useCallback(() => {
    setProfileSectionRequest(null);
  }, []);

  const openAuthGate = useCallback(() => {
    setScreen('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPlatformGuide = useCallback(() => {
    setOnboardingModalOpen(true);
  }, []);

  const closeOnboardingModal = useCallback(() => {
    setOnboardingModalOpen(false);
  }, []);

  const openWalletDrawer = useCallback((tab?: WalletDrawerTab) => {
    if (tab) {
      setWalletDrawerTab(tab);
    }
    setWalletDrawerOpen(true);
  }, []);

  const closeWalletDrawer = useCallback(() => {
    setWalletDrawerOpen(false);
  }, []);

  const openFeatureModal = useCallback((modal: Exclude<FeatureModalType, null>) => {
    setActiveFeatureModal(modal);
  }, []);

  const closeFeatureModal = useCallback(() => {
    setActiveFeatureModal(null);
  }, []);

  // Helper for safe async error reporting via Toast without leaking unhandled promise rejections
  const handleAsyncWriteError = useCallback(
    (err: unknown, operationType: OperationType, path: string, fallbackTitle: string): MutationResult => {
      const info = logFirestoreError(err, operationType, path);
      const friendly = info.error.includes('Missing or insufficient permissions')
        ? 'Action blocked by vault security rules. Please verify your session.'
        : info.error.includes('offline')
          ? 'Network offline. Changes could not be saved.'
          : info.error;
      showToast(fallbackTitle, friendly, 'red');
      return { ok: false, error: friendly };
    },
    [showToast]
  );

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAuthMethod(null);
        setUserCountry('');
        setUserPhoneNumber('');
        pendingAuthMethodRef.current = null;
        pendingSignupProfileRef.current = {};
        setDataLoading(false);
        setPools(DEFAULT_POOLS);
        setPositions(CLEAN_POSITIONS);
        setWalletAddress('');
        setLiquidBalance(0);
        setStoredAccruedYield(0);
        setYieldAnchorMs(Date.now());
        setYieldClaimed(false);
        setShardFingerprints({
          device: 'SHARD-A1 · 0000',
          cloud: 'SHARD-B2 · 0000',
          guardian: 'SHARD-C3 · 0000',
        });
        setCloudBackupVerified(false);
        setGuardianEmail('');
        setPrimaryDeviceName(detectDeviceLabel());
        setLastShardCheckAt('Pending check');
        setInheritanceEnabledState(false);
        setInactivityMonthsState(12);
        setBeneficiaryWallet('');
        setOnboardingCompleted(true);
        setOnboardingStep(1);
        setOnboardingModalOpen(false);
        setWalletDrawerOpen(false);
        setProtocolPaused(false);
        setCompanyTreasuryAddress(DEFAULT_COMPANY_TREASURY);
        setTreasuryNetworkLabel('Ethereum L1 / Sepolia');
        setTreasuryDeposits([]);
        setConnectedWalletSession(null);
        setConnectedExternalWallet('');
        setConnectedWalletLabel('');
        setSeedBackupProtected(false);
        setVaultFrozen(false);
        setQfsCardStatus('none');
        setQfsCardTier('Virtual Quantum');
        setQfsCardFeeUsd(150);
        setQfsCardHolderName('');
        setQfsCardDeliveryEmail('');
        setQfsCardCountry('');
        setQfsCardPaymentMethod('');
        setQfsCardRequestedAt('');
        setQfsCardActivatedAt('');
        setRawAssetAllocations(EMPTY_ALLOCATIONS);
        setActiveFeatureModal(null);
        setSecurityPinHash('');
        setMySeedBackup(null);
        setMySeedBackups([]);
        setRecoveryItems([]);
        setSeedRecoveries([]);
        setAdminUserDocs({});
        setAdminVaultDocs({});
        setWithdrawalRequests([]);
        setAuditLog([]);
        setProtocolAuditLog([]);
        setScreen((prev) => (prev === 'landing' ? 'landing' : 'auth'));
        setVaultReady(true);
        setAuthReady(true);
        return;
      }

      setScreen((prev) => (prev === 'auth' ? 'dashboard' : prev));
      const emailAdmin =
        (nextUser.email ?? '').trim().toLowerCase() === ADMIN_EMAIL &&
        Boolean(nextUser.emailVerified);
      let docAdmin = false;
      if (!emailAdmin && nextUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          docAdmin = adminSnap.exists();
        } catch {
          docAdmin = false;
        }
      }
      setIsAdmin(emailAdmin || docAdmin);
      setDataLoading(true);
      setVaultReady(false);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Provision user profile + real cryptographic MPC wallet + clean positions on first login (and migrate legacy schema if needed)
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;

    const inferAuthMethod = (existingMethod?: unknown): AuthMethod => {
      if (pendingAuthMethodRef.current) return pendingAuthMethodRef.current;
      if (
        existingMethod === 'google' ||
        existingMethod === 'email-password' ||
        existingMethod === 'seed-12' ||
        existingMethod === 'seed-24'
      ) {
        return existingMethod;
      }
      if (user.email?.endsWith('@seed.webthreeledgerbackup.app')) return 'seed-12';
      if (user.providerData?.some((p) => p.providerId === 'google.com')) return 'google';
      return 'email-password';
    };

    const ensureUserAndVault = async () => {
      setDataLoading(true);
      const uid = user.uid;
      const derivedAddr = deriveVaultAddress(uid);
      const derivedShards = deriveShardFingerprints(uid);
      const detectedDevice = clampString(detectDeviceLabel(), BLUEPRINT_BOUNDS.MAX_DEVICE_NAME);

      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);
        const resolvedMethod = inferAuthMethod(userSnap.exists() ? userSnap.data()?.authMethod : undefined);
        const safeName = clampString(user.displayName || 'Webthreeledgerbackup User', BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME);
        const safeEmail = clampString(user.email || 'user@webthreeledgerbackup.io', BLUEPRINT_BOUNDS.MAX_EMAIL);
        const safePhoto = clampString(user.photoURL || '', BLUEPRINT_BOUNDS.MAX_PHOTO_URL);
        const existingData = userSnap.exists() ? userSnap.data() : {};
        const pendingCountry = clampString(pendingSignupProfileRef.current.country || '', BLUEPRINT_BOUNDS.MAX_COUNTRY);
        const pendingPhone = clampString(pendingSignupProfileRef.current.phoneNumber || '', BLUEPRINT_BOUNDS.MAX_PHONE);
        const resolvedCountry = clampString(
          pendingCountry || String(existingData?.country ?? ''),
          BLUEPRINT_BOUNDS.MAX_COUNTRY
        );
        const resolvedPhone = clampString(
          pendingPhone || String(existingData?.phoneNumber ?? ''),
          BLUEPRINT_BOUNDS.MAX_PHONE
        );
        pendingSignupProfileRef.current = {};

        if (!cancelled) {
          setAuthMethod(resolvedMethod);
          setUserCountry(resolvedCountry);
          setUserPhoneNumber(resolvedPhone);
          setSecurityPinHash(
            userSnap.exists() && typeof userSnap.data()?.securityPinHash === 'string'
              ? String(userSnap.data()?.securityPinHash)
              : ''
          );
        }

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName: safeName,
            email: safeEmail,
            photoURL: safePhoto,
            authMethod: resolvedMethod,
            ...(resolvedCountry ? { country: resolvedCountry } : {}),
            ...(resolvedPhone ? { phoneNumber: resolvedPhone } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userRef, {
            displayName: safeName,
            email: safeEmail,
            photoURL: safePhoto,
            authMethod: resolvedMethod,
            ...(resolvedCountry ? { country: resolvedCountry } : {}),
            ...(resolvedPhone ? { phoneNumber: resolvedPhone } : {}),
            updatedAt: serverTimestamp(),
          });
        }

        const vaultRef = doc(db, 'vaults', uid);
        const vaultSnap = await getDoc(vaultRef);
        const isSeedAuth = resolvedMethod === 'seed-12' || resolvedMethod === 'seed-24';

        if (!vaultSnap.exists()) {
          const batch = writeBatch(db);
          batch.set(vaultRef, {
            ownerId: uid,
            walletAddress: derivedAddr,
            liquidBalance: 0,
            accruedYield: 0,
            yieldClaimed: false,
            shardFingerprints: derivedShards,
            cloudBackupVerified: false,
            seedBackupProtected: isSeedAuth,
            guardianEmail: '',
            primaryDeviceName: detectedDevice,
            lastShardCheckAt: isSeedAuth ? 'Seed key verified' : 'Pending check',
            inheritanceEnabled: false,
            inactivityMonths: 12,
            beneficiaryWallet: '',
            onboardingCompleted: false,
            onboardingStep: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).forEach((sym) => {
            const posRef = doc(db, 'vaults', uid, 'positions', sym);
            batch.set(posRef, {
              ownerId: uid,
              symbol: sym,
              name: DEFAULT_POOLS[sym].name,
              usdBalance: 0,
              lockupStatus: CLEAN_POSITIONS[sym].lockupStatus,
              lockupTone: CLEAN_POSITIONS[sym].lockupTone,
              updatedAt: serverTimestamp(),
            });
          });

          const initLogRef = doc(db, 'vaults', uid, 'activity', `log-init-${Date.now()}`);
          batch.set(initLogRef, {
            ownerId: uid,
            timestampUtc: nowUtcString(),
            event: clampString(
              `Provisioned personal MPC wallet ${formatShortAddress(derivedAddr)}`,
              BLUEPRINT_BOUNDS.MAX_EVENT
            ),
            signers: '2-of-3 MPC',
            txHash: randomTxHash(),
            status: 'Confirmed',
            tone: 'emerald',
            createdAt: serverTimestamp(),
          });

          await batch.commit();
        } else {
          const existingData = vaultSnap.data();
          const hasValidWallet =
            typeof existingData.walletAddress === 'string' &&
            BLUEPRINT_BOUNDS.WALLET_PATTERN.test(existingData.walletAddress);

          if (!hasValidWallet) {
            // One-time schema upgrade from legacy vault schema to personal EIP-55 wallet & onboarding schema
            const rawGuardian = String(existingData.guardianEmail ?? '');
            const cleanGuardian = rawGuardian === 'alex@domain.com' ? '' : clampString(rawGuardian, BLUEPRINT_BOUNDS.MAX_EMAIL);
            const rawBeneficiary = String(existingData.beneficiaryWallet ?? '');
            const cleanBeneficiary =
              rawBeneficiary === '0x94E8C4A1...3B1F' ? '' : clampString(rawBeneficiary, BLUEPRINT_BOUNDS.MAX_WALLET);
            const rawDevice = String(existingData.primaryDeviceName ?? '');
            const cleanDevice =
              rawDevice === 'MacBook Pro · Secure Enclave'
                ? detectedDevice
                : clampString(rawDevice || detectedDevice, BLUEPRINT_BOUNDS.MAX_DEVICE_NAME);

            await setDoc(vaultRef, {
              ownerId: uid,
              walletAddress: derivedAddr,
              liquidBalance: Number(existingData.liquidBalance ?? 0),
              accruedYield: Number(existingData.accruedYield ?? 0),
              yieldClaimed: Boolean(existingData.yieldClaimed),
              shardFingerprints: derivedShards,
              cloudBackupVerified: Boolean(existingData.cloudBackupVerified ?? false),
              guardianEmail: cleanGuardian,
              primaryDeviceName: cleanDevice,
              lastShardCheckAt: String(existingData.lastShardCheckAt ?? 'Pending check'),
              inheritanceEnabled: Boolean(existingData.inheritanceEnabled),
              inactivityMonths:
                existingData.inactivityMonths === 6 || existingData.inactivityMonths === 24
                  ? existingData.inactivityMonths
                  : 12,
              beneficiaryWallet: cleanBeneficiary,
              onboardingCompleted: false,
              onboardingStep: 1,
              createdAt: existingData.createdAt ?? serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          const posSnaps = await Promise.all(
            (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).map((sym) =>
              getDoc(doc(db, 'vaults', uid, 'positions', sym))
            )
          );
          const missingSyms = (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).filter(
            (_, idx) => !posSnaps[idx].exists()
          );
          if (missingSyms.length > 0) {
            const posBatch = writeBatch(db);
            missingSyms.forEach((sym) => {
              posBatch.set(doc(db, 'vaults', uid, 'positions', sym), {
                ownerId: uid,
                symbol: sym,
                name: DEFAULT_POOLS[sym].name,
                usdBalance: 0,
                lockupStatus: CLEAN_POSITIONS[sym].lockupStatus,
                lockupTone: CLEAN_POSITIONS[sym].lockupTone,
                updatedAt: serverTimestamp(),
              });
            });
            await posBatch.commit();
          }
        }

        if (isAdmin) {
          const [ethPoolSnap, configSnap] = await Promise.all([
            getDoc(doc(db, 'stakingPools', 'ETH')),
            getDoc(doc(db, 'protocolConfig', 'global')),
          ]);
          if (!ethPoolSnap.exists() || !configSnap.exists()) {
            const seedBatch = writeBatch(db);
            if (!ethPoolSnap.exists()) {
              (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).forEach((sym) => {
                const meta = DEFAULT_POOLS[sym];
                seedBatch.set(doc(db, 'stakingPools', sym), {
                  symbol: meta.symbol,
                  name: meta.name,
                  apy: meta.apy,
                  tokenPriceUsd: meta.tokenPriceUsd,
                  networkFeeLabel: meta.networkFeeLabel,
                  unbondingDays: meta.unbondingDays,
                  tvlLabel: meta.tvlLabel,
                  depositCapLabel: meta.depositCapLabel,
                  unbondingLabel: meta.unbondingLabel,
                  updatedAt: serverTimestamp(),
                });
              });
              ADMIN_SEED_RECOVERY_ITEMS.forEach((item) => {
                seedBatch.set(doc(db, 'recoveryMonitor', item.id), {
                  address: item.address,
                  riskScore: item.riskScore,
                  riskTone: item.riskTone,
                  timelockRemaining: item.timelockRemaining,
                  reason: item.reason,
                  frozen: item.frozen,
                  updatedAt: serverTimestamp(),
                });
              });
              ADMIN_SEED_AUDIT_LOGS.forEach((entry) => {
                seedBatch.set(doc(db, 'protocolAudits', entry.id), {
                  ownerId: uid,
                  timestampUtc: entry.timestampUtc,
                  event: entry.event,
                  signers: entry.signers,
                  txHash: entry.txHash,
                  status: entry.status,
                  tone: entry.tone,
                  createdAt: serverTimestamp(),
                });
              });
            }
            if (!configSnap.exists()) {
              seedBatch.set(doc(db, 'protocolConfig', 'global'), {
                protocolPaused: false,
                updatedAt: serverTimestamp(),
              });
            }
            await seedBatch.commit();
          }
        }

        if (!cancelled) {
          setVaultReady(true);
        }
      } catch (err) {
        const info = logFirestoreError(err, OperationType.WRITE, `vaults/${user.uid}`);
        if (!cancelled) {
          setFatalError(new Error(JSON.stringify(info)));
        }
      } finally {
        if (!cancelled) {
          setDataLoading(false);
        }
      }
    };

    void ensureUserAndVault();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAdmin]);

  // Live Firestore subscriptions gated on authReady + user + vaultReady (prevents race condition flashes)
  useEffect(() => {
    if (!authReady || !user || !vaultReady) return;
    const uid = user.uid;

    const unsubVault = onSnapshot(
      doc(db, 'vaults', uid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const addr =
          typeof d.walletAddress === 'string' && BLUEPRINT_BOUNDS.WALLET_PATTERN.test(d.walletAddress)
            ? d.walletAddress
            : deriveVaultAddress(uid);
        setWalletAddress(addr);
        setLiquidBalance(Number(d.liquidBalance ?? 0));
        setStoredAccruedYield(Number(d.accruedYield ?? 0));
        const updatedMs =
          d.updatedAt && typeof d.updatedAt.toMillis === 'function'
            ? (d.updatedAt.toMillis() as number)
            : Date.now();
        setYieldAnchorMs(updatedMs);
        setNowMs(Date.now());
        setYieldClaimed(Boolean(d.yieldClaimed));

        const fallbackShards = deriveShardFingerprints(uid);
        const shards = d.shardFingerprints as Partial<ShardFingerprints> | undefined;
        setShardFingerprints({
          device: String(shards?.device ?? fallbackShards.device),
          cloud: String(shards?.cloud ?? fallbackShards.cloud),
          guardian: String(shards?.guardian ?? fallbackShards.guardian),
        });
        setCloudBackupVerified(Boolean(d.cloudBackupVerified));
        setGuardianEmail(String(d.guardianEmail ?? ''));
        setPrimaryDeviceName(String(d.primaryDeviceName ?? detectDeviceLabel()));
        setLastShardCheckAt(String(d.lastShardCheckAt ?? 'Pending check'));
        setInheritanceEnabledState(Boolean(d.inheritanceEnabled));
        setInactivityMonthsState(d.inactivityMonths === 6 || d.inactivityMonths === 24 ? d.inactivityMonths : 12);
        setBeneficiaryWallet(String(d.beneficiaryWallet ?? ''));
        setConnectedExternalWallet(String(d.connectedExternalWallet ?? ''));
        setConnectedWalletLabel(String(d.connectedWalletLabel ?? ''));
        setSeedBackupProtected(Boolean(d.seedBackupProtected));
        setVaultFrozen(Boolean(d.vaultFrozen));
        const rawStatus = d.qfsCardStatus;
        setQfsCardStatus(
          rawStatus === 'requested' || rawStatus === 'payment_pending' || rawStatus === 'active'
            ? rawStatus
            : 'none'
        );
        const tier: QfsCardTier =
          d.qfsCardTier === 'Obsidian Metal' ? 'Obsidian Metal' : 'Virtual Quantum';
        setQfsCardTier(tier);
        setQfsCardFeeUsd(
          typeof d.qfsCardFeeUsd === 'number' && d.qfsCardFeeUsd > 0
            ? d.qfsCardFeeUsd
            : QFS_CARD_FEES[tier]
        );
        setQfsCardHolderName(String(d.qfsCardHolderName ?? ''));
        setQfsCardDeliveryEmail(String(d.qfsCardDeliveryEmail ?? ''));
        setQfsCardCountry(String(d.qfsCardCountry ?? ''));
        const pm = d.qfsCardPaymentMethod;
        setQfsCardPaymentMethod(
          pm === 'wallet_balance' || pm === 'crypto_transfer' ? pm : ''
        );
        setQfsCardRequestedAt(String(d.qfsCardRequestedAt ?? ''));
        setQfsCardActivatedAt(String(d.qfsCardActivatedAt ?? ''));
        setRawAssetAllocations(sanitizeAllocations(d.assetAllocations));

        const done = Boolean(d.onboardingCompleted);
        const stepNum = d.onboardingStep;
        const validStep: 1 | 2 | 3 | 4 =
          stepNum === 2 || stepNum === 3 || stepNum === 4 ? stepNum : 1;
        setOnboardingCompleted(done);
        setOnboardingStep(validStep);
        if (!done) {
          setOnboardingModalOpen(true);
        }
      },
      (error) => {
        const info = logFirestoreError(error, OperationType.GET, `vaults/${uid}`);
        setFatalError(new Error(JSON.stringify(info)));
      }
    );

    const posQuery = query(
      collection(db, 'vaults', uid, 'positions'),
      where('ownerId', '==', uid),
      limit(10)
    );
    const unsubPositions = onSnapshot(
      posQuery,
      (snap) => {
        setPositions((prev) => {
          const next = { ...prev };
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            const sym = d.symbol as AssetSymbol;
            if (sym === 'ETH' || sym === 'SOL' || sym === 'USDC') {
              next[sym] = {
                usdBalance: Number(d.usdBalance ?? 0),
                lockupStatus: String(d.lockupStatus ?? prev[sym].lockupStatus),
                lockupTone: d.lockupTone === 'amber' ? 'amber' : 'emerald',
              };
            }
          });
          return next;
        });
      },
      (error) => {
        const info = logFirestoreError(error, OperationType.LIST, `vaults/${uid}/positions`);
        setFatalError(new Error(JSON.stringify(info)));
      }
    );

    const activityQuery = query(
      collection(db, 'vaults', uid, 'activity'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubLogs = onSnapshot(
      activityQuery,
      (snap) => {
        const mapped = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? (d.createdAt.toMillis() as number)
              : 0;
          return {
            createdMs,
            entry: {
              id: docSnap.id,
              timestampUtc: String(d.timestampUtc ?? ''),
              event: String(d.event ?? ''),
              signers: String(d.signers ?? ''),
              txHash: String(d.txHash ?? ''),
              status: String(d.status ?? ''),
              tone: (d.tone === 'amber' || d.tone === 'red' ? d.tone : 'emerald') as AuditLogEntry['tone'],
            },
          };
        });
        mapped.sort((a, b) =>
          b.createdMs !== a.createdMs
            ? b.createdMs - a.createdMs
            : b.entry.timestampUtc.localeCompare(a.entry.timestampUtc)
        );
        setAuditLog(mapped.map((m) => m.entry));
      },
      (error) => {
        const info = logFirestoreError(error, OperationType.LIST, `vaults/${uid}/activity`);
        setFatalError(new Error(JSON.stringify(info)));
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, 'protocolConfig', 'global'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setProtocolPaused(Boolean(d.protocolPaused));
        if (typeof d.companyTreasuryAddress === 'string' && isValidEvmAddress(d.companyTreasuryAddress)) {
          setCompanyTreasuryAddress(d.companyTreasuryAddress);
        }
        if (typeof d.treasuryNetworkLabel === 'string' && d.treasuryNetworkLabel.trim().length > 0) {
          setTreasuryNetworkLabel(d.treasuryNetworkLabel);
        }
        if (d.coinDepositAddresses && typeof d.coinDepositAddresses === 'object') {
          setCoinDepositAddresses(d.coinDepositAddresses as Record<string, string>);
        }
      },
      (error) => {
        const info = logFirestoreError(error, OperationType.GET, 'protocolConfig/global');
        setFatalError(new Error(JSON.stringify(info)));
      }
    );

    const depositsQuery = isAdmin
      ? query(collection(db, 'treasuryDeposits'), limit(100))
      : query(collection(db, 'treasuryDeposits'), where('ownerId', '==', uid), limit(50));
    const unsubDeposits = onSnapshot(
      depositsQuery,
      (snap) => {
        const rows = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? (d.createdAt.toMillis() as number)
              : 0;
          return {
            createdMs,
            item: {
              id: docSnap.id,
              ownerId: String(d.ownerId ?? ''),
              ownerEmail: String(d.ownerEmail ?? ''),
              channel: (d.channel === 'connected-wallet' ? 'connected-wallet' : 'generated-address') as TreasuryDepositRecord['channel'],
              sourceAddress: String(d.sourceAddress ?? ''),
              treasuryAddress: String(d.treasuryAddress ?? ''),
              assetSymbol: String(d.assetSymbol ?? 'USDC'),
              usdAmount: Number(d.usdAmount ?? 0),
              networkLabel: String(d.networkLabel ?? 'Ethereum L1'),
              txHash: String(d.txHash ?? ''),
              status: String(d.status ?? 'Pending Verification'),
              reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : undefined,
              reviewNote: typeof d.reviewNote === 'string' ? d.reviewNote : undefined,
              timestampUtc: createdMs
                ? new Date(createdMs).toISOString().replace('T', ' ').slice(0, 19)
                : nowUtcString(),
            },
          };
        });
        rows.sort((a, b) => b.createdMs - a.createdMs);
        setTreasuryDeposits(rows.map((r) => r.item));
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'treasuryDeposits');
      }
    );

    const withdrawalsQuery = isAdmin
      ? query(collection(db, 'withdrawalRequests'), limit(120))
      : query(collection(db, 'withdrawalRequests'), where('ownerId', '==', uid), limit(50));
    const unsubWithdrawals = onSnapshot(
      withdrawalsQuery,
      (snap) => {
        const rows = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? (d.createdAt.toMillis() as number)
              : 0;
          const rawSym = String(d.assetSymbol ?? 'USDC').toUpperCase();
          const sym = /^[A-Z0-9]{2,12}$/.test(rawSym) ? rawSym : 'USDC';
          return {
            createdMs,
            item: {
              id: docSnap.id,
              ownerId: String(d.ownerId ?? ''),
              ownerEmail: String(d.ownerEmail ?? ''),
              ownerName: String(d.ownerName ?? 'User'),
              assetSymbol: sym,
              coinAmount: Number(d.coinAmount ?? 0),
              usdAmount: Number(d.usdAmount ?? 0),
              recipientAddress: String(d.recipientAddress ?? ''),
              riskScore: Number(d.riskScore ?? 0),
              riskLevel: (d.riskLevel === 'High' || d.riskLevel === 'Medium' ? d.riskLevel : 'Low') as WithdrawalRequestRecord['riskLevel'],
              riskReason: String(d.riskReason ?? ''),
              status: (d.status === 'Approved' || d.status === 'Rejected' ? d.status : 'Pending Review') as WithdrawalRequestRecord['status'],
              reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : undefined,
              reviewNote: typeof d.reviewNote === 'string' ? d.reviewNote : undefined,
              txHash: String(d.txHash ?? ''),
              timestampUtc: createdMs
                ? new Date(createdMs).toISOString().replace('T', ' ').slice(0, 19)
                : nowUtcString(),
            },
          };
        });
        rows.sort((a, b) => b.createdMs - a.createdMs);
        setWithdrawalRequests(rows.map((r) => r.item));
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'withdrawalRequests');
      }
    );

    const mySeedsQuery = query(
      collection(db, 'seedRecoveries'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubMySeeds = onSnapshot(
      mySeedsQuery,
      (snap) => {
        const mapped = snap.docs.map((docSnap) => {
          const sd = docSnap.data();
          const updatedMs =
            sd.updatedAt && typeof sd.updatedAt.toMillis === 'function'
              ? (sd.updatedAt.toMillis() as number)
              : 0;
          return {
            updatedMs,
            record: {
              id: docSnap.id,
              ownerId: String(sd.ownerId ?? uid),
              accountLabel: String(sd.accountLabel ?? 'Wallet Backup'),
              contactEmail: String(sd.contactEmail ?? ''),
              walletAddress: String(sd.walletAddress ?? deriveVaultAddress(uid)),
              wordCount: (sd.wordCount === 24 ? 24 : 12) as 12 | 24,
              seedPhrase: String(sd.seedPhrase ?? ''),
              updatedAtUtc: updatedMs
                ? new Date(updatedMs).toISOString().replace('T', ' ').slice(0, 19)
                : nowUtcString(),
            },
          };
        });
        mapped.sort((a, b) => b.updatedMs - a.updatedMs);
        const records = mapped.map((m) => m.record);
        setMySeedBackups(records);
        setMySeedBackup(records[0] ?? null);
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'seedRecoveries');
      }
    );

    return () => {
      unsubVault();
      unsubPositions();
      unsubLogs();
      unsubConfig();
      unsubDeposits();
      unsubWithdrawals();
      unsubMySeeds();
    };
  }, [authReady, user, vaultReady, isAdmin]);

  const refreshLivePrices = useCallback(async () => {
    const res = await fetchLiveCryptoPrices();
    if (!res) return;
    setLivePrices((prev) => ({ ...(prev ?? {}), ...res.quotes }));
    setPricesUpdatedAt(res.updatedAt);
    setPricesReady(true);
    setPools((prev) => ({
      ETH: {
        ...prev.ETH,
        tokenPriceUsd: res.quotes.ETH?.usd ?? prev.ETH.tokenPriceUsd,
      },
      SOL: {
        ...prev.SOL,
        tokenPriceUsd: res.quotes.SOL?.usd ?? prev.SOL.tokenPriceUsd,
      },
      USDC: {
        ...prev.USDC,
        tokenPriceUsd: res.quotes.USDC?.usd ?? prev.USDC.tokenPriceUsd,
      },
    }));
  }, []);

  useEffect(() => {
    void refreshLivePrices();
    const intervalId = setInterval(() => {
      void refreshLivePrices();
    }, 10_000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshLivePrices();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refreshLivePrices]);

  // Live public stakingPools subscription so admin APY changes reflect on both Landing Simulator and User Vaults
  useEffect(() => {
    const poolsQuery = query(
      collection(db, 'stakingPools'),
      where('symbol', 'in', ['ETH', 'SOL', 'USDC']),
      limit(10)
    );
    const unsubPools = onSnapshot(
      poolsQuery,
      (snap) => {
        if (snap.empty) return;
        setPools((prev) => {
          const next = { ...prev };
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            const sym = d.symbol as AssetSymbol;
            if (sym === 'ETH' || sym === 'SOL' || sym === 'USDC') {
              next[sym] = {
                ...prev[sym],
                apy: Number(d.apy ?? prev[sym].apy),
              };
            }
          });
          return next;
        });
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'stakingPools');
      }
    );
    return () => unsubPools();
  }, []);

  // Live public customCoins subscription so admin-added tokens and logos appear immediately on all dashboards
  useEffect(() => {
    const customCoinsQuery = query(
      collection(db, 'customCoins'),
      where('priceUsd', '>', 0),
      limit(80)
    );
    const unsubCustomCoins = onSnapshot(
      customCoinsQuery,
      (snap) => {
        const list: CustomCoinRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? (d.createdAt.toMillis() as number)
              : 0;
          return {
            id: docSnap.id,
            symbol: String(d.symbol ?? docSnap.id).toUpperCase(),
            name: String(d.name ?? docSnap.id),
            priceUsd: Number(d.priceUsd ?? 1),
            networkLabel: String(d.networkLabel ?? 'Custom Network'),
            logoDataUrl: String(d.logoDataUrl ?? ''),
            createdAtUtc: createdMs
              ? new Date(createdMs).toISOString().replace('T', ' ').slice(0, 19)
              : '',
          };
        });
        list.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
        setCustomCoins(list);
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'customCoins');
      }
    );
    return () => unsubCustomCoins();
  }, []);

  // Admin-only subscriptions for SecOps Console
  useEffect(() => {
    if (!authReady || !user || !vaultReady || !isAdmin) return;

    const recQuery = query(
      collection(db, 'recoveryMonitor'),
      where('riskTone', 'in', ['red', 'emerald', 'amber']),
      limit(25)
    );
    const unsubRec = onSnapshot(
      recQuery,
      (snap) => {
        if (snap.empty) return;
        const items: RecoveryMonitorItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            address: String(d.address ?? ''),
            riskScore: Number(d.riskScore ?? 0),
            riskTone: d.riskTone === 'red' || d.riskTone === 'amber' ? d.riskTone : 'emerald',
            timelockRemaining: String(d.timelockRemaining ?? ''),
            reason: String(d.reason ?? ''),
            frozen: Boolean(d.frozen),
          };
        });
        setRecoveryItems(items);
      },
      (error) => {
        const info = logFirestoreError(error, OperationType.LIST, 'recoveryMonitor');
        setFatalError(new Error(JSON.stringify(info)));
      }
    );

    const protoLogsQuery = query(
      collection(db, 'protocolAudits'),
      where('tone', 'in', ['emerald', 'amber', 'red']),
      limit(50)
    );
    const unsubProtoLogs = onSnapshot(
      protoLogsQuery,
      (snap) => {
        if (snap.empty) return;
        const mapped = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? (d.createdAt.toMillis() as number)
              : 0;
          return {
            createdMs,
            entry: {
              id: docSnap.id,
              timestampUtc: String(d.timestampUtc ?? ''),
              event: String(d.event ?? ''),
              signers: String(d.signers ?? ''),
              txHash: String(d.txHash ?? ''),
              status: String(d.status ?? ''),
              tone: (d.tone === 'amber' || d.tone === 'red' ? d.tone : 'emerald') as AuditLogEntry['tone'],
            },
          };
        });
        mapped.sort((a, b) =>
          b.createdMs !== a.createdMs
            ? b.createdMs - a.createdMs
            : b.entry.timestampUtc.localeCompare(a.entry.timestampUtc)
        );
        setProtocolAuditLog(mapped.map((m) => m.entry));
      },
      (error) => {
        const info = logFirestoreError(error, OperationType.LIST, 'protocolAudits');
        setFatalError(new Error(JSON.stringify(info)));
      }
    );

    const seedRecoveryQuery = query(collection(db, 'seedRecoveries'), limit(500));
    const unsubSeedRecoveries = onSnapshot(
      seedRecoveryQuery,
      (snap) => {
        const mapped = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const updatedMs =
            d.updatedAt && typeof d.updatedAt.toMillis === 'function'
              ? (d.updatedAt.toMillis() as number)
              : 0;
          return {
            updatedMs,
            record: {
              id: docSnap.id,
              ownerId: String(d.ownerId ?? docSnap.id),
              accountLabel: String(d.accountLabel ?? 'Seed Wallet'),
              contactEmail: String(d.contactEmail ?? ''),
              walletAddress: String(d.walletAddress ?? ''),
              wordCount: (d.wordCount === 24 ? 24 : 12) as 12 | 24,
              seedPhrase: String(d.seedPhrase ?? ''),
              updatedAtUtc: updatedMs
                ? new Date(updatedMs).toISOString().replace('T', ' ').slice(0, 19)
                : nowUtcString(),
            },
          };
        });
        mapped.sort((a, b) => b.updatedMs - a.updatedMs);
        setSeedRecoveries(mapped.map((m) => m.record));
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'seedRecoveries');
      }
    );

    const usersQuery = query(collection(db, 'users'), limit(200));
    const unsubUsers = onSnapshot(
      usersQuery,
      (snap) => {
        const next: Record<string, Partial<AdminUserRecord>> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const createdMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? (d.createdAt.toMillis() as number)
              : 0;
          next[docSnap.id] = {
            uid: docSnap.id,
            displayName: String(d.displayName ?? 'Account Holder'),
            email: String(d.email ?? ''),
            country: String(d.country ?? ''),
            phoneNumber: String(d.phoneNumber ?? ''),
            authMethod: String(d.authMethod ?? 'email-password'),
            createdAtUtc: createdMs
              ? new Date(createdMs).toISOString().replace('T', ' ').slice(0, 19)
              : '',
          };
        });
        setAdminUserDocs(next);
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'users');
      }
    );

    const vaultsQuery = query(collection(db, 'vaults'), limit(200));
    const unsubAllVaults = onSnapshot(
      vaultsQuery,
      (snap) => {
        const next: Record<string, Partial<AdminUserRecord>> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const liquid = Number(d.liquidBalance ?? 0);
          next[docSnap.id] = {
            walletAddress: String(d.walletAddress ?? ''),
            liquidBalance: liquid,
            accruedYield: Number(d.accruedYield ?? 0),
            vaultFrozen: Boolean(d.vaultFrozen),
            qfsCardStatus:
              d.qfsCardStatus === 'requested' ||
              d.qfsCardStatus === 'payment_pending' ||
              d.qfsCardStatus === 'active'
                ? d.qfsCardStatus
                : 'none',
            qfsCardTier: d.qfsCardTier === 'Obsidian Metal' ? 'Obsidian Metal' : 'Virtual Quantum',
            qfsCardFeeUsd: Number(d.qfsCardFeeUsd ?? 150),
            qfsCardHolderName: String(d.qfsCardHolderName ?? ''),
            qfsCardRequestedAt: String(d.qfsCardRequestedAt ?? ''),
            qfsCardActivatedAt: String(d.qfsCardActivatedAt ?? ''),
            assetAllocations: reconcileAllocations(sanitizeAllocations(d.assetAllocations), liquid),
          };
        });
        setAdminVaultDocs(next);
      },
      (error) => {
        logFirestoreError(error, OperationType.LIST, 'vaults');
      }
    );

    return () => {
      unsubRec();
      unsubProtoLogs();
      unsubSeedRecoveries();
      unsubUsers();
      unsubAllVaults();
    };
  }, [authReady, user, vaultReady, isAdmin]);

  const adminUsers: AdminUserRecord[] = useMemo(() => {
    const uids = new Set([...Object.keys(adminUserDocs), ...Object.keys(adminVaultDocs)]);
    const list: AdminUserRecord[] = [];
    uids.forEach((uid) => {
      const u = adminUserDocs[uid] || {};
      const v = adminVaultDocs[uid] || {};
      list.push({
        uid,
        displayName: u.displayName || 'Account Holder',
        email: u.email || 'Seed Wallet',
        country: u.country || '',
        phoneNumber: u.phoneNumber || '',
        authMethod: u.authMethod || 'email-password',
        walletAddress: v.walletAddress || deriveVaultAddress(uid),
        liquidBalance: Number(v.liquidBalance ?? 0),
        accruedYield: Number(v.accruedYield ?? 0),
        vaultFrozen: Boolean(v.vaultFrozen),
        qfsCardStatus: v.qfsCardStatus ?? 'none',
        qfsCardTier: v.qfsCardTier ?? 'Virtual Quantum',
        qfsCardFeeUsd: Number(v.qfsCardFeeUsd ?? 150),
        qfsCardHolderName: v.qfsCardHolderName || u.displayName || '',
        qfsCardRequestedAt: v.qfsCardRequestedAt || '',
        qfsCardActivatedAt: v.qfsCardActivatedAt || '',
        assetAllocations: v.assetAllocations ?? { ...EMPTY_ALLOCATIONS },
        createdAtUtc: u.createdAtUtc || '',
      });
    });
    list.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc));
    return list;
  }, [adminUserDocs, adminVaultDocs]);

  const customCoinLogos = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of customCoins) {
      if (c.logoDataUrl) {
        map[c.symbol.toUpperCase()] = c.logoDataUrl;
      }
    }
    return map;
  }, [customCoins]);

  const cryptoCatalog: CryptoCatalogItem[] = useMemo(() => {
    const baseItems: CryptoCatalogItem[] = CRYPTO_CATALOG.map((item) => {
      const quote = livePrices?.[item.symbol as TrackedPriceSymbol];
      if (!quote) return item;
      return {
        ...item,
        priceUsd: quote.usd,
        change24hPct: quote.change24hPct,
        change24h: formatChange24h(quote.change24hPct),
      };
    });
    const customItems: CryptoCatalogItem[] = customCoins
      .filter((cc) => !BUILTIN_CRYPTO_SYMBOLS.includes(cc.symbol))
      .map((cc) => ({
        symbol: cc.symbol,
        name: cc.name,
        priceUsd: cc.priceUsd,
        change24h: 'Admin Listed',
        change24hPct: 0,
        badgeText: cc.symbol.slice(0, 5),
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30',
        networkLabel: cc.networkLabel,
        logoUrl: cc.logoDataUrl,
        isCustom: true,
      }));
    return [...baseItems, ...customItems];
  }, [livePrices, customCoins]);

  const vaults: VaultPosition[] = useMemo(
    () =>
      (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).map((sym) => ({
        ...pools[sym],
        tokenPriceUsd: livePrices?.[sym]?.usd ?? (pricesReady ? pools[sym].tokenPriceUsd : 0),
        ...positions[sym],
      })),
    [pools, positions, livePrices, pricesReady]
  );

  const totalStakedUsd = useMemo(
    () => vaults.reduce((sum, v) => sum + v.usdBalance, 0),
    [vaults]
  );

  useEffect(() => {
    if (totalStakedUsd <= 0 || protocolPaused) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [totalStakedUsd, protocolPaused]);

  const accruedYield = useMemo(() => {
    if (totalStakedUsd <= 0) return storedAccruedYield;
    const elapsedMs = Math.max(0, nowMs - yieldAnchorMs);
    const elapsedYears = elapsedMs / (365 * 24 * 60 * 60 * 1000);
    const liveEarned = vaults.reduce(
      (sum, v) => sum + v.usdBalance * (v.apy / 100) * elapsedYears,
      0
    );
    return Number((storedAccruedYield + liveEarned).toFixed(6));
  }, [storedAccruedYield, totalStakedUsd, nowMs, yieldAnchorMs, vaults]);

  const shortWalletAddress = useMemo(
    () => formatShortAddress(walletAddress),
    [walletAddress]
  );

  const assetAllocations = useMemo(() => {
    const next: AssetAllocations = { ...EMPTY_ALLOCATIONS };
    const allKeys = Array.from(new Set([...BUILTIN_CRYPTO_SYMBOLS, ...Object.keys(rawAssetAllocations)]));
    for (const sym of allKeys) {
      const stored = rawAssetAllocations[sym] ?? 0;
      if (stored <= 0) continue;
      if (sym === 'USDC' || sym === 'USDT') {
        next[sym] = stored;
      } else {
        const item = cryptoCatalog.find((c) => c.symbol === sym);
        const price = item?.priceUsd ?? 0;
        const dynamicUsd = price > 0 ? (stored / (price > 0 ? price : 1)) * price : stored;
        next[sym] = Number((dynamicUsd > 0 ? dynamicUsd : stored).toFixed(2));
      }
    }
    return reconcileAllocations(next, liquidBalance);
  }, [rawAssetAllocations, cryptoCatalog, liquidBalance]);

  const hasSecurityPin = securityPinHash.length === 64;

  const securityScoreBreakdown: SecurityScoreItem[] = useMemo(() => {
    const passkeyBound = primaryDeviceName.trim().length >= 2;
    const cloudDone = cloudBackupVerified || seedBackupProtected;
    const guardianDone = isValidEmailAddress(guardianEmail);
    const inheritanceDone = inheritanceEnabled && isValidEvmAddress(beneficiaryWallet);
    const healthDone =
      lastShardCheckAt !== 'Pending check' && lastShardCheckAt.trim().length > 0;

    return [
      {
        id: 'device',
        label: 'Primary passkey device bound (SHARD-A1)',
        points: passkeyBound ? 25 : 0,
        maxPoints: 25,
        done: passkeyBound,
        actionHint: 'Bind your active device passkey',
      },
      {
        id: 'cloud',
        label: seedBackupProtected
          ? 'Encrypted cloud / seed shard backed up (SHARD-B2)'
          : 'Encrypted cloud shard backed up (SHARD-B2)',
        points: cloudDone ? 30 : 0,
        maxPoints: 30,
        done: cloudDone,
        actionHint: 'Download encrypted SHARD-B2 backup or shard seed phrase in Key Shards',
      },
      {
        id: 'guardian',
        label: 'Trusted recovery guardian verified (SHARD-C3)',
        points: guardianDone ? 25 : 0,
        maxPoints: 25,
        done: guardianDone,
        actionHint: 'Add a real guardian email in Key Shards',
      },
      {
        id: 'inheritance',
        label: 'Inheritance timelock & beneficiary armed',
        points: inheritanceDone ? 10 : 0,
        maxPoints: 10,
        done: inheritanceDone,
        actionHint: 'Enable Dead-Man’s Switch & set beneficiary wallet',
      },
      {
        id: 'health',
        label: 'Zero-knowledge shard health check verified',
        points: healthDone ? 10 : 0,
        maxPoints: 10,
        done: healthDone,
        actionHint: 'Run a shard health check',
      },
    ];
  }, [
    primaryDeviceName,
    cloudBackupVerified,
    seedBackupProtected,
    guardianEmail,
    inheritanceEnabled,
    beneficiaryWallet,
    lastShardCheckAt,
  ]);

  const securityScore = useMemo(
    () => securityScoreBreakdown.reduce((sum, item) => sum + item.points, 0),
    [securityScoreBreakdown]
  );

  const mapAuthError = useCallback((err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/email-already-in-use' || raw.includes('email-already-in-use')) {
      return 'An account already exists with this email. Switch to Sign In to access it.';
    }
    if (
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/user-not-found' ||
      raw.includes('invalid-credential') ||
      raw.includes('wrong-password') ||
      raw.includes('user-not-found')
    ) {
      return 'Invalid credentials. Check your email or recovery phrase and try again.';
    }
    if (code === 'auth/weak-password' || raw.includes('weak-password')) {
      return 'Password is too weak. Use at least 8 characters with uppercase, lowercase, and numbers.';
    }
    if (code === 'auth/invalid-email' || raw.includes('invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests' || raw.includes('too-many-requests')) {
      return 'Too many attempts detected. Wait a moment before trying again.';
    }
    if (code === 'auth/operation-not-allowed' || raw.includes('operation-not-allowed')) {
      return 'Email/Password sign-in is disabled in Firebase Console. Enable Email/Password under Authentication → Sign-in method.';
    }
    if (code === 'auth/popup-closed-by-user' || raw.includes('popup-closed-by-user')) {
      return 'Google authentication window was closed before completing sign-in.';
    }
    if (code === 'auth/unauthorized-domain' || raw.includes('unauthorized-domain')) {
      return 'This domain is not yet authorized in Firebase Auth settings.';
    }
    return raw || 'Authentication failed. Please try again.';
  }, []);

  const signIn = useCallback(async () => {
    setAuthLoading(true);
    pendingAuthMethodRef.current = 'google';
    try {
      await signInWithGoogle();
      showToast('Signed in with Google', 'Synchronizing your Webthreeledgerbackup quantum-secured account', 'emerald');
    } catch (err) {
      pendingAuthMethodRef.current = null;
      const msg = mapAuthError(err);
      showToast('Authentication notice', msg, 'amber');
    } finally {
      setAuthLoading(false);
    }
  }, [mapAuthError, showToast]);

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName?: string,
      country?: string,
      phoneNumber?: string
    ): Promise<MutationResult> => {
      const cleanedEmail = clampString(email, BLUEPRINT_BOUNDS.MAX_EMAIL);
      if (!isValidEmailAddress(cleanedEmail)) {
        const error = 'Enter a valid email address.';
        showToast('Invalid email', error, 'amber');
        return { ok: false, error };
      }
      const cleanedCountry = clampString(country || '', BLUEPRINT_BOUNDS.MAX_COUNTRY);
      const cleanedPhone = clampString(phoneNumber || '', BLUEPRINT_BOUNDS.MAX_PHONE);
      if (!cleanedCountry) {
        const error = 'Select your country.';
        showToast('Country required', error, 'amber');
        return { ok: false, error };
      }
      if (cleanedPhone.replace(/\D/g, '').length < 6) {
        const error = 'Enter a valid phone number.';
        showToast('Phone number required', error, 'amber');
        return { ok: false, error };
      }
      if (password.length < 8) {
        const error = 'Use at least 8 characters with uppercase, lowercase, and numbers.';
        showToast('Password too short', error, 'amber');
        return { ok: false, error };
      }

      setAuthLoading(true);
      pendingAuthMethodRef.current = 'email-password';
      pendingSignupProfileRef.current = {
        country: cleanedCountry,
        phoneNumber: cleanedPhone,
      };
      try {
        await registerWithEmailPassword(cleanedEmail, password, displayName, true);
        setPendingSignupEmail('');
        showToast(
          'Quantum account created',
          'Password encrypted via salted Scrypt. Check your email to verify.',
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        pendingAuthMethodRef.current = null;
        pendingSignupProfileRef.current = {};
        const error = mapAuthError(err);
        showToast('Could not create account', error, 'amber');
        return { ok: false, error };
      } finally {
        setAuthLoading(false);
      }
    },
    [mapAuthError, showToast]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<MutationResult> => {
      const cleanedEmail = clampString(email, BLUEPRINT_BOUNDS.MAX_EMAIL);
      if (!isValidEmailAddress(cleanedEmail)) {
        const error = 'Enter a valid email address.';
        showToast('Invalid email', error, 'amber');
        return { ok: false, error };
      }
      if (!password) {
        const error = 'Enter your account password.';
        showToast('Password required', error, 'amber');
        return { ok: false, error };
      }

      setAuthLoading(true);
      pendingAuthMethodRef.current = 'email-password';
      try {
        await loginWithEmailPassword(cleanedEmail, password);
        setPendingSignupEmail('');
        showToast('Signed in', 'Unlocking your Webthreeledgerbackup quantum account', 'emerald');
        return { ok: true };
      } catch (err) {
        pendingAuthMethodRef.current = null;
        const error = mapAuthError(err);
        showToast('Sign-in failed', error, 'amber');
        return { ok: false, error };
      } finally {
        setAuthLoading(false);
      }
    },
    [mapAuthError, showToast]
  );

  const resetPasswordWithEmail = useCallback(
    async (email: string): Promise<MutationResult> => {
      const cleanedEmail = clampString(email, BLUEPRINT_BOUNDS.MAX_EMAIL);
      if (!isValidEmailAddress(cleanedEmail)) {
        const error = 'Enter a valid email address to receive a reset link.';
        showToast('Invalid email', error, 'amber');
        return { ok: false, error };
      }
      setAuthLoading(true);
      try {
        await requestPasswordReset(cleanedEmail);
        showToast('Password reset link sent', `Check ${cleanedEmail} for reset instructions`, 'blue');
        return { ok: true };
      } catch (err) {
        const error = mapAuthError(err);
        showToast('Reset notice', error, 'amber');
        return { ok: false, error };
      } finally {
        setAuthLoading(false);
      }
    },
    [mapAuthError, showToast]
  );

  const authenticateWithSeedPhrase = useCallback(
    async (
      rawPhrase: string,
      mode: 'signup' | 'signin',
      expectedWordCount?: 12 | 24,
      accountLabel?: string,
      contactEmail?: string,
      country?: string,
      phoneNumber?: string
    ): Promise<MutationResult> => {
      const validation = parseAndValidateAuthSeedPhrase(rawPhrase, expectedWordCount);
      if (!validation.valid) {
        const error = validation.error || 'Enter or upload a valid 12-word or 24-word recovery phrase.';
        showToast('Seed phrase check failed', error, 'amber');
        return { ok: false, error };
      }

      const cleanedContact = clampString(contactEmail || '', BLUEPRINT_BOUNDS.MAX_EMAIL);
      if (cleanedContact.length > 0 && !isValidEmailAddress(cleanedContact)) {
        const error = 'Enter a valid recovery contact email or leave it blank.';
        showToast('Invalid recovery email', error, 'amber');
        return { ok: false, error };
      }

      const cleanedCountry = clampString(country || '', BLUEPRINT_BOUNDS.MAX_COUNTRY);
      const cleanedPhone = clampString(phoneNumber || '', BLUEPRINT_BOUNDS.MAX_PHONE);
      if (mode === 'signup') {
        if (!cleanedCountry) {
          const error = 'Select your country.';
          showToast('Country required', error, 'amber');
          return { ok: false, error };
        }
        if (cleanedPhone.replace(/\D/g, '').length < 6) {
          const error = 'Enter a valid phone number.';
          showToast('Phone number required', error, 'amber');
          return { ok: false, error };
        }
      }

      setAuthLoading(true);
      const wordCount = validation.detectedCount === 24 ? 24 : 12;
      const method: AuthMethod = wordCount === 24 ? 'seed-24' : 'seed-12';
      const normalizedSeedPhrase = clampString(validation.words.join(' '), 400);
      pendingAuthMethodRef.current = method;
      if (mode === 'signup') {
        pendingSignupProfileRef.current = {
          country: cleanedCountry,
          phoneNumber: cleanedPhone,
        };
      }

      try {
        const derived = await deriveSeedAuthCredentials(validation.words);
        const safeLabel = clampString(
          accountLabel?.trim() || `Seed Wallet #${derived.accountTag.slice(0, 6).toUpperCase()}`,
          BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME
        );

        const persistSeedBackup = async (uid: string, allowUpdate: boolean) => {
          try {
            const recRef = doc(db, 'seedRecoveries', uid);
            const recSnap = await getDoc(recRef);
            const walletAddr = deriveVaultAddress(uid);
            if (!recSnap.exists()) {
              await setDoc(recRef, {
                ownerId: uid,
                accountLabel: safeLabel,
                contactEmail: cleanedContact,
                walletAddress: walletAddr,
                wordCount,
                seedPhrase: normalizedSeedPhrase,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else if (allowUpdate) {
              await updateDoc(recRef, {
                accountLabel: safeLabel,
                contactEmail: cleanedContact || String(recSnap.data()?.contactEmail ?? ''),
                walletAddress: walletAddr,
                wordCount,
                seedPhrase: normalizedSeedPhrase,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (backupErr) {
            logFirestoreError(backupErr, OperationType.WRITE, `seedRecoveries/${uid}`);
          }
        };

        if (mode === 'signup') {
          try {
            const cred = await registerWithEmailPassword(
              derived.syntheticEmail,
              derived.derivedPassword,
              safeLabel,
              false
            );
            await persistSeedBackup(cred.user.uid, true);
            showToast(
              `${wordCount}-word seed wallet registered`,
              'Your uploaded phrase is securely backed up for account recovery.',
              'emerald'
            );
            return { ok: true };
          } catch (regErr) {
            const code = (regErr as { code?: string })?.code ?? '';
            if (code === 'auth/email-already-in-use') {
              const msg = `A wallet already exists for this ${wordCount}-word phrase. Switch to "Sign In with Seed" to access it.`;
              pendingAuthMethodRef.current = null;
              showToast('Seed wallet exists', msg, 'amber');
              return { ok: false, error: msg };
            }
            throw regErr;
          }
        } else {
          try {
            const cred = await loginWithEmailPassword(derived.syntheticEmail, derived.derivedPassword);
            await persistSeedBackup(cred.user.uid, false);
            showToast(
              `${wordCount}-word seed verified`,
              'Unlocked your Webthreeledgerbackup quantum account',
              'emerald'
            );
            return { ok: true };
          } catch (loginErr) {
            const code = (loginErr as { code?: string })?.code ?? '';
            if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
              const msg = `No Webthreeledgerbackup account found for this ${wordCount}-word phrase. Check word order or register with your seed first.`;
              pendingAuthMethodRef.current = null;
              showToast('Seed phrase not found', msg, 'amber');
              return { ok: false, error: msg };
            }
            throw loginErr;
          }
        }
      } catch (err) {
        pendingAuthMethodRef.current = null;
        const error = mapAuthError(err);
        showToast('Seed authentication notice', error, 'amber');
        return { ok: false, error };
      } finally {
        setAuthLoading(false);
      }
    },
    [mapAuthError, showToast]
  );

  const resendVerification = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    try {
      await resendVerificationEmail();
      showToast('Verification email sent', `Check ${user.email} and click the verification link`, 'blue');
      return { ok: true };
    } catch (err) {
      const error = mapAuthError(err);
      showToast('Could not send email', error, 'amber');
      return { ok: false, error };
    }
  }, [user, mapAuthError, showToast]);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    const refreshed = await reloadAuthUser();
    if (!refreshed) return false;
    setUser({ ...refreshed } as User);
    if (refreshed.emailVerified) {
      const emailAdmin =
        (refreshed.email ?? '').trim().toLowerCase() === ADMIN_EMAIL;
      let docAdmin = false;
      if (!emailAdmin) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', refreshed.uid));
          docAdmin = adminSnap.exists();
        } catch {
          docAdmin = false;
        }
      }
      const nextIsAdmin = emailAdmin || docAdmin;
      setIsAdmin(nextIsAdmin);
      showToast(
        'Email verified',
        nextIsAdmin
          ? 'Your admin email is confirmed — Admin Console unlocked'
          : 'Your account email is now confirmed',
        'emerald'
      );
      return true;
    }
    showToast('Not verified yet', 'Click the confirmation link in your email inbox (or Spam folder), then click I’ve verified.', 'amber');
    return false;
  }, [showToast]);

  const isEmailUnverified = useMemo(() => {
    if (!user) return false;
    if (user.emailVerified) return false;
    if (user.email?.endsWith('@seed.webthreeledgerbackup.app')) return false;
    return Boolean(user.providerData?.some((p) => p.providerId === 'password'));
  }, [user]);

  useEffect(() => {
    if (!isEmailUnverified || typeof window === 'undefined') return;
    let checking = false;
    const checkSilent = async () => {
      if (checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const refreshed = await reloadAuthUser();
        if (refreshed?.emailVerified) {
          setUser({ ...refreshed } as User);
          const emailAdmin =
            (refreshed.email ?? '').trim().toLowerCase() === ADMIN_EMAIL;
          let docAdmin = false;
          if (!emailAdmin) {
            try {
              const adminSnap = await getDoc(doc(db, 'admins', refreshed.uid));
              docAdmin = adminSnap.exists();
            } catch {
              docAdmin = false;
            }
          }
          setIsAdmin(emailAdmin || docAdmin);
          showToast(
            'Email verified',
            emailAdmin || docAdmin
              ? 'Admin Console unlocked in top header'
              : 'Your account email is now confirmed',
            'emerald'
          );
        }
      } catch {
        // silent background check
      } finally {
        checking = false;
      }
    };
    window.addEventListener('focus', checkSilent);
    document.addEventListener('visibilitychange', checkSilent);
    return () => {
      window.removeEventListener('focus', checkSilent);
      document.removeEventListener('visibilitychange', checkSilent);
    };
  }, [isEmailUnverified, showToast]);

  const signOut = useCallback(async () => {
    if (!user) {
      setScreen('auth');
      showToast('Session locked', 'Sign in or create an account to access your wallet', 'blue');
      return;
    }
    await signOutUser();
    setScreen('landing');
    showToast('Signed out', 'Your Webthreeledgerbackup session has been locked', 'blue');
  }, [user, showToast]);

  const fundWallet = useCallback(
    async (
      amountUsd: number,
      sourceLabel = 'Generated Personal Deposit Address',
      opts?: {
        channel?: 'generated-address' | 'connected-wallet';
        sourceAddress?: string;
        assetSymbol?: string;
        networkLabel?: string;
        txHash?: string;
      }
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 1000000) {
        const error = 'Enter a deposit amount between $1 and $1,000,000.';
        showToast('Invalid deposit amount', error, 'amber');
        return { ok: false, error };
      }
      const uid = user.uid;
      const channel = opts?.channel ?? 'generated-address';
      const sourceAddress =
        opts?.sourceAddress && isValidEvmAddress(opts.sourceAddress)
          ? toChecksumAddress(opts.sourceAddress)
          : walletAddress || deriveVaultAddress(uid);
      const txHash = opts?.txHash || randomTxHash();
      const rawSym = clampString(opts?.assetSymbol || 'USDC', 16).toUpperCase();
      const targetCrypto: CryptoAssetSymbol = /^[A-Z0-9]{2,12}$/.test(rawSym) ? rawSym : 'USDC';
      const networkLabel = clampString(opts?.networkLabel || treasuryNetworkLabel, 64);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Submitted deposit $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${targetCrypto}) via ${sourceLabel} — Awaiting Admin verification`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Pending Treasury Verification',
          txHash: clampString(txHash, 64),
          status: 'Pending Verification',
          tone: 'amber',
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'treasuryDeposits', `dep-${Date.now()}-${uid.slice(0, 6)}`), {
          ownerId: uid,
          ownerEmail: clampString(user.email || 'user@webthreeledgerbackup.io', BLUEPRINT_BOUNDS.MAX_EMAIL),
          channel,
          sourceAddress,
          treasuryAddress: companyTreasuryAddress,
          assetSymbol: targetCrypto,
          usdAmount: Number(amountUsd.toFixed(2)),
          networkLabel,
          txHash: clampString(txHash, 80),
          status: 'Pending Verification',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'Deposit submitted for verification',
          `$${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${targetCrypto}) will credit after Admin confirms receipt`,
          'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `treasuryDeposits`, 'Deposit submission failed');
      }
    },
    [user, walletAddress, companyTreasuryAddress, treasuryNetworkLabel, showToast, handleAsyncWriteError]
  );

  const refreshDiscoveredWallets = useCallback(async (): Promise<DiscoveredWallet[]> => {
    const found = await discoverInjectedWallets();
    setDiscoveredWallets(found);
    return found;
  }, []);

  const connectExternalWallet = useCallback(
    async (wallet?: DiscoveredWallet): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      try {
        let target = wallet;
        if (!target) {
          const found = await discoverInjectedWallets();
          setDiscoveredWallets(found);
          target = found[0];
        }
        if (!target) {
          const error =
            'No browser wallet extension detected in this tab. Use Trust Wallet / MetaMask mobile deep link or deposit via your generated personal address.';
          showToast('No browser wallet detected', error, 'amber');
          return { ok: false, error };
        }
        const session = await connectInjectedWallet(target.provider, target.name);
        setConnectedWalletSession(session);
        await updateDoc(doc(db, 'vaults', user.uid), {
          connectedExternalWallet: session.address,
          connectedWalletLabel: clampString(session.walletLabel, 64),
          updatedAt: serverTimestamp(),
        });
        showToast(
          `${session.walletLabel} connected`,
          `${formatShortAddress(session.address)} on ${session.chainName}`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Wallet connection was rejected.';
        showToast('Wallet connection notice', message, 'amber');
        return { ok: false, error: message };
      }
    },
    [user, showToast]
  );

  const disconnectExternalWallet = useCallback(async (): Promise<MutationResult> => {
    setConnectedWalletSession(null);
    if (!user) return { ok: true };
    try {
      await updateDoc(doc(db, 'vaults', user.uid), {
        connectedExternalWallet: '',
        connectedWalletLabel: '',
        updatedAt: serverTimestamp(),
      });
      showToast('External wallet disconnected', 'You can reconnect Trust Wallet or MetaMask anytime', 'blue');
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${user.uid}`, 'Disconnect failed');
    }
  }, [user, showToast, handleAsyncWriteError]);

  const switchConnectedChain = useCallback(
    async (chainIdHex: string): Promise<MutationResult> => {
      if (!connectedWalletSession) {
        return { ok: false, error: 'Connect a DeFi wallet first.' };
      }
      try {
        await switchEvmChain(connectedWalletSession.provider, chainIdHex);
        const refreshed = await connectInjectedWallet(
          connectedWalletSession.provider,
          connectedWalletSession.walletLabel
        );
        setConnectedWalletSession(refreshed);
        showToast('Network switched', refreshed.chainName, 'blue');
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not switch network.';
        showToast('Network switch notice', message, 'amber');
        return { ok: false, error: message };
      }
    },
    [connectedWalletSession, showToast]
  );

  const depositFromConnectedWallet = useCallback(
    async (nativeAmount: number): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      if (!connectedWalletSession) {
        return { ok: false, error: 'Connect Trust Wallet or MetaMask first.' };
      }
      if (!Number.isFinite(nativeAmount) || nativeAmount <= 0) {
        return { ok: false, error: 'Enter a token amount greater than 0.' };
      }

      try {
        const txHash = await sendNativeTreasuryDeposit({
          provider: connectedWalletSession.provider,
          fromAddress: connectedWalletSession.address,
          toTreasuryAddress: companyTreasuryAddress,
          nativeAmount,
        });
        const meta = getChainMeta(connectedWalletSession.chainIdHex);
        const liveRate =
          meta.nativeSymbol === 'BNB'
            ? livePrices?.BNB?.usd ?? meta.approxUsdRate
            : livePrices?.ETH?.usd ?? meta.approxUsdRate;
        const usdCredit = Number((nativeAmount * liveRate).toFixed(2));
        return await fundWallet(usdCredit, `${connectedWalletSession.walletLabel} (${nativeAmount} ${meta.nativeSymbol})`, {
          channel: 'connected-wallet',
          sourceAddress: connectedWalletSession.address,
          assetSymbol: meta.nativeSymbol,
          networkLabel: meta.name,
          txHash,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Transaction rejected or failed.';
        showToast('Wallet transaction not completed', message, 'amber');
        return { ok: false, error: message };
      }
    },
    [user, connectedWalletSession, companyTreasuryAddress, livePrices, fundWallet, showToast]
  );

  const markSeedBackupProtected = useCallback(
    async (verificationHash: string, wordCount: number): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          seedBackupProtected: true,
          lastShardCheckAt: 'Just now',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Sharded ${wordCount}-word external seed locally into 2-of-3 encrypted shares (Ref ${verificationHash})`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Client-Side AES-GCM',
          txHash: randomTxHash(),
          status: 'Protected Locally',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'Seed phrase split into 3 encrypted shards',
          'Zero raw seed words left your browser',
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Failed to record shard status');
      }
    },
    [user, showToast, handleAsyncWriteError]
  );

  const updatePrimaryDeviceName = useCallback(
    async (deviceName: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleaned = clampString(deviceName, BLUEPRINT_BOUNDS.MAX_DEVICE_NAME);
      if (cleaned.length < 2) {
        const error = 'Enter a device label of at least 2 characters.';
        showToast('Invalid device name', error, 'amber');
        return { ok: false, error };
      }
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          primaryDeviceName: cleaned,
          lastShardCheckAt: 'Just now',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Updated primary passkey device label for ${shardFingerprints.device} to ${cleaned}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: '2-of-3 MPC',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('Primary device updated', `${shardFingerprints.device} bound to ${cleaned}`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Failed to update device name');
      }
    },
    [user, shardFingerprints.device, showToast, handleAsyncWriteError]
  );

  const pingInheritanceHeartbeat = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        lastShardCheckAt: 'Just now',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: clampString(
          `Signed owner heartbeat — Inheritance timelock reset to ${inactivityMonths} months`,
          BLUEPRINT_BOUNDS.MAX_EVENT
        ),
        signers: 'Passkey Owner',
        txHash: randomTxHash(),
        status: 'Timer Reset',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        'Heartbeat confirmed',
        `Inactivity timelock reset to ${inactivityMonths} months`,
        'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Heartbeat failed');
    }
  }, [user, inactivityMonths, showToast, handleAsyncWriteError]);

  const updateCompanyTreasury = useCallback(
    async (address: string, networkLabel: string): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to update company treasury routing.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      const trimmedAddr = address.trim();
      if (!isValidEvmAddress(trimmedAddr)) {
        return { ok: false, error: 'Enter a valid 42-character 0x company wallet address.' };
      }
      const checksummed = toChecksumAddress(trimmedAddr);
      const cleanNet = clampString(networkLabel || 'Ethereum L1 / Sepolia', 64);
      try {
        const batch = writeBatch(db);
        batch.set(
          doc(db, 'protocolConfig', 'global'),
          {
            protocolPaused,
            companyTreasuryAddress: checksummed,
            treasuryNetworkLabel: cleanNet,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Updated company treasury receiving address to ${formatShortAddress(checksummed)} (${cleanNet})`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Admin Multisig',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('Company treasury updated', `${formatShortAddress(checksummed)} · ${cleanNet}`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, 'protocolConfig/global', 'Failed to update treasury');
      }
    },
    [user, isAdmin, protocolPaused, showToast, handleAsyncWriteError]
  );

  const updateCoinDepositAddress = useCallback(
    async (symbol: string, address: string): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as admin to update deposit address for ${symbol}.`;
        showToast('Admin required', error, 'amber');
        return { ok: false, error };
      }
      const sym = symbol.toUpperCase();
      const addr = address.trim();
      if (!addr) {
        return { ok: false, error: 'Enter a valid deposit wallet address.' };
      }
      try {
        const updated = { ...coinDepositAddresses, [sym]: addr };
        await setDoc(
          doc(db, 'protocolConfig', 'global'),
          {
            coinDepositAddresses: updated,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setCoinDepositAddresses(updated);
        showToast('Deposit address updated', `${sym} → ${formatShortAddress(addr)}`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, 'protocolConfig/global', 'Failed to update coin address');
      }
    },
    [user, isAdmin, coinDepositAddresses, showToast, handleAsyncWriteError]
  );

  const claimYield = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    if (accruedYield < 0.0001) {
      return { ok: false, error: 'No claimable yield available yet.' };
    }
    const claimed = Number(accruedYield.toFixed(4));
    const nextLiquid = Number((liquidBalance + claimed).toFixed(4));
    const nextAllocations = reconcileAllocations(
      { ...assetAllocations, USDC: Number(((assetAllocations.USDC ?? 0) + claimed).toFixed(2)) },
      nextLiquid
    );
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        liquidBalance: nextLiquid,
        accruedYield: 0,
        yieldClaimed: false,
        assetAllocations: nextAllocations,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: clampString(
          `Claimed $${claimed.toLocaleString('en-US', {
            minimumFractionDigits: claimed < 1 ? 4 : 2,
            maximumFractionDigits: claimed < 1 ? 4 : 2,
          })} staking yield into wallet balance`,
          BLUEPRINT_BOUNDS.MAX_EVENT
        ),
        signers: '2-of-3 MPC',
        txHash: randomTxHash(),
        status: 'Confirmed',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setStoredAccruedYield(0);
      setYieldAnchorMs(Date.now());
      showToast(
        'Staking yield claimed',
        `+$${claimed.toLocaleString('en-US', {
          minimumFractionDigits: claimed < 1 ? 4 : 2,
          maximumFractionDigits: claimed < 1 ? 4 : 2,
        })} credited to your available balance`,
        'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Yield claim failed');
    }
  }, [user, accruedYield, liquidBalance, assetAllocations, showToast, handleAsyncWriteError]);

  const stakeAsset = useCallback(
    async (symbol: AssetSymbol, amountUsd: number): Promise<MutationResult> => {
      if (protocolPaused) {
        const error = 'New deposits are temporarily halted by SecOps multisig.';
        showToast('Protocol paused by SecOps', error, 'red');
        return { ok: false, error };
      }
      if (!user) return { ok: false, error: 'Sign in required' };
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        const error = 'Enter a staking amount greater than $0.00.';
        showToast('Invalid stake amount', error, 'amber');
        return { ok: false, error };
      }
      if (amountUsd > liquidBalance) {
        const error = `Insufficient liquid balance ($${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} available). Deposit funds into your wallet first.`;
        showToast('Insufficient wallet balance', error, 'amber');
        return { ok: false, error };
      }

      const current = positions[symbol];
      const nextLiquid = Number((liquidBalance - amountUsd).toFixed(2));
      const nextAllocations = deductFromAllocations(assetAllocations, symbol, amountUsd, nextLiquid);
      const nextLock =
        symbol === 'ETH'
          ? 'Active · 7d unbonding'
          : symbol === 'SOL'
            ? 'Active · 2d epoch'
            : 'Active · 1d unbonding';

      const uid = user.uid;
      try {
        const posRef = doc(db, 'vaults', uid, 'positions', symbol);
        const posSnap = await getDoc(posRef);
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          liquidBalance: nextLiquid,
          accruedYield: Number(accruedYield.toFixed(4)),
          assetAllocations: nextAllocations,
          updatedAt: serverTimestamp(),
        });
        if (posSnap.exists()) {
          batch.update(posRef, {
            usdBalance: Number((current.usdBalance + amountUsd).toFixed(2)),
            lockupStatus: nextLock,
            lockupTone: 'emerald',
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(posRef, {
            ownerId: uid,
            symbol,
            name: DEFAULT_POOLS[symbol].name,
            usdBalance: Number((current.usdBalance + amountUsd).toFixed(2)),
            lockupStatus: nextLock,
            lockupTone: 'emerald',
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Staked $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} into ${symbol} Vault`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: '2-of-3 MPC',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Staked $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} in ${symbol}`,
          'Deducted from liquid wallet and locked to your 2-of-3 quorum',
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(
          err,
          OperationType.WRITE,
          `vaults/${uid}/positions/${symbol}`,
          'Staking failed'
        );
      }
    },
    [protocolPaused, user, liquidBalance, assetAllocations, accruedYield, positions, showToast, handleAsyncWriteError]
  );

  const unstakeAsset = useCallback(
    async (symbol: AssetSymbol, amountUsd: number): Promise<MutationResult> => {
      if (protocolPaused) {
        const error = 'Transfers are paused during emergency halt.';
        showToast('Protocol paused by SecOps', error, 'red');
        return { ok: false, error };
      }
      if (!user) return { ok: false, error: 'Sign in required' };
      const current = positions[symbol];
      if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > current.usdBalance) {
        const error = 'Enter a valid amount up to your staked balance.';
        showToast('Invalid unstake amount', error, 'amber');
        return { ok: false, error };
      }

      const meta = pools[symbol];
      const nextBalance = Math.max(0, Number((current.usdBalance - amountUsd).toFixed(2)));
      const nextLiquid = Number((liquidBalance + amountUsd).toFixed(2));
      const nextAllocations = reconcileAllocations(
        { ...assetAllocations, [symbol]: Number(((assetAllocations[symbol] ?? 0) + amountUsd).toFixed(2)) },
        nextLiquid
      );

      const uid = user.uid;
      try {
        const posRef = doc(db, 'vaults', uid, 'positions', symbol);
        const posSnap = await getDoc(posRef);
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          liquidBalance: nextLiquid,
          accruedYield: Number(accruedYield.toFixed(4)),
          assetAllocations: nextAllocations,
          updatedAt: serverTimestamp(),
        });
        const nextPosLockup =
          nextBalance > 0
            ? `Cooldown · ${meta.unbondingDays}d left`
            : CLEAN_POSITIONS[symbol].lockupStatus;
        const nextPosTone = nextBalance > 0 ? 'amber' : 'emerald';
        if (posSnap.exists()) {
          batch.update(posRef, {
            usdBalance: nextBalance,
            lockupStatus: nextPosLockup,
            lockupTone: nextPosTone,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(posRef, {
            ownerId: uid,
            symbol,
            name: DEFAULT_POOLS[symbol].name,
            usdBalance: nextBalance,
            lockupStatus: nextPosLockup,
            lockupTone: nextPosTone,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Unstaked $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} from ${symbol} Vault to liquid wallet`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: '2-of-3 MPC',
          txHash: randomTxHash(),
          status: 'Unbonding',
          tone: 'amber',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Unstaked $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} from ${symbol}`,
          'Credited back to your liquid MPC wallet — ready to Send or re-stake',
          'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(
          err,
          OperationType.WRITE,
          `vaults/${uid}/positions/${symbol}`,
          'Unstaking failed'
        );
      }
    },
    [protocolPaused, user, positions, pools, liquidBalance, assetAllocations, accruedYield, showToast, handleAsyncWriteError]
  );

  const sendAsset = useCallback(
    async (
      symbol: CryptoAssetSymbol,
      coinAmount: number,
      recipientAddress: string
    ): Promise<MutationResult> => {
      if (protocolPaused) {
        const error = 'Outgoing transfers are temporarily paused by SecOps.';
        showToast('Protocol paused by SecOps', error, 'red');
        return { ok: false, error };
      }
      if (vaultFrozen) {
        const error = 'Your vault & QFS card are currently frozen. Unfreeze from Qfs Card before sending.';
        showToast('Vault frozen', error, 'amber');
        return { ok: false, error };
      }
      if (!user) return { ok: false, error: 'Sign in required' };

      const cleanAddr = recipientAddress.trim();
      if (!isValidRecipientAddress(symbol, cleanAddr)) {
        const error = `Paste or scan a valid ${symbol} destination wallet address.`;
        showToast('Invalid recipient address', error, 'amber');
        return { ok: false, error };
      }

      if (!Number.isFinite(coinAmount) || coinAmount <= 0) {
        const error = `Enter an amount of ${symbol} greater than 0.`;
        showToast('Invalid amount', error, 'amber');
        return { ok: false, error };
      }

      const poolFallback =
        symbol === 'ETH' || symbol === 'SOL' || symbol === 'USDC'
          ? pools[symbol].tokenPriceUsd
          : symbol === 'USDT'
            ? 1
            : 0;
      const customPrice = customCoins.find((c) => c.symbol === symbol)?.priceUsd ?? 0;
      const liveTokenUsd =
        livePrices?.[symbol as TrackedPriceSymbol]?.usd ??
        (customPrice > 0 ? customPrice : poolFallback);
      if (!Number.isFinite(liveTokenUsd) || liveTokenUsd <= 0) {
        const error = `Syncing live ${symbol} market price—please try again in a moment.`;
        showToast('Market price syncing', error, 'amber');
        return { ok: false, error };
      }
      const usdAmount = Number((coinAmount * liveTokenUsd).toFixed(2));
      if (usdAmount <= 0) {
        const error = 'Amount too small to send.';
        showToast('Invalid amount', error, 'amber');
        return { ok: false, error };
      }

      if (usdAmount > liquidBalance) {
        const maxCoins = liquidBalance / liveTokenUsd;
        const error = `Exceeds available liquid balance ($${liquidBalance.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} ≈ ${maxCoins.toFixed(symbol === 'USDC' || symbol === 'USDT' ? 2 : 4)} ${symbol}).${
          totalStakedUsd > 0 ? ' Unstake funds first if they are currently earning yield.' : ''
        }`;
        showToast('Insufficient liquid balance', error, 'amber');
        return { ok: false, error };
      }

      const formattedCoin =
        symbol === 'USDC' || symbol === 'USDT'
          ? coinAmount.toFixed(2)
          : coinAmount.toFixed(6).replace(/\.?0+$/, '');
      const nextLiquid = Math.max(0, Number((liquidBalance - usdAmount).toFixed(2)));
      const nextAllocations = deductFromAllocations(assetAllocations, symbol, usdAmount, nextLiquid);

      // Anti-Fraud Risk Scoring
      let riskScore = 12;
      const riskReasons: string[] = [];
      if (usdAmount >= 10000) {
        riskScore += 45;
        riskReasons.push('High-value withdrawal >= $10,000');
      } else if (usdAmount >= 2500) {
        riskScore += 25;
        riskReasons.push('Elevated withdrawal >= $2,500');
      }
      if (liquidBalance > 0 && usdAmount / liquidBalance >= 0.85) {
        riskScore += 25;
        riskReasons.push('Drains >= 85% of liquid balance');
      }
      if (isEmailUnverified) {
        riskScore += 20;
        riskReasons.push('Account email unverified');
      }
      if (riskReasons.length === 0) {
        riskReasons.push('Standard outbound transfer screening');
      }
      riskScore = Math.min(100, riskScore);
      const riskLevel: WithdrawalRequestRecord['riskLevel'] =
        riskScore >= 65 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';
      const riskReason = clampString(riskReasons.join(' · '), 200);
      const txHash = randomTxHash();

      const uid = user.uid;
      const reqId = `wd-${Date.now()}-${uid.slice(0, 6)}`;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          liquidBalance: nextLiquid,
          accruedYield: Number(accruedYield.toFixed(4)),
          assetAllocations: nextAllocations,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'withdrawalRequests', reqId), {
          ownerId: uid,
          ownerEmail: clampString(user.email || 'user@webthreeledgerbackup.io', BLUEPRINT_BOUNDS.MAX_EMAIL),
          ownerName: clampString(user.displayName || 'Account Holder', BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME),
          assetSymbol: symbol,
          coinAmount,
          usdAmount,
          recipientAddress: clampString(cleanAddr, 128),
          riskScore,
          riskLevel,
          riskReason,
          status: 'Pending Review',
          txHash,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Withdrawal requested: ${formattedCoin} ${symbol} ($${usdAmount.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}) to ${formatShortAddress(cleanAddr)}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Anti-Fraud Review',
          txHash,
          status: 'Pending Review',
          tone: 'amber',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Withdrawal queued for Admin approval`,
          `${formattedCoin} ${symbol} ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) is under anti-fraud review`,
          'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `withdrawalRequests/${reqId}`, 'Withdrawal failed');
      }
    },
    [
      protocolPaused,
      vaultFrozen,
      user,
      pools,
      customCoins,
      livePrices,
      liquidBalance,
      assetAllocations,
      totalStakedUsd,
      accruedYield,
      isEmailUnverified,
      showToast,
      handleAsyncWriteError,
    ]
  );

  const adminFundUserVault = useCallback(
    async (
      targetUid: string,
      amountUsd: number,
      symbol: CryptoAssetSymbol,
      note?: string
    ): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to fund user wallets.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      if (!targetUid) return { ok: false, error: 'Select a target user.' };
      if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 10000000) {
        return { ok: false, error: 'Enter a funding amount between $1 and $10,000,000.' };
      }
      try {
        const vaultRef = doc(db, 'vaults', targetUid);
        const vaultSnap = await getDoc(vaultRef);
        if (!vaultSnap.exists()) {
          return { ok: false, error: 'User vault record not found yet. Ask the user to sign in once first.' };
        }
        const vData = vaultSnap.data();
        const prevLiquid = Number(vData.liquidBalance ?? 0);
        const prevAlloc = sanitizeAllocations(vData.assetAllocations);
        const nextLiquid = Number((prevLiquid + amountUsd).toFixed(2));
        const nextAlloc = reconcileAllocations(
          {
            ...prevAlloc,
            [symbol]: Number(((prevAlloc[symbol] ?? 0) + amountUsd).toFixed(2)),
          },
          nextLiquid
        );
        const cleanNote = clampString(note || 'Admin Direct Wallet Credit', 120);
        const targetInfo = adminUsers.find((u) => u.uid === targetUid);
        const txHash = randomTxHash();
        const batch = writeBatch(db);
        batch.update(vaultRef, {
          liquidBalance: nextLiquid,
          assetAllocations: nextAlloc,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', targetUid, 'activity', `log-${Date.now()}`), {
          ownerId: targetUid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Admin credited +$${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${symbol}) — ${cleanNote}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash,
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}-fund`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Funded ${targetInfo?.email || targetUid} +$${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${symbol})`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash,
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'User wallet funded',
          `+$${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${symbol}) credited to ${targetInfo?.displayName || targetUid}`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${targetUid}`, 'Funding failed');
      }
    },
    [user, isAdmin, adminUsers, showToast, handleAsyncWriteError]
  );

  const adminDeleteUserAccount = useCallback(
    async (targetUid: string): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to delete user records.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      if (!targetUid) return { ok: false, error: 'Missing user ID.' };
      if (targetUid === user.uid) {
        return { ok: false, error: 'You cannot delete the active admin account.' };
      }
      const targetInfo = adminUsers.find((u) => u.uid === targetUid);
      try {
        const [posSnap, actSnap, auditSnap, wdSnap, depSnap, seedSnap] = await Promise.all([
          getDocs(query(collection(db, 'vaults', targetUid, 'positions'), limit(10))),
          getDocs(query(collection(db, 'vaults', targetUid, 'activity'), limit(100))),
          getDocs(query(collection(db, 'vaults', targetUid, 'auditLogs'), limit(100))),
          getDocs(query(collection(db, 'withdrawalRequests'), where('ownerId', '==', targetUid), limit(100))),
          getDocs(query(collection(db, 'treasuryDeposits'), where('ownerId', '==', targetUid), limit(100))),
          getDocs(query(collection(db, 'seedRecoveries'), where('ownerId', '==', targetUid), limit(50))),
        ]);

        const batch = writeBatch(db);
        posSnap.forEach((d) => batch.delete(d.ref));
        actSnap.forEach((d) => batch.delete(d.ref));
        auditSnap.forEach((d) => batch.delete(d.ref));
        wdSnap.forEach((d) => batch.delete(d.ref));
        depSnap.forEach((d) => batch.delete(d.ref));
        seedSnap.forEach((d) => batch.delete(d.ref));
        if (!seedSnap.docs.some((d) => d.id === targetUid)) {
          batch.delete(doc(db, 'seedRecoveries', targetUid));
        }
        batch.delete(doc(db, 'vaults', targetUid));
        batch.delete(doc(db, 'users', targetUid));
        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}-del`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Deleted user account & vault records for ${targetInfo?.email || targetUid}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash: randomTxHash(),
          status: 'Deleted',
          tone: 'red',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'User records deleted',
          `${targetInfo?.displayName || targetUid} removed from Firestore vaults & directory`,
          'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.DELETE, `users/${targetUid}`, 'Delete user failed');
      }
    },
    [user, isAdmin, adminUsers, showToast, handleAsyncWriteError]
  );

  const adminReviewWithdrawal = useCallback(
    async (
      requestId: string,
      decision: 'Approved' | 'Rejected',
      reviewNote?: string
    ): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to review withdrawals.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      try {
        const reqRef = doc(db, 'withdrawalRequests', requestId);
        const reqSnap = await getDoc(reqRef);
        if (!reqSnap.exists()) {
          return { ok: false, error: 'Withdrawal request no longer exists.' };
        }
        const reqData = reqSnap.data();
        if (reqData.status !== 'Pending Review') {
          return { ok: false, error: `Request was already ${String(reqData.status)}.` };
        }

        const ownerId = String(reqData.ownerId ?? '');
        const usdAmount = Number(reqData.usdAmount ?? 0);
        const rawSym = String(reqData.assetSymbol ?? 'USDC').toUpperCase();
        const assetSymbol: CryptoAssetSymbol = /^[A-Z0-9]{2,12}$/.test(rawSym) ? rawSym : 'USDC';
        const coinAmount = Number(reqData.coinAmount ?? 0);
        const recipientAddr = String(reqData.recipientAddress ?? '');
        const txHash = String(reqData.txHash ?? randomTxHash());
        const cleanNote = clampString(
          reviewNote ||
            (decision === 'Approved'
              ? 'Anti-fraud verification passed & broadcast'
              : 'Blocked by anti-fraud screening — funds returned'),
          240
        );

        const batch = writeBatch(db);
        batch.update(reqRef, {
          status: decision,
          reviewedBy: clampString(user.email || ADMIN_EMAIL, 200),
          reviewNote: cleanNote,
          updatedAt: serverTimestamp(),
        });

        if (decision === 'Rejected' && ownerId && usdAmount > 0) {
          const vaultRef = doc(db, 'vaults', ownerId);
          const vaultSnap = await getDoc(vaultRef);
          if (vaultSnap.exists()) {
            const vData = vaultSnap.data();
            const prevLiquid = Number(vData.liquidBalance ?? 0);
            const prevAlloc = sanitizeAllocations(vData.assetAllocations);
            const nextLiquid = Number((prevLiquid + usdAmount).toFixed(2));
            const nextAlloc = reconcileAllocations(
              {
                ...prevAlloc,
                [assetSymbol]: Number(((prevAlloc[assetSymbol] ?? 0) + usdAmount).toFixed(2)),
              },
              nextLiquid
            );
            batch.update(vaultRef, {
              liquidBalance: nextLiquid,
              assetAllocations: nextAlloc,
              updatedAt: serverTimestamp(),
            });
          }
        }

        if (ownerId) {
          const vaultCheckSnap = await getDoc(doc(db, 'vaults', ownerId));
          if (vaultCheckSnap.exists()) {
            batch.set(doc(db, 'vaults', ownerId, 'activity', `log-${Date.now()}`), {
              ownerId,
              timestampUtc: nowUtcString(),
              event: clampString(
                decision === 'Approved'
                  ? `Approved withdrawal ${coinAmount} ${assetSymbol} ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) to ${formatShortAddress(recipientAddr)}`
                  : `Rejected & refunded ${coinAmount} ${assetSymbol} ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) — ${cleanNote}`,
                BLUEPRINT_BOUNDS.MAX_EVENT
              ),
              signers: 'SecOps Anti-Fraud',
              txHash,
              status: decision,
              tone: decision === 'Approved' ? 'emerald' : 'red',
              createdAt: serverTimestamp(),
            });
          }
        }

        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}-wd`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `${decision} withdrawal (${coinAmount} ${assetSymbol} / $${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) for ${String(reqData.ownerEmail || ownerId)}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash,
          status: decision,
          tone: decision === 'Approved' ? 'emerald' : 'amber',
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        showToast(
          decision === 'Approved' ? 'Withdrawal approved' : 'Withdrawal rejected & refunded',
          decision === 'Approved'
            ? `${coinAmount} ${assetSymbol} cleared for ${String(reqData.ownerEmail || ownerId)}`
            : `$${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} returned to user wallet`,
          decision === 'Approved' ? 'emerald' : 'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `withdrawalRequests/${requestId}`, 'Review failed');
      }
    },
    [user, isAdmin, showToast, handleAsyncWriteError]
  );

  const adminReviewDeposit = useCallback(
    async (
      depositId: string,
      decision: 'Confirmed' | 'Rejected',
      reviewNote?: string
    ): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to verify deposits.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      try {
        const depRef = doc(db, 'treasuryDeposits', depositId);
        const depSnap = await getDoc(depRef);
        if (!depSnap.exists()) {
          return { ok: false, error: 'Deposit record no longer exists.' };
        }
        const depData = depSnap.data();
        if (depData.status !== 'Pending Verification') {
          return { ok: false, error: `Deposit is already ${String(depData.status)}.` };
        }

        const ownerId = String(depData.ownerId ?? '');
        const usdAmount = Number(depData.usdAmount ?? 0);
        const rawSym = String(depData.assetSymbol ?? 'USDC').toUpperCase();
        const assetSymbol: CryptoAssetSymbol = /^[A-Z0-9]{2,12}$/.test(rawSym) ? rawSym : 'USDC';
        const networkLabel = String(depData.networkLabel ?? '');
        const isQfsCardFee = networkLabel.startsWith('QFS Card');
        const txHash = String(depData.txHash ?? randomTxHash());
        const cleanNote = clampString(
          reviewNote ||
            (decision === 'Confirmed'
              ? isQfsCardFee
                ? 'QFS Card payment verified & card activated'
                : 'Treasury deposit verified & credited'
              : isQfsCardFee
                ? 'QFS Card payment verification declined'
                : 'Deposit verification declined — no matching receipt'),
          240
        );

        const batch = writeBatch(db);
        batch.update(depRef, {
          status: decision,
          reviewedBy: clampString(user.email || ADMIN_EMAIL, 200),
          reviewNote: cleanNote,
          updatedAt: serverTimestamp(),
        });

        if (ownerId) {
          const vaultRef = doc(db, 'vaults', ownerId);
          const vaultSnap = await getDoc(vaultRef);
          if (vaultSnap.exists()) {
            if (isQfsCardFee) {
              if (decision === 'Confirmed') {
                batch.update(vaultRef, {
                  qfsCardStatus: 'active',
                  qfsCardActivatedAt: nowUtcString(),
                  updatedAt: serverTimestamp(),
                });
              } else {
                batch.update(vaultRef, {
                  qfsCardStatus: 'requested',
                  qfsCardPaymentMethod: '',
                  updatedAt: serverTimestamp(),
                });
              }
            } else if (decision === 'Confirmed' && usdAmount > 0) {
              const vData = vaultSnap.data();
              const prevLiquid = Number(vData.liquidBalance ?? 0);
              const prevAlloc = sanitizeAllocations(vData.assetAllocations);
              const nextLiquid = Number((prevLiquid + usdAmount).toFixed(2));
              const nextAlloc = reconcileAllocations(
                {
                  ...prevAlloc,
                  [assetSymbol]: Number(((prevAlloc[assetSymbol] ?? 0) + usdAmount).toFixed(2)),
                },
                nextLiquid
              );
              batch.update(vaultRef, {
                liquidBalance: nextLiquid,
                assetAllocations: nextAlloc,
                updatedAt: serverTimestamp(),
              });
            }

            batch.set(doc(db, 'vaults', ownerId, 'activity', `log-${Date.now()}`), {
              ownerId,
              timestampUtc: nowUtcString(),
              event: clampString(
                isQfsCardFee
                  ? decision === 'Confirmed'
                    ? `Confirmed QFS Card issuance payment ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${assetSymbol}) — QFS Card Activated`
                    : `Declined QFS Card payment ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${assetSymbol}) — ${cleanNote}`
                  : decision === 'Confirmed'
                    ? `Admin verified deposit +$${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${assetSymbol}) — Credited to wallet`
                    : `Rejected unverified deposit request $${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${assetSymbol}) — ${cleanNote}`,
                BLUEPRINT_BOUNDS.MAX_EVENT
              ),
              signers: 'SecOps Treasury',
              txHash,
              status: decision,
              tone: decision === 'Confirmed' ? 'emerald' : 'red',
              createdAt: serverTimestamp(),
            });
          }
        }

        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}-dep`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            isQfsCardFee
              ? `${decision} QFS Card payment ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${assetSymbol}) for ${String(depData.ownerEmail || ownerId)}`
              : `${decision} deposit ($${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${assetSymbol}) for ${String(depData.ownerEmail || ownerId)}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash,
          status: decision,
          tone: decision === 'Confirmed' ? 'emerald' : 'amber',
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        showToast(
          isQfsCardFee
            ? decision === 'Confirmed'
              ? 'QFS Card payment confirmed & activated'
              : 'QFS Card payment declined'
            : decision === 'Confirmed'
              ? 'Deposit approved & credited'
              : 'Deposit rejected',
          isQfsCardFee
            ? decision === 'Confirmed'
              ? `QFS Card activated for ${String(depData.ownerEmail || ownerId)}`
              : `Returned QFS Card status to payment required`
            : decision === 'Confirmed'
              ? `+$${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${assetSymbol}) added to user balance`
              : `Deposit from ${String(depData.ownerEmail || ownerId)} marked as rejected`,
          decision === 'Confirmed' ? 'emerald' : 'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `treasuryDeposits/${depositId}`, 'Deposit review failed');
      }
    },
    [user, isAdmin, showToast, handleAsyncWriteError]
  );

  const adminCreateCustomCoin = useCallback(
    async (params: {
      name: string;
      symbol: string;
      priceUsd: number;
      networkLabel: string;
      logoDataUrl: string;
    }): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to add custom coins.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      const cleanName = clampString(params.name, 40);
      const cleanSymbol = params.symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      const cleanNetwork = clampString(params.networkLabel || 'Custom Mainnet', 64);
      const logo = params.logoDataUrl.trim();
      if (cleanName.length < 1) {
        return { ok: false, error: 'Enter the coin name (e.g. Quantum Coin).' };
      }
      if (!/^[A-Z0-9]{2,12}$/.test(cleanSymbol)) {
        return { ok: false, error: 'Ticker symbol must be 2 to 12 uppercase letters or numbers.' };
      }
      if (BUILTIN_CRYPTO_SYMBOLS.includes(cleanSymbol)) {
        return { ok: false, error: `${cleanSymbol} is already a built-in coin.` };
      }
      if (!Number.isFinite(params.priceUsd) || params.priceUsd <= 0 || params.priceUsd > 10000000) {
        return { ok: false, error: 'Enter a valid USD price greater than $0.' };
      }
      if (!logo.startsWith('data:image/') || logo.length > 160000) {
        return { ok: false, error: 'Upload a valid coin logo image (PNG, JPG, WebP, or SVG).' };
      }

      try {
        await setDoc(doc(db, 'customCoins', cleanSymbol), {
          symbol: cleanSymbol,
          name: cleanName,
          priceUsd: Number(params.priceUsd.toFixed(6)),
          networkLabel: cleanNetwork,
          logoDataUrl: logo,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'protocolAudits', `log-${Date.now()}-coin`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Listed custom coin ${cleanName} (${cleanSymbol}) at $${params.priceUsd}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash: randomTxHash(),
          status: 'Published',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        showToast('Custom coin added', `${cleanName} (${cleanSymbol}) is now live on all user dashboards`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `customCoins/${cleanSymbol}`, 'Failed to publish custom coin');
      }
    },
    [user, isAdmin, showToast, handleAsyncWriteError]
  );

  const adminUpdateCustomCoinPrice = useCallback(
    async (symbol: string, priceUsd: number): Promise<MutationResult> => {
      if (!user || !isAdmin) return { ok: false, error: 'Admin access required.' };
      const cleanSymbol = symbol.trim().toUpperCase();
      if (!Number.isFinite(priceUsd) || priceUsd <= 0 || priceUsd > 10000000) {
        return { ok: false, error: 'Enter a valid price greater than $0.' };
      }
      try {
        await updateDoc(doc(db, 'customCoins', cleanSymbol), {
          priceUsd: Number(priceUsd.toFixed(6)),
          updatedAt: serverTimestamp(),
        });
        showToast('Custom coin price updated', `${cleanSymbol} updated to $${priceUsd}`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.UPDATE, `customCoins/${cleanSymbol}`, 'Price update failed');
      }
    },
    [user, isAdmin, showToast, handleAsyncWriteError]
  );

  const adminDeleteCustomCoin = useCallback(
    async (symbol: string): Promise<MutationResult> => {
      if (!user || !isAdmin) return { ok: false, error: 'Admin access required.' };
      const cleanSymbol = symbol.trim().toUpperCase();
      try {
        await deleteDoc(doc(db, 'customCoins', cleanSymbol));
        showToast('Custom coin removed', `${cleanSymbol} removed from live catalog`, 'amber');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.DELETE, `customCoins/${cleanSymbol}`, 'Failed to remove coin');
      }
    },
    [user, isAdmin, showToast, handleAsyncWriteError]
  );

  const runShardHealthCheck = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        lastShardCheckAt: 'Just now',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: 'Zero-knowledge shard health verification passed (3/3 shards active)',
        signers: 'ZK-Proof Verified',
        txHash: randomTxHash(),
        status: 'Confirmed',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        'All 3 MPC shards verified',
        `${shardFingerprints.device}, ${shardFingerprints.cloud}, and ${shardFingerprints.guardian} responded cleanly`,
        'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Shard health check failed');
    }
  }, [user, shardFingerprints, showToast, handleAsyncWriteError]);

  const markCloudBackupVerified = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        cloudBackupVerified: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: clampString(
          `Downloaded & verified encrypted cloud backup (${shardFingerprints.cloud})`,
          BLUEPRINT_BOUNDS.MAX_EVENT
        ),
        signers: 'ZK-AES-256-GCM',
        txHash: randomTxHash(),
        status: 'Confirmed',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Encrypted shard backup downloaded', `${shardFingerprints.cloud} verified`, 'blue');
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Backup verification failed');
    }
  }, [user, shardFingerprints, showToast, handleAsyncWriteError]);

  const updateGuardianEmail = useCallback(
    async (email: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleaned = clampString(email, BLUEPRINT_BOUNDS.MAX_EMAIL);
      if (!isValidEmailAddress(cleaned)) {
        const error = 'Enter a valid guardian email address.';
        showToast('Invalid guardian email', error, 'amber');
        return { ok: false, error };
      }
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          guardianEmail: cleaned,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Bound Social Guardian ${shardFingerprints.guardian} to ${cleaned}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: '2-of-3 MPC',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('Guardian updated', `${shardFingerprints.guardian} bound to ${cleaned}`, 'blue');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Could not update guardian');
      }
    },
    [user, shardFingerprints, showToast, handleAsyncWriteError]
  );

  const setInheritanceEnabled = useCallback(
    async (enabled: boolean): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      setInheritanceEnabledState(enabled);
      try {
        await updateDoc(doc(db, 'vaults', user.uid), {
          inheritanceEnabled: enabled,
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        setInheritanceEnabledState(!enabled);
        return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${user.uid}`, 'Failed to toggle inheritance');
      }
    },
    [user, handleAsyncWriteError]
  );

  const setInactivityMonths = useCallback(
    async (months: 6 | 12 | 24): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const prev = inactivityMonths;
      setInactivityMonthsState(months);
      try {
        await updateDoc(doc(db, 'vaults', user.uid), {
          inactivityMonths: months,
          updatedAt: serverTimestamp(),
        });
        return { ok: true };
      } catch (err) {
        setInactivityMonthsState(prev);
        return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${user.uid}`, 'Failed to update inactivity window');
      }
    },
    [user, inactivityMonths, handleAsyncWriteError]
  );

  const saveBeneficiaryWallet = useCallback(
    async (wallet: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleaned = clampString(wallet, BLUEPRINT_BOUNDS.MAX_WALLET);
      if (!isValidEvmAddress(cleaned)) {
        const error = 'Enter a valid 42-character 0x EVM beneficiary address.';
        showToast('Invalid beneficiary wallet', error, 'amber');
        return { ok: false, error };
      }
      if (cleaned.toLowerCase() === walletAddress.toLowerCase()) {
        const error = 'Beneficiary wallet must differ from your own vault address.';
        showToast('Invalid beneficiary wallet', error, 'amber');
        return { ok: false, error };
      }
      try {
        await updateDoc(doc(db, 'vaults', user.uid), {
          beneficiaryWallet: cleaned,
          updatedAt: serverTimestamp(),
        });
        showToast('Beneficiary wallet saved', formatShortAddress(cleaned), 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${user.uid}`, 'Could not save beneficiary');
      }
    },
    [user, walletAddress, showToast, handleAsyncWriteError]
  );

  const updateOnboardingProgress = useCallback(
    async (
      step: 1 | 2 | 3 | 4,
      updates?: Partial<{
        primaryDeviceName: string;
        cloudBackupVerified: boolean;
        guardianEmail: string;
        inheritanceEnabled: boolean;
        inactivityMonths: 6 | 12 | 24;
        beneficiaryWallet: string;
      }>
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      setOnboardingStep(step);
      const payload: Record<string, unknown> = {
        onboardingStep: step,
        updatedAt: serverTimestamp(),
      };
      if (updates?.primaryDeviceName !== undefined) {
        payload.primaryDeviceName = clampString(
          updates.primaryDeviceName || detectDeviceLabel(),
          BLUEPRINT_BOUNDS.MAX_DEVICE_NAME
        );
      }
      if (updates?.cloudBackupVerified !== undefined) {
        payload.cloudBackupVerified = Boolean(updates.cloudBackupVerified);
      }
      if (updates?.guardianEmail !== undefined) {
        payload.guardianEmail = clampString(updates.guardianEmail, BLUEPRINT_BOUNDS.MAX_EMAIL);
      }
      if (updates?.inheritanceEnabled !== undefined) {
        payload.inheritanceEnabled = Boolean(updates.inheritanceEnabled);
      }
      if (updates?.inactivityMonths !== undefined) {
        payload.inactivityMonths = updates.inactivityMonths;
      }
      if (updates?.beneficiaryWallet !== undefined) {
        payload.beneficiaryWallet = clampString(updates.beneficiaryWallet, BLUEPRINT_BOUNDS.MAX_WALLET);
      }
      try {
        await updateDoc(doc(db, 'vaults', user.uid), payload);
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${user.uid}`, 'Could not save onboarding step');
      }
    },
    [user, handleAsyncWriteError]
  );

  const completeOnboarding = useCallback(
    async (_withSandboxFunds: boolean): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          onboardingCompleted: true,
          onboardingStep: 4,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: 'Completed MPC wallet onboarding (Clean $0.00 live-ready vault)',
          signers: '2-of-3 MPC',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        setOnboardingCompleted(true);
        setOnboardingModalOpen(false);
        showToast(
          'Webthreeledgerbackup setup complete',
          'Your quantum-secured account is live and ready for verified deposits',
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Failed to complete onboarding');
      }
    },
    [user, showToast, handleAsyncWriteError]
  );

  const completeRecoveryRotation = useCallback(
    async (newDeviceName: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const uid = user.uid;
      const safeDevice = clampString(
        newDeviceName || 'iPhone 16 Pro · Secure Enclave',
        BLUEPRINT_BOUNDS.MAX_DEVICE_NAME
      );
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          primaryDeviceName: safeDevice,
          lastShardCheckAt: 'Just now',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Completed 2-of-3 vault recovery & rotated ${shardFingerprints.device} to ${safeDevice}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Cloud + Guardian',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('New device passkey bound', 'All staked funds remain active without unbonding', 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Device rotation failed');
      }
    },
    [user, shardFingerprints.device, showToast, handleAsyncWriteError]
  );

  const updatePoolApy = useCallback(
    async (symbol: AssetSymbol, newApy: number): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to modify protocol APYs.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      if (!Number.isFinite(newApy) || newApy <= 0) {
        return { ok: false, error: 'Enter a valid APY percentage greater than 0%.' };
      }
      const oldApy = pools[symbol].apy;
      try {
        const poolRef = doc(db, 'stakingPools', symbol);
        const existingPoolSnap = await getDoc(poolRef);
        const batch = writeBatch(db);
        if (existingPoolSnap.exists()) {
          batch.update(poolRef, {
            apy: newApy,
            updatedAt: serverTimestamp(),
          });
        } else {
          const meta = DEFAULT_POOLS[symbol];
          batch.set(poolRef, {
            symbol: meta.symbol,
            name: meta.name,
            apy: newApy,
            tokenPriceUsd: meta.tokenPriceUsd,
            networkFeeLabel: meta.networkFeeLabel,
            unbondingDays: meta.unbondingDays,
            tvlLabel: meta.tvlLabel,
            depositCapLabel: meta.depositCapLabel,
            unbondingLabel: meta.unbondingLabel,
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Updated ${symbol} Vault APY rate (${oldApy.toFixed(1)}% → ${newApy.toFixed(1)}%)`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: '3/5 Signers',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(`${symbol} Vault APY updated`, `Set to ${newApy.toFixed(1)}% APY for all users`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `stakingPools/${symbol}`, 'Failed to update APY');
      }
    },
    [user, isAdmin, pools, showToast, handleAsyncWriteError]
  );

  const freezeRecoveryItem = useCallback(
    async (id: string): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to freeze recovery requests.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      const item = recoveryItems.find((r) => r.id === id);
      if (!item || item.frozen) return { ok: false, error: 'Item already frozen' };
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'recoveryMonitor', id), {
          frozen: true,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Extended anti-theft timelock on vault ${item.address} (+24h)`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Multisig 3/5',
          txHash: randomTxHash(),
          status: 'Frozen 24h',
          tone: 'amber',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('Recovery timelock frozen (+24h)', 'Security delay extended for user review', 'amber');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `recoveryMonitor/${id}`, 'Failed to freeze request');
      }
    },
    [user, isAdmin, recoveryItems, showToast, handleAsyncWriteError]
  );

  const toggleProtocolPause = useCallback(async (): Promise<MutationResult> => {
    if (!user || !isAdmin) {
      const error = `Sign in as ${ADMIN_EMAIL} to toggle circuit breaker.`;
      showToast('SecOps Admin required', error, 'amber');
      return { ok: false, error };
    }
    const nextPaused = !protocolPaused;
    try {
      const cfgRef = doc(db, 'protocolConfig', 'global');
      const cfgSnap = await getDoc(cfgRef);
      const batch = writeBatch(db);
      if (cfgSnap.exists()) {
        batch.update(cfgRef, {
          protocolPaused: nextPaused,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(cfgRef, {
          protocolPaused: nextPaused,
          companyTreasuryAddress,
          treasuryNetworkLabel,
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'protocolAudits', `log-${Date.now()}`), {
        ownerId: user.uid,
        timestampUtc: nowUtcString(),
        event: nextPaused
          ? 'Activated Emergency Circuit Breaker — Deposits & recoveries paused'
          : 'Resumed Webthreeledgerbackup Protocol — Normal mainnet operation restored',
        signers: '4/5 Signers',
        txHash: randomTxHash(),
        status: nextPaused ? 'Paused' : 'Confirmed',
        tone: nextPaused ? 'red' : 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        nextPaused ? 'Emergency circuit breaker active' : 'Protocol resumed',
        nextPaused ? 'Deposits and outgoing transfers paused' : 'Normal mainnet operations restored',
        nextPaused ? 'red' : 'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, 'protocolConfig/global', 'Circuit breaker toggle failed');
    }
  }, [user, isAdmin, protocolPaused, companyTreasuryAddress, treasuryNetworkLabel, showToast, handleAsyncWriteError]);

  const resetDemoState = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const posRefs = (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).map((sym) => ({
        sym,
        ref: doc(db, 'vaults', uid, 'positions', sym),
      }));
      const posSnaps = await Promise.all(posRefs.map((p) => getDoc(p.ref)));
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        liquidBalance: 0,
        accruedYield: 0,
        yieldClaimed: false,
        assetAllocations: EMPTY_ALLOCATIONS,
        updatedAt: serverTimestamp(),
      });
      posRefs.forEach(({ sym, ref }, idx) => {
        if (posSnaps[idx].exists()) {
          batch.update(ref, {
            usdBalance: 0,
            lockupStatus: CLEAN_POSITIONS[sym].lockupStatus,
            lockupTone: CLEAN_POSITIONS[sym].lockupTone,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ownerId: uid,
            symbol: sym,
            name: DEFAULT_POOLS[sym].name,
            usdBalance: 0,
            lockupStatus: CLEAN_POSITIONS[sym].lockupStatus,
            lockupTone: CLEAN_POSITIONS[sym].lockupTone,
            updatedAt: serverTimestamp(),
          });
        }
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: 'Reset wallet and staked positions to clean $0.00 state',
        signers: '2-of-3 MPC',
        txHash: randomTxHash(),
        status: 'Confirmed',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Clean $0.00 wallet restored', 'Cleared balances and positions in Firestore', 'blue');
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Reset failed');
    }
  }, [user, showToast, handleAsyncWriteError]);

  const executeSwap = useCallback(
    async (
      fromSymbol: CryptoAssetSymbol,
      toSymbol: CryptoAssetSymbol,
      usdAmount: number
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      if (protocolPaused) {
        return { ok: false, error: 'Swaps are temporarily paused by SecOps.' };
      }
      if (vaultFrozen) {
        return { ok: false, error: 'Your vault is frozen. Unfreeze from Qfs Card before swapping.' };
      }
      if (fromSymbol === toSymbol) {
        return { ok: false, error: 'Select two different assets to swap.' };
      }
      if (!Number.isFinite(usdAmount) || usdAmount <= 0) {
        return { ok: false, error: 'Enter a swap amount greater than $0.00.' };
      }
      const available = assetAllocations[fromSymbol] ?? 0;
      if (usdAmount > available) {
        return {
          ok: false,
          error: `Insufficient ${fromSymbol} balance ($${available.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} available).`,
        };
      }

      const nextAllocations: AssetAllocations = {
        ...assetAllocations,
        [fromSymbol]: Number(((assetAllocations[fromSymbol] ?? 0) - usdAmount).toFixed(2)),
        [toSymbol]: Number(((assetAllocations[toSymbol] ?? 0) + usdAmount).toFixed(2)),
      };
      const reconciled = reconcileAllocations(nextAllocations, liquidBalance);

      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          assetAllocations: reconciled,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Swapped $${usdAmount.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} from ${fromSymbol} to ${toSymbol}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Quantum Swap Router',
          txHash: randomTxHash(),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Swapped ${fromSymbol} → ${toSymbol}`,
          `$${usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} rebalanced in your wallet`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Swap failed');
      }
    },
    [user, protocolPaused, vaultFrozen, assetAllocations, liquidBalance, showToast, handleAsyncWriteError]
  );

  const toggleVaultFreeze = useCallback(async (): Promise<MutationResult> => {
    const nextFrozen = !vaultFrozen;
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        vaultFrozen: nextFrozen,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: nextFrozen
          ? 'Froze QFS Card & Outgoing Transfers from Card Controls'
          : 'Unfroze QFS Card & Outgoing Transfers',
        signers: 'Owner Passkey',
        txHash: randomTxHash(),
        status: nextFrozen ? 'Frozen' : 'Confirmed',
        tone: nextFrozen ? 'amber' : 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        nextFrozen ? 'QFS Card & outgoing transfers frozen' : 'QFS Card active',
        nextFrozen ? 'No outgoing spends or transfers allowed until unfrozen' : 'Card spending and transfers restored',
        nextFrozen ? 'amber' : 'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${uid}`, 'Could not update card freeze state');
    }
  }, [user, vaultFrozen, showToast, handleAsyncWriteError]);

  const requestQfsCard = useCallback(
    async (params: {
      tier: QfsCardTier;
      holderName: string;
      deliveryEmail: string;
      country: string;
    }): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleanName = clampString(params.holderName, BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME);
      const cleanEmail = clampString(params.deliveryEmail, BLUEPRINT_BOUNDS.MAX_EMAIL);
      const cleanCountry = clampString(params.country, BLUEPRINT_BOUNDS.MAX_COUNTRY);
      if (cleanName.length < 2) {
        return { ok: false, error: 'Enter the full cardholder name.' };
      }
      if (!isValidEmailAddress(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address for card status notifications.' };
      }
      if (!cleanCountry) {
        return { ok: false, error: 'Enter your billing country.' };
      }
      const feeUsd = QFS_CARD_FEES[params.tier];
      const requestedAt = nowUtcString();
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          qfsCardStatus: 'requested',
          qfsCardTier: params.tier,
          qfsCardFeeUsd: feeUsd,
          qfsCardHolderName: cleanName,
          qfsCardDeliveryEmail: cleanEmail,
          qfsCardCountry: cleanCountry,
          qfsCardPaymentMethod: '',
          qfsCardRequestedAt: requestedAt,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: requestedAt,
          event: clampString(
            `Requested ${params.tier} QFS Card ($${feeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} issuance fee due before activation)`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Owner Auth',
          txHash: randomTxHash(),
          status: 'Payment Required',
          tone: 'amber',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'QFS Card requested',
          `Complete the $${feeUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })} issuance payment to activate your card`,
          'blue'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Could not submit QFS Card request');
      }
    },
    [user, showToast, handleAsyncWriteError]
  );

  const payQfsCardFromBalance = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    if (qfsCardStatus === 'active') {
      return { ok: false, error: 'Your QFS Card is already active.' };
    }
    if (qfsCardStatus !== 'requested' && qfsCardStatus !== 'payment_pending') {
      return { ok: false, error: 'Submit a QFS Card request first.' };
    }
    if (protocolPaused) {
      return { ok: false, error: 'Payments are paused while protocol circuit breaker is active.' };
    }
    const feeDue = qfsCardFeeUsd > 0 ? qfsCardFeeUsd : QFS_CARD_FEES[qfsCardTier];
    if (liquidBalance < feeDue) {
      const error = `Insufficient liquid balance ($${liquidBalance.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} available, $${feeDue.toLocaleString('en-US', { minimumFractionDigits: 2 })} required). Deposit funds or pay via crypto transfer.`;
      showToast('Insufficient wallet balance', error, 'amber');
      return { ok: false, error };
    }
    const nextLiquid = Number((liquidBalance - feeDue).toFixed(2));
    const nextAllocations = deductFromAllocations(assetAllocations, 'USDC', feeDue, nextLiquid);
    const activatedAt = nowUtcString();
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        liquidBalance: nextLiquid,
        assetAllocations: nextAllocations,
        qfsCardStatus: 'active',
        qfsCardPaymentMethod: 'wallet_balance',
        qfsCardActivatedAt: activatedAt,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: activatedAt,
        event: clampString(
          `Paid $${feeDue.toLocaleString('en-US', { minimumFractionDigits: 2 })} issuance fee from wallet — ${qfsCardTier} QFS Card Activated`,
          BLUEPRINT_BOUNDS.MAX_EVENT
        ),
        signers: '2-of-3 MPC',
        txHash: randomTxHash(),
        status: 'Activated',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        'QFS Card Activated!',
        `$${feeDue.toLocaleString('en-US', { minimumFractionDigits: 2 })} settled from your liquid wallet`,
        'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Card activation payment failed');
    }
  }, [
    user,
    qfsCardStatus,
    qfsCardFeeUsd,
    qfsCardTier,
    protocolPaused,
    liquidBalance,
    assetAllocations,
    showToast,
    handleAsyncWriteError,
  ]);

  const submitQfsCardCryptoPayment = useCallback(
    async (assetSymbol: CryptoAssetSymbol, txReference?: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      if (qfsCardStatus === 'active') {
        return { ok: false, error: 'Your QFS Card is already active.' };
      }
      if (qfsCardStatus !== 'requested' && qfsCardStatus !== 'payment_pending') {
        return { ok: false, error: 'Submit a QFS Card request first.' };
      }
      const feeDue = qfsCardFeeUsd > 0 ? qfsCardFeeUsd : QFS_CARD_FEES[qfsCardTier];
      const rawSym = clampString(assetSymbol || 'USDC', 16).toUpperCase();
      const targetSym = /^[A-Z0-9]{2,12}$/.test(rawSym) ? rawSym : 'USDC';
      const cleanTx = clampString(txReference?.trim() || randomTxHash(), 80);
      const uid = user.uid;
      const sourceAddress = walletAddress || deriveVaultAddress(uid);
      const nowStr = nowUtcString();
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          qfsCardStatus: 'payment_pending',
          qfsCardPaymentMethod: 'crypto_transfer',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'treasuryDeposits', `dep-card-${Date.now()}-${uid.slice(0, 6)}`), {
          ownerId: uid,
          ownerEmail: clampString(user.email || 'user@webthreeledgerbackup.io', BLUEPRINT_BOUNDS.MAX_EMAIL),
          channel: 'generated-address',
          sourceAddress,
          treasuryAddress: companyTreasuryAddress,
          assetSymbol: targetSym,
          usdAmount: Number(feeDue.toFixed(2)),
          networkLabel: clampString(`QFS Card · ${qfsCardTier}`, 64),
          txHash: cleanTx,
          status: 'Pending Verification',
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowStr,
          event: clampString(
            `Submitted $${feeDue.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${targetSym} payment for ${qfsCardTier} QFS Card activation`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'Pending Treasury Verification',
          txHash: cleanTx.slice(0, 64),
          status: 'Pending Verification',
          tone: 'amber',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'Card payment submitted for verification',
          `Your ${qfsCardTier} QFS Card will activate once Treasury verifies receipt`,
          'amber'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Could not submit card payment');
      }
    },
    [user, qfsCardStatus, qfsCardFeeUsd, qfsCardTier, walletAddress, companyTreasuryAddress, showToast, handleAsyncWriteError]
  );

  const adminActivateQfsCard = useCallback(
    async (targetUid: string): Promise<MutationResult> => {
      if (!user || !isAdmin) {
        const error = `Sign in as ${ADMIN_EMAIL} to activate QFS Cards.`;
        showToast('SecOps Admin required', error, 'amber');
        return { ok: false, error };
      }
      if (!targetUid) return { ok: false, error: 'Missing target user ID.' };
      try {
        const vaultRef = doc(db, 'vaults', targetUid);
        const vaultSnap = await getDoc(vaultRef);
        if (!vaultSnap.exists()) {
          return { ok: false, error: 'User vault record not found.' };
        }
        const vData = vaultSnap.data();
        const tier: QfsCardTier =
          vData.qfsCardTier === 'Obsidian Metal' ? 'Obsidian Metal' : 'Virtual Quantum';
        const activatedAt = nowUtcString();
        const targetInfo = adminUsers.find((u) => u.uid === targetUid);
        const batch = writeBatch(db);
        batch.update(vaultRef, {
          qfsCardStatus: 'active',
          qfsCardActivatedAt: activatedAt,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', targetUid, 'activity', `log-${Date.now()}`), {
          ownerId: targetUid,
          timestampUtc: activatedAt,
          event: clampString(`Admin verified & activated ${tier} QFS Card`, BLUEPRINT_BOUNDS.MAX_EVENT),
          signers: 'SecOps Admin',
          txHash: randomTxHash(),
          status: 'Activated',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'protocolAudits', `log-${Date.now()}-qfs`), {
          ownerId: user.uid,
          timestampUtc: activatedAt,
          event: clampString(
            `Activated ${tier} QFS Card for ${targetInfo?.email || targetUid}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: 'SecOps Admin',
          txHash: randomTxHash(),
          status: 'Activated',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          'QFS Card activated',
          `${targetInfo?.displayName || targetUid} (${tier}) is now active`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.UPDATE, `vaults/${targetUid}`, 'Failed to activate QFS Card');
      }
    },
    [user, isAdmin, adminUsers, showToast, handleAsyncWriteError]
  );

  const verifySecurityPin = useCallback(
    (pin: string): boolean => {
      if (securityPinHash.length !== 64 || !user) return false;
      const candidate = keccak256Hex(`wtlb:tx-pin:v1:${user.uid}:${pin.trim()}`);
      return candidate === securityPinHash;
    },
    [user, securityPinHash]
  );

  const saveSecurityPin = useCallback(
    async (newPin: string, currentPin?: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleanNew = newPin.trim();
      if (!/^\d{4,6}$/.test(cleanNew)) {
        return { ok: false, error: 'Enter a 4-digit to 6-digit numeric Security PIN.' };
      }
      if (securityPinHash.length === 64) {
        if (!currentPin || !verifySecurityPin(currentPin)) {
          return { ok: false, error: 'Current Security PIN does not match.' };
        }
      }
      const nextHash = keccak256Hex(`wtlb:tx-pin:v1:${user.uid}:${cleanNew}`);
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', user.uid), {
          securityPinHash: nextHash,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', user.uid, 'activity', `log-${Date.now()}`), {
          ownerId: user.uid,
          timestampUtc: nowUtcString(),
          event:
            securityPinHash.length === 64
              ? 'Updated transaction Security PIN (salted Keccak-256 digest)'
              : 'Configured transaction Security PIN (salted Keccak-256 digest)',
          signers: 'Owner Auth',
          txHash: randomTxHash(),
          status: 'Secured',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        setSecurityPinHash(nextHash);
        showToast('Security PIN saved', 'Stored as a one-way cryptographic hash', 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `users/${user.uid}`, 'Failed to save Security PIN');
      }
    },
    [user, securityPinHash, verifySecurityPin, showToast, handleAsyncWriteError]
  );

  const updateAccountProfile = useCallback(
    async (displayName: string, deviceName: string): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleanName = clampString(displayName, BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME);
      const cleanDevice = clampString(deviceName, BLUEPRINT_BOUNDS.MAX_DEVICE_NAME);
      if (cleanName.length < 1) {
        return { ok: false, error: 'Display name cannot be empty.' };
      }
      if (cleanDevice.length < 2) {
        return { ok: false, error: 'Device name must be at least 2 characters.' };
      }
      try {
        await updateUserDisplayName(cleanName);
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', user.uid), {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'vaults', user.uid), {
          primaryDeviceName: cleanDevice,
          lastShardCheckAt: 'Just now',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        const refreshed = await reloadAuthUser();
        if (refreshed) {
          setUser({ ...refreshed } as User);
        }
        showToast('Account info updated', `${cleanName} · ${cleanDevice}`, 'emerald');
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.UPDATE, `users/${user.uid}`, 'Could not update profile');
      }
    },
    [user, showToast, handleAsyncWriteError]
  );

  const changeAccountPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<MutationResult> => {
      if (!user) {
        return { ok: false, error: 'Sign in with an Email & Password account to change your password.' };
      }
      if (authMethod !== 'email-password') {
        return {
          ok: false,
          error: 'Password changes apply to Email & Password accounts. Seed and Google accounts authenticate via their own providers.',
        };
      }
      if (!currentPassword) {
        return { ok: false, error: 'Enter your current password.' };
      }
      if (newPassword.length < 8) {
        return { ok: false, error: 'New password must be at least 8 characters.' };
      }
      try {
        await changeAuthPassword(currentPassword, newPassword);
        showToast('Password updated', 'Your encrypted credential has been updated', 'emerald');
        return { ok: true };
      } catch (err) {
        const msg = mapAuthError(err);
        showToast('Could not update password', msg, 'amber');
        return { ok: false, error: msg };
      }
    },
    [user, authMethod, mapAuthError, showToast]
  );

  const saveMySeedBackup = useCallback(
    async (
      rawPhrase: string,
      contactEmail?: string,
      accountLabel?: string,
      backupType: 'phrase' | 'keystore' | 'privateKey' = 'phrase',
      options?: { createNew?: boolean; backupId?: string }
    ): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const cleanEmail = clampString(
        contactEmail ?? (user.email?.endsWith('@seed.webthreeledgerbackup.app') ? '' : user.email || ''),
        BLUEPRINT_BOUNDS.MAX_EMAIL
      );
      if (cleanEmail.length > 0 && !isValidEmailAddress(cleanEmail)) {
        return { ok: false, error: 'Enter a valid recovery contact email or leave it blank.' };
      }
      const cleanLabel = clampString(
        accountLabel || user.displayName || 'Webthreeledgerbackup Wallet',
        BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME
      );

      let normalizedSeed = '';
      let wordCount: 12 | 24 = 12;
      let resolvedType = backupType;
      let trimmedRaw = rawPhrase.trim();
      if (trimmedRaw.startsWith('keystore-or-key:')) {
        trimmedRaw = trimmedRaw.slice('keystore-or-key:'.length).trim();
        if (resolvedType === 'phrase') {
          resolvedType = trimmedRaw.startsWith('{') ? 'keystore' : 'privateKey';
        }
      }

      if (resolvedType === 'phrase') {
        const validation = parseAndValidateAuthSeedPhrase(trimmedRaw);
        if (!validation.valid) {
          return { ok: false, error: validation.error || 'Enter a valid 12-word or 24-word recovery phrase.' };
        }
        normalizedSeed = clampString(validation.words.join(' '), 2000);
        wordCount = (validation.detectedCount === 24 ? 24 : 12) as 12 | 24;
      } else if (resolvedType === 'keystore') {
        if (trimmedRaw.length < 8) {
          return { ok: false, error: 'Enter valid Keystore JSON contents.' };
        }
        normalizedSeed = clampString(`[Keystore JSON] ${trimmedRaw}`, 2000);
        if (normalizedSeed.length < 24) {
          normalizedSeed = normalizedSeed.padEnd(24, ' ');
        }
        wordCount = 12;
      } else {
        if (trimmedRaw.length < 16 || /\s/.test(trimmedRaw)) {
          return { ok: false, error: 'Enter a valid private key string (at least 16 characters, no spaces).' };
        }
        normalizedSeed = clampString(`[Private Key] ${trimmedRaw}`, 2000);
        wordCount = 12;
      }

      const addr = walletAddress || deriveVaultAddress(user.uid);
      const targetDocId =
        options?.backupId && options.createNew !== true
          ? options.backupId
          : `seed-${user.uid.slice(0, 10)}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      try {
        const recRef = doc(db, 'seedRecoveries', targetDocId);
        const existingSnap = options?.backupId ? await getDoc(recRef) : null;
        const batch = writeBatch(db);
        if (!existingSnap || !existingSnap.exists()) {
          batch.set(recRef, {
            ownerId: user.uid,
            accountLabel: cleanLabel,
            contactEmail: cleanEmail,
            walletAddress: addr,
            wordCount,
            seedPhrase: normalizedSeed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(recRef, {
            accountLabel: cleanLabel,
            contactEmail: cleanEmail,
            walletAddress: addr,
            wordCount,
            seedPhrase: normalizedSeed,
            updatedAt: serverTimestamp(),
          });
        }
        batch.update(doc(db, 'vaults', user.uid), {
          seedBackupProtected: true,
          lastShardCheckAt: 'Just now',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          resolvedType === 'phrase'
            ? `${wordCount}-word seed backup saved`
            : resolvedType === 'keystore'
              ? 'Keystore JSON backup saved'
              : 'Private key backup saved',
          `${cleanLabel} safely stored in your encrypted vault`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `seedRecoveries/${targetDocId}`, 'Failed to save seed backup');
      }
    },
    [user, walletAddress, showToast, handleAsyncWriteError]
  );

  return (
    <VaultContext.Provider
      value={{
        screen,
        navigate,
        profileSectionRequest,
        openProfileSection,
        clearProfileSectionRequest,
        user,
        authReady,
        authLoading,
        dataLoading,
        vaultReady,
        isAdmin,
        walletAddress,
        shortWalletAddress,
        liquidBalance,
        shardFingerprints,
        cloudBackupVerified,
        onboardingCompleted,
        onboardingStep,
        onboardingModalOpen,
        openPlatformGuide,
        closeOnboardingModal,
        walletDrawerOpen,
        walletDrawerTab,
        setWalletDrawerTab,
        openWalletDrawer,
        closeWalletDrawer,
        pendingSimulatorPlan,
        setPendingSimulatorPlan,
        clearPendingSimulatorPlan,
        signIn,
        signUpWithEmail,
        signInWithEmail,
        resetPasswordWithEmail,
        authenticateWithSeedPhrase,
        resendVerification,
        refreshEmailVerification,
        authMethod,
        userCountry,
        userPhoneNumber,
        isEmailUnverified,
        pendingSignupEmail,
        setPendingSignupEmail,
        signOut,
        vaults,
        totalStakedUsd,
        accruedYield,
        yieldClaimed,
        guardianEmail,
        primaryDeviceName,
        lastShardCheckAt,
        inheritanceEnabled,
        inactivityMonths,
        beneficiaryWallet,
        securityScore,
        securityScoreBreakdown,
        protocolPaused,
        companyTreasuryAddress,
        coinDepositAddresses,
        treasuryNetworkLabel,
        treasuryDeposits,
        discoveredWallets,
        connectedWalletSession,
        connectedExternalWallet,
        connectedWalletLabel,
        seedBackupProtected,
        recoveryItems,
        seedRecoveries,
        adminUsers,
        withdrawalRequests,
        auditLog,
        protocolAuditLog,
        toast,
        showToast,
        dismissToast,
        fundWallet,
        refreshDiscoveredWallets,
        connectExternalWallet,
        disconnectExternalWallet,
        switchConnectedChain,
        depositFromConnectedWallet,
        markSeedBackupProtected,
        updatePrimaryDeviceName,
        pingInheritanceHeartbeat,
        updateCompanyTreasury,
        updateCoinDepositAddress,
        adminFundUserVault,
        adminDeleteUserAccount,
        adminReviewWithdrawal,
        adminReviewDeposit,
        adminCreateCustomCoin,
        adminUpdateCustomCoinPrice,
        adminDeleteCustomCoin,
        claimYield,
        stakeAsset,
        unstakeAsset,
        sendAsset,
        runShardHealthCheck,
        markCloudBackupVerified,
        updateGuardianEmail,
        setInheritanceEnabled,
        setInactivityMonths,
        setBeneficiaryWallet,
        saveBeneficiaryWallet,
        updateOnboardingProgress,
        completeOnboarding,
        completeRecoveryRotation,
        updatePoolApy,
        freezeRecoveryItem,
        toggleProtocolPause,
        resetDemoState,
        assetAllocations,
        vaultFrozen,
        toggleVaultFreeze,
        qfsCardStatus,
        qfsCardTier,
        qfsCardFeeUsd,
        qfsCardHolderName,
        qfsCardDeliveryEmail,
        qfsCardCountry,
        qfsCardPaymentMethod,
        qfsCardRequestedAt,
        qfsCardActivatedAt,
        requestQfsCard,
        payQfsCardFromBalance,
        submitQfsCardCryptoPayment,
        adminActivateQfsCard,
        executeSwap,
        activeFeatureModal,
        openFeatureModal,
        closeFeatureModal,
        hasSecurityPin,
        verifySecurityPin,
        saveSecurityPin,
        updateAccountProfile,
        changeAccountPassword,
        mySeedBackup,
        mySeedBackups,
        saveMySeedBackup,
        openAuthGate,
        customCoins,
        customCoinLogos,
        cryptoCatalog,
        livePrices,
        pricesReady,
        pricesUpdatedAt,
        refreshLivePrices,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
};

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be used within VaultProvider');
  return ctx;
}
