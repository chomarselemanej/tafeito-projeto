/**
 * Phase 0 Security Specification Assertion Suite for TáFeito.
 * Verifies Dirty Dozen payloads against blueprint invariants and rule guards.
 */

export interface DirtyDozenCase {
  id: string;
  targetPath: string;
  operation: 'create' | 'update' | 'get' | 'list';
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcingGate: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01-self-verify-kyc-create',
    targetPath: '/users/userA',
    operation: 'create',
    payload: { uid: 'userA', displayName: 'Fake Pro', role: 'profissional', kycStatus: 'Verificado', availability: 'NOW' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: "incoming().kycStatus == 'Pendente'",
  },
  {
    id: 'DD-02-self-verify-kyc-update',
    targetPath: '/users/userA',
    operation: 'update',
    payload: { kycStatus: 'Verificado' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: "affectedKeys().hasOnly(['displayName', 'role', 'availability', 'proBio', 'province', 'updatedAt'])",
  },
  {
    id: 'DD-03-shadow-field-user-private',
    targetPath: '/users/userA/private/account',
    operation: 'create',
    payload: { uid: 'userA', walletBalanceMzn: 999999, coinsBalance: 999999, isAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: "data.keys().hasOnly(['uid', 'email', 'phone', 'walletBalanceMzn', 'coinsBalance', 'idDocumentUrl', 'updatedAt'])",
  },
  {
    id: 'DD-04-cross-tenant-pii-read',
    targetPath: '/users/userA/private/account',
    operation: 'get',
    payload: { callerUid: 'userB' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'isOwner(userId) || isAdmin()',
  },
  {
    id: 'DD-05-locked-lead-contact-read',
    targetPath: '/leads/lead1/private/contact',
    operation: 'get',
    payload: { callerUid: 'proWithoutUnlock' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'exists(/databases/$(database)/documents/leads/$(leadId)/unlocks/$(request.auth.uid))',
  },
  {
    id: 'DD-06-non-atomic-unlock',
    targetPath: '/leads/lead1/unlocks/proA',
    operation: 'create',
    payload: { leadId: 'lead1', proUid: 'proA', proName: 'Pro A', costCoins: 8 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'getAfter(/databases/$(database)/documents/leads/$(leadId)).data.unlocksCount == get(...).data.unlocksCount + 1',
  },
  {
    id: 'DD-07-mutate-completed-lead',
    targetPath: '/leads/leadCompleted',
    operation: 'update',
    payload: { status: 'open' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: "existing().status != 'completed' || isAdmin()",
  },
  {
    id: 'DD-08-spoofed-timestamp',
    targetPath: '/leads/leadNew',
    operation: 'create',
    payload: { leadId: 'leadNew', createdAt: '1999-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 'DD-09-id-poisoning',
    targetPath: '/leads/bad$id..script',
    operation: 'create',
    payload: { leadId: 'bad$id..script' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: "isValidId(leadId)",
  },
  {
    id: 'DD-10-forged-ledger-owner',
    targetPath: '/transactions/tx99',
    operation: 'create',
    payload: { txId: 'tx99', ownerUid: 'victimUid', kind: 'coin', type: 'BONUS', label: 'Hack', detail: 'x' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().ownerUid == request.auth.uid',
  },
  {
    id: 'DD-11-reassign-vacancy-owner',
    targetPath: '/vacancies/vac1',
    operation: 'update',
    payload: { ownerUid: 'attackerUid' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().ownerUid == existing().ownerUid',
  },
  {
    id: 'DD-12-candidate-self-hire',
    targetPath: '/vacancies/vac1/applications/app1',
    operation: 'update',
    payload: { status: 'Contratado' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'existing().vacancyOwnerUid == request.auth.uid || isAdmin()',
  },
  {
    id: 'DD-13-self-credit-coins-update',
    targetPath: '/users/userA/private/account',
    operation: 'update',
    payload: { coinsBalance: 999999 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().coinsBalance <= existing().coinsBalance',
  },
  {
    id: 'DD-14-create-private-inflated-balance',
    targetPath: '/users/userA/private/account',
    operation: 'create',
    payload: { uid: 'userA', walletBalanceMzn: 0, coinsBalance: 5000 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().coinsBalance == 60',
  },
  {
    id: 'DD-15-unlock-without-paying',
    targetPath: '/leads/lead1/unlocks/userA',
    operation: 'create',
    payload: { leadId: 'lead1', proUid: 'userA', proName: 'Pro', costCoins: 8 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'getAfter(private/account).coinsBalance == get(private/account).coinsBalance - costCoins',
  },
];
