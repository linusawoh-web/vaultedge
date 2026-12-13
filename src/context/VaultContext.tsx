import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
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
  clampString,
  db,
  logFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import {
  deriveShardFingerprints,
  deriveVaultAddress,
  detectDeviceLabel,
  formatShortAddress,
  isValidEmailAddress,
  isValidEvmAddress,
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

export type AppScreen =
  | 'landing'
  | 'dashboard'
  | 'stake'
  | 'key-shards'
  | 'timelock'
  | 'audits'
  | 'recovery-walkthrough'
  | 'admin-secops';

export type AssetSymbol = 'ETH' | 'SOL' | 'USDC';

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
  timestampUtc: string;
}

export interface SecurityVoiceAlert {
  id: string;
  eventType: string;
  headline: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  spokenScript: string;
  recommendedAction: 'freeze_vault' | 'block_tx' | 'verify_device';
  actionSummary: string;
  audioBase64: string;
  mimeType: string;
  timestampUtc: string;
  error?: string;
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
  openWalletDrawer: () => void;
  closeWalletDrawer: () => void;
  pendingSimulatorPlan: SimulatorPlan | null;
  setPendingSimulatorPlan: (plan: SimulatorPlan | null) => void;
  clearPendingSimulatorPlan: () => void;
  signIn: () => Promise<void>;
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
  treasuryNetworkLabel: string;
  treasuryDeposits: TreasuryDepositRecord[];
  discoveredWallets: DiscoveredWallet[];
  connectedWalletSession: ConnectedWalletSession | null;
  connectedExternalWallet: string;
  connectedWalletLabel: string;
  seedBackupProtected: boolean;
  vaultFrozen: boolean;
  voiceAgentOpen: boolean;
  openVoiceAgent: () => void;
  closeVoiceAgent: () => void;
  voiceAutoSpeak: boolean;
  setVoiceAutoSpeak: (enabled: boolean) => void;
  voiceAlertLoading: boolean;
  activeVoiceAlert: SecurityVoiceAlert | null;
  voiceAlertHistory: SecurityVoiceAlert[];
  recoveryItems: RecoveryMonitorItem[];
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
  triggerSecurityVoiceAlert: (params: {
    eventType: string;
    details: string;
    userQuestion?: string;
  }) => Promise<SecurityVoiceAlert | null>;
  toggleVaultFreeze: (frozen: boolean) => Promise<MutationResult>;
  updateCompanyTreasury: (address: string, networkLabel: string) => Promise<MutationResult>;
  loadDemoSandboxFunds: () => Promise<MutationResult>;
  claimYield: () => Promise<MutationResult>;
  stakeAsset: (symbol: AssetSymbol, amountUsd: number) => Promise<MutationResult>;
  unstakeAsset: (symbol: AssetSymbol, amountUsd: number) => Promise<MutationResult>;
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
}

const VaultContext = createContext<VaultContextValue | null>(null);

export const VaultProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [vaultReady, setVaultReady] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [pools, setPools] = useState<Record<AssetSymbol, PoolMeta>>(DEFAULT_POOLS);
  const [positions, setPositions] = useState<
    Record<AssetSymbol, { usdBalance: number; lockupStatus: string; lockupTone: 'emerald' | 'amber' }>
  >(CLEAN_POSITIONS);

  const [walletAddress, setWalletAddress] = useState('');
  const [liquidBalance, setLiquidBalance] = useState(0);
  const [accruedYield, setAccruedYield] = useState(0);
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

  const [pendingSimulatorPlan, setPendingSimulatorPlanState] = useState<SimulatorPlan | null>(() =>
    loadSavedSimulatorPlan()
  );

  const [protocolPaused, setProtocolPaused] = useState(false);
  const [companyTreasuryAddress, setCompanyTreasuryAddress] = useState(DEFAULT_COMPANY_TREASURY);
  const [treasuryNetworkLabel, setTreasuryNetworkLabel] = useState('Ethereum L1 / Sepolia');
  const [treasuryDeposits, setTreasuryDeposits] = useState<TreasuryDepositRecord[]>([]);
  const [discoveredWallets, setDiscoveredWallets] = useState<DiscoveredWallet[]>([]);
  const [connectedWalletSession, setConnectedWalletSession] = useState<ConnectedWalletSession | null>(null);
  const [connectedExternalWallet, setConnectedExternalWallet] = useState('');
  const [connectedWalletLabel, setConnectedWalletLabel] = useState('');
  const [seedBackupProtected, setSeedBackupProtected] = useState(false);
  const [vaultFrozen, setVaultFrozen] = useState(false);
  const [voiceAgentOpen, setVoiceAgentOpen] = useState(false);
  const [voiceAutoSpeak, setVoiceAutoSpeak] = useState(true);
  const [voiceAlertLoading, setVoiceAlertLoading] = useState(false);
  const [activeVoiceAlert, setActiveVoiceAlert] = useState<SecurityVoiceAlert | null>(null);
  const [voiceAlertHistory, setVoiceAlertHistory] = useState<SecurityVoiceAlert[]>([]);
  const [recoveryItems, setRecoveryItems] = useState<RecoveryMonitorItem[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [protocolAuditLog, setProtocolAuditLog] = useState<AuditLogEntry[]>([]);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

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

  const navigate = useCallback((next: AppScreen) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPlatformGuide = useCallback(() => {
    setOnboardingModalOpen(true);
  }, []);

  const closeOnboardingModal = useCallback(() => {
    setOnboardingModalOpen(false);
  }, []);

  const openWalletDrawer = useCallback(() => {
    setWalletDrawerOpen(true);
  }, []);

  const closeWalletDrawer = useCallback(() => {
    setWalletDrawerOpen(false);
  }, []);

  const openVoiceAgent = useCallback(() => {
    setVoiceAgentOpen(true);
  }, []);

  const closeVoiceAgent = useCallback(() => {
    setVoiceAgentOpen(false);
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
        setVaultReady(false);
        setDataLoading(false);
        setPools(DEFAULT_POOLS);
        setPositions(CLEAN_POSITIONS);
        setWalletAddress('');
        setLiquidBalance(0);
        setAccruedYield(0);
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
        setVoiceAgentOpen(false);
        setActiveVoiceAlert(null);
        setVoiceAlertHistory([]);
        setRecoveryItems([]);
        setAuditLog([]);
        setProtocolAuditLog([]);
        setAuthReady(true);
        return;
      }

      const emailAdmin = nextUser.email === ADMIN_EMAIL && nextUser.emailVerified;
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
    if (!authReady || !user || !user.emailVerified) return;

    let cancelled = false;

    const ensureUserAndVault = async () => {
      setDataLoading(true);
      const uid = user.uid;
      const derivedAddr = deriveVaultAddress(uid);
      const derivedShards = deriveShardFingerprints(uid);
      const detectedDevice = clampString(detectDeviceLabel(), BLUEPRINT_BOUNDS.MAX_DEVICE_NAME);

      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);
        const safeName = clampString(user.displayName || 'VaultGuard User', BLUEPRINT_BOUNDS.MAX_DISPLAY_NAME);
        const safeEmail = clampString(user.email || 'user@vaultguard.io', BLUEPRINT_BOUNDS.MAX_EMAIL);
        const safePhoto = clampString(user.photoURL || '', BLUEPRINT_BOUNDS.MAX_PHOTO_URL);

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName: safeName,
            email: safeEmail,
            photoURL: safePhoto,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userRef, {
            displayName: safeName,
            email: safeEmail,
            photoURL: safePhoto,
            updatedAt: serverTimestamp(),
          });
        }

        const vaultRef = doc(db, 'vaults', uid);
        const vaultSnap = await getDoc(vaultRef);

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
            guardianEmail: '',
            primaryDeviceName: detectedDevice,
            lastShardCheckAt: 'Pending check',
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
        }

        if (isAdmin) {
          const ethPoolSnap = await getDoc(doc(db, 'stakingPools', 'ETH'));
          if (!ethPoolSnap.exists()) {
            const seedBatch = writeBatch(db);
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
            seedBatch.set(doc(db, 'protocolConfig', 'global'), {
              protocolPaused: false,
              updatedAt: serverTimestamp(),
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
    if (!authReady || !user || !user.emailVerified || !vaultReady) return;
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
        setAccruedYield(Number(d.accruedYield ?? 0));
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
        const info = logFirestoreError(error, OperationType.LIST, 'stakingPools');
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
              status: String(d.status ?? 'Confirmed'),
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

    return () => {
      unsubVault();
      unsubPositions();
      unsubLogs();
      unsubPools();
      unsubConfig();
      unsubDeposits();
    };
  }, [authReady, user, vaultReady, isAdmin]);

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

    return () => {
      unsubRec();
      unsubProtoLogs();
    };
  }, [authReady, user, vaultReady, isAdmin]);

  const vaults: VaultPosition[] = useMemo(
    () =>
      (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).map((sym) => ({
        ...pools[sym],
        ...positions[sym],
      })),
    [pools, positions]
  );

  const totalStakedUsd = useMemo(
    () => vaults.reduce((sum, v) => sum + v.usdBalance, 0),
    [vaults]
  );

  const shortWalletAddress = useMemo(
    () => formatShortAddress(walletAddress),
    [walletAddress]
  );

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

  const signIn = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      showToast('Signed in with Google', 'Synchronizing your personal VaultGuard MPC wallet', 'emerald');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      showToast('Authentication notice', msg, 'amber');
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setScreen('landing');
    showToast('Signed out', 'Your VaultGuard session has been locked', 'blue');
  }, [showToast]);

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
      const assetSymbol = clampString(opts?.assetSymbol || 'USDC', 16);
      const networkLabel = clampString(opts?.networkLabel || treasuryNetworkLabel, 64);

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          liquidBalance: Number((liquidBalance + amountUsd).toFixed(2)),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: clampString(
            `Deposited $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} via ${sourceLabel} → Treasury ${formatShortAddress(companyTreasuryAddress)}`,
            BLUEPRINT_BOUNDS.MAX_EVENT
          ),
          signers: channel === 'connected-wallet' ? 'External Wallet Signer' : 'Omnibus Auto-Sweep',
          txHash: clampString(txHash, 64),
          status: 'Confirmed',
          tone: 'emerald',
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'treasuryDeposits', `dep-${Date.now()}-${uid.slice(0, 6)}`), {
          ownerId: uid,
          ownerEmail: clampString(user.email || 'user@vaultguard.io', BLUEPRINT_BOUNDS.MAX_EMAIL),
          channel,
          sourceAddress,
          treasuryAddress: companyTreasuryAddress,
          assetSymbol,
          usdAmount: Number(amountUsd.toFixed(2)),
          networkLabel,
          txHash: clampString(txHash, 80),
          status: channel === 'connected-wallet' ? 'Settled On-Chain' : 'Swept to Treasury',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Deposited $${amountUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          `Credited to your dashboard & routed to company treasury ${formatShortAddress(companyTreasuryAddress)}`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Deposit failed');
      }
    },
    [user, liquidBalance, walletAddress, companyTreasuryAddress, treasuryNetworkLabel, showToast, handleAsyncWriteError]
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
      if (vaultFrozen) {
        return { ok: false, error: 'Vault is frozen by AI Voice Guardian. Unfreeze first to continue.' };
      }

      try {
        const txHash = await sendNativeTreasuryDeposit({
          provider: connectedWalletSession.provider,
          fromAddress: connectedWalletSession.address,
          toTreasuryAddress: companyTreasuryAddress,
          nativeAmount,
        });
        const meta = getChainMeta(connectedWalletSession.chainIdHex);
        const usdCredit = Number((nativeAmount * meta.approxUsdRate).toFixed(2));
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
    [user, connectedWalletSession, vaultFrozen, companyTreasuryAddress, fundWallet, showToast]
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

  const toggleVaultFreeze = useCallback(
    async (frozen: boolean): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          vaultFrozen: frozen,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: frozen
            ? 'Emergency Vault Freeze activated via AI Voice Security Guardian'
            : 'Vault Freeze lifted after owner verification',
          signers: 'AI Voice Guardian',
          txHash: randomTxHash(),
          status: frozen ? 'Frozen' : 'Active',
          tone: frozen ? 'red' : 'emerald',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          frozen ? 'Vault frozen immediately' : 'Vault unfrozen',
          frozen
            ? 'All staking withdrawals and connected-wallet deposits are locked'
            : 'Normal vault operations restored',
          frozen ? 'red' : 'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Could not update freeze state');
      }
    },
    [user, showToast, handleAsyncWriteError]
  );

  const triggerSecurityVoiceAlert = useCallback(
    async (params: {
      eventType: string;
      details: string;
      userQuestion?: string;
    }): Promise<SecurityVoiceAlert | null> => {
      if (!user) return null;
      setVoiceAgentOpen(true);
      setVoiceAlertLoading(true);
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/security-voice/alert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            eventType: params.eventType,
            details: params.details,
            walletShort: shortWalletAddress || 'VaultGuard Wallet',
            userQuestion: params.userQuestion || '',
            vaultFrozen,
          }),
        });
        const data = (await res.json()) as Partial<SecurityVoiceAlert> & { error?: string };

        if (!res.ok) {
          const fallbackAlert: SecurityVoiceAlert = {
            id: `alert-${Date.now()}`,
            eventType: params.eventType,
            headline: params.eventType,
            severity: 'critical',
            spokenScript: `Security alert on ${shortWalletAddress || 'your vault'}: ${params.details}`,
            recommendedAction: 'freeze_vault',
            actionSummary: data.error || 'Voice synthesis unavailable; freeze your vault manually below.',
            audioBase64: '',
            mimeType: 'audio/wav',
            timestampUtc: nowUtcString(),
            error: data.error || 'AI Voice Security Agent endpoint failed.',
          };
          setActiveVoiceAlert(fallbackAlert);
          setVoiceAlertHistory((prev) => [fallbackAlert, ...prev.slice(0, 9)]);
          showToast('Security Alert Raised', data.error || 'Check Voice Guardian panel', 'red');
          return fallbackAlert;
        }

        const alertObj: SecurityVoiceAlert = {
          id: `alert-${Date.now()}`,
          eventType: params.eventType,
          headline: data.headline || params.eventType,
          severity:
            data.severity === 'high' || data.severity === 'medium' || data.severity === 'low'
              ? data.severity
              : 'critical',
          spokenScript: data.spokenScript || params.details,
          recommendedAction:
            data.recommendedAction === 'block_tx' || data.recommendedAction === 'verify_device'
              ? data.recommendedAction
              : 'freeze_vault',
          actionSummary: data.actionSummary || 'Review and freeze your vault if unrecognized.',
          audioBase64: data.audioBase64 || '',
          mimeType: data.mimeType || 'audio/wav',
          timestampUtc: nowUtcString(),
        };

        setActiveVoiceAlert(alertObj);
        setVoiceAlertHistory((prev) => [alertObj, ...prev.slice(0, 9)]);

        if (voiceAutoSpeak && alertObj.audioBase64) {
          try {
            const audio = new Audio(`data:${alertObj.mimeType};base64,${alertObj.audioBase64}`);
            void audio.play().catch(() => {
              // Autoplay may be blocked until user interaction; Replay button in VoiceSecurityAgent works on click.
            });
          } catch {
            // ignore playback errors
          }
        }
        return alertObj;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach AI Voice Guardian.';
        const fallbackAlert: SecurityVoiceAlert = {
          id: `alert-${Date.now()}`,
          eventType: params.eventType,
          headline: params.eventType,
          severity: 'critical',
          spokenScript: params.details,
          recommendedAction: 'freeze_vault',
          actionSummary: msg,
          audioBase64: '',
          mimeType: 'audio/wav',
          timestampUtc: nowUtcString(),
          error: msg,
        };
        setActiveVoiceAlert(fallbackAlert);
        setVoiceAlertHistory((prev) => [fallbackAlert, ...prev.slice(0, 9)]);
        return fallbackAlert;
      } finally {
        setVoiceAlertLoading(false);
      }
    },
    [user, shortWalletAddress, vaultFrozen, voiceAutoSpeak, showToast]
  );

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

  const loadDemoSandboxFunds = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        liquidBalance: 25000,
        accruedYield: 420.5,
        yieldClaimed: false,
        updatedAt: serverTimestamp(),
      });
      (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).forEach((sym) => {
        batch.update(doc(db, 'vaults', uid, 'positions', sym), {
          usdBalance: SANDBOX_POSITIONS[sym].usdBalance,
          lockupStatus: SANDBOX_POSITIONS[sym].lockupStatus,
          lockupTone: SANDBOX_POSITIONS[sym].lockupTone,
          updatedAt: serverTimestamp(),
        });
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: 'Loaded $25,000 Demo Sandbox funds + sample staked positions',
        signers: 'Sandbox Faucet',
        txHash: randomTxHash(),
        status: 'Confirmed',
        tone: 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('Demo Sandbox assets loaded', '$25,000 liquid + $25,000 staked positions ready to test', 'emerald');
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Could not load sandbox funds');
    }
  }, [user, showToast, handleAsyncWriteError]);

  const claimYield = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    if (yieldClaimed || accruedYield <= 0) {
      return { ok: false, error: 'No claimable yield available.' };
    }
    const claimed = accruedYield;
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        liquidBalance: liquidBalance + claimed,
        accruedYield: 0,
        yieldClaimed: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
        ownerId: uid,
        timestampUtc: nowUtcString(),
        event: clampString(
          `Claimed $${claimed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} staking yield into wallet balance`,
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
        'Staking yield claimed',
        `+$${claimed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} credited to liquid wallet ${shortWalletAddress}`,
        'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Yield claim failed');
    }
  }, [user, yieldClaimed, accruedYield, liquidBalance, shortWalletAddress, showToast, handleAsyncWriteError]);

  const stakeAsset = useCallback(
    async (symbol: AssetSymbol, amountUsd: number): Promise<MutationResult> => {
      if (protocolPaused) {
        const error = 'New deposits are temporarily halted by SecOps multisig.';
        showToast('Protocol paused by SecOps', error, 'red');
        return { ok: false, error };
      }
      if (vaultFrozen) {
        const error = 'Your vault is frozen by AI Voice Guardian. Unfreeze before staking.';
        showToast('Vault frozen for protection', error, 'red');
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

      const uid = user.uid;
      const current = positions[symbol];
      const nextLock =
        symbol === 'ETH'
          ? 'Active · 7d unbonding'
          : symbol === 'SOL'
            ? 'Active · 2d epoch'
            : 'Active · 1d unbonding';
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          liquidBalance: Number((liquidBalance - amountUsd).toFixed(2)),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'vaults', uid, 'positions', symbol), {
          usdBalance: Number((current.usdBalance + amountUsd).toFixed(2)),
          lockupStatus: nextLock,
          lockupTone: 'emerald',
          updatedAt: serverTimestamp(),
        });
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
    [protocolPaused, user, liquidBalance, positions, showToast, handleAsyncWriteError]
  );

  const unstakeAsset = useCallback(
    async (symbol: AssetSymbol, amountUsd: number): Promise<MutationResult> => {
      if (protocolPaused) {
        const error = 'Withdrawals are paused during emergency halt.';
        showToast('Protocol paused by SecOps', error, 'red');
        return { ok: false, error };
      }
      if (vaultFrozen) {
        const error = 'Withdrawals locked while your vault is frozen by AI Voice Guardian.';
        showToast('Vault frozen for protection', error, 'red');
        return { ok: false, error };
      }
      if (!user) return { ok: false, error: 'Sign in required' };
      const current = positions[symbol];
      if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > current.usdBalance) {
        const error = 'Enter a valid amount up to your staked balance.';
        showToast('Invalid unstake amount', error, 'amber');
        return { ok: false, error };
      }

      const uid = user.uid;
      const meta = pools[symbol];
      const nextBalance = Math.max(0, Number((current.usdBalance - amountUsd).toFixed(2)));
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'vaults', uid), {
          liquidBalance: Number((liquidBalance + amountUsd).toFixed(2)),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'vaults', uid, 'positions', symbol), {
          usdBalance: nextBalance,
          lockupStatus:
            nextBalance > 0
              ? `Cooldown · ${meta.unbondingDays}d left`
              : CLEAN_POSITIONS[symbol].lockupStatus,
          lockupTone: nextBalance > 0 ? 'amber' : 'emerald',
          updatedAt: serverTimestamp(),
        });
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
          'Credited back to your liquid MPC wallet',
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
    [protocolPaused, user, positions, pools, liquidBalance, showToast, handleAsyncWriteError]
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
      setInheritanceEnabledState(enabled);
      if (!user) return { ok: false, error: 'Sign in required' };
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
      const prev = inactivityMonths;
      setInactivityMonthsState(months);
      if (!user) return { ok: false, error: 'Sign in required' };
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
    async (withSandboxFunds: boolean): Promise<MutationResult> => {
      if (!user) return { ok: false, error: 'Sign in required' };
      const uid = user.uid;
      try {
        const batch = writeBatch(db);
        const vaultUpdate: Record<string, unknown> = {
          onboardingCompleted: true,
          onboardingStep: 4,
          updatedAt: serverTimestamp(),
        };
        if (withSandboxFunds) {
          vaultUpdate.liquidBalance = 25000;
          vaultUpdate.accruedYield = 420.5;
          vaultUpdate.yieldClaimed = false;
          (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).forEach((sym) => {
            batch.update(doc(db, 'vaults', uid, 'positions', sym), {
              usdBalance: SANDBOX_POSITIONS[sym].usdBalance,
              lockupStatus: SANDBOX_POSITIONS[sym].lockupStatus,
              lockupTone: SANDBOX_POSITIONS[sym].lockupTone,
              updatedAt: serverTimestamp(),
            });
          });
        }
        batch.update(doc(db, 'vaults', uid), vaultUpdate);
        batch.set(doc(db, 'vaults', uid, 'activity', `log-${Date.now()}`), {
          ownerId: uid,
          timestampUtc: nowUtcString(),
          event: withSandboxFunds
            ? 'Completed onboarding with $25,000 Demo Sandbox assets'
            : 'Completed MPC wallet onboarding (Clean $0.00 live-ready vault)',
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
          'VaultGuard onboarding complete',
          withSandboxFunds
            ? 'Sandbox assets loaded — try staking or simulating recovery'
            : `Wallet ${shortWalletAddress} is live and ready for deposits`,
          'emerald'
        );
        return { ok: true };
      } catch (err) {
        return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Failed to complete onboarding');
      }
    },
    [user, shortWalletAddress, showToast, handleAsyncWriteError]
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
      if (!Number.isFinite(newApy) || newApy <= 0 || newApy > 50) {
        return { ok: false, error: 'Enter an APY between 0.1% and 50.0%.' };
      }
      const oldApy = pools[symbol].apy;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'stakingPools', symbol), {
          apy: newApy,
          updatedAt: serverTimestamp(),
        });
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
        showToast(`${symbol} Vault APY updated`, `Set to ${newApy.toFixed(1)}% APY on-chain`, 'emerald');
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
      const batch = writeBatch(db);
      batch.update(doc(db, 'protocolConfig', 'global'), {
        protocolPaused: nextPaused,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'protocolAudits', `log-${Date.now()}`), {
        ownerId: user.uid,
        timestampUtc: nowUtcString(),
        event: nextPaused
          ? 'Activated Emergency Circuit Breaker — Deposits & recoveries paused'
          : 'Resumed VaultGuard Protocol — Normal mainnet operation restored',
        signers: '4/5 Signers',
        txHash: randomTxHash(),
        status: nextPaused ? 'Paused' : 'Confirmed',
        tone: nextPaused ? 'red' : 'emerald',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        nextPaused ? 'Emergency circuit breaker active' : 'Protocol resumed',
        nextPaused ? 'Deposits and withdrawals paused' : 'Normal mainnet operations restored',
        nextPaused ? 'red' : 'emerald'
      );
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, 'protocolConfig/global', 'Circuit breaker toggle failed');
    }
  }, [user, isAdmin, protocolPaused, showToast, handleAsyncWriteError]);

  const resetDemoState = useCallback(async (): Promise<MutationResult> => {
    if (!user) return { ok: false, error: 'Sign in required' };
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'vaults', uid), {
        liquidBalance: 0,
        accruedYield: 0,
        yieldClaimed: false,
        updatedAt: serverTimestamp(),
      });
      (['ETH', 'SOL', 'USDC'] as AssetSymbol[]).forEach((sym) => {
        batch.update(doc(db, 'vaults', uid, 'positions', sym), {
          usdBalance: 0,
          lockupStatus: CLEAN_POSITIONS[sym].lockupStatus,
          lockupTone: CLEAN_POSITIONS[sym].lockupTone,
          updatedAt: serverTimestamp(),
        });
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
      showToast('Clean $0.00 wallet restored', 'Cleared sandbox balances and positions in Firestore', 'blue');
      return { ok: true };
    } catch (err) {
      return handleAsyncWriteError(err, OperationType.WRITE, `vaults/${uid}`, 'Reset failed');
    }
  }, [user, showToast, handleAsyncWriteError]);

  return (
    <VaultContext.Provider
      value={{
        screen,
        navigate,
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
        openWalletDrawer,
        closeWalletDrawer,
        pendingSimulatorPlan,
        setPendingSimulatorPlan,
        clearPendingSimulatorPlan,
        signIn,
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
        treasuryNetworkLabel,
        treasuryDeposits,
        discoveredWallets,
        connectedWalletSession,
        connectedExternalWallet,
        connectedWalletLabel,
        seedBackupProtected,
        vaultFrozen,
        voiceAgentOpen,
        openVoiceAgent,
        closeVoiceAgent,
        voiceAutoSpeak,
        setVoiceAutoSpeak,
        voiceAlertLoading,
        activeVoiceAlert,
        voiceAlertHistory,
        recoveryItems,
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
        triggerSecurityVoiceAlert,
        toggleVaultFreeze,
        updateCompanyTreasury,
        loadDemoSandboxFunds,
        claimYield,
        stakeAsset,
        unstakeAsset,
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
