import { useEffect } from 'react';
import { Bookmark, Check, X } from 'lucide-react';
import type { GrantProgram } from '../types';
import { formatCurrency } from '../lib/validation';
import { GrantArtwork } from './GrantArtwork';

interface GrantDetailModalProps {
  grant: GrantProgram | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (grant: GrantProgram) => void;
  onStartApplication: (grant: GrantProgram) => void;
}

export function GrantDetailModal({
  grant,
  isSaved,
  onClose,
  onToggleSave,
  onStartApplication,
}: GrantDetailModalProps) {
  useEffect(() => {
    if (!grant) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [grant, onClose]);

  if (!grant) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grant-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <GrantArtwork grant={grant} className="h-44 sm:h-60" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close grant details"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-surface/95 text-ink flex items-center justify-center hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-8 space-y-6 sm:space-y-7">
          <div>
            <p className="text-xs text-muted flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
              <span>{grant.category}</span>
              <span aria-hidden="true">·</span>
              <span>{grant.sponsorType}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{grant.code}</span>
            </p>
            <h2
              id="grant-detail-title"
              className="text-2xl sm:text-3xl font-display font-semibold text-ink tracking-tight"
            >
              {grant.title}
            </h2>
            <p className="text-sm text-muted mt-1.5">Sponsored by {grant.sponsor}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-line">
            <div>
              <p className="text-xs text-muted">Award Range</p>
              <p className="font-mono text-sm font-medium text-ink tabular-nums mt-1">
                {formatCurrency(grant.fundingMin)} – {formatCurrency(grant.fundingMax)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Grower Match</p>
              <p className="font-mono text-sm font-medium text-ink tabular-nums mt-1">
                {grant.costSharePercent === 0 ? '0% Required' : `${grant.costSharePercent}%`}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Minimum Land</p>
              <p className="font-mono text-sm font-medium text-ink tabular-nums mt-1">
                {grant.minAcres} acres
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">Application Closes</p>
              <p
                className={`font-mono text-sm font-medium tabular-nums mt-1 ${
                  grant.closingSoon ? 'text-harvest' : 'text-ink'
                }`}
              >
                {grant.deadlineLabel}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-base font-display font-semibold text-ink mb-2">
              Program Overview
            </h3>
            <p className="text-sm text-muted leading-relaxed">{grant.description}</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-ink mb-3">Eligibility Highlights</h3>
              <ul className="space-y-2.5 text-sm text-muted">
                {grant.eligibilityHighlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink mb-3">Preparation Checklist</h3>
              <ul className="space-y-2.5 text-sm text-muted list-disc pl-5">
                {grant.requiredDocuments.map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-5 border-t border-line">
            <button
              type="button"
              onClick={() => onToggleSave(grant)}
              className={`px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                isSaved
                  ? 'border-forest bg-forest-soft text-forest'
                  : 'border-line text-ink hover:bg-subtle'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
              {isSaved ? 'Saved to Account' : 'Save for Later'}
            </button>
            <button
              type="button"
              onClick={() => onStartApplication(grant)}
              className="px-6 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              Start Online Application
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
