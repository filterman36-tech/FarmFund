import type { Timestamp } from 'firebase/firestore';
import type {
  ApplicationStatus,
  EntityType,
  FarmOperationType,
  GrantCategory,
  GrantMotif,
  SponsorType,
} from '../types';

// Constants synchronized verbatim with firebase-blueprint.json and firestore.rules
export const FIELD_LIMITS = {
  idMax: 128,
  emailMax: 160,
  fullNameMax: 120,
  farmNameMax: 120,
  stateMax: 40,
  countyMax: 80,
  phoneMax: 30,
  primaryCommodityMax: 100,
  projectTitleMax: 140,
  grantTitleMax: 140,
  grantCodeMax: 24,
  grantSponsorMax: 140,
  grantDeadlineLabelMax: 40,
  grantSummaryMax: 300,
  grantDescriptionMax: 2000,
  grantListMax: 12,
  grantListItemMax: 300,
  grantImageUrlMax: 300,
  grantImageAltMax: 200,
  grantCategoryMax: 60,
  projectSummaryMax: 2000,
  expectedImpactMax: 1500,
  budgetBreakdownMax: 1500,
  reviewerNotesMax: 1500,
  maxAcres: 1_000_000,
  maxYears: 150,
  maxAmount: 5_000_000,
  minCompletionMonths: 1,
  maxCompletionMonths: 60,
} as const;

export const PATTERNS = {
  id: /^[a-zA-Z0-9_\-]+$/,
  phone: /^[0-9+()\-\s.]*$/,
  referenceCode: /^FFN-[0-9]{4}-[A-Z0-9]{4,8}$/,
  grantCode: /^[A-Z0-9\-]+$/,
  isoDate: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  safeImageUrl: /^(\/|https:\/\/).*/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
} as const;

export const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado',
  'Connecticut', 'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho',
  'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana',
  'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
  'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
  'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma',
  'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
  'West Virginia', 'Wisconsin', 'Wyoming',
];

export function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function generateReferenceCode(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `FFN-${year}-${suffix}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value: Timestamp | string | null | undefined): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(`${value}T12:00:00`) : value.toDate();
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export const STATUS_META: Record<
  ApplicationStatus,
  { label: string; colorClass: string; description: string }
> = {
  draft: {
    label: 'Draft',
    colorClass: 'text-muted',
    description: 'Saved in progress. Submit once required fields and attestation are complete.',
  },
  submitted: {
    label: 'Submitted',
    colorClass: 'text-forest',
    description: 'Received and queued for initial eligibility review.',
  },
  under_review: {
    label: 'Under Review',
    colorClass: 'text-forest',
    description: 'Active evaluation by a program specialist.',
  },
  needs_info: {
    label: 'Action Requested',
    colorClass: 'text-harvest',
    description: 'Review notes added. Update details and resubmit.',
  },
  approved: {
    label: 'Approved',
    colorClass: 'text-forest font-semibold',
    description: 'Selected for grant award funding.',
  },
  declined: {
    label: 'Not Selected',
    colorClass: 'text-red-700',
    description: 'Not funded in this cycle. See reviewer feedback if provided.',
  },
  withdrawn: {
    label: 'Withdrawn',
    colorClass: 'text-muted',
    description: 'Withdrawn by the applicant.',
  },
};

export interface ApplicationDraftInput {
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
}

export function validateApplicationFields(
  input: ApplicationDraftInput,
  mode: 'draft' | 'submit',
  fundingMin: number,
  fundingMax: number,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (input.contactPhone && !PATTERNS.phone.test(input.contactPhone)) {
    errors.contactPhone = 'Use only digits, spaces, parentheses, +, -, or periods.';
  }
  if (input.contactPhone.length > FIELD_LIMITS.phoneMax) {
    errors.contactPhone = `Keep phone under ${FIELD_LIMITS.phoneMax} characters.`;
  }
  if (input.projectSummary.length > FIELD_LIMITS.projectSummaryMax) {
    errors.projectSummary = `Maximum ${FIELD_LIMITS.projectSummaryMax} characters.`;
  }
  if (input.expectedImpact.length > FIELD_LIMITS.expectedImpactMax) {
    errors.expectedImpact = `Maximum ${FIELD_LIMITS.expectedImpactMax} characters.`;
  }
  if (input.budgetBreakdown.length > FIELD_LIMITS.budgetBreakdownMax) {
    errors.budgetBreakdown = `Maximum ${FIELD_LIMITS.budgetBreakdownMax} characters.`;
  }

  if (mode === 'submit') {
    if (input.projectTitle.trim().length < 3) {
      errors.projectTitle = 'Enter a project title (at least 3 characters).';
    }
    if (input.requestedAmount <= 0 || input.requestedAmount > FIELD_LIMITS.maxAmount) {
      errors.requestedAmount = 'Enter a valid requested award amount.';
    } else if (input.requestedAmount < fundingMin || input.requestedAmount > fundingMax) {
      errors.requestedAmount = `Amount must fall between ${formatCurrency(fundingMin)} and ${formatCurrency(fundingMax)}.`;
    }
    if (input.farmName.trim().length < 2) {
      errors.farmName = 'Enter your legal farm or ranch name.';
    }
    if (!input.state.trim()) {
      errors.state = 'Select your operating state.';
    }
    if (!input.county.trim()) {
      errors.county = 'Enter your county or parish.';
    }
    if (!input.primaryCommodity.trim()) {
      errors.primaryCommodity = 'Specify your primary crop, livestock, or product.';
    }
    if (input.acresAffected < 0 || input.acresAffected > FIELD_LIMITS.maxAcres) {
      errors.acresAffected = 'Enter a valid affected acreage.';
    }
    if (input.projectSummary.trim().length < 20) {
      errors.projectSummary = 'Describe your project plan (at least 20 characters).';
    }
    if (input.expectedImpact.trim().length < 10) {
      errors.expectedImpact = 'Describe expected measurable outcomes.';
    }
    if (input.budgetBreakdown.trim().length < 10) {
      errors.budgetBreakdown = 'Provide a short itemized budget breakdown.';
    }
    if (!input.attestationAccepted) {
      errors.attestationAccepted = 'Confirm the applicant attestation before submitting.';
    }
  }

  return errors;
}

export function validateProfileInput(input: {
  fullName: string;
  farmName: string;
  phone: string;
  totalAcres: number;
  yearsOperating: number;
  primaryOperation: FarmOperationType;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.fullName.trim().length < 1) {
    errors.fullName = 'Full name is required.';
  }
  if (input.phone && !PATTERNS.phone.test(input.phone)) {
    errors.phone = 'Enter a valid phone number format.';
  }
  if (input.totalAcres < 0 || input.totalAcres > FIELD_LIMITS.maxAcres) {
    errors.totalAcres = 'Enter acres between 0 and 1,000,000.';
  }
  if (input.yearsOperating < 0 || input.yearsOperating > FIELD_LIMITS.maxYears) {
    errors.yearsOperating = 'Enter years between 0 and 150.';
  }
  return errors;
}

export interface AdminUserInput {
  uid?: string;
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
}

export function validateAdminUserInput(
  input: AdminUserInput,
  isCreating: boolean,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (isCreating && input.uid && input.uid.trim()) {
    const trimmedUid = input.uid.trim();
    if (trimmedUid.length > FIELD_LIMITS.idMax || !PATTERNS.id.test(trimmedUid)) {
      errors.uid = 'ID must be 1–128 letters, digits, underscores, or hyphens.';
    }
  }
  const email = input.email.trim();
  if (!email || email.length < 3 || email.length > FIELD_LIMITS.emailMax || !PATTERNS.email.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (input.fullName.trim().length < 1 || input.fullName.trim().length > FIELD_LIMITS.fullNameMax) {
    errors.fullName = 'Full name is required (max 120 characters).';
  }
  if (input.farmName.trim().length > FIELD_LIMITS.farmNameMax) {
    errors.farmName = `Keep farm name under ${FIELD_LIMITS.farmNameMax} characters.`;
  }
  if (input.phone && !PATTERNS.phone.test(input.phone)) {
    errors.phone = 'Use only digits, spaces, parentheses, +, -, or periods.';
  }
  if (input.phone.length > FIELD_LIMITS.phoneMax) {
    errors.phone = `Keep phone under ${FIELD_LIMITS.phoneMax} characters.`;
  }
  if (input.totalAcres < 0 || input.totalAcres > FIELD_LIMITS.maxAcres) {
    errors.totalAcres = 'Enter acres between 0 and 1,000,000.';
  }
  if (input.yearsOperating < 0 || input.yearsOperating > FIELD_LIMITS.maxYears) {
    errors.yearsOperating = 'Enter years between 0 and 150.';
  }
  return errors;
}

export interface GrantProgramInput {
  id: string;
  code: string;
  title: string;
  sponsor: string;
  sponsorType: SponsorType;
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
  imageUrl: string;
  imageAlt: string;
  motif: GrantMotif;
}

export function slugifyGrantId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function formatDeadlineLabel(isoDate: string): string {
  if (!PATTERNS.isoDate.test(isoDate)) return isoDate;
  return formatDate(isoDate);
}

export function validateGrantInput(input: GrantProgramInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const id = input.id.trim();
  if (!id || id.length > FIELD_LIMITS.idMax || !PATTERNS.id.test(id)) {
    errors.id = 'Grant ID must use only letters, numbers, hyphens, or underscores.';
  }
  const code = input.code.trim().toUpperCase();
  if (code.length < 2 || code.length > FIELD_LIMITS.grantCodeMax || !PATTERNS.grantCode.test(code)) {
    errors.code = 'Code must be 2–24 uppercase letters, numbers, or hyphens (e.g. FFN-WR-2027).';
  }
  if (input.title.trim().length < 3 || input.title.trim().length > FIELD_LIMITS.grantTitleMax) {
    errors.title = 'Title must be 3–140 characters.';
  }
  if (input.sponsor.trim().length < 2 || input.sponsor.trim().length > FIELD_LIMITS.grantSponsorMax) {
    errors.sponsor = 'Sponsor must be 2–140 characters.';
  }
  if (input.fundingMin < 0 || input.fundingMin > FIELD_LIMITS.maxAmount) {
    errors.fundingMin = 'Minimum award must be between $0 and $5,000,000.';
  }
  if (input.fundingMax < input.fundingMin || input.fundingMax > FIELD_LIMITS.maxAmount) {
    errors.fundingMax = 'Maximum award must be at least the minimum (up to $5,000,000).';
  }
  if (input.costSharePercent < 0 || input.costSharePercent > 100) {
    errors.costSharePercent = 'Cost-share must be between 0% and 100%.';
  }
  if (!PATTERNS.isoDate.test(input.deadline.trim())) {
    errors.deadline = 'Choose a valid YYYY-MM-DD deadline date.';
  }
  if (input.minAcres < 0 || input.minAcres > FIELD_LIMITS.maxAcres) {
    errors.minAcres = 'Minimum acres must be between 0 and 1,000,000.';
  }
  if (
    input.maxYearsExperience !== null &&
    (input.maxYearsExperience < 0 || input.maxYearsExperience > FIELD_LIMITS.maxYears)
  ) {
    errors.maxYearsExperience = 'Max years must be empty or between 0 and 150.';
  }
  if (input.eligibleOperations.length < 1 || input.eligibleOperations.length > 6) {
    errors.eligibleOperations = 'Select at least one eligible operation type.';
  }
  if (input.summary.trim().length < 10 || input.summary.trim().length > FIELD_LIMITS.grantSummaryMax) {
    errors.summary = 'Summary must be 10–300 characters.';
  }
  if (
    input.description.trim().length < 20 ||
    input.description.trim().length > FIELD_LIMITS.grantDescriptionMax
  ) {
    errors.description = 'Description must be 20–2,000 characters.';
  }
  if (input.imageUrl.trim() && !PATTERNS.safeImageUrl.test(input.imageUrl.trim())) {
    errors.imageUrl = 'Image URL must start with "/" or "https://".';
  }
  if (input.imageUrl.trim().length > FIELD_LIMITS.grantImageUrlMax) {
    errors.imageUrl = `Image URL must be under ${FIELD_LIMITS.grantImageUrlMax} characters.`;
  }
  return errors;
}
