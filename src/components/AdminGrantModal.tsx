import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  FARM_OPERATION_TYPES,
  GRANT_CATEGORIES,
  GRANT_MOTIFS,
  GRANT_SPONSOR_TYPES,
  type FarmOperationType,
  type GrantCategory,
  type GrantMotif,
  type GrantProgram,
  type SponsorType,
} from '../types';
import {
  FIELD_LIMITS,
  formatDeadlineLabel,
  slugifyGrantId,
  validateGrantInput,
  type GrantProgramInput,
} from '../lib/validation';

interface AdminGrantModalProps {
  isOpen: boolean;
  editingGrant: GrantProgram | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: GrantProgramInput, isEditing: boolean) => Promise<void>;
}

function buildInitialState(editingGrant: GrantProgram | null): GrantProgramInput {
  if (editingGrant) {
    return {
      id: editingGrant.id,
      code: editingGrant.code,
      title: editingGrant.title,
      sponsor: editingGrant.sponsor,
      sponsorType: editingGrant.sponsorType,
      category: editingGrant.category,
      fundingMin: editingGrant.fundingMin,
      fundingMax: editingGrant.fundingMax,
      costSharePercent: editingGrant.costSharePercent,
      deadline: editingGrant.deadline,
      deadlineLabel: editingGrant.deadlineLabel,
      closingSoon: editingGrant.closingSoon,
      minAcres: editingGrant.minAcres,
      maxYearsExperience: editingGrant.maxYearsExperience,
      eligibleOperations: [...editingGrant.eligibleOperations],
      summary: editingGrant.summary,
      description: editingGrant.description,
      eligibilityHighlights: [...editingGrant.eligibilityHighlights],
      requiredDocuments: [...editingGrant.requiredDocuments],
      imageUrl: editingGrant.imageUrl || '',
      imageAlt: editingGrant.imageAlt || '',
      motif: editingGrant.motif,
    };
  }
  return {
    id: '',
    code: 'FFN-AG-2027',
    title: '',
    sponsor: '',
    sponsorType: 'Federal',
    category: 'Irrigation & Water',
    fundingMin: 10000,
    fundingMax: 100000,
    costSharePercent: 20,
    deadline: '2027-06-30',
    deadlineLabel: formatDeadlineLabel('2027-06-30'),
    closingSoon: false,
    minAcres: 5,
    maxYearsExperience: null,
    eligibleOperations: ['Mixed / Diversified'],
    summary: '',
    description: '',
    eligibilityHighlights: [],
    requiredDocuments: [],
    imageUrl: '',
    imageAlt: '',
    motif: 'irrigation',
  };
}

export function AdminGrantModal({
  isOpen,
  editingGrant,
  isSaving,
  onClose,
  onSave,
}: AdminGrantModalProps) {
  const [form, setForm] = useState<GrantProgramInput>(() => buildInitialState(editingGrant));
  const [idTouched, setIdTouched] = useState(false);
  const [highlightsText, setHighlightsText] = useState('');
  const [docsText, setDocsText] = useState('');
  const [maxYearsText, setMaxYearsText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      const next = buildInitialState(editingGrant);
      setForm(next);
      setIdTouched(Boolean(editingGrant));
      setHighlightsText(next.eligibilityHighlights.join('\n'));
      setDocsText(next.requiredDocuments.join('\n'));
      setMaxYearsText(next.maxYearsExperience === null ? '' : String(next.maxYearsExperience));
      setErrors({});
    }
  }, [isOpen, editingGrant]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingGrant);

  const toggleOperation = (op: FarmOperationType) => {
    setForm((prev) => {
      const exists = prev.eligibleOperations.includes(op);
      const next = exists
        ? prev.eligibleOperations.filter((item) => item !== op)
        : [...prev.eligibleOperations, op];
      return { ...prev, eligibleOperations: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedHighlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.grantListMax)
      .map((line) => line.slice(0, FIELD_LIMITS.grantListItemMax));
    const cleanedDocs = docsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.grantListMax)
      .map((line) => line.slice(0, FIELD_LIMITS.grantListItemMax));

    const parsedMaxYears = maxYearsText.trim() === '' ? null : Number(maxYearsText);
    const payload: GrantProgramInput = {
      ...form,
      id: form.id.trim() || slugifyGrantId(form.title),
      code: form.code.trim().toUpperCase(),
      deadlineLabel: form.deadlineLabel.trim() || formatDeadlineLabel(form.deadline),
      maxYearsExperience: Number.isFinite(parsedMaxYears) ? parsedMaxYears : null,
      eligibilityHighlights: cleanedHighlights,
      requiredDocuments: cleanedDocs,
      imageUrl: form.imageUrl.trim(),
      imageAlt: form.imageAlt.trim(),
    };

    const errs = validateGrantInput(payload);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    await onSave(payload, isEditing);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-grant-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl p-5 sm:p-8 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
          <div className="min-w-0">
            <h2
              id="admin-grant-modal-title"
              className="font-display text-xl sm:text-2xl font-semibold text-ink leading-tight"
            >
              {isEditing ? 'Edit Grant Program' : 'Create Grant Program'}
            </h2>
            <p className="text-xs text-muted mt-1">
              Changes appear immediately in the public funding directory and application wizard.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close grant modal"
            className="p-2 text-muted hover:text-ink hover:bg-subtle rounded-lg shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="adm-gr-title" className="block text-sm font-medium text-ink mb-1.5">
              Grant title
            </label>
            <input
              id="adm-gr-title"
              type="text"
              maxLength={FIELD_LIMITS.grantTitleMax}
              value={form.title}
              onChange={(e) => {
                const title = e.target.value;
                setForm((prev) => ({
                  ...prev,
                  title,
                  id: !isEditing && !idTouched ? slugifyGrantId(title) : prev.id,
                }));
              }}
              placeholder="e.g., High-Tunnel Winter Crop Fund"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.title && <p className="text-xs text-red-700 mt-1">{errors.title}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="adm-gr-code" className="block text-sm font-medium text-ink mb-1.5">
                Code
              </label>
              <input
                id="adm-gr-code"
                type="text"
                maxLength={FIELD_LIMITS.grantCodeMax}
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="FFN-AG-2027"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
              />
              {errors.code && <p className="text-xs text-red-700 mt-1">{errors.code}</p>}
            </div>
            <div>
              <label htmlFor="adm-gr-id" className="block text-sm font-medium text-ink mb-1.5">
                Slug ID
              </label>
              <input
                id="adm-gr-id"
                type="text"
                disabled={isEditing}
                maxLength={FIELD_LIMITS.idMax}
                value={form.id}
                onChange={(e) => {
                  setIdTouched(true);
                  setForm((p) => ({ ...p, id: e.target.value }));
                }}
                placeholder="auto-slug"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink disabled:opacity-60"
              />
              {errors.id && <p className="text-xs text-red-700 mt-1">{errors.id}</p>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="adm-gr-sponsor" className="block text-sm font-medium text-ink mb-1.5">
              Sponsor organization
            </label>
            <input
              id="adm-gr-sponsor"
              type="text"
              maxLength={FIELD_LIMITS.grantSponsorMax}
              value={form.sponsor}
              onChange={(e) => setForm((p) => ({ ...p, sponsor: e.target.value }))}
              placeholder="e.g., National Water Conservation Partnership"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.sponsor && <p className="text-xs text-red-700 mt-1">{errors.sponsor}</p>}
          </div>
          <div>
            <label htmlFor="adm-gr-sp-type" className="block text-sm font-medium text-ink mb-1.5">
              Sponsor type
            </label>
            <select
              id="adm-gr-sp-type"
              value={form.sponsorType}
              onChange={(e) => setForm((p) => ({ ...p, sponsorType: e.target.value as SponsorType }))}
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              {GRANT_SPONSOR_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="adm-gr-cat" className="block text-sm font-medium text-ink mb-1.5">
              Category
            </label>
            <select
              id="adm-gr-cat"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as GrantCategory }))}
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              {GRANT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-gr-deadline" className="block text-sm font-medium text-ink mb-1.5">
              Deadline
            </label>
            <input
              id="adm-gr-deadline"
              type="date"
              value={form.deadline}
              onChange={(e) => {
                const iso = e.target.value;
                setForm((p) => ({
                  ...p,
                  deadline: iso,
                  deadlineLabel: formatDeadlineLabel(iso),
                }));
              }}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.deadline && <p className="text-xs text-red-700 mt-1">{errors.deadline}</p>}
          </div>
          <div>
            <label htmlFor="adm-gr-motif" className="block text-sm font-medium text-ink mb-1.5">
              Artwork motif
            </label>
            <select
              id="adm-gr-motif"
              value={form.motif}
              onChange={(e) => setForm((p) => ({ ...p, motif: e.target.value as GrantMotif }))}
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink capitalize"
            >
              {GRANT_MOTIFS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label htmlFor="adm-gr-min" className="block text-sm font-medium text-ink mb-1.5">
              Min award ($)
            </label>
            <input
              id="adm-gr-min"
              type="number"
              min={0}
              max={FIELD_LIMITS.maxAmount}
              step={500}
              value={form.fundingMin}
              onChange={(e) =>
                setForm((p) => ({ ...p, fundingMin: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.fundingMin && <p className="text-xs text-red-700 mt-1">{errors.fundingMin}</p>}
          </div>
          <div>
            <label htmlFor="adm-gr-max" className="block text-sm font-medium text-ink mb-1.5">
              Max award ($)
            </label>
            <input
              id="adm-gr-max"
              type="number"
              min={0}
              max={FIELD_LIMITS.maxAmount}
              step={500}
              value={form.fundingMax}
              onChange={(e) =>
                setForm((p) => ({ ...p, fundingMax: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.fundingMax && <p className="text-xs text-red-700 mt-1">{errors.fundingMax}</p>}
          </div>
          <div>
            <label htmlFor="adm-gr-match" className="block text-sm font-medium text-ink mb-1.5">
              Cost-share (%)
            </label>
            <input
              id="adm-gr-match"
              type="number"
              min={0}
              max={100}
              value={form.costSharePercent}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  costSharePercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label htmlFor="adm-gr-acres" className="block text-sm font-medium text-ink mb-1.5">
              Min acres
            </label>
            <input
              id="adm-gr-acres"
              type="number"
              min={0}
              max={FIELD_LIMITS.maxAcres}
              value={form.minAcres}
              onChange={(e) =>
                setForm((p) => ({ ...p, minAcres: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label htmlFor="adm-gr-maxyrs" className="block text-sm font-medium text-ink mb-1.5">
              Max years experience (optional)
            </label>
            <input
              id="adm-gr-maxyrs"
              type="number"
              min={0}
              max={FIELD_LIMITS.maxYears}
              value={maxYearsText}
              onChange={(e) => setMaxYearsText(e.target.value)}
              placeholder="No limit"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.maxYearsExperience && (
              <p className="text-xs text-red-700 mt-1">{errors.maxYearsExperience}</p>
            )}
          </div>
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer sm:pt-6">
            <input
              type="checkbox"
              checked={form.closingSoon}
              onChange={(e) => setForm((p) => ({ ...p, closingSoon: e.target.checked }))}
              className="w-4 h-4 accent-forest rounded"
            />
            Flag deadline as closing soon
          </label>
        </div>

        <div>
          <span className="block text-sm font-medium text-ink mb-2">Eligible operations</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {FARM_OPERATION_TYPES.map((op) => {
              const checked = form.eligibleOperations.includes(op);
              return (
                <label
                  key={op}
                  className={`flex items-center gap-2 px-3 py-2 text-xs rounded-lg border cursor-pointer transition-colors ${
                    checked
                      ? 'border-forest bg-forest-soft text-ink'
                      : 'border-line bg-canvas text-muted hover:text-ink'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOperation(op)}
                    className="w-3.5 h-3.5 accent-forest rounded shrink-0"
                  />
                  <span className="truncate">{op}</span>
                </label>
              );
            })}
          </div>
          {errors.eligibleOperations && (
            <p className="text-xs text-red-700 mt-1">{errors.eligibleOperations}</p>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <label htmlFor="adm-gr-summary" className="text-sm font-medium text-ink">
              Short summary
            </label>
            <span className="font-mono text-xs text-muted tabular-nums">
              {form.summary.length}/{FIELD_LIMITS.grantSummaryMax}
            </span>
          </div>
          <textarea
            id="adm-gr-summary"
            rows={2}
            maxLength={FIELD_LIMITS.grantSummaryMax}
            value={form.summary}
            onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
            placeholder="One concise sentence shown on catalog cards."
            className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
          {errors.summary && <p className="text-xs text-red-700 mt-1">{errors.summary}</p>}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <label htmlFor="adm-gr-desc" className="text-sm font-medium text-ink">
              Full program description
            </label>
            <span className="font-mono text-xs text-muted tabular-nums">
              {form.description.length}/{FIELD_LIMITS.grantDescriptionMax}
            </span>
          </div>
          <textarea
            id="adm-gr-desc"
            rows={3}
            maxLength={FIELD_LIMITS.grantDescriptionMax}
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Detailed description of eligible expenses and program goals."
            className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
          {errors.description && <p className="text-xs text-red-700 mt-1">{errors.description}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="adm-gr-highlights" className="block text-sm font-medium text-ink mb-1.5">
              Eligibility highlights (one per line)
            </label>
            <textarea
              id="adm-gr-highlights"
              rows={3}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder="Active commercial farm&#10;20%+ projected water reduction"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label htmlFor="adm-gr-docs" className="block text-sm font-medium text-ink mb-1.5">
              Required documents (one per line)
            </label>
            <textarea
              id="adm-gr-docs"
              rows={3}
              value={docsText}
              onChange={(e) => setDocsText(e.target.value)}
              placeholder="Contractor quote&#10;Current W-9 or EIN notice"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="adm-gr-img" className="block text-sm font-medium text-ink mb-1.5">
              Image URL (optional)
            </label>
            <input
              id="adm-gr-img"
              type="text"
              maxLength={FIELD_LIMITS.grantImageUrlMax}
              value={form.imageUrl}
              onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
              placeholder="https://... or /src/assets/images/..."
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.imageUrl && <p className="text-xs text-red-700 mt-1">{errors.imageUrl}</p>}
          </div>
          <div>
            <label htmlFor="adm-gr-alt" className="block text-sm font-medium text-ink mb-1.5">
              Image alt text (optional)
            </label>
            <input
              id="adm-gr-alt"
              type="text"
              maxLength={FIELD_LIMITS.grantImageAltMax}
              value={form.imageAlt}
              onChange={(e) => setForm((p) => ({ ...p, imageAlt: e.target.value }))}
              placeholder="Describe the grant artwork image"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-line flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-sm font-medium text-ink border border-line rounded-lg hover:bg-subtle cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
          >
            {isSaving ? 'Saving…' : isEditing ? 'Save Grant' : 'Create Grant'}
          </button>
        </div>
      </form>
    </div>
  );
}
