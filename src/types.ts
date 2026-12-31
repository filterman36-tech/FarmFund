import type { Timestamp } from 'firebase/firestore';

export type EntityType =
  | 'Sole Proprietorship'
  | 'Family LLC / Partnership'
  | 'S-Corp / C-Corp'
  | 'Cooperative'
  | 'Nonprofit Farm / Trust'
  | 'Tribal Enterprise';

export type FarmOperationType =
  | 'Row Crops & Grain'
  | 'Specialty Produce / Orchards'
  | 'Livestock & Pasture'
  | 'Dairy'
  | 'Greenhouse / Hydroponics'
  | 'Mixed / Diversified';

export type GrantCategory =
  | 'Irrigation & Water'
  | 'Soil Health'
  | 'Greenhouse & Tech'
  | 'Livestock & Pasture'
  | 'Beginning Farmers'
  | 'Renewable Energy';

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'needs_info'
  | 'approved'
  | 'declined'
  | 'withdrawn';

export type FeeStatus = 'unpaid' | 'paid';

export const ENTITY_TYPES: EntityType[] = [
  'Sole Proprietorship',
  'Family LLC / Partnership',
  'S-Corp / C-Corp',
  'Cooperative',
  'Nonprofit Farm / Trust',
  'Tribal Enterprise',
];

export const FARM_OPERATION_TYPES: FarmOperationType[] = [
  'Row Crops & Grain',
  'Specialty Produce / Orchards',
  'Livestock & Pasture',
  'Dairy',
  'Greenhouse / Hydroponics',
  'Mixed / Diversified',
];

export const GRANT_CATEGORIES: GrantCategory[] = [
  'Irrigation & Water',
  'Soil Health',
  'Greenhouse & Tech',
  'Livestock & Pasture',
  'Beginning Farmers',
  'Renewable Energy',
];

export type SponsorType = 'Federal' | 'State' | 'Private Foundation' | 'Cooperative Fund';

export const GRANT_SPONSOR_TYPES: SponsorType[] = [
  'Federal',
  'State',
  'Private Foundation',
  'Cooperative Fund',
];

export type GrantMotif =
  | 'irrigation'
  | 'soil'
  | 'greenhouse'
  | 'pasture'
  | 'seed'
  | 'solar'
  | 'coldchain'
  | 'watershed';

export const GRANT_MOTIFS: GrantMotif[] = [
  'irrigation',
  'soil',
  'greenhouse',
  'pasture',
  'seed',
  'solar',
  'coldchain',
  'watershed',
];

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  farmName: string;
  entityType: EntityType;
  state: string;
  county: string;
  phone: string;
  totalAcres: number;
  primaryOperation: FarmOperationType;
  yearsOperating: number;
  beginningFarmer: boolean;
  organicCertified: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SavedGrantRecord {
  ownerUid: string;
  grantId: string;
  grantTitle: string;
  deadline: string;
  createdAt: Timestamp;
}

export interface GrantApplication {
  id: string;
  applicantUid: string;
  applicantEmail: string;
  referenceCode: string;
  grantId: string;
  grantTitle: string;
  grantCategory: string;
  status: ApplicationStatus;
  farmName: string;
  entityType: EntityType;
  state: string;
  county: string;
  contactPhone: string;
  primaryCommodity: string;
  yearsOperating: number;
  acresAffected: number;
  projectTitle: string;
  requestedAmount: number;
  matchingAmount: number;
  completionMonths: number;
  projectSummary: string;
  expectedImpact: string;
  budgetBreakdown: string;
  attestationAccepted: boolean;
  reviewerNotes: string;
  submittedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  /** Rate snapshot at the moment the fee was quoted, e.g. 0.025. */
  authorizationFeeRate: number;
  /** Recorded authorization fee in integer cents. Stored separately from the grant amount for audit. */
  authorizationFeeCents: number;
  /** amountCents + feeCents, in integer cents. */
  totalChargeCents: number;
  feeStatus: FeeStatus;
  feePaidAt: Timestamp | null;
  /** True once grant funds have actually been released. */
  fundsReleased: boolean;
}

export interface GrantProgram {
  id: string;
  code: string;
  title: string;
  sponsor: string;
  sponsorType: 'Federal' | 'State' | 'Private Foundation' | 'Cooperative Fund';
  category: GrantCategory;
  fundingMin: number;
  fundingMax: number;
  costSharePercent: number;
  deadline: string;
  deadlineLabel: string;
  closingSoon: boolean;
  minAcres: number;
  maxYearsExperience: number | null;
  eligibleOperations: FarmOperationType[];
  summary: string;
  description: string;
  eligibilityHighlights: string[];
  requiredDocuments: string[];
  imageUrl?: string;
  imageAlt?: string;
  motif: 'irrigation' | 'soil' | 'greenhouse' | 'pasture' | 'seed' | 'solar' | 'coldchain' | 'watershed';
}

export type ActiveView = 'landing' | 'portal' | 'apply' | 'admin' | 'admin-login';
export type PortalTab = 'applications' | 'saved' | 'profile' | 'review';
export type AdminTab = 'overview' | 'users' | 'grants' | 'applications' | 'security';
