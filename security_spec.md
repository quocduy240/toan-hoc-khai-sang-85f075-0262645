# Security Specification — Toán Học Khai Sáng Operations Portal

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every unmatched path is denied read/write.
2. **Role Escalation Prevention**: Users creating their own `/users/{userId}` document may ONLY assign `role == 'applicant'` or `role == 'parent'` (unless they are the bootstrapped verified admin `duyvothucduong@gmail.com`). Regular users can NEVER mutate `role` or `linkedStudentIds` on update.
3. **PII Isolation**: `/users/{userId}` documents contain `email` and are strictly readable ONLY by `isOwner(userId)` or `isAdmin()` (no blanket `isSignedIn()` reads).
4. **Immutable Audit Trail**: `/audit_logs/{logId}` documents require `actorUid == request.auth.uid`, `createdAt == request.time`, and forbid `update` and `delete` for ALL roles including admins.
5. **Terminal State Locking**: Once an `enrollment` reaches `status == 'enrolled'` or a `knowledge_proposal` reaches `status == 'verified'`, non-admin updates are strictly rejected.
6. **Temporal Integrity**: `createdAt == request.time` on create; `createdAt` immutable and `updatedAt == request.time` on update.
7. **Zero DB Lookups in List Queries**: Every `allow list` rule evaluates `resource.data` against `request.auth.uid` or zero-read `isBootstrappedAdmin()` (no `get()`/`exists()` inside `allow list`).

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-Admin Escalation**: Non-admin creates `/users/attacker` with `role: "admin"` -> DENIED.
2. **Role Mutation on Update**: Parent updates `/users/parent1` changing `role` from `"parent"` to `"teacher"` -> DENIED.
3. **Shadow Field Injection**: User updates `/knowledge_proposals/kb1` with extra ghost key `isApprovedBySystem: true` -> DENIED (`hasOnly` gate).
4. **PII Cross-Read**: Student tries `get('/users/otherParentUid')` -> DENIED.
5. **Audit Log Tampering**: Admin attempts `update('/audit_logs/log1', { summary: 'edited' })` -> DENIED (`allow update, delete: if false`).
6. **Audit Log Identity Spoofing**: User creates `/audit_logs/log2` with `actorUid: "victimUid"` -> DENIED (`actorUid == request.auth.uid`).
7. **Client Timestamp Spoofing**: User creates `/knowledge_proposals/kb2` with backdated `createdAt` != `request.time` -> DENIED.
8. **Terminal State Bypass**: Student updates `/knowledge_proposals/kbVerified` (where `status == 'verified'`) -> DENIED.
9. **ID Poisoning**: User writes `/knowledge_proposals/invalid$id!with..spaces` or >128 chars -> DENIED (`isValidId`).
10. **Array Flood / Denial of Wallet**: User pushes 50 items into `roadmaps.milestones` (>12) or `knowledge_proposals.comments` (>20) -> DENIED.
11. **Unverified Email Spoof**: Token with `email: "duyvothucduong@gmail.com"` and `email_verified: false` attempts admin read -> DENIED (`email_verified == true` required).
12. **Blanket List Scraping**: Non-owner runs unfiltered `list('/roadmaps')` -> DENIED (`resource.data` owner check fails).
