import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ClipboardList,
  FilePlus2,
  Shield,
  Trash2,
  User,
  X,
} from 'lucide-react';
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
import {
  FIELD_LIMITS,
  STATUS_META,
  US_STATES,
  formatCurrency,
  formatDate,
  validateProfileInput,
} from '../lib/validation';

interface ClientPortalProps {
  activeTab: PortalTab;
  onChangeTab: (tab: PortalTab) => void;
  isAdmin: boolean;
  loadingData: boolean;
  profile: UserProfile | null;
  grants: GrantProgram[];
  applications: GrantApplication[];
  allApplications: GrantApplication[];
  savedGrantIds: Set<string>;
  onStartNewGrant: (grant?: GrantProgram) => void;
  onEditApplication: (app: GrantApplication) => void;
  onDeleteDraft: (appId: string) => Promise<void>;
  onWithdrawApplication: (appId: string) => Promise<void>;
  onToggleSaveGrant: (grant: GrantProgram) => void;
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
}

export function ClientPortal({
  activeTab,
  onChangeTab,
  isAdmin,
  loadingData,
  profile,
  grants,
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
}: ClientPortalProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [selectedApp, setSelectedApp] = useState<GrantApplication | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: 'delete' | 'withdraw'; id: string } | null>(null);

  // Admin review modal state
  const [reviewApp, setReviewApp] = useState<GrantApplication | null>(null);
  const [reviewStatus, setReviewStatus] = useState<Exclude<ApplicationStatus, 'draft' | 'withdrawn'>>('under_review');
  const [reviewNotes, setReviewNotes] = useState('');
  const [isUpdatingReview, setIsUpdatingReview] = useState(false);

  // Farm profile state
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
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setProfileForm({
      fullName: profile.fullName || '',
      farmName: profile.farmName || '',
      entityType: profile.entityType || 'Family LLC / Partnership',
      state: profile.state || '',
      county: profile.county || '',
      phone: profile.phone || '',
      totalAcres: profile.totalAcres ?? 0,
      primaryOperation: profile.primaryOperation || 'Mixed / Diversified',
      yearsOperating: profile.yearsOperating ?? 0,
      beginningFarmer: profile.beginningFarmer ?? false,
      organicCertified: profile.organicCertified ?? false,
    });
  }, [profile]);

  const savedPrograms = useMemo(
    () => grants.filter((g) => savedGrantIds.has(g.id)),
    [grants, savedGrantIds],
  );

  const filteredApplications = useMemo(() => {
    if (statusFilter === 'all') return applications;
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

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

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateProfileInput(profileForm);
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }
    setProfileErrors({});
    setIsSavingProfile(true);
    try {
      await onSaveProfile(profileForm);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const openReviewModal = (app: GrantApplication) => {
    setReviewApp(app);
    const initialStatus =
      app.status === 'draft' || app.status === 'withdrawn' ? 'under_review' : app.status;
    setReviewStatus(initialStatus);
    setReviewNotes(app.reviewerNotes || '');
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApp) return;
    setIsUpdatingReview(true);
    try {
      await onAdminUpdateApplication(reviewApp.id, reviewStatus, reviewNotes.slice(0, FIELD_LIMITS.reviewerNotesMax));
      setReviewApp(null);
    } finally {
      setIsUpdatingReview(false);
    }
  };

  const tabs: { id: PortalTab; label: string; icon: typeof ClipboardList }[] = [
    { id: 'applications', label: 'My Applications', icon: ClipboardList },
    { id: 'saved', label: 'Saved Grants', icon: Bookmark },
    { id: 'profile', label: 'Farm Profile', icon: User },
    ...(isAdmin ? [{ id: 'review' as PortalTab, label: 'Review Queue', icon: Shield }] : []),
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="min-w-0">
          <p className="text-xs text-muted mb-1">Applicant Workspace</p>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink tracking-tight break-words">
            {profile?.farmName || profile?.fullName || 'Grower Portal'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onStartNewGrant()}
          className="w-full min-[420px]:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <FilePlus2 className="w-4 h-4" aria-hidden="true" />
          New Application
        </button>
      </div>

      {/* 4-column Portal KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 py-5 sm:py-6 border-b border-line">
        <div className="min-w-0">
          <p className="text-xs text-muted">Total Applications</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-ink tabular-nums mt-1">
            {metrics.total}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">Active in Review</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-ink tabular-nums mt-1">
            {metrics.activeInReview}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">Approved Funding</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-forest tabular-nums mt-1 break-words">
            {formatCurrency(metrics.approvedAmount)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">Saved Programs</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-ink tabular-nums mt-1">
            {metrics.savedCount}
          </p>
        </div>
      </div>

      {/* Layout Grid: Sidebar nav + Main pane */}
      <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 pt-6 sm:pt-8">
        <aside className="lg:col-span-3 min-w-0">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-2 lg:pb-0" aria-label="Portal sections">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    isActive
                      ? 'bg-forest-soft text-forest'
                      : 'text-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="lg:col-span-9 min-w-0">
          {activeTab === 'applications' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-display text-xl font-semibold text-ink">My Applications</h2>
                <div className="flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto no-scrollbar w-full sm:w-auto max-w-full">
                  {(['all', 'draft', 'submitted', 'under_review', 'needs_info', 'approved'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          statusFilter === st
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {st === 'all' ? 'All' : STATUS_META[st].label}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {loadingData ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="h-16 bg-subtle rounded-lg animate-pulse" />
                  ))}
                </div>
              ) : filteredApplications.length === 0 ? (
                <div className="py-16 px-6 text-center bg-surface border border-line rounded-xl">
                  <p className="font-display text-lg font-semibold text-ink">
                    {applications.length === 0
                      ? 'No applications yet'
                      : 'No applications match this status'}
                  </p>
                  <p className="text-sm text-muted mt-1.5 max-w-md mx-auto">
                    {applications.length === 0
                      ? 'Select any open agricultural grant from the catalog to start a saved draft and submit online.'
                      : 'Switch back to All to inspect every application in your account.'}
                  </p>
                  {applications.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onStartNewGrant()}
                      className="mt-5 px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors cursor-pointer"
                    >
                      Start First Application
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-surface border border-line rounded-xl overflow-hidden">
                  {/* Mobile card list */}
                  <div className="md:hidden divide-y divide-line">
                    {filteredApplications.map((app) => {
                      const meta = STATUS_META[app.status];
                      const isConfirming = confirmAction?.id === app.id;
                      return (
                        <div key={app.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setSelectedApp(app)}
                                className="text-left font-medium text-sm text-ink hover:text-forest transition-colors cursor-pointer block leading-snug"
                              >
                                {app.projectTitle || 'Untitled Draft'}
                              </button>
                              <p className="text-xs text-muted mt-0.5 truncate">{app.grantTitle}</p>
                            </div>
                            <span className={`text-xs whitespace-nowrap shrink-0 ${meta.colorClass}`}>
                              {meta.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
                            <span className="font-mono font-medium text-ink tabular-nums">
                              {formatCurrency(app.requestedAmount)}
                            </span>
                            <span className="font-mono text-muted tabular-nums">
                              {app.referenceCode} · {formatDate(app.updatedAt)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-line/70 text-xs font-medium">
                            {isConfirming ? (
                              <>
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
                                  className="text-red-700 hover:underline cursor-pointer py-1"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmAction(null)}
                                  className="text-muted hover:text-ink cursor-pointer py-1"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                {app.status === 'draft' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onEditApplication(app)}
                                      className="text-forest hover:underline cursor-pointer py-1"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmAction({ type: 'delete', id: app.id })}
                                      className="text-muted hover:text-red-700 cursor-pointer py-1 inline-flex items-center gap-1"
                                      aria-label={`Delete draft ${app.referenceCode}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      Delete
                                    </button>
                                  </>
                                )}
                                {app.status === 'needs_info' && (
                                  <button
                                    type="button"
                                    onClick={() => onEditApplication(app)}
                                    className="text-harvest hover:underline cursor-pointer py-1"
                                  >
                                    Revise
                                  </button>
                                )}
                                {app.status !== 'draft' && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedApp(app)}
                                    className="text-ink hover:text-forest hover:underline cursor-pointer py-1"
                                  >
                                    View
                                  </button>
                                )}
                                {['submitted', 'under_review', 'needs_info'].includes(app.status) && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmAction({ type: 'withdraw', id: app.id })}
                                    className="text-muted hover:text-red-700 cursor-pointer py-1"
                                  >
                                    Withdraw
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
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
                </div>
              )}
            </div>
          )}

          {activeTab === 'saved' && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-semibold text-ink">Saved Grants</h2>
              {savedPrograms.length === 0 ? (
                <div className="py-16 px-6 text-center bg-surface border border-line rounded-xl">
                  <p className="font-display text-lg font-semibold text-ink">
                    No saved grants yet
                  </p>
                  <p className="text-sm text-muted mt-1.5">
                    Bookmark programs in the funding catalog to compare deadlines and start applying
                    when ready.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line bg-surface border border-line rounded-xl">
                  {savedPrograms.map((grant) => (
                    <div
                      key={grant.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-muted">
                          {grant.category}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          Closes {grant.deadlineLabel}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-ink mt-1 leading-snug">
                          {grant.title}
                        </h3>
                        <p className="font-mono text-xs text-forest tabular-nums mt-1">
                          {formatCurrency(grant.fundingMin)} – {formatCurrency(grant.fundingMax)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => onToggleSaveGrant(grant)}
                          className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 text-xs font-medium text-muted border border-line rounded-lg hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartNewGrant(grant)}
                          className="flex-1 sm:flex-none min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Apply Online
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <form
              onSubmit={handleProfileSubmit}
              className="bg-surface border border-line rounded-xl p-4 sm:p-6 lg:p-8 space-y-6"
            >
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">Farm Profile</h2>
                <p className="text-sm text-muted mt-1">
                  Stored privately in your account ({profile?.email}) and used to pre-fill new grant
                  applications.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="prof-name" className="block text-sm font-medium text-ink mb-1.5">
                    Full legal name
                  </label>
                  <input
                    id="prof-name"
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
                  <label htmlFor="prof-farm" className="block text-sm font-medium text-ink mb-1.5">
                    Farm or ranch name
                  </label>
                  <input
                    id="prof-farm"
                    type="text"
                    maxLength={FIELD_LIMITS.farmNameMax}
                    value={profileForm.farmName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, farmName: e.target.value }))}
                    placeholder="e.g., Greenridge Acres LLC"
                    className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="prof-entity" className="block text-sm font-medium text-ink mb-1.5">
                    Entity structure
                  </label>
                  <select
                    id="prof-entity"
                    value={profileForm.entityType}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, entityType: e.target.value as EntityType }))
                    }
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
                  <label htmlFor="prof-op" className="block text-sm font-medium text-ink mb-1.5">
                    Primary operation
                  </label>
                  <select
                    id="prof-op"
                    value={profileForm.primaryOperation}
                    onChange={(e) =>
                      setProfileForm((p) => ({
                        ...p,
                        primaryOperation: e.target.value as FarmOperationType,
                      }))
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

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
                <div>
                  <label htmlFor="prof-state" className="block text-sm font-medium text-ink mb-1.5">
                    State
                  </label>
                  <select
                    id="prof-state"
                    value={profileForm.state}
                    onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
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
                  <label htmlFor="prof-county" className="block text-sm font-medium text-ink mb-1.5">
                    County / Parish
                  </label>
                  <input
                    id="prof-county"
                    type="text"
                    maxLength={FIELD_LIMITS.countyMax}
                    value={profileForm.county}
                    onChange={(e) => setProfileForm((p) => ({ ...p, county: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="prof-phone" className="block text-sm font-medium text-ink mb-1.5">
                    Phone number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="(555) 234-5678"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-canvas border border-line rounded-lg text-ink"
                  />
                  {profileErrors.phone && (
                    <p className="text-xs text-red-700 mt-1">{profileErrors.phone}</p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="prof-acres" className="block text-sm font-medium text-ink mb-1.5">
                    Total managed acres
                  </label>
                  <input
                    id="prof-acres"
                    type="number"
                    min={0}
                    max={FIELD_LIMITS.maxAcres}
                    value={profileForm.totalAcres}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, totalAcres: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="prof-years" className="block text-sm font-medium text-ink mb-1.5">
                    Years in operation
                  </label>
                  <input
                    id="prof-years"
                    type="number"
                    min={0}
                    max={FIELD_LIMITS.maxYears}
                    value={profileForm.yearsOperating}
                    onChange={(e) =>
                      setProfileForm((p) => ({
                        ...p,
                        yearsOperating: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2">
                <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.beginningFarmer}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, beginningFarmer: e.target.checked }))
                    }
                    className="w-4 h-4 accent-forest rounded"
                  />
                  Beginning farmer (10 years or fewer)
                </label>
                <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.organicCertified}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, organicCertified: e.target.checked }))
                    }
                    className="w-4 h-4 accent-forest rounded"
                  />
                  USDA Certified Organic
                </label>
              </div>

              <div className="pt-5 border-t border-line flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isSavingProfile ? 'Saving Profile…' : 'Save Farm Profile'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'review' && isAdmin && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">
                  Grant Review Queue
                </h2>
                <p className="text-sm text-muted mt-1">
                  Authorized reviewer workspace for evaluating applicant submissions and issuing
                  status updates.
                </p>
              </div>

              {allApplications.length === 0 ? (
                <div className="py-16 px-6 text-center bg-surface border border-line rounded-xl">
                  <p className="text-sm font-medium text-ink">No applications submitted yet.</p>
                </div>
              ) : (
                <div className="bg-surface border border-line rounded-xl overflow-hidden">
                  {/* Mobile card list */}
                  <div className="md:hidden divide-y divide-line">
                    {allApplications.map((app) => (
                      <div key={app.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-ink truncate">
                              {app.farmName || 'Unnamed Farm'}
                            </p>
                            <p className="text-xs text-muted truncate">{app.applicantEmail}</p>
                          </div>
                          <span className={`text-xs whitespace-nowrap shrink-0 ${STATUS_META[app.status].colorClass}`}>
                            {STATUS_META[app.status].label}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm text-ink leading-snug">
                            {app.projectTitle || 'Untitled Draft'}
                          </p>
                          <p className="font-mono text-xs text-muted">{app.referenceCode}</p>
                        </div>
                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-line/70">
                          <span className="font-mono text-xs font-medium text-ink tabular-nums">
                            {formatCurrency(app.requestedAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => openReviewModal(app)}
                            className="text-xs font-medium text-forest hover:underline cursor-pointer py-1"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-line bg-canvas text-xs text-muted">
                          <th className="py-3 px-4 font-medium">Applicant / Farm</th>
                          <th className="py-3 px-4 font-medium">Project / Program</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Amount</th>
                          <th className="py-3 px-4 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line text-sm">
                        {allApplications.map((app) => (
                          <tr key={app.id} className="hover:bg-canvas/70">
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-ink">{app.farmName || 'Unnamed Farm'}</p>
                              <p className="text-xs text-muted truncate max-w-[180px]">
                                {app.applicantEmail}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="text-ink truncate max-w-[200px]">
                                {app.projectTitle || 'Untitled Draft'}
                              </p>
                              <p className="font-mono text-xs text-muted">{app.referenceCode}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className={`text-xs whitespace-nowrap ${STATUS_META[app.status].colorClass}`}>
                                {STATUS_META[app.status].label}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              {formatCurrency(app.requestedAmount)}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openReviewModal(app)}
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
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Application Detail Modal */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-[2px] p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedApp(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl p-5 sm:p-8 space-y-5 sm:space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-xs text-muted tabular-nums">
                  {selectedApp.referenceCode} · {STATUS_META[selectedApp.status].label}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-ink mt-1 break-words leading-tight">
                  {selectedApp.projectTitle || 'Untitled Draft'}
                </h3>
                <p className="text-sm text-muted mt-0.5">{selectedApp.grantTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close application details"
                className="p-2 text-muted hover:text-ink rounded-lg hover:bg-subtle cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedApp.reviewerNotes && (
              <div className="p-4 bg-forest-soft rounded-lg">
                <p className="text-xs font-semibold text-forest mb-1">Reviewer Feedback</p>
                <p className="text-sm text-ink leading-relaxed">{selectedApp.reviewerNotes}</p>
              </div>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-line text-sm">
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

            <div className="space-y-4 text-sm">
              <div>
                <p className="text-xs text-muted mb-1">Project Summary</p>
                <p className="text-ink leading-relaxed whitespace-pre-line">
                  {selectedApp.projectSummary || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted mb-1">Expected Impact</p>
                <p className="text-ink leading-relaxed whitespace-pre-line">
                  {selectedApp.expectedImpact || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted mb-1">Budget Breakdown</p>
                <p className="text-ink leading-relaxed whitespace-pre-line">
                  {selectedApp.budgetBreakdown || '—'}
                </p>
              </div>
            </div>

            {selectedApp.status === 'needs_info' && (
              <div className="pt-4 border-t border-line flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedApp;
                    setSelectedApp(null);
                    onEditApplication(target);
                  }}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover cursor-pointer"
                >
                  Revise &amp; Resubmit
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Review Decision Modal */}
      {reviewApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-[2px] p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setReviewApp(null)}
        >
          <form
            onSubmit={submitReview}
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl p-5 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono text-xs text-muted">{reviewApp.referenceCode}</p>
                <h3 className="font-display text-lg sm:text-xl font-semibold text-ink mt-1 break-words leading-tight">
                  Review: {reviewApp.projectTitle || 'Untitled Draft'}
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  {reviewApp.farmName} · {formatCurrency(reviewApp.requestedAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewApp(null)}
                aria-label="Close review modal"
                className="p-2 text-muted hover:text-ink rounded-lg hover:bg-subtle cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm text-muted bg-canvas p-4 rounded-lg border border-line max-h-40 overflow-y-auto whitespace-pre-line">
              {reviewApp.projectSummary || 'No project summary provided yet.'}
            </div>

            <div>
              <label htmlFor="rev-status" className="block text-sm font-medium text-ink mb-1.5">
                Decision status
              </label>
              <select
                id="rev-status"
                value={reviewStatus}
                onChange={(e) =>
                  setReviewStatus(e.target.value as Exclude<ApplicationStatus, 'draft' | 'withdrawn'>)
                }
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              >
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="needs_info">Action Requested (needs revision)</option>
                <option value="approved">Approved</option>
                <option value="declined">Not Selected</option>
              </select>
            </div>

            <div>
              <label htmlFor="rev-notes" className="block text-sm font-medium text-ink mb-1.5">
                Reviewer feedback (visible to applicant)
              </label>
              <textarea
                id="rev-notes"
                rows={4}
                maxLength={FIELD_LIMITS.reviewerNotesMax}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Share eligibility notes, next steps, or requested clarifications…"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
              />
            </div>

            <div className="pt-4 border-t border-line flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setReviewApp(null)}
                className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-sm font-medium text-ink border border-line rounded-lg hover:bg-subtle cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingReview}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
              >
                {isUpdatingReview ? 'Saving…' : 'Save Decision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
