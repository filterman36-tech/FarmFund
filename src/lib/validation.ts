import type { Timestamp } from 'firebase/firestore';
import type { ApplicationStatus, EntityType, FarmOperationType } from '../types';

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
