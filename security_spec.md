# FarmFundNow Security Specification

## 1. Data Invariants
1. **Identity Ownership**: A `UserProfile` at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` (verified email required for writes) or read by a verified admin.
2. **Saved Grants Isolation**: A `SavedGrant` at `/users/{userId}/savedGrants/{grantId}` can only be read, created, listed, or deleted by `request.auth.uid == userId`, and `ownerUid` must equal `userId` while `grantId` matches the document ID.
3. **Application Ownership & Privacy**: A `GrantApplication` at `/applications/{applicationId}` contains applicant email, phone, and farm details. Both `get` and `list` operations MUST enforce `resource.data.applicantUid == request.auth.uid || isAdmin()`.
4. **Admin Isolation & Anti-Spoofing**: `/admins/{userId}` denies all client writes. The `isAdmin()` check strictly requires `request.auth.token.email_verified == true` and `request.auth.token.email.lower() == 'admin@farmfundnow.com'` — no other account or client-writable record grants admin privileges.
5. **Reviewer Note Protection**: Only `isAdmin()` can modify `reviewerNotes` or transition applications into `under_review`, `needs_info`, `approved`, or `declined`. Applicants can only create/edit `draft`, submit `draft`/`needs_info` with attestation accepted, or `withdrawn` from active review states.
6. **Terminal State Locking**: Once an application reaches `approved`, `declined`, or `withdrawn`, applicants cannot update or delete it.
7. **Temporal & Immutable Integrity**: `applicantUid`, `applicantEmail`, `referenceCode`, `grantId`, `grantTitle`, `grantCategory`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
8. **Admin User Management**: Verified admins (`isAdmin()`) may create, read, update, list, and delete `/users/{userId}` profile records (with strict `isValidUserProfile` validation, immutable `uid`/`createdAt`, and self-delete guard `userId != request.auth.uid`). Non-admins remain strictly scoped to their own profile and cannot list or delete any user document.
9. **Public Grant Catalog & Admin Writes**: `/grants/{grantId}` contains strictly non-PII program metadata readable publicly (`get` with `isValidId`, bounded `list`). Only verified admins (`isAdmin()`) can create, update, or delete grant programs, enforced by `isValidGrantProgram` including bounded lists, safe URL prefixes, valid ISO deadlines, and `fundingMax >= fundingMin`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Application Create**: `applicantUid: "victim_uid_999"` while signed in as `attacker_uid_111`. -> Expected: `PERMISSION_DENIED`.
2. **Email Spoofing on Admin Action**: User sets email claim to `admin@farmfundnow.com` with `email_verified: false` and tries to approve an application. -> Expected: `PERMISSION_DENIED`.
3. **Self-Assigned Admin**: Authenticated user writes `{ uid: "attacker_uid" }` to `/admins/attacker_uid`. -> Expected: `PERMISSION_DENIED`.
4. **Self-Approved Grant**: Applicant creates or updates their own application with `status: "approved"`. -> Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Applicant includes `{ isVerified: true }` on `/applications/app-1` create or update. -> Expected: `PERMISSION_DENIED`.
6. **Forged Reviewer Notes**: Applicant edits `reviewerNotes: "Looks great, fast-track approved"` on their own draft or submitted application. -> Expected: `PERMISSION_DENIED`.
7. **Resource Poisoning via Oversized ID**: Creating `/applications/` with a 500-character document ID containing invalid characters (`$bad$id`). -> Expected: `PERMISSION_DENIED`.
8. **Value Poisoning on Narrative Field**: Submitting `projectSummary` with 5,000 characters (exceeds `maxLength: 2000`). -> Expected: `PERMISSION_DENIED`.
9. **Terminal State Tampering**: Applicant updates an already `approved` or `withdrawn` application back to `draft`. -> Expected: `PERMISSION_DENIED`.
10. **PII Cross-User Read**: Authenticated applicant A calls `get` on `/users/applicantB` or `list` on `/applications` without scoping `where('applicantUid', '==', uid)`. -> Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Applicant submits `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` (`request.time`). -> Expected: `PERMISSION_DENIED`.
12. **Unattested Submission**: Applicant creates/updates an application to `status: "submitted"` while `attestationAccepted: false`. -> Expected: `PERMISSION_DENIED`.
13. **Unauthorized Grant Mutation**: Non-admin applicant attempts to create, update, or delete `/grants/solar-drip-modernization`. -> Expected: `PERMISSION_DENIED`.
14. **Admin Self-Delete / Malicious Grant URL**: Admin tries to delete `/users/{ownUid}` or save `imageUrl: "javascript:alert(1)"` on a grant. -> Expected: `PERMISSION_DENIED`.
