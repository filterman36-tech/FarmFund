import { useMemo, useState } from 'react';
import { AlertCircle, Check, ShieldCheck, X } from 'lucide-react';
import type { GrantApplication } from '../types';
import {
  AUTHORIZATION_FEE_DISCLOSURE,
  computeAuthorizationFee,
  formatCurrencyPrecise,
} from '../lib/fees';
import { formatCurrency } from '../lib/validation';

interface WithdrawalModalProps {
  application: GrantApplication;
  isBusy: boolean;
  onClose: () => void;
  onPayFee: (application: GrantApplication) => Promise<void>;
  onReleaseFunds: (application: GrantApplication) => Promise<void>;
}

/**
 * Two-stage gate:
 *   1. fee unpaid -> show breakdown, require acknowledgement, take the fee
 *   2. fee paid   -> show receipt, allow funds release
 */
export function WithdrawalModal({
  application,
  isBusy,
  onClose,
  onPayFee,
  onReleaseFunds,
}: WithdrawalModalProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const breakdown = useMemo(
    () => computeAuthorizationFee(application.requestedAmount),
    [application.requestedAmount],
  );

  const feePaid = application.feeStatus === 'paid';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="withdrawal-title"
        className="w-full max-w-lg bg-surface border border-line rounded-xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="withdrawal-title" className="font-display text-lg font-semibold text-ink">
              {feePaid ? 'Release grant funds' : 'Withdraw grant funds'}
            </h2>
            <p className="font-mono text-xs text-muted mt-1 tabular-nums">
              {application.referenceCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-ink mb-5">{application.grantTitle}</p>

        {/* Fee breakdown — always rendered, before any confirm control */}
        <div className="border border-line rounded-lg overflow-hidden text-sm">
          <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-muted">Grant amount</span>
            <span className="font-mono text-ink tabular-nums">
              {formatCurrencyPrecise(breakdown.amountCents)}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-line">
            <span className="text-muted">
              Authorization fee{' '}
              <span className="font-mono text-xs border border-line rounded px-1">
                {breakdown.rateLabel}
              </span>
            </span>
            <span className="font-mono text-ink tabular-nums">
              {formatCurrencyPrecise(breakdown.feeCents)}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-line bg-subtle font-medium">
            <span className="text-ink">Total due now</span>
            <span className="font-mono text-ink tabular-nums">
              {formatCurrencyPrecise(breakdown.totalCents)}
            </span>
          </div>
        </div>

        <p className="text-xs text-muted leading-relaxed mt-3">
          {AUTHORIZATION_FEE_DISCLOSURE}
        </p>

        {feePaid ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-2.5 p-3.5 bg-forest-soft border border-forest/25 rounded-lg">
              <ShieldCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-ink leading-relaxed">
                <p className="font-semibold text-forest">Authorization fee paid</p>
                <p className="mt-0.5">
                  {formatCurrencyPrecise(application.authorizationFeeCents)} collected at{' '}
                  {Number((application.authorizationFeeRate * 100).toFixed(2))}%. Grant funds of{' '}
                  {formatCurrency(application.requestedAmount)} are cleared for release.
                </p>
              </div>
            </div>

            {application.fundsReleased ? (
              <p className="flex items-center gap-1.5 text-sm text-forest font-medium">
                <Check className="w-4 h-4" aria-hidden="true" />
                Funds released
              </p>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onReleaseFunds(application)}
                className="w-full px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isBusy ? 'Releasing…' : 'Release grant funds'}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <label className="flex items-start gap-3 p-4 bg-subtle rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-forest rounded"
              />
              <span className="text-xs text-ink leading-relaxed">
                I have reviewed the grant amount, the {breakdown.rateLabel} authorization fee, and
                the total due of {formatCurrencyPrecise(breakdown.totalCents)}. The fee is charged
                in addition to the grant and is non-refundable once paid.
              </span>
            </label>

            <button
              type="button"
              disabled={isBusy || !acknowledged}
              onClick={() => onPayFee(application)}
              className="w-full px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isBusy
                ? 'Processing…'
                : `Pay ${formatCurrencyPrecise(breakdown.feeCents)} & authorize withdrawal`}
            </button>

            <p className="flex items-start gap-1.5 text-xs text-muted">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              Grant funds stay held until the authorization fee clears.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
