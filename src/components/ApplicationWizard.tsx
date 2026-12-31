import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  ENTITY_TYPES,
  GRANT_CATEGORIES,
  type EntityType,
  type GrantApplication,
  type GrantCategory,
  type GrantProgram,
  type UserProfile,
} from '../types';
import {
  FIELD_LIMITS,
  US_STATES,
  formatCurrency,
  validateApplicationFields,
  type ApplicationDraftInput,
} from '../lib/validation';

interface ApplicationWizardProps {
  grant: GrantProgram;
  grants: GrantProgram[];
  existingApplication: GrantApplication | null;
  profile: UserProfile | null;
  isSaving: boolean;
  onSelectGrant: (grant: GrantProgram) => void;
  onCancel: () => void;
  onSave: (input: ApplicationDraftInput, mode: 'draft' | 'submit') => Promise<void>;
}

const STEPS = [
  { id: 1, title: 'Program & Request' },
  { id: 2, title: 'Farm Details' },
  { id: 3, title: 'Project Narrative' },
  { id: 4, title: 'Review & Submit' },
];

export function ApplicationWizard({
  grant,
  grants,
  existingApplication,
  profile,
  isSaving,
  onSelectGrant,
  onCancel,
  onSave,
}: ApplicationWizardProps) {
  const isResubmission = existingApplication?.status === 'needs_info';
  const canSwitchGrant = !existingApplication;
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [categoryFilter, setCategoryFilter] = useState<'All' | GrantCategory>('All');

  const categorizedGrants = useMemo(() => {
    const categoriesToShow =
      categoryFilter === 'All' ? GRANT_CATEGORIES : [categoryFilter];
    return categoriesToShow
      .map((category) => ({
        category,
        programs: grants.filter((g) => g.category === category),
      }))
      .filter((group) => group.programs.length > 0);
  }, [grants, categoryFilter]);

  const handleChooseGrant = (nextGrant: GrantProgram) => {
    if (nextGrant.id === grant.id) return;
    onSelectGrant(nextGrant);
    const nextSuggested =
      Math.round(((nextGrant.fundingMin + nextGrant.fundingMax) * 0.45) / 1000) * 1000;
    const clampedAmount =
      form.requestedAmount >= nextGrant.fundingMin &&
      form.requestedAmount <= nextGrant.fundingMax
        ? form.requestedAmount
        : nextSuggested;
    setForm((prev) => ({
      ...prev,
      requestedAmount: clampedAmount,
      matchingAmount: Math.round(clampedAmount * (nextGrant.costSharePercent / 100)),
      acresAffected: Math.max(nextGrant.minAcres, prev.acresAffected),
    }));
    if (errors.requestedAmount) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.requestedAmount;
        return next;
      });
    }
  };

  const defaultSuggestedAmount = Math.round((grant.fundingMin + grant.fundingMax) * 0.45 / 1000) * 1000;
  const initialRequested = existingApplication?.requestedAmount ?? defaultSuggestedAmount;
  const initialMatching =
    existingApplication?.matchingAmount ??
    Math.round(initialRequested * (grant.costSharePercent / 100));

  const [form, setForm] = useState<ApplicationDraftInput>({
    farmName: existingApplication?.farmName || profile?.farmName || '',
    entityType: existingApplication?.entityType || profile?.entityType || 'Family LLC / Partnership',
    state: existingApplication?.state || profile?.state || '',
    county: existingApplication?.county || profile?.county || '',
    contactPhone: existingApplication?.contactPhone || profile?.phone || '',
    primaryCommodity: existingApplication?.primaryCommodity || profile?.primaryOperation || '',
    yearsOperating: existingApplication?.yearsOperating ?? profile?.yearsOperating ?? 0,
    acresAffected: existingApplication?.acresAffected ?? Math.max(grant.minAcres, profile?.totalAcres || 0),
    projectTitle: existingApplication?.projectTitle || '',
    requestedAmount: initialRequested,
    matchingAmount: initialMatching,
    completionMonths: existingApplication?.completionMonths ?? 12,
    projectSummary: existingApplication?.projectSummary || '',
    expectedImpact: existingApplication?.expectedImpact || '',
    budgetBreakdown: existingApplication?.budgetBreakdown || '',
    attestationAccepted: existingApplication?.attestationAccepted ?? false,
  });

  const updateField = <K extends keyof ApplicationDraftInput>(
    key: K,
    value: ApplicationDraftInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const suggestedMatch = Math.round(form.requestedAmount * (grant.costSharePercent / 100));
  const totalProjectBudget = form.requestedAmount + form.matchingAmount;

  const handleSaveDraft = async () => {
    const draftErrors = validateApplicationFields(form, 'draft', grant.fundingMin, grant.fundingMax);
    if (Object.keys(draftErrors).length > 0) {
      setErrors(draftErrors);
      return;
    }
    await onSave(form, 'draft');
  };

  const handleSubmit = async () => {
    const submitErrors = validateApplicationFields(form, 'submit', grant.fundingMin, grant.fundingMax);
    if (Object.keys(submitErrors).length > 0) {
      setErrors(submitErrors);
      if (submitErrors.projectTitle || submitErrors.requestedAmount || submitErrors.acresAffected) {
        setStep(1);
      } else if (submitErrors.farmName || submitErrors.state || submitErrors.county || submitErrors.primaryCommodity || submitErrors.contactPhone) {
        setStep(2);
      } else if (submitErrors.projectSummary || submitErrors.expectedImpact || submitErrors.budgetBreakdown) {
        setStep(3);
      } else {
        setStep(4);
      }
      return;
    }
    await onSave(form, 'submit');
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors mb-5 sm:mb-6 cursor-pointer min-h-[36px]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Portal
      </button>

      <div className="mb-6 sm:mb-8">
        <p className="text-xs text-muted mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="font-mono">{grant.code}</span>
          <span aria-hidden="true">·</span>
          <span>{grant.category}</span>
          <span aria-hidden="true">·</span>
          <span>Closes {grant.deadlineLabel}</span>
        </p>
        <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink tracking-tight leading-tight">
          {isResubmission ? 'Revise & Resubmit Application' : grant.title}
        </h1>
        {existingApplication?.referenceCode && (
          <p className="font-mono text-xs text-forest mt-2 tabular-nums">
            Reference: {existingApplication.referenceCode}
          </p>
        )}
      </div>

      {isResubmission && existingApplication?.reviewerNotes && (
        <div className="mb-8 p-5 bg-harvest-soft border border-harvest/25 rounded-xl">
          <p className="text-xs font-semibold text-harvest mb-1">Reviewer Request</p>
          <p className="text-sm text-ink leading-relaxed">{existingApplication.reviewerNotes}</p>
        </div>
      )}

      {/* Stepper */}
      <nav aria-label="Application steps" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-6 sm:mb-8">
        {STEPS.map((s) => {
          const isCurrent = step === s.id;
          const isDone = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`text-left px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg border transition-colors cursor-pointer min-w-0 ${
                isCurrent
                  ? 'border-forest bg-forest-soft text-ink'
                  : isDone
                  ? 'border-line bg-surface text-ink hover:border-forest/40'
                  : 'border-line bg-canvas text-muted hover:text-ink'
              }`}
            >
              <span className="font-mono text-xs flex items-center gap-1.5">
                {isDone ? (
                  <Check className="w-3.5 h-3.5 text-forest" aria-hidden="true" />
                ) : (
                  `0${s.id}`
                )}
              </span>
              <span className="block text-xs font-medium mt-1 truncate">{s.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Form Panel */}
      <div className="bg-surface border border-line rounded-xl p-4 sm:p-6 lg:p-8 space-y-6">
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                {canSwitchGrant ? 'Choose a Grant Program & Funding Request' : 'Program & Funding Request'}
              </h2>
              <p className="text-sm text-muted mt-1">
                Award range: {formatCurrency(grant.fundingMin)} – {formatCurrency(grant.fundingMax)}{' '}
                with {grant.costSharePercent === 0 ? 'no required match' : `${grant.costSharePercent}% typical grower cost-share`}.
              </p>
            </div>

            {canSwitchGrant && (
              <div className="space-y-5 pb-6 border-b border-line">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <span className="text-xs font-medium text-ink">
                    All Grants by Category ({grants.length} programs)
                  </span>
                  <div
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full -mx-1 px-1 pb-1"
                    role="tablist"
                    aria-label="Filter grant categories"
                  >
                    {(['All', ...GRANT_CATEGORIES] as const).map((cat) => {
                      const active = categoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setCategoryFilter(cat)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-ink text-white'
                              : 'bg-subtle text-muted hover:text-ink'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-5">
                  {categorizedGrants.map(({ category, programs }) => (
                    <div key={category} className="space-y-2.5">
                      <div className="flex items-baseline justify-between border-b border-line pb-1.5">
                        <h3 className="text-xs font-semibold text-forest">{category}</h3>
                        <span className="font-mono text-xs text-muted tabular-nums">
                          {programs.length} {programs.length === 1 ? 'grant' : 'grants'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {programs.map((program) => {
                          const isSelected = program.id === grant.id;
                          return (
                            <button
                              key={program.id}
                              type="button"
                              onClick={() => handleChooseGrant(program)}
                              aria-pressed={isSelected}
                              className={`text-left p-4 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                                isSelected
                                  ? 'border-forest bg-forest-soft'
                                  : 'border-line bg-canvas hover:border-forest/40 hover:bg-surface'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs text-muted flex items-center gap-1.5">
                                    <span className="font-mono">{program.code}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{program.sponsorType}</span>
                                  </p>
                                  <p className="font-display text-sm font-semibold text-ink mt-1 leading-snug">
                                    {program.title}
                                  </p>
                                </div>
                                {isSelected && (
                                  <span className="w-5 h-5 rounded-full bg-forest text-white flex items-center justify-center shrink-0 mt-0.5">
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs pt-2 border-t border-line/80">
                                <span className="font-mono font-medium text-ink tabular-nums">
                                  {formatCurrency(program.fundingMin)} – {formatCurrency(program.fundingMax)}
                                </span>
                                <span
                                  className={`font-mono tabular-nums ${
                                    program.closingSoon ? 'text-harvest' : 'text-muted'
                                  }`}
                                >
                                  {program.costSharePercent === 0 ? '0% match' : `${program.costSharePercent}% match`} · {program.deadlineLabel}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="app-project-title" className="block text-sm font-medium text-ink mb-1.5">
                Project title
              </label>
              <input
                id="app-project-title"
                type="text"
                maxLength={FIELD_LIMITS.projectTitleMax}
                value={form.projectTitle}
                onChange={(e) => updateField('projectTitle', e.target.value)}
                placeholder="e.g., Phase 2 Solar Drip Retrofit — North Orchard"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              />
              {errors.projectTitle && (
                <p className="text-xs text-red-700 mt-1">{errors.projectTitle}</p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="app-requested" className="block text-sm font-medium text-ink mb-1.5">
                  Requested grant amount (USD)
                </label>
                <input
                  id="app-requested"
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxAmount}
                  step={500}
                  value={form.requestedAmount}
                  onChange={(e) => updateField('requestedAmount', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                />
                {errors.requestedAmount && (
                  <p className="text-xs text-red-700 mt-1">{errors.requestedAmount}</p>
                )}
              </div>

              <div>
                <label htmlFor="app-matching" className="block text-sm font-medium text-ink mb-1.5">
                  Farm cost-share / match (USD)
                </label>
                <input
                  id="app-matching"
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxAmount}
                  step={500}
                  value={form.matchingAmount}
                  onChange={(e) => updateField('matchingAmount', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                />
                {grant.costSharePercent > 0 && (
                  <p className="text-xs text-muted mt-1 font-mono tabular-nums">
                    Guideline {grant.costSharePercent}% match: {formatCurrency(suggestedMatch)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="app-acres" className="block text-sm font-medium text-ink mb-1.5">
                  Acres directly impacted
                </label>
                <input
                  id="app-acres"
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxAcres}
                  value={form.acresAffected}
                  onChange={(e) => updateField('acresAffected', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                />
                {errors.acresAffected && (
                  <p className="text-xs text-red-700 mt-1">{errors.acresAffected}</p>
                )}
              </div>

              <div>
                <label htmlFor="app-months" className="block text-sm font-medium text-ink mb-1.5">
                  Estimated completion timeline (months)
                </label>
                <input
                  id="app-months"
                  type="number"
                  min={FIELD_LIMITS.minCompletionMonths}
                  max={FIELD_LIMITS.maxCompletionMonths}
                  value={form.completionMonths}
                  onChange={(e) =>
                    updateField(
                      'completionMonths',
                      Math.min(60, Math.max(1, Number(e.target.value) || 12)),
                    )
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-muted">Combined project budget</span>
              <span className="font-mono text-lg font-medium text-ink tabular-nums">
                {formatCurrency(totalProjectBudget)}
              </span>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Farm Operation Details
              </h2>
              <p className="text-sm text-muted mt-1">
                Pre-filled from your grower profile. Update any field specific to this application.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="app-farm-name" className="block text-sm font-medium text-ink mb-1.5">
                  Legal farm or ranch name
                </label>
                <input
                  id="app-farm-name"
                  type="text"
                  maxLength={FIELD_LIMITS.farmNameMax}
                  value={form.farmName}
                  onChange={(e) => updateField('farmName', e.target.value)}
                  placeholder="e.g., Willow Creek Family Farm LLC"
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                />
                {errors.farmName && <p className="text-xs text-red-700 mt-1">{errors.farmName}</p>}
              </div>

              <div>
                <label htmlFor="app-entity" className="block text-sm font-medium text-ink mb-1.5">
                  Business entity type
                </label>
                <select
                  id="app-entity"
                  value={form.entityType}
                  onChange={(e) => updateField('entityType', e.target.value as EntityType)}
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                >
                  {ENTITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="app-state" className="block text-sm font-medium text-ink mb-1.5">
                  State
                </label>
                <select
                  id="app-state"
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                >
                  <option value="">Select state…</option>
                  {US_STATES.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
                {errors.state && <p className="text-xs text-red-700 mt-1">{errors.state}</p>}
              </div>

              <div>
                <label htmlFor="app-county" className="block text-sm font-medium text-ink mb-1.5">
                  County / Parish
                </label>
                <input
                  id="app-county"
                  type="text"
                  maxLength={FIELD_LIMITS.countyMax}
                  value={form.county}
                  onChange={(e) => updateField('county', e.target.value)}
                  placeholder="e.g., Lancaster County"
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                />
                {errors.county && <p className="text-xs text-red-700 mt-1">{errors.county}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
              <div>
                <label htmlFor="app-phone" className="block text-sm font-medium text-ink mb-1.5">
                  Contact phone
                </label>
                <input
                  id="app-phone"
                  type="tel"
                  maxLength={FIELD_LIMITS.phoneMax}
                  value={form.contactPhone}
                  onChange={(e) => updateField('contactPhone', e.target.value)}
                  placeholder="(555) 234-5678"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
                />
                {errors.contactPhone && (
                  <p className="text-xs text-red-700 mt-1">{errors.contactPhone}</p>
                )}
              </div>

              <div>
                <label htmlFor="app-commodity" className="block text-sm font-medium text-ink mb-1.5">
                  Primary commodity
                </label>
                <input
                  id="app-commodity"
                  type="text"
                  maxLength={FIELD_LIMITS.primaryCommodityMax}
                  value={form.primaryCommodity}
                  onChange={(e) => updateField('primaryCommodity', e.target.value)}
                  placeholder="e.g., Organic Apples, Corn"
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                />
                {errors.primaryCommodity && (
                  <p className="text-xs text-red-700 mt-1">{errors.primaryCommodity}</p>
                )}
              </div>

              <div>
                <label htmlFor="app-years" className="block text-sm font-medium text-ink mb-1.5">
                  Years operating
                </label>
                <input
                  id="app-years"
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxYears}
                  value={form.yearsOperating}
                  onChange={(e) => updateField('yearsOperating', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Project Narrative &amp; Budget
              </h2>
              <p className="text-sm text-muted mt-1">
                Be specific about equipment, field locations, conservation metrics, and vendor cost
                estimates.
              </p>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <label htmlFor="app-summary" className="text-sm font-medium text-ink">
                  Project summary &amp; implementation plan
                </label>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {form.projectSummary.length}/{FIELD_LIMITS.projectSummaryMax}
                </span>
              </div>
              <textarea
                id="app-summary"
                rows={5}
                maxLength={FIELD_LIMITS.projectSummaryMax}
                value={form.projectSummary}
                onChange={(e) => updateField('projectSummary', e.target.value)}
                placeholder="Describe the operational challenge, proposed equipment or practice change, installation timeline, and contractor readiness…"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink resize-y"
              />
              {errors.projectSummary && (
                <p className="text-xs text-red-700 mt-1">{errors.projectSummary}</p>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <label htmlFor="app-impact" className="text-sm font-medium text-ink">
                  Expected measurable outcomes
                </label>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {form.expectedImpact.length}/{FIELD_LIMITS.expectedImpactMax}
                </span>
              </div>
              <textarea
                id="app-impact"
                rows={3}
                maxLength={FIELD_LIMITS.expectedImpactMax}
                value={form.expectedImpact}
                onChange={(e) => updateField('expectedImpact', e.target.value)}
                placeholder="e.g., Reduce annual groundwater pumping by 28%, cut diesel costs by $6,400/yr, and stabilize yield on 40 acres."
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink resize-y"
              />
              {errors.expectedImpact && (
                <p className="text-xs text-red-700 mt-1">{errors.expectedImpact}</p>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <label htmlFor="app-budget" className="text-sm font-medium text-ink">
                  Itemized budget breakdown
                </label>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {form.budgetBreakdown.length}/{FIELD_LIMITS.budgetBreakdownMax}
                </span>
              </div>
              <textarea
                id="app-budget"
                rows={4}
                maxLength={FIELD_LIMITS.budgetBreakdownMax}
                value={form.budgetBreakdown}
                onChange={(e) => updateField('budgetBreakdown', e.target.value)}
                placeholder="e.g., Solar pump & controller: $22,000 | Drip lines & manifold: $18,500 | Installation & calibration: $9,500"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink resize-y"
              />
              {errors.budgetBreakdown && (
                <p className="text-xs text-red-700 mt-1">{errors.budgetBreakdown}</p>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Review &amp; Applicant Attestation
              </h2>
              <p className="text-sm text-muted mt-1">
                Verify your summary below before filing online. You can also save as a draft if you
                want to refine figures later.
              </p>
            </div>

            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-4 py-5 border-y border-line text-sm">
              <div>
                <dt className="text-xs text-muted">Project Title</dt>
                <dd className="font-medium text-ink mt-0.5">{form.projectTitle || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Legal Farm Name</dt>
                <dd className="font-medium text-ink mt-0.5">{form.farmName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Location</dt>
                <dd className="text-ink mt-0.5">
                  {form.county && form.state ? `${form.county}, ${form.state}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Entity Type</dt>
                <dd className="text-ink mt-0.5">{form.entityType}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Requested Grant Amount</dt>
                <dd className="font-mono font-medium text-forest tabular-nums mt-0.5">
                  {formatCurrency(form.requestedAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Applicant Cost-Share</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {formatCurrency(form.matchingAmount)} ({form.completionMonths} mo timeline)
                </dd>
              </div>
            </dl>

            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted mb-1">Summary</p>
                <p className="text-ink leading-relaxed whitespace-pre-line">
                  {form.projectSummary || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted mb-1">Expected Impact</p>
                <p className="text-ink leading-relaxed whitespace-pre-line">
                  {form.expectedImpact || '—'}
                </p>
              </div>
            </div>

            <label className="flex items-start gap-3 p-4 bg-subtle rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={form.attestationAccepted}
                onChange={(e) => updateField('attestationAccepted', e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-forest rounded"
              />
              <span className="text-xs text-ink leading-relaxed">
                I certify that the farm operation details, acreage, and project estimates entered in
                this application are accurate to the best of my knowledge, and I am authorized to
                submit this filing on behalf of the named entity.
              </span>
            </label>
            {errors.attestationAccepted && (
              <p className="text-xs text-red-700">{errors.attestationAccepted}</p>
            )}
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-6 border-t border-line flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 text-sm font-medium text-ink border border-line rounded-lg hover:bg-subtle transition-colors whitespace-nowrap cursor-pointer"
              >
                Previous
              </button>
            )}
            {!isResubmission && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveDraft}
                className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 text-sm font-medium text-ink border border-line rounded-lg hover:bg-subtle transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {isSaving ? 'Saving…' : 'Save Draft'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 sm:justify-end">
            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSubmit}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {isSaving
                  ? 'Submitting…'
                  : isResubmission
                  ? 'Resubmit Application'
                  : 'Submit Application'}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
