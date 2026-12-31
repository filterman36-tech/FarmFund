import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ENTITY_TYPES,
  FARM_OPERATION_TYPES,
  type EntityType,
  type FarmOperationType,
  type UserProfile,
} from '../types';
import {
  FIELD_LIMITS,
  US_STATES,
  validateAdminUserInput,
  type AdminUserInput,
} from '../lib/validation';

interface AdminUserModalProps {
  isOpen: boolean;
  editingUser: UserProfile | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: AdminUserInput, existingUid: string | null) => Promise<void>;
}

function buildInitialState(editingUser: UserProfile | null): AdminUserInput {
  if (editingUser) {
    return {
      uid: editingUser.uid,
      email: editingUser.email || '',
      fullName: editingUser.fullName || '',
      farmName: editingUser.farmName || '',
      entityType: editingUser.entityType || 'Family LLC / Partnership',
      state: editingUser.state || '',
      county: editingUser.county || '',
      phone: editingUser.phone || '',
      totalAcres: editingUser.totalAcres ?? 0,
      primaryOperation: editingUser.primaryOperation || 'Mixed / Diversified',
      yearsOperating: editingUser.yearsOperating ?? 0,
      beginningFarmer: editingUser.beginningFarmer ?? false,
      organicCertified: editingUser.organicCertified ?? false,
    };
  }
  return {
    uid: '',
    email: '',
    fullName: '',
    farmName: '',
    entityType: 'Family LLC / Partnership',
    state: '',
    county: '',
    phone: '',
    totalAcres: 0,
    primaryOperation: 'Mixed / Diversified',
    yearsOperating: 0,
    beginningFarmer: false,
    organicCertified: false,
  };
}

export function AdminUserModal({
  isOpen,
  editingUser,
  isSaving,
  onClose,
  onSave,
}: AdminUserModalProps) {
  const [form, setForm] = useState<AdminUserInput>(() => buildInitialState(editingUser));
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialState(editingUser));
      setErrors({});
    }
  }, [isOpen, editingUser]);

  if (!isOpen) return null;

  const isCreating = !editingUser;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateAdminUserInput(form, isCreating);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    await onSave(form, editingUser?.uid ?? null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-[2px] p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-user-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl p-5 sm:p-8 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
          <div className="min-w-0">
            <h2
              id="admin-user-modal-title"
              className="font-display text-xl sm:text-2xl font-semibold text-ink leading-tight"
            >
              {isCreating ? 'Add User Profile' : 'Edit User Profile'}
            </h2>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              {isCreating
                ? 'Creates a grower profile record in the database. Sign-in credentials are still managed through Google Authentication.'
                : `Updating profile record ${editingUser.uid}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close user modal"
            className="p-2 text-muted hover:text-ink hover:bg-subtle rounded-lg shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isCreating && (
          <div>
            <label htmlFor="adm-usr-uid" className="block text-sm font-medium text-ink mb-1.5">
              Custom User ID (optional)
            </label>
            <input
              id="adm-usr-uid"
              type="text"
              maxLength={FIELD_LIMITS.idMax}
              value={form.uid || ''}
              onChange={(e) => setForm((p) => ({ ...p, uid: e.target.value }))}
              placeholder="Leave blank to generate automatically"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.uid && <p className="text-xs text-red-700 mt-1">{errors.uid}</p>}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="adm-usr-name" className="block text-sm font-medium text-ink mb-1.5">
              Full legal name
            </label>
            <input
              id="adm-usr-name"
              type="text"
              maxLength={FIELD_LIMITS.fullNameMax}
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              placeholder="e.g., Clara Bennett"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.fullName && <p className="text-xs text-red-700 mt-1">{errors.fullName}</p>}
          </div>
          <div>
            <label htmlFor="adm-usr-email" className="block text-sm font-medium text-ink mb-1.5">
              Email address
            </label>
            <input
              id="adm-usr-email"
              type="email"
              maxLength={FIELD_LIMITS.emailMax}
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="grower@example.com"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="adm-usr-farm" className="block text-sm font-medium text-ink mb-1.5">
              Farm or ranch name
            </label>
            <input
              id="adm-usr-farm"
              type="text"
              maxLength={FIELD_LIMITS.farmNameMax}
              value={form.farmName}
              onChange={(e) => setForm((p) => ({ ...p, farmName: e.target.value }))}
              placeholder="e.g., Red Barn Produce LLC"
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.farmName && <p className="text-xs text-red-700 mt-1">{errors.farmName}</p>}
          </div>
          <div>
            <label htmlFor="adm-usr-phone" className="block text-sm font-medium text-ink mb-1.5">
              Contact phone
            </label>
            <input
              id="adm-usr-phone"
              type="tel"
              maxLength={FIELD_LIMITS.phoneMax}
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="(555) 234-5678"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
            />
            {errors.phone && <p className="text-xs text-red-700 mt-1">{errors.phone}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="adm-usr-entity" className="block text-sm font-medium text-ink mb-1.5">
              Entity structure
            </label>
            <select
              id="adm-usr-entity"
              value={form.entityType}
              onChange={(e) => setForm((p) => ({ ...p, entityType: e.target.value as EntityType }))}
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              {ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-usr-op" className="block text-sm font-medium text-ink mb-1.5">
              Primary operation
            </label>
            <select
              id="adm-usr-op"
              value={form.primaryOperation}
              onChange={(e) =>
                setForm((p) => ({ ...p, primaryOperation: e.target.value as FarmOperationType }))
              }
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              {FARM_OPERATION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="adm-usr-state" className="block text-sm font-medium text-ink mb-1.5">
              State
            </label>
            <select
              id="adm-usr-state"
              value={form.state}
              onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            >
              <option value="">Select state…</option>
              {US_STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="adm-usr-acres" className="block text-sm font-medium text-ink mb-1.5">
              Acres
            </label>
            <input
              id="adm-usr-acres"
              type="number"
              min={0}
              max={FIELD_LIMITS.maxAcres}
              value={form.totalAcres}
              onChange={(e) =>
                setForm((p) => ({ ...p, totalAcres: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
          <div>
            <label htmlFor="adm-usr-years" className="block text-sm font-medium text-ink mb-1.5">
              Years
            </label>
            <input
              id="adm-usr-years"
              type="number"
              min={0}
              max={FIELD_LIMITS.maxYears}
              value={form.yearsOperating}
              onChange={(e) =>
                setForm((p) => ({ ...p, yearsOperating: Math.max(0, Number(e.target.value) || 0) }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
            />
          </div>
        </div>

        <div>
          <label htmlFor="adm-usr-county" className="block text-sm font-medium text-ink mb-1.5">
            County / Parish
          </label>
          <input
            id="adm-usr-county"
            type="text"
            maxLength={FIELD_LIMITS.countyMax}
            value={form.county}
            onChange={(e) => setForm((p) => ({ ...p, county: e.target.value }))}
            placeholder="e.g., Dane County"
            className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
          />
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.beginningFarmer}
              onChange={(e) => setForm((p) => ({ ...p, beginningFarmer: e.target.checked }))}
              className="w-4 h-4 accent-forest rounded"
            />
            Beginning farmer
          </label>
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.organicCertified}
              onChange={(e) => setForm((p) => ({ ...p, organicCertified: e.target.checked }))}
              className="w-4 h-4 accent-forest rounded"
            />
            USDA Certified Organic
          </label>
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
            {isSaving ? 'Saving…' : isCreating ? 'Create User' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
