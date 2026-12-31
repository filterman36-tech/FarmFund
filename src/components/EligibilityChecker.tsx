import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FARM_OPERATION_TYPES, type FarmOperationType, type GrantProgram } from '../types';
import { formatCurrency } from '../lib/validation';

interface EligibilityCheckerProps {
  grants: GrantProgram[];
  onApplyGrant: (grant: GrantProgram) => void;
  onInspectGrant: (grant: GrantProgram) => void;
}

export function EligibilityChecker({ grants, onApplyGrant, onInspectGrant }: EligibilityCheckerProps) {
  const [operation, setOperation] = useState<FarmOperationType>('Specialty Produce / Orchards');
  const [acres, setAcres] = useState<number>(25);
  const [yearsFarming, setYearsFarming] = useState<number>(6);
  const [priority, setPriority] = useState<'Any' | 'Low Cost-Share' | 'Large Capital'>('Any');

  const matches = useMemo(() => {
    return grants.filter((grant) => {
      if (!grant.eligibleOperations.includes(operation)) return false;
      if (acres < grant.minAcres) return false;
      if (grant.maxYearsExperience !== null && yearsFarming > grant.maxYearsExperience) {
        return false;
      }
      if (priority === 'Low Cost-Share' && grant.costSharePercent > 20) return false;
      if (priority === 'Large Capital' && grant.fundingMax < 85000) return false;
      return true;
    }).sort((a, b) => b.fundingMax - a.fundingMax);
  }, [grants, operation, acres, yearsFarming, priority]);

  return (
    <section id="eligibility" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 border-t border-line">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-5 space-y-6 min-w-0">
          <div>
            <p className="text-xs font-medium text-forest mb-2">Interactive Pre-Screen</p>
            <h2 className="text-2xl sm:text-4xl font-display font-semibold text-ink tracking-tight">
              Check which programs fit your farm
            </h2>
            <p className="text-sm text-muted leading-relaxed mt-3">
              Enter four details about your operation to see currently open grants you meet the
              baseline criteria for before starting an application.
            </p>
          </div>

          <div className="space-y-5 pt-2">
            <div>
              <label htmlFor="elig-operation" className="block text-sm font-medium text-ink mb-1.5">
                Primary operation
              </label>
              <select
                id="elig-operation"
                value={operation}
                onChange={(e) => setOperation(e.target.value as FarmOperationType)}
                className="w-full px-3.5 py-2.5 text-sm bg-surface border border-line rounded-lg text-ink"
              >
                {FARM_OPERATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="elig-acres" className="block text-sm font-medium text-ink mb-1.5">
                  Managed acres
                </label>
                <input
                  id="elig-acres"
                  type="number"
                  min={0}
                  max={100000}
                  value={acres}
                  onChange={(e) => setAcres(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-surface border border-line rounded-lg text-ink"
                />
              </div>
              <div>
                <label htmlFor="elig-years" className="block text-sm font-medium text-ink mb-1.5">
                  Years operating
                </label>
                <input
                  id="elig-years"
                  type="number"
                  min={0}
                  max={150}
                  value={yearsFarming}
                  onChange={(e) => setYearsFarming(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-surface border border-line rounded-lg text-ink"
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-ink mb-2">Funding preference</span>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5 p-1 bg-subtle rounded-lg">
                {(['Any', 'Low Cost-Share', 'Large Capital'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPriority(option)}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      priority === option
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 min-w-0">
          <div className="flex items-baseline justify-between pb-4 border-b border-line">
            <h3 className="text-lg font-display font-semibold text-ink">
              Eligible Grants
            </h3>
            <span className="font-mono text-xs text-muted tabular-nums">
              {matches.length} {matches.length === 1 ? 'program matches' : 'programs match'}
            </span>
          </div>

          {matches.length === 0 ? (
            <div className="py-12 text-center border-b border-line">
              <p className="text-sm text-ink font-medium">
                No exact matches for that combination.
              </p>
              <p className="text-sm text-muted mt-1">
                Try switching Funding preference back to Any or widening your acreage.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line border-b border-line">
              {matches.map((grant) => (
                <div
                  key={grant.id}
                  className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-muted">
                      {grant.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      Closes {grant.deadlineLabel}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {grant.costSharePercent === 0 ? '0% match' : `${grant.costSharePercent}% match`}
                    </p>
                    <button
                      type="button"
                      onClick={() => onInspectGrant(grant)}
                      className="text-left font-display text-lg font-semibold text-ink hover:text-forest transition-colors mt-1 cursor-pointer"
                    >
                      {grant.title}
                    </button>
                    <p className="font-mono text-xs text-forest tabular-nums mt-1">
                      {formatCurrency(grant.fundingMin)} – {formatCurrency(grant.fundingMax)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyGrant(grant)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-forest bg-forest-soft rounded-lg hover:bg-forest hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    Apply Online
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
