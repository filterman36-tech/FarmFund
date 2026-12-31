/**
 * Authorization fee configuration.
 *
 * AUTHORIZATION_FEE_RATE is the single source of truth for the fee percentage.
 * Changing it changes the UI, the computed totals, and the Firestore rule
 * checks together (the rules mirror this rate as 250 basis points — see
 * firestore.rules, action 5).
 *
 * All money is handled in integer cents. Floats are only used at the edges.
 */
export const AUTHORIZATION_FEE_RATE = 0.025;

/** Basis points, for rule/contract parity. 250 bps === 2.5%. */
export const AUTHORIZATION_FEE_BPS = 250;

/** Exact disclosure string. Rendered verbatim next to every confirm button. */
export const AUTHORIZATION_FEE_DISCLOSURE =
  'A 2.5% authorization fee applies to cover transaction authorization and processing.';

export type FeeStatus = 'unpaid' | 'paid';

export interface AuthorizationFeeBreakdown {
  /** Grant amount in cents. */
  amountCents: number;
  /** Authorization fee in cents. */
  feeCents: number;
  /** amountCents + feeCents. This is what the grower pays. */
  totalCents: number;
  /** Human label, e.g. "2.5%". */
  rateLabel: string;
}

/** Dollars -> integer cents, floored at zero. */
export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.round(amount * 100));
}

/**
 * Compute the authorization fee for a grant amount.
 *
 * The fee is ADDED ON TOP of the grant amount: the grower pays
 * amount + fee, and the grant itself is not reduced. Rounding is ceil() so
 * a fraction of a cent is never under-collected.
 */
export function computeAuthorizationFee(
  amount: number,
  rate: number = AUTHORIZATION_FEE_RATE,
): AuthorizationFeeBreakdown {
  const amountCents = toCents(amount);
  const feeCents = Math.ceil(amountCents * rate);
  return {
    amountCents,
    feeCents,
    totalCents: amountCents + feeCents,
    rateLabel: formatFeeRate(rate),
  };
}

/** "0.025" -> "2.5%" */
export function formatFeeRate(rate: number = AUTHORIZATION_FEE_RATE): string {
  return `${Number((rate * 100).toFixed(4))}%`;
}

/** Two-decimal currency. Never use formatCurrency() for fee lines — it rounds to whole dollars. */
export function formatCurrencyPrecise(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** Immutable audit receipt code for a paid authorization fee. */
export function generateFeeReceiptCode(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `FFA-${year}-${suffix}`;
}
