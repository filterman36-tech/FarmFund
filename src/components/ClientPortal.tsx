import { useMemo, useState } from 'react';
import { Check, Search, Trash2, X } from 'lucide-react';
import {
  ENTITY_TYPES,
  FARM_OPERATION_TYPES,
  type ApplicationStatus,
  type EntityType,
  type FarmOperationType,
  type GrantApplication,
  type GrantProgram,
  type PortalTab,
  type UserProfile,
} from '../types';
import { GRANT_PROGRAMS } from '../data/grants';
import {
  FIELD_LIMITS,
  STATUS_META,
  US_STATES,
  formatCurrency,
  formatDate,
  validateProfileInput,
} from '../lib/validation';
import { formatCurrencyPrecise } from '../lib/fees';

interface ClientPortalProps {
  activeTab: PortalTab;
  onChangeTab: (tab: PortalTab) => void;
  isAdmin: boolean;
  loadingData: boolean;
  profile: UserProfile | null;
  applications: GrantApplication[];
  allApplications: GrantApplication[];
  savedGrantIds: Set<string>;
  onStartNewGrant: (grant: GrantProgram) => void;
  onEditApplication: (app: GrantApplication) => void;
  onDeleteDraft: (appId: string) => Promise<void>;
  onWithdrawApplication: (appId: string) => Promise<void>;
  onToggleSaveGrant: (grant: GrantProgram) => Promise<void>;
  onSaveProfile: (data: {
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
  }) => Promise<void>;
  onAdminUpdateApplication: (
    appId: string,
    status: Exclude<ApplicationStatus, 'draft' | 'withdrawn'>,
    reviewerNotes: string,
  ) => Promise<void>;
  onOpenWithdrawal: (app: GrantApplication) => void;
}

const REVIEW_STATUSES: Exclude<ApplicationStatus, 'draft' | 'withdrawn'>[] = [
  'submitted',
  'under_review',
  'needs_info',
  'approved',
  'declined',
];

export function ClientPortal({
  activeTab,
  onChangeTab,
  isAdmin,
  loadingData,
  profile,
  applications,
  allApplications,
  savedGrantIds,
  onStartNewGrant,
  onEditApplication,
  onDeleteDraft,
  onWithdrawApplication,
  onToggleSaveGrant,
  onSaveProfile,
  onAdminUpdateApplication,
  onOpenWithdrawal,
}: ClientPortalProps) {
  const [search, setSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState<GrantApplication | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: 'delete' | 'withdraw'; id: string } | null>(null);
  const [reviewTarget, setReviewTarget] = useState<GrantApplication | null>(null);
  const [reviewStatus, setReviewStatus] = useState<Exclude<ApplicationStatus, 'draft' | 'withdrawn'>>('under_review');
  const [reviewNotes, setReviewNotes] = useState('');
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSaving, setProfileSaving] = useState(false);

  const [profileForm, setProfileForm] = useState({
    fullName: profile?.fullName || '',
    farmName: profile?.farmName || '',
    entityType: (profile?.entityType || 'Family LLC / Partnership') as EntityType,
    state: profile?.state || '',
    county: profile?.county || '',
    phone: profile?.phone || '',
    totalAcres: profile?.totalAcres ?? 0,
    primaryOperation: (profile?.primaryOperation || 'Mixed / Diversified') as FarmOperationType,
    yearsOperating: profile?.yearsOperating ?? 0,
    beginningFarmer: profile?.beginningFarmer ?? false,
    organicCertified: profile?.organicCertified ?? false,
  });

  const savedPrograms = useMemo(
    () => GRANT_PROGRAMS.filter((g) => savedGrantIds.has(g.id)),
    [savedGrantIds],
  );

  const filteredApplications = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return applications;
    return applications.filter(
      (a) =>
        a.projectTitle.toLowerCase().includes(term) ||
        a.referenceCode.toLowerCase().includes(term) ||
        a.grantTitle.toLowerCase().includes(term),
    );
  }, [applications, search]);

  const metrics = useMemo(() => {
    const activeInReview = applications.filter((a) =>
      ['submitted', 'under_review', 'needs_info'].includes(a.status),
    ).length;
    const approvedAmount = applications
      .filter((a) => a.status === 'approved')
      .reduce((sum, a) => sum + a.requestedAmount, 0);
    return {
      total: applications.length,
      activeInReview,
      approvedAmount,
      savedCount: savedPrograms.length,
    };
  }, [applications, savedPrograms.length]);

  const handleSaveProfile = async () => {
    const errors = validateProfileInput({
      fullName: profileForm.fullName,
      farmName: profileForm.farmName,
      phone: profileForm.phone,
      totalAcres: profileForm.totalAcres,
      yearsOperating: profileForm.yearsOperating,
      primaryOperation: profileForm.primaryOperation,
    });
    if (Object.keys(errors).length > 0) {
      setProfileErrors(errors);
      return;
    }
    setProfileErrors({});
    setProfileSaving(true);
    try {
      await onSaveProfile(profileForm);
    } finally {
      setProfileSaving(false);
    }
  };

  const openReview = (app: GrantApplication) => {
    setReviewTarget(app);
    setReviewStatus(
      app.status === 'draft' || app.status === 'withdrawn' ? 'under_review' : app.status,
    );
    setReviewNotes(app.reviewerNotes || '');
  };

  const tabs: { id: PortalTab; label: string; hidden?: boolean }[] = [
    { id: 'applications', label: 'Applications' },
    { id: 'saved', label: 'Saved grants' },
    { id: 'profile', label: 'Farm profile' },
    { id: 'review', label: 'Review queue', hidden: !isAdmin },
  ];

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 sm:py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-semibold text-ink tracking-tight">Grower Portal</h1>
        <p className="text-sm text-muted mt-1">
          Track applications, manage saved programs, and keep your farm profile current.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        {[
          { label: 'Applications', value: String(metrics.total) },
          { label: 'In review', value: String(metrics.activeInReview) },
          { label: 'Approved funding', value: formatCurrency(metrics.approvedAmount) },
          { label: 'Saved grants', value: String(metrics.savedCount) },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-surface border border-line rounded-lg px-4 py-3">
            <p className="text-xs text-muted">{kpi.label}</p>
            <p className="font-mono text-lg font-medium text-ink tabular-nums mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      <nav aria-label="Portal sections" className="flex gap-1.5 border-b border-line mb-6 overflow-x-auto">
        {tabs
          .filter((t) => !t.hidden)
          .map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-4 py-2.5 text-sm font-medium rounded-t-lg whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-forest border-b-2 border-forest -mb-px' : 'text-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
      </nav>

      {loadingData && <p className="text-sm text-muted mb-4">Loading…</p>}

      {activeTab === 'applications' && (
        <section>
          <div className="relative mb-4">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by project, reference, or program"
              className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
            />
          </div>

          {filteredApplications.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center">
              <p className="text-sm text-ink font-medium">No applications yet</p>
              <p className="text-xs text-muted mt-1 mb-4">
                Browse the grant catalog to start your first filing.
              </p>
              <button
                type="button"
                onClick={() => onStartNewGrant(GRANT_PROGRAMS[0])}
                className="px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors cursor-pointer"
              >
                Start an application
              </button>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-xs text-muted">
                    <th className="py-3 px-4 font-medium">Reference / Project</th>
                    <th className="py-3 px-4 font-medium">Program</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Requested</th>
                    <th className="py-3 px-4 font-medium text-right">Updated</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filteredApplications.map((app) => {
                    const meta = STATUS_META[app.status];
                    const isConfirming = confirmAction?.id === app.id;
                    return (
                      <tr key={app.id} className="hover:bg-canvas/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => setSelectedApp(app)}
                            className="text-left font-medium text-ink hover:text-forest transition-colors cursor-pointer block"
                          >
                            {app.projectTitle || 'Untitled Draft'}
                          </button>
                          <span className="font-mono text-xs text-muted tabular-nums">
                            {app.referenceCode}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted max-w-[180px] truncate">
                          {app.grantTitle}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`text-xs whitespace-nowrap ${meta.colorClass}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-ink text-right tabular-nums whitespace-nowrap">
                          {formatCurrency(app.requestedAmount)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-muted text-right tabular-nums whitespace-nowrap">
                          {formatDate(app.updatedAt)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <span className="inline-flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (confirmAction.type === 'delete') {
                                    await onDeleteDraft(app.id);
                                  } else {
                                    await onWithdrawApplication(app.id);
                                  }
                                  setConfirmAction(null);
                                }}
                                className="font-medium text-red-700 hover:underline cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmAction(null)}
                                className="text-muted hover:text-ink cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-3 text-xs font-medium">
                              {app.status === 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => onOpenWithdrawal(app)}
                                  className="text-forest hover:underline cursor-pointer"
                                >
                                  {app.feeStatus === 'paid'
                                    ? app.fundsReleased
                                      ? 'Released'
                                      : 'Release'
                                    : 'Withdraw'}
                                </button>
                              )}
                              {app.status === 'draft' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onEditApplication(app)}
                                    className="text-forest hover:underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmAction({ type: 'delete', id: app.id })}
                                    className="text-muted hover:text-red-700 cursor-pointer"
                                    aria-label={`Delete draft ${app.referenceCode}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </>
                              )}
                              {app.status === 'needs_info' && (
                                <button
                                  type="button"
                                  onClick={() => onEditApplication(app)}
                                  className="text-harvest hover:underline cursor-pointer"
                                >
                                  Revise
                                </button>
                              )}
                              {app.status !== 'draft' && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedApp(app)}
                                  className="text-ink hover:text-forest hover:underline cursor-pointer"
                                >
                                  View
                                </button>
                              )}
                              {['submitted', 'under_review', 'needs_info'].includes(app.status) && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmAction({ type: 'withdraw', id: app.id })}
                                  className="text-muted hover:text-red-700 cursor-pointer"
                                >
                                  Withdraw
                                </button>
                              )}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'saved' && (
        <section>
          {savedPrograms.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center">
              <p className="text-sm text-ink font-medium">Nothing saved yet</p>
              <p className="text-xs text-muted mt-1">
                Save programs from the catalog to keep them here.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {savedPrograms.map((program) => (
                <div key={program.id} className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-xs text-muted font-mono">{program.code}</p>
                  <h3 className="font-display text-base font-semibold text-ink mt-1">
                    {program.title}
                  </h3>
                  <p className="text-xs text-muted mt-1.5">
                    {formatCurrency(program.fundingMin)} – {formatCurrency(program.fundingMax)} ·{' '}
                    {program.deadlineLabel}
                  </p>
                  <div className="flex items-center gap-3 mt-4 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => onStartNewGrant(program)}
                      className="px-3.5 py-2 text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors cursor-pointer"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSaveGrant(program)}
                      className="text-muted hover:text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'profile' && (
        <section className="bg-surface border border-line rounded-xl p-6 sm:p-8 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Farm profile</h2>
            <p className="text-sm text-muted mt-1">Used to pre-fill new applications.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="cp-name" className="block text-sm font-medium text-ink mb-1.5">
                Full name
              </label>
              <input
                id="cp-name"
                type="text"
                maxLength={FIELD_LIMITS.fullNameMax}
                value={profileForm.fullName}
                onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              />
              {profileErrors.fullName && (
                <p className="text-xs text-red-700 mt-1">{profileErrors.fullName}</p>
              )}
            </div>

            <div>
              <label htmlFor="cp-farm" className="block text-sm font-medium text-ink mb-1.5">
                Farm name
              </label>
              <input
                id="cp-farm"
                type="text"
                maxLength={FIELD_LIMITS.farmNameMax}
                value={profileForm.farmName}
                onChange={(e) => setProfileForm((p) => ({ ...p, farmName: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              />
            </div>

            <div>
              <label htmlFor="cp-entity" className="block text-sm font-medium text-ink mb-1.5">
                Entity type
              </label>
              <select
                id="cp-entity"
                value={profileForm.entityType}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, entityType: e.target.value as EntityType }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              >
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cp-op" className="block text-sm font-medium text-ink mb-1.5">
                Primary operation
              </label>
              <select
                id="cp-op"
                value={profileForm.primaryOperation}
                onChange={(e) =>
                  setProfileForm((p) => ({
                    ...p,
                    primaryOperation: e.target.value as FarmOperationType,
                  }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              >
                {FARM_OPERATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cp-state" className="block text-sm font-medium text-ink mb-1.5">
                State
              </label>
              <select
                id="cp-state"
                value={profileForm.state}
                onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              >
                <option value="">Select state…</option>
                {US_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cp-county" className="block text-sm font-medium text-ink mb-1.5">
                County
              </label>
              <input
                id="cp-county"
                type="text"
                maxLength={FIELD_LIMITS.countyMax}
                value={profileForm.county}
                onChange={(e) => setProfileForm((p) => ({ ...p, county: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              />
            </div>

            <div>
              <label htmlFor="cp-phone" className="block text-sm font-medium text-ink mb-1.5">
                Phone
              </label>
              <input
                id="cp-phone"
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                value={profileForm.phone}
                onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
              />
              {profileErrors.phone && (
                <p className="text-xs text-red-700 mt-1">{profileErrors.phone}</p>
              )}
            </div>

            <div>
              <label htmlFor="cp-acres" className="block text-sm font-medium text-ink mb-1.5">
                Total acres
              </label>
              <input
                id="cp-acres"
                type="number"
                min={0}
                max={FIELD_LIMITS.maxAcres}
                value={profileForm.totalAcres}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, totalAcres: Number(e.target.value) || 0 }))
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
              />
              {profileErrors.totalAcres && (
                <p className="text-xs text-red-700 mt-1">{profileErrors.totalAcres}</p>
              )}
            </div>

            <div>
              <label htmlFor="cp-years" className="block text-sm font-medium text-ink mb-1.5">
                Years operating
              </label>
              <input
                id="cp-years"
                type="number"
                min={0}
                max={FIELD_LIMITS.maxYears}
                value={profileForm.yearsOperating}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, yearsOperating: Number(e.target.value) || 0 }))
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={profileForm.beginningFarmer}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, beginningFarmer: e.target.checked }))
                }
                className="w-4 h-4 accent-forest rounded"
              />
              Beginning farmer
            </label>
            <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={profileForm.organicCertified}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, organicCertified: e.target.checked }))
                }
                className="w-4 h-4 accent-forest rounded"
              />
              Organic certified
            </label>
          </div>

          <button
            type="button"
            disabled={profileSaving}
            onClick={handleSaveProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            {profileSaving ? 'Saving…' : 'Save profile'}
          </button>
        </section>
      )}

      {activeTab === 'review' && isAdmin && (
        <section>
          {allApplications.length === 0 ? (
            <div className="bg-surface border border-line rounded-xl p-10 text-center">
              <p className="text-sm text-ink font-medium">Queue empty</p>
              <p className="text-xs text-muted mt-1">Submitted applications will appear here.</p>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-xs text-muted">
                    <th className="py-3 px-4 font-medium">Farm</th>
                    <th className="py-3 px-4 font-medium">Applicant</th>
                    <th className="py-3 px-4 font-medium">Project</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Requested</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {allApplications.map((app) => (
                    <tr key={app.id} className="hover:bg-canvas/70 transition-colors">
                      <td className="py-3.5 px-4 text-ink">{app.farmName || '—'}</td>
                      <td className="py-3.5 px-4 text-xs text-muted">{app.applicantEmail}</td>
                      <td className="py-3.5 px-4">
                        <span className="text-ink">{app.projectTitle || 'Untitled'}</span>
                        <span className="block font-mono text-xs text-muted tabular-nums">
                          {app.referenceCode}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-xs whitespace-nowrap ${STATUS_META[app.status].colorClass}`}>
                          {STATUS_META[app.status].label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-ink text-right tabular-nums">
                        {formatCurrency(app.requestedAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openReview(app)}
                          className="text-xs font-medium text-forest hover:underline cursor-pointer"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelectedApp(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-detail-title"
            className="w-full max-w-lg bg-surface border border-line rounded-xl p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 id="app-detail-title" className="font-display text-lg font-semibold text-ink">
                  {selectedApp.projectTitle || 'Untitled Draft'}
                </h2>
                <p className="font-mono text-xs text-muted mt-1 tabular-nums">
                  {selectedApp.referenceCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close"
                className="text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-muted mb-4">
              {STATUS_META[selectedApp.status].description}
            </p>

            <dl className="grid grid-cols-2 gap-4 py-4 border-y border-line text-sm">
              <div>
                <dt className="text-xs text-muted">Requested Amount</dt>
                <dd className="font-mono font-medium text-ink tabular-nums mt-0.5">
                  {formatCurrency(selectedApp.requestedAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Grower Cost-Share</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {formatCurrency(selectedApp.matchingAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Authorization fee (2.5%)</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {selectedApp.feeStatus === 'paid'
                    ? formatCurrencyPrecise(selectedApp.authorizationFeeCents)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Total charged</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {selectedApp.feeStatus === 'paid'
                    ? formatCurrencyPrecise(selectedApp.totalChargeCents)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Farm &amp; Location</dt>
                <dd className="text-ink mt-0.5">
                  {selectedApp.farmName || '—'} ({selectedApp.county}, {selectedApp.state})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Submitted</dt>
                <dd className="font-mono text-ink tabular-nums mt-0.5">
                  {formatDate(selectedApp.submittedAt)}
                </dd>
              </div>
            </dl>

            {selectedApp.projectSummary && (
              <div className="mt-4">
                <p className="text-xs text-muted mb-1">Summary</p>
                <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                  {selectedApp.projectSummary}
                </p>
              </div>
            )}

            {selectedApp.reviewerNotes && (
              <div className="mt-4 p-3.5 bg-harvest-soft border border-harvest/25 rounded-lg">
                <p className="text-xs font-semibold text-harvest mb-1">Reviewer notes</p>
                <p className="text-sm text-ink leading-relaxed">{selectedApp.reviewerNotes}</p>
              </div>
            )}

            {selectedApp.status === 'approved' && (
              <button
                type="button"
                onClick={() => {
                  onOpenWithdrawal(selectedApp);
                  setSelectedApp(null);
                }}
                className="w-full mt-5 px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors cursor-pointer"
              >
                {selectedApp.feeStatus === 'paid'
                  ? selectedApp.fundsReleased
                    ? 'Funds released'
                    : 'Release grant funds'
                  : 'Withdraw grant funds'}
              </button>
            )}
          </div>
        </div>
      )}

      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setReviewTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-title"
            className="w-full max-w-md bg-surface border border-line rounded-xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <h2 id="review-title" className="font-display text-lg font-semibold text-ink">
                Review decision
              </h2>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                aria-label="Close"
                className="text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-ink mb-4">{reviewTarget.projectTitle || 'Untitled'}</p>

            <label htmlFor="review-status" className="block text-sm font-medium text-ink mb-1.5">
              Status
            </label>
            <select
              id="review-status"
              value={reviewStatus}
              onChange={(e) =>
                setReviewStatus(e.target.value as Exclude<ApplicationStatus, 'draft' | 'withdrawn'>)
              }
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink mb-4"
            >
              {REVIEW_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>

            <label htmlFor="review-notes" className="block text-sm font-medium text-ink mb-1.5">
              Reviewer notes
            </label>
            <textarea
              id="review-notes"
              rows={4}
              maxLength={FIELD_LIMITS.reviewerNotesMax}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink resize-y mb-4"
            />

            <button
              type="button"
              onClick={async () => {
                await onAdminUpdateApplication(reviewTarget.id, reviewStatus, reviewNotes);
                setReviewTarget(null);
              }}
              className="w-full px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors cursor-pointer"
            >
              Save decision
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
