/**
 * Structural Security Rule Verification Spec for FarmFundNow
 * Maps all 12 "Dirty Dozen" adversarial payloads from security_spec.md
 * to expected PERMISSION_DENIED outcomes under DRAFT_firestore.rules / firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: {
    uid: string;
    email: string;
    email_verified: boolean;
  };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  guard: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Application Create',
    operation: 'create',
    path: '/applications/app-spoof-1',
    auth: { uid: 'attacker_uid_111', email: 'attacker@example.com', email_verified: true },
    payload: { applicantUid: 'victim_uid_999', status: 'draft' },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().applicantUid == request.auth.uid',
  },
  {
    id: 2,
    name: 'Email Spoofing on Admin Action',
    operation: 'update',
    path: '/applications/app-target-1',
    auth: { uid: 'spoof_admin', email: 'admin@farmfundnow.com', email_verified: false },
    payload: { status: 'approved', reviewerNotes: 'Approved by spoof' },
    expected: 'PERMISSION_DENIED',
    guard: 'isVerified() && request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Self-Assigned Admin Role',
    operation: 'create',
    path: '/admins/attacker_uid_111',
    auth: { uid: 'attacker_uid_111', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_uid_111' },
    expected: 'PERMISSION_DENIED',
    guard: 'match /admins/{userId} { allow list, create, update, delete: if false; }',
  },
  {
    id: 4,
    name: 'Self-Approved Grant Application',
    operation: 'create',
    path: '/applications/app-self-approve',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { applicantUid: 'farmer_uid_1', status: 'approved' },
    expected: 'PERMISSION_DENIED',
    guard: "incoming().status == 'draft' || incoming().status == 'submitted'",
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/applications/app-shadow-1',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { applicantUid: 'farmer_uid_1', isVerified: true },
    expected: 'PERMISSION_DENIED',
    guard: 'data.keys().hasOnly([...]) inside isValidGrantApplication',
  },
  {
    id: 6,
    name: 'Forged Reviewer Notes by Applicant',
    operation: 'update',
    path: '/applications/app-own-draft',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { reviewerNotes: 'Fast-tracked approved' },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().reviewerNotes == existing().reviewerNotes',
  },
  {
    id: 7,
    name: 'Resource Poisoning via Invalid Oversized ID',
    operation: 'create',
    path: `/applications/${'bad$id_'.repeat(40)}`,
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { applicantUid: 'farmer_uid_1' },
    expected: 'PERMISSION_DENIED',
    guard: "isValidId(applicationId) -> size <= 128 && matches('^[a-zA-Z0-9_\\\\-]+$')",
  },
  {
    id: 8,
    name: 'Value Poisoning on Narrative Field',
    operation: 'create',
    path: '/applications/app-poison-text',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { projectSummary: 'x'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
    guard: 'data.projectSummary.size() <= 2000',
  },
  {
    id: 9,
    name: 'Terminal State Tampering (approved -> draft)',
    operation: 'update',
    path: '/applications/app-already-approved',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { status: 'draft' },
    expected: 'PERMISSION_DENIED',
    guard: "existing().status == 'draft' || existing().status == 'needs_info'",
  },
  {
    id: 10,
    name: 'Cross-User PII Profile Read',
    operation: 'get',
    path: '/users/victim_uid_999',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
    guard: 'request.auth.uid == userId || isAdmin()',
  },
  {
    id: 11,
    name: 'Timestamp Forgery on Create',
    operation: 'create',
    path: '/applications/app-old-time',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().createdAt == request.time',
  },
  {
    id: 12,
    name: 'Unattested Application Submission',
    operation: 'create',
    path: '/applications/app-unattested',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { status: 'submitted', attestationAccepted: false },
    expected: 'PERMISSION_DENIED',
    guard: 'incoming().attestationAccepted == true',
  },
  {
    id: 13,
    name: 'Unauthorized Grant Catalog Mutation',
    operation: 'create',
    path: '/grants/rogue-grant-1',
    auth: { uid: 'farmer_uid_1', email: 'farmer@example.com', email_verified: true },
    payload: { id: 'rogue-grant-1', title: 'Unauthorized Grant' },
    expected: 'PERMISSION_DENIED',
    guard: 'isVerified() && isAdmin() on /grants/{grantId}',
  },
  {
    id: 14,
    name: 'Admin Self-Delete & Unsafe Grant Image URL',
    operation: 'delete',
    path: '/users/admin_uid_001',
    auth: { uid: 'admin_uid_001', email: 'admin@farmfundnow.com', email_verified: true },
    payload: { imageUrl: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
    guard: "userId != request.auth.uid && imageUrl.matches('^(/|https://).*')",
  },
];
