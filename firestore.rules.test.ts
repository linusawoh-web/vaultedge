/**
 * Verification specification for VaultGuard Firestore Security Rules ("Dirty Dozen").
 * Covers identity spoofing, email verification bypass, shadow field injection,
 * ID poisoning, timestamp forgery, RBAC escalation, and immutable audit logs.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedResult: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Vault Create',
    targetPath: '/vaults/victimUid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isOwner(userId) && incoming().ownerId == userId rejects mismatched UID.',
  },
  {
    id: 2,
    name: 'Owner Hijack on Update',
    targetPath: '/vaults/attackerUid',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'incoming().ownerId == existing().ownerId and affectedKeys().hasOnly(...) block ownerId change.',
  },
  {
    id: 3,
    name: 'Unverified Email Bypass',
    targetPath: '/recoveryMonitor/rec-1',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires isVerifiedUser() -> request.auth.token.email_verified == true.',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    targetPath: '/vaults/attackerUid',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isValidUserVault enforces keys().hasOnly(...) rejecting unknown keys.',
  },
  {
    id: 5,
    name: 'ID Poisoning',
    targetPath: '/vaults/' + 'A'.repeat(1500),
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isValidId(userId) enforces size <= 128 and alphanumeric regex.',
  },
  {
    id: 6,
    name: 'Timestamp Forgery',
    targetPath: '/vaults/attackerUid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'incoming().createdAt == request.time rejects backdated client timestamps.',
  },
  {
    id: 7,
    name: 'Non-Admin APY Manipulation',
    targetPath: '/stakingPools/ETH',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isAdmin() required for /stakingPools writes.',
  },
  {
    id: 8,
    name: 'Non-Admin Circuit Breaker Toggle',
    targetPath: '/protocolConfig/global',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isAdmin() required for /protocolConfig writes.',
  },
  {
    id: 9,
    name: 'Audit Log Tampering',
    targetPath: '/vaults/attackerUid/auditLogs/log-1',
    operation: 'delete',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'allow update, delete: if false enforces append-only audit history.',
  },
  {
    id: 10,
    name: 'PII Cross-User Read',
    targetPath: '/users/victimUid',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isOwner(userId) || isAdmin() prevents cross-user PII read.',
  },
  {
    id: 11,
    name: 'Invalid Asset Symbol',
    targetPath: '/vaults/attackerUid/positions/DOGE',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'isValidPoolSymbol(symbol) limits positions strictly to ETH, SOL, USDC.',
  },
  {
    id: 12,
    name: 'Self-Admin Escalation',
    targetPath: '/admins/attackerUid',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    rationale: 'allow write: if false forbids client-side admin creation.',
  },
];
