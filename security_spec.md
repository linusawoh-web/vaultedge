# VaultGuard Firestore Security Specification

## 1. Data Invariants
1. **User & Vault Isolation**: A user's `/users/{userId}` and `/vaults/{userId}` documents contain private PII (`email`, `guardianEmail`, `beneficiaryWallet`) and financial state. Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or a verified SecOps admin (`isAdmin()`) may read or write them.
2. **Master Gate on Subcollections**: `/vaults/{userId}/positions/{symbol}` and `/vaults/{userId}/auditLogs/{logId}` require the parent `/vaults/{userId}` document to exist and enforce `ownerId == userId == request.auth.uid` on writes.
3. **Immutable Ownership & Creation Timestamps**: `ownerId`, `uid`, and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Immutable Audit Logs**: Entries in `/vaults/{userId}/auditLogs/{logId}` and `/protocolAudits/{auditId}` are append-only (`allow update, delete: if false`).
5. **Admin-Only Protocol Controls**: Only verified admins (`linusawoh@gmail.com` with `email_verified == true` or `/admins/{uid}`) may mutate `/stakingPools/{symbol}`, `/protocolConfig/{configId}`, or read/write `/recoveryMonitor/{requestId}` and `/protocolAudits/{auditId}`.
6. **No Client Role Escalation**: `/admins/{userId}` is read-only to the owner/admins and strictly forbids all client writes (`allow write: if false`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Vault Create**: Creating `/vaults/victimUid` with `ownerId: attackerUid` -> `PERMISSION_DENIED`.
2. **Owner Hijack on Update**: Updating `/vaults/attackerUid` changing `ownerId` to `victimUid` -> `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: Admin email in token with `email_verified: false` reading `/recoveryMonitor/rec-1` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Updating `/vaults/{uid}` with extra field `{ isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejection).
5. **ID Poisoning**: Reading or creating `/vaults/{1500-char-id}` -> `PERMISSION_DENIED` (`isValidId` size & regex guard).
6. **Timestamp Forgery**: Creating `/vaults/{uid}` with backdated client `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
7. **Non-Admin APY Manipulation**: Standard user updating `/stakingPools/ETH` APY to `99.9` -> `PERMISSION_DENIED`.
8. **Non-Admin Circuit Breaker Toggle**: Standard user setting `/protocolConfig/global.protocolPaused` to `true` -> `PERMISSION_DENIED`.
9. **Audit Log Tampering**: Owner or non-admin attempting `update` or `delete` on `/vaults/{uid}/auditLogs/{logId}` -> `PERMISSION_DENIED`.
10. **PII Cross-User Read**: Authenticated User B attempting `get` on `/users/UserA` or `/vaults/UserA` -> `PERMISSION_DENIED`.
11. **Invalid Asset Symbol**: Creating `/vaults/{uid}/positions/DOGE` (`symbol` not in `['ETH', 'SOL', 'USDC']`) -> `PERMISSION_DENIED`.
12. **Self-Admin Escalation**: Authenticated user attempting `setDoc` on `/admins/{uid}` -> `PERMISSION_DENIED`.
