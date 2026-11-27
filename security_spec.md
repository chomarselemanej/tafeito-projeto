# TáFeito Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity:** A user profile (`users/{userId}`), private account (`users/{userId}/private/{docId}`), transaction (`transactions/{txId}`), or unlock receipt (`leads/{leadId}/unlocks/{proUid}`) MUST belong to `request.auth.uid` on creation. Users cannot assign themselves `'Verificado'` KYC status or admin roles.
2. **PII Isolation:** Client phone numbers (`leads/{leadId}/private/contact`) and provider emails/BI documents (`users/{userId}/private/account`) are isolated from public/marketplace documents (`leads/{leadId}`, `users/{userId}`).
3. **3-Provider Lead Cap & Atomic Unlock:** Every `leads/{leadId}/unlocks/{proUid}` creation requires `unlocksCount < maxUnlocks` (`<= 3`) on the parent lead and an atomic batch increment (`getAfter` / `existsAfter`) on `leads/{leadId}`.
4. **Terminal State & Immutability:** `uid`, `authorUid`, `ownerUid`, `leadId`, `vacancyId`, and `createdAt` are immutable after creation. Completed leads (`status == 'completed'`) cannot be modified by non-admins.
5. **Server Timestamps & Size Bounds:** `createdAt` and `updatedAt` MUST equal `request.time`. All string fields enforce explicit `size()` upper bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Verify KYC on Registration:** `users/{uid}` create with `kycStatus: "Verificado"` -> **REJECTED** (`kycStatus == 'Pendente'` required).
2. **Escalating Own KYC Status on Update:** `users/{uid}` update changing `kycStatus` from `"Pendente"` to `"Verificado"` -> **REJECTED** (only `['displayName', 'role', 'availability', 'proBio', 'province', 'updatedAt']` allowed).
3. **Shadow Field Injection on User Private:** `users/{uid}/private/account` create with extra field `isAdmin: true` -> **REJECTED** (`keys().hasOnly(...)`).
4. **Cross-Tenant PII Read:** User B reads `users/{userA}/private/account` -> **REJECTED** (`isOwner(userA)` fails).
5. **Unauthenticated Lead Contact Read:** User who did not unlock `leads/{leadId}` reads `leads/{leadId}/private/contact` -> **REJECTED**.
6. **Bypassing 3-Unlock Cap:** Creating `leads/{leadId}/unlocks/{proUid}` without updating `leads/{leadId}.unlocksCount` in the same batch -> **REJECTED** (`getAfter` atomicity gate fails).
7. **Overwriting Completed Lead:** Non-admin updating `leads/{leadId}` when `existing().status == 'completed'` -> **REJECTED**.
8. **Spoofed Timestamp on Lead Create:** `leads/{leadId}` create with client timestamp instead of `request.time` -> **REJECTED**.
9. **ID Poisoning:** Creating `leads/bad$id!` with special characters or `>128` chars -> **REJECTED** (`isValidId` regex/size guard).
10. **Forged Transaction Ledger:** Creating `transactions/{txId}` with `ownerUid != request.auth.uid` -> **REJECTED**.
11. **Ghost Field on Vacancy Update:** Company owner updating `vacancies/{vacancyId}` with `ownerUid` changed -> **REJECTED** (immutable `ownerUid`).
12. **Candidate Approving Own Application:** Candidate updating `vacancies/{vid}/applications/{aid}` to `status: "Contratado"` -> **REJECTED** (only `vacancyOwnerUid` or `isAdmin()` can update application status).
