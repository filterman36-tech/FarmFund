import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  MailCheck,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sprout,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ENTITY_TYPES,
  GRANT_CATEGORIES,
  type AdminTab,
  type ApplicationStatus,
  type EntityType,
  type GrantApplication,
  type GrantCategory,
  type GrantProgram,
  type UserProfile,
} from '../types';
import { ADMIN_EMAIL } from '../lib/firebase';
import {
  FIELD_LIMITS,
  STATUS_META,
  formatCurrency,
  formatDate,
  type AdminUserInput,
  type GrantProgramInput,
} from '../lib/validation';
import { AdminUserModal } from './AdminUserModal';
import { AdminGrantModal } from './AdminGrantModal';

interface AdminPanelProps {
  currentAdminUid: string;
  activeTab: AdminTab;
  onChangeTab: (tab: AdminTab) => void;
  users: UserProfile[];
  grants: GrantProgram[];
  grantsFromFirestore: boolean;
  applications: GrantApplication[];
  loading: boolean;
  onBackToPortal: () => void;
  onRefresh: () => Promise<void>;
  onSaveUser: (input: AdminUserInput, existingUid: string | null) => Promise<void>;
  onDeleteUser: (uid: string) => Promise<void>;
  onSaveGrant: (input: GrantProgramInput, isEditing: boolean) => Promise<void>;
  onDeleteGrant: (grantId: string) => Promise<void>;
  onSeedStarterGrants: () => Promise<void>;
  onUpdateApplication: (
    appId: string,
    status: Exclude<ApplicationStatus, 'draft' | 'withdrawn'>,
    reviewerNotes: string,
  ) => Promise<void>;
  onChangeAdminPassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  onSendAdminPasswordReset: () => Promise<{ ok: boolean; error?: string }>;
}

export function AdminPanel({
  currentAdminUid,
  activeTab,
  onChangeTab,
  users,
  grants,
  grantsFromFirestore,
  applications,
  loading,
  onBackToPortal,
  onRefresh,
  onSaveUser,
  onDeleteUser,
  onSaveGrant,
  onDeleteGrant,
  onSeedStarterGrants,
  onUpdateApplication,
  onChangeAdminPassword,
  onSendAdminPasswordReset,
}: AdminPanelProps) {
  // Search & filter state
  const [userSearch, setUserSearch] = useState('');
  const [userEntityFilter, setUserEntityFilter] = useState<'All' | EntityType>('All');
  const [grantSearch, setGrantSearch] = useState('');
  const [grantCategoryFilter, setGrantCategoryFilter] = useState<'All' | GrantCategory>('All');
  const [appSearch, setAppSearch] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | ApplicationStatus>('all');

  // CRUD modals & confirmations
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const [grantModalOpen, setGrantModalOpen] = useState(false);
  const [editingGrant, setEditingGrant] = useState<GrantProgram | null>(null);
  const [savingGrant, setSavingGrant] = useState(false);
  const [confirmDeleteGrantId, setConfirmDeleteGrantId] = useState<string | null>(null);
  const [seedingGrants, setSeedingGrants] = useState(false);

  // Application review modal
  const [reviewApp, setReviewApp] = useState<GrantApplication | null>(null);
  const [reviewStatus, setReviewStatus] =
    useState<Exclude<ApplicationStatus, 'draft' | 'withdrawn'>>('under_review');
  const [reviewNotes, setReviewNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Admin password reset & change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [resetEmailBusy, setResetEmailBusy] = useState(false);
  const [resetEmailMessage, setResetEmailMessage] = useState<string | null>(null);
  const [resetEmailError, setResetEmailError] = useState<string | null>(null);

  const pendingCount = useMemo(
    () =>
      applications.filter((a) => ['submitted', 'under_review', 'needs_info'].includes(a.status))
        .length,
    [applications],
  );

  const approvedTotal = useMemo(
    () =>
      applications
        .filter((a) => a.status === 'approved')
        .reduce((sum, a) => sum + a.requestedAmount, 0),
    [applications],
  );

  const applicationCountByUid = useMemo(() => {
    const map = new Map<string, number>();
    for (const app of applications) {
      map.set(app.applicantUid, (map.get(app.applicantUid) || 0) + 1);
    }
    return map;
  }, [applications]);

  const categoryBreakdown = useMemo(() => {
    return GRANT_CATEGORIES.map((category) => ({
      category,
      count: grants.filter((g) => g.category === category).length,
    }));
  }, [grants]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userEntityFilter !== 'All' && u.entityType !== userEntityFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.farmName.toLowerCase().includes(q) ||
        u.state.toLowerCase().includes(q) ||
        u.county.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userEntityFilter]);

  const filteredGrants = useMemo(() => {
    const q = grantSearch.trim().toLowerCase();
    return grants
      .filter((g) => {
        if (grantCategoryFilter !== 'All' && g.category !== grantCategoryFilter) return false;
        if (!q) return true;
        return (
          g.title.toLowerCase().includes(q) ||
          g.code.toLowerCase().includes(q) ||
          g.sponsor.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [grants, grantSearch, grantCategoryFilter]);

  const filteredApplications = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return applications.filter((a) => {
      if (appStatusFilter !== 'all' && a.status !== appStatusFilter) return false;
      if (!q) return true;
      return (
        a.projectTitle.toLowerCase().includes(q) ||
        a.farmName.toLowerCase().includes(q) ||
        a.applicantEmail.toLowerCase().includes(q) ||
        a.referenceCode.toLowerCase().includes(q) ||
        a.grantTitle.toLowerCase().includes(q)
      );
    });
  }, [applications, appSearch, appStatusFilter]);

  const handleOpenNewUser = () => {
    setEditingUser(null);
    setUserModalOpen(true);
  };

  const handleOpenEditUser = (u: UserProfile) => {
    setEditingUser(u);
    setUserModalOpen(true);
  };

  const handleSubmitUser = async (input: AdminUserInput, existingUid: string | null) => {
    setSavingUser(true);
    try {
      await onSaveUser(input, existingUid);
      setUserModalOpen(false);
      setEditingUser(null);
    } finally {
      setSavingUser(false);
    }
  };

  const handleOpenNewGrant = () => {
    setEditingGrant(null);
    setGrantModalOpen(true);
  };

  const handleOpenEditGrant = (g: GrantProgram) => {
    setEditingGrant(g);
    setGrantModalOpen(true);
  };

  const handleSubmitGrant = async (input: GrantProgramInput, isEditing: boolean) => {
    setSavingGrant(true);
    try {
      await onSaveGrant(input, isEditing);
      setGrantModalOpen(false);
      setEditingGrant(null);
    } finally {
      setSavingGrant(false);
    }
  };

  const handleSeed = async () => {
    setSeedingGrants(true);
    try {
      await onSeedStarterGrants();
    } finally {
      setSeedingGrants(false);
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
    setSavingReview(true);
    try {
      await onUpdateApplication(
        reviewApp.id,
        reviewStatus,
        reviewNotes.slice(0, FIELD_LIMITS.reviewerNotesMax),
      );
      setReviewApp(null);
    } finally {
      setSavingReview(false);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setPasswordBusy(true);
    try {
      const result = await onChangeAdminPassword(currentPassword, newPassword);
      if (result.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setPasswordSuccess('Administrator password updated successfully.');
      } else {
        setPasswordError(result.error || 'Could not update password.');
      }
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    setResetEmailError(null);
    setResetEmailMessage(null);
    setResetEmailBusy(true);
    try {
      const result = await onSendAdminPasswordReset();
      if (result.ok) {
        setResetEmailMessage(`Password reset link sent to ${ADMIN_EMAIL}.`);
      } else {
        setResetEmailError(result.error || 'Could not send reset email.');
      }
    } finally {
      setResetEmailBusy(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users, count: users.length },
    { id: 'grants', label: 'Grants', icon: Sprout, count: grants.length },
    { id: 'applications', label: 'Applications', icon: ClipboardList, count: applications.length },
    { id: 'security', label: 'Security', icon: KeyRound },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-line">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Portal
          </button>
          <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink tracking-tight">
            Admin Panel
          </h1>
          <p className="text-sm text-muted mt-1">
            Manage registered grower profiles, grant programs, and review decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-ink border border-line bg-surface rounded-lg hover:bg-subtle disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNewUser}
            className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-ink border border-line bg-surface rounded-lg hover:bg-subtle whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New User
          </button>
          <button
            type="button"
            onClick={handleOpenNewGrant}
            className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Grant
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 py-5 sm:py-6 border-b border-line">
        <div className="min-w-0">
          <p className="text-xs text-muted">Registered Users</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-ink tabular-nums mt-1">
            {users.length}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">Grant Programs</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-ink tabular-nums mt-1">
            {grants.length}
          </p>
          <p className="text-xs text-muted mt-0.5">
            {grantsFromFirestore ? 'Synced to database' : 'Starter catalog'}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">Pending Review</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-harvest tabular-nums mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted">Approved Awards</p>
          <p className="font-mono text-xl sm:text-2xl font-medium text-forest tabular-nums mt-1 break-words">
            {formatCurrency(approvedTotal)}
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <nav
        aria-label="Admin panel sections"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 py-4 border-b border-line"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-forest-soft text-forest'
                  : 'text-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono text-xs opacity-75 tabular-nums">{tab.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Section */}
      <div className="pt-6 sm:pt-8">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <section className="lg:col-span-7 space-y-6 min-w-0">
              <div className="bg-surface border border-line rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Recent Applications
                  </h2>
                  <button
                    type="button"
                    onClick={() => onChangeTab('applications')}
                    className="text-xs font-medium text-forest hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                {applications.length === 0 ? (
                  <p className="p-6 text-sm text-muted">No applications submitted yet.</p>
                ) : (
                  <div className="divide-y divide-line">
                    {applications.slice(0, 5).map((app) => (
                      <div
                        key={app.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate">
                            {app.projectTitle || 'Untitled Draft'}
                          </p>
                          <p className="text-xs text-muted truncate">
                            {app.farmName || app.applicantEmail} ·{' '}
                            <span className="font-mono">{app.referenceCode}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`text-xs ${STATUS_META[app.status].colorClass}`}>
                            {STATUS_META[app.status].label}
                          </span>
                          <button
                            type="button"
                            onClick={() => openReviewModal(app)}
                            className="text-xs font-medium text-forest hover:underline cursor-pointer"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-surface border border-line rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-ink">Recent Users</h2>
                  <button
                    type="button"
                    onClick={() => onChangeTab('users')}
                    className="text-xs font-medium text-forest hover:underline cursor-pointer"
                  >
                    Manage users
                  </button>
                </div>
                {users.length === 0 ? (
                  <p className="p-6 text-sm text-muted">No registered user profiles yet.</p>
                ) : (
                  <div className="divide-y divide-line">
                    {users.slice(0, 5).map((u) => (
                      <div
                        key={u.uid}
                        className="px-5 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate">{u.fullName}</p>
                          <p className="text-xs text-muted truncate">
                            {u.email}
                            {u.farmName ? ` · ${u.farmName}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenEditUser(u)}
                          className="text-xs font-medium text-forest hover:underline shrink-0 cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <aside className="lg:col-span-5 space-y-6 min-w-0">
              <div className="bg-surface border border-line rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Grants by Category
                  </h2>
                  <button
                    type="button"
                    onClick={() => onChangeTab('grants')}
                    className="text-xs font-medium text-forest hover:underline cursor-pointer"
                  >
                    Manage grants
                  </button>
                </div>
                <div className="divide-y divide-line">
                  {categoryBreakdown.map((item) => (
                    <div
                      key={item.category}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <span className="text-ink">{item.category}</span>
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {item.count} {item.count === 1 ? 'program' : 'programs'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {!grantsFromFirestore && (
                <div className="bg-forest-soft border border-forest/20 rounded-xl p-5 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Database className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        Initialize Live Grants Catalog
                      </p>
                      <p className="text-xs text-muted mt-1 leading-relaxed">
                        The public directory is currently showing the 8 bundled starter grants.
                        Import them into Firestore to edit or delete them live.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={seedingGrants}
                    onClick={handleSeed}
                    className="w-full min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                  >
                    {seedingGrants ? 'Importing…' : `Import ${grants.length} Starter Grants`}
                  </button>
                </div>
              )}
            </aside>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search
                    className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, farm, state"
                    aria-label="Search users"
                    className="w-full pl-9 pr-3.5 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
                  />
                </div>
                <select
                  value={userEntityFilter}
                  onChange={(e) => setUserEntityFilter(e.target.value as 'All' | EntityType)}
                  aria-label="Filter users by entity type"
                  className="px-3.5 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
                >
                  <option value="All">All Entities</option>
                  {ENTITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleOpenNewUser}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add User
              </button>
            </div>

            {loading && users.length === 0 ? (
              <div className="space-y-3">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-16 bg-subtle rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-14 px-6 text-center bg-surface border border-line rounded-xl">
                <p className="font-display text-lg font-semibold text-ink">No matching users</p>
                <p className="text-sm text-muted mt-1">
                  Try clearing your search filter or add a new grower profile record.
                </p>
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-xl overflow-hidden">
                {/* Mobile card list */}
                <div className="md:hidden divide-y divide-line">
                  {filteredUsers.map((u) => {
                    const isSelf = u.uid === currentAdminUid;
                    const isAdminEmail = u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                    const isConfirming = confirmDeleteUserId === u.uid;
                    const appCount = applicationCountByUid.get(u.uid) || 0;
                    return (
                      <div key={u.uid} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-ink truncate">{u.fullName}</p>
                            <p className="text-xs text-muted truncate">{u.email}</p>
                          </div>
                          <span
                            className={`text-xs shrink-0 ${
                              isAdminEmail ? 'text-forest font-semibold' : 'text-muted'
                            }`}
                          >
                            {isAdminEmail ? 'Admin' : 'Applicant'}
                          </span>
                        </div>
                        <div className="text-xs text-muted flex flex-wrap gap-x-3 gap-y-1">
                          <span>{u.farmName || 'No farm name'}</span>
                          {(u.county || u.state) && (
                            <span>
                              {[u.county, u.state].filter(Boolean).join(', ')}
                            </span>
                          )}
                          <span className="font-mono tabular-nums">
                            {u.totalAcres.toLocaleString()} ac · {appCount} apps
                          </span>
                        </div>
                        <div className="flex items-center gap-4 pt-2 border-t border-line/70 text-xs font-medium">
                          <button
                            type="button"
                            onClick={() => handleOpenEditUser(u)}
                            className="inline-flex items-center gap-1 text-forest hover:underline cursor-pointer py-1"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          {!isSelf && (
                            isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteUser(u.uid);
                                    setConfirmDeleteUserId(null);
                                  }}
                                  className="text-red-700 hover:underline cursor-pointer py-1"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="text-muted hover:text-ink cursor-pointer py-1"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(u.uid)}
                                className="inline-flex items-center gap-1 text-muted hover:text-red-700 cursor-pointer py-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet / Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line bg-canvas text-xs text-muted">
                        <th className="py-3 px-4 font-medium">User / Farm</th>
                        <th className="py-3 px-4 font-medium">Location</th>
                        <th className="py-3 px-4 font-medium">Operation</th>
                        <th className="py-3 px-4 font-medium text-right">Acres</th>
                        <th className="py-3 px-4 font-medium text-right">Apps</th>
                        <th className="py-3 px-4 font-medium">Role</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {filteredUsers.map((u) => {
                        const isSelf = u.uid === currentAdminUid;
                        const isAdminEmail = u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                        const isConfirming = confirmDeleteUserId === u.uid;
                        const appCount = applicationCountByUid.get(u.uid) || 0;
                        return (
                          <tr key={u.uid} className="hover:bg-canvas/70 transition-colors">
                            <td className="py-3.5 px-4 min-w-0 max-w-[240px]">
                              <p className="font-medium text-ink truncate">{u.fullName}</p>
                              <p className="text-xs text-muted truncate">{u.email}</p>
                              {u.farmName && (
                                <p className="text-xs text-muted/90 truncate">{u.farmName}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-muted whitespace-nowrap">
                              {u.county || u.state
                                ? [u.county, u.state].filter(Boolean).join(', ')
                                : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-muted whitespace-nowrap">
                              {u.primaryOperation}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-ink text-right tabular-nums whitespace-nowrap">
                              {u.totalAcres.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-muted text-right tabular-nums whitespace-nowrap">
                              {appCount}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`text-xs ${
                                  isAdminEmail ? 'text-forest font-semibold' : 'text-muted'
                                }`}
                              >
                                {isAdminEmail ? 'Admin' : 'Applicant'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {isConfirming ? (
                                <span className="inline-flex items-center gap-2 text-xs font-medium">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteUser(u.uid);
                                      setConfirmDeleteUserId(null);
                                    }}
                                    className="text-red-700 hover:underline cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserId(null)}
                                    className="text-muted hover:text-ink cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-3 text-xs font-medium">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditUser(u)}
                                    className="text-forest hover:underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  {!isSelf && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUserId(u.uid)}
                                      className="text-muted hover:text-red-700 cursor-pointer"
                                      aria-label={`Delete user ${u.email}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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

        {activeTab === 'grants' && (
          <div className="space-y-5">
            {!grantsFromFirestore && (
              <div className="p-4 sm:p-5 bg-forest-soft border border-forest/20 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Database className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-sm text-ink leading-relaxed">
                    Showing the 8 bundled starter programs. Import them to Firestore to edit or
                    remove existing programs, or click <strong>Add Grant</strong> to create your
                    first live database grant.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={seedingGrants}
                  onClick={handleSeed}
                  className="w-full sm:w-auto min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {seedingGrants ? 'Importing…' : 'Import 8 Starter Grants'}
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search
                    className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={grantSearch}
                    onChange={(e) => setGrantSearch(e.target.value)}
                    placeholder="Search title, code, sponsor"
                    aria-label="Search grants"
                    className="w-full pl-9 pr-3.5 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
                  />
                </div>
                <select
                  value={grantCategoryFilter}
                  onChange={(e) => setGrantCategoryFilter(e.target.value as 'All' | GrantCategory)}
                  aria-label="Filter grants by category"
                  className="px-3.5 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
                >
                  <option value="All">All Categories</option>
                  {GRANT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleOpenNewGrant}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Grant
              </button>
            </div>

            {filteredGrants.length === 0 ? (
              <div className="py-14 px-6 text-center bg-surface border border-line rounded-xl">
                <p className="font-display text-lg font-semibold text-ink">No matching grants</p>
                <p className="text-sm text-muted mt-1">
                  Adjust your filter or create a new grant program.
                </p>
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-xl overflow-hidden">
                {/* Mobile card list */}
                <div className="md:hidden divide-y divide-line">
                  {filteredGrants.map((g) => {
                    const isConfirming = confirmDeleteGrantId === g.id;
                    return (
                      <div key={g.id} className="p-4 space-y-2.5">
                        <div>
                          <p className="font-mono text-xs text-muted">
                            {g.code} · {g.category}
                          </p>
                          <p className="font-medium text-sm text-ink mt-0.5 leading-snug">
                            {g.title}
                          </p>
                          <p className="text-xs text-muted mt-0.5">{g.sponsor}</p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-medium text-forest tabular-nums">
                            {formatCurrency(g.fundingMin)} – {formatCurrency(g.fundingMax)}
                          </span>
                          <span
                            className={`font-mono tabular-nums ${
                              g.closingSoon ? 'text-harvest' : 'text-muted'
                            }`}
                          >
                            {g.costSharePercent}% match · {g.deadlineLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 pt-2 border-t border-line/70 text-xs font-medium">
                          {grantsFromFirestore ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenEditGrant(g)}
                                className="inline-flex items-center gap-1 text-forest hover:underline cursor-pointer py-1"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              {isConfirming ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await onDeleteGrant(g.id);
                                      setConfirmDeleteGrantId(null);
                                    }}
                                    className="text-red-700 hover:underline cursor-pointer py-1"
                                  >
                                    Confirm Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteGrantId(null)}
                                    className="text-muted hover:text-ink cursor-pointer py-1"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteGrantId(g.id)}
                                  className="inline-flex items-center gap-1 text-muted hover:text-red-700 cursor-pointer py-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Delete
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-muted">Import starter grants to edit</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet / Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line bg-canvas text-xs text-muted">
                        <th className="py-3 px-4 font-medium">Code / Program</th>
                        <th className="py-3 px-4 font-medium">Category &amp; Sponsor</th>
                        <th className="py-3 px-4 font-medium text-right">Award Range</th>
                        <th className="py-3 px-4 font-medium text-right">Match</th>
                        <th className="py-3 px-4 font-medium text-right">Deadline</th>
                        <th className="py-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {filteredGrants.map((g) => {
                        const isConfirming = confirmDeleteGrantId === g.id;
                        return (
                          <tr key={g.id} className="hover:bg-canvas/70 transition-colors">
                            <td className="py-3.5 px-4 max-w-[260px]">
                              <p className="font-medium text-ink truncate">{g.title}</p>
                              <p className="font-mono text-xs text-muted">{g.code}</p>
                            </td>
                            <td className="py-3.5 px-4 max-w-[220px]">
                              <p className="text-xs text-ink truncate">{g.category}</p>
                              <p className="text-xs text-muted truncate">{g.sponsor}</p>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-ink text-right tabular-nums whitespace-nowrap">
                              {formatCurrency(g.fundingMin)} – {formatCurrency(g.fundingMax)}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-muted text-right tabular-nums whitespace-nowrap">
                              {g.costSharePercent}%
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                              <span className={g.closingSoon ? 'text-harvest font-medium' : 'text-muted'}>
                                {g.deadlineLabel}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {grantsFromFirestore ? (
                                isConfirming ? (
                                  <span className="inline-flex items-center gap-2 text-xs font-medium">
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await onDeleteGrant(g.id);
                                        setConfirmDeleteGrantId(null);
                                      }}
                                      className="text-red-700 hover:underline cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteGrantId(null)}
                                      className="text-muted hover:text-ink cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-3 text-xs font-medium">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditGrant(g)}
                                      className="text-forest hover:underline cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteGrantId(g.id)}
                                      className="text-muted hover:text-red-700 cursor-pointer"
                                      aria-label={`Delete grant ${g.title}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </span>
                                )
                              ) : (
                                <span className="text-xs text-muted">Template</span>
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

        {activeTab === 'applications' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder="Search reference, farm, email"
                  aria-label="Search applications"
                  className="w-full pl-9 pr-3.5 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
                />
              </div>
              <div className="flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto no-scrollbar max-w-full">
                {(
                  ['all', 'draft', 'submitted', 'under_review', 'needs_info', 'approved', 'declined'] as const
                ).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAppStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      appStatusFilter === st
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {st === 'all' ? 'All' : STATUS_META[st].label}
                  </button>
                ))}
              </div>
            </div>

            {filteredApplications.length === 0 ? (
              <div className="py-14 px-6 text-center bg-surface border border-line rounded-xl">
                <p className="font-display text-lg font-semibold text-ink">
                  No matching applications
                </p>
                <p className="text-sm text-muted mt-1">
                  Try switching status back to All or clearing the search box.
                </p>
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-xl overflow-hidden">
                {/* Mobile card list */}
                <div className="md:hidden divide-y divide-line">
                  {filteredApplications.map((app) => (
                    <div key={app.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-ink truncate">
                            {app.farmName || 'Unnamed Farm'}
                          </p>
                          <p className="text-xs text-muted truncate">{app.applicantEmail}</p>
                        </div>
                        <span
                          className={`text-xs whitespace-nowrap shrink-0 ${STATUS_META[app.status].colorClass}`}
                        >
                          {STATUS_META[app.status].label}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm text-ink leading-snug">
                          {app.projectTitle || 'Untitled Draft'}
                        </p>
                        <p className="font-mono text-xs text-muted">
                          {app.referenceCode} · {formatDate(app.updatedAt)}
                        </p>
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

                {/* Tablet / Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-line bg-canvas text-xs text-muted">
                        <th className="py-3 px-4 font-medium">Applicant / Farm</th>
                        <th className="py-3 px-4 font-medium">Project / Program</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Amount</th>
                        <th className="py-3 px-4 font-medium text-right">Updated</th>
                        <th className="py-3 px-4 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-sm">
                      {filteredApplications.map((app) => (
                        <tr key={app.id} className="hover:bg-canvas/70 transition-colors">
                          <td className="py-3.5 px-4 max-w-[200px]">
                            <p className="font-medium text-ink truncate">
                              {app.farmName || 'Unnamed Farm'}
                            </p>
                            <p className="text-xs text-muted truncate">{app.applicantEmail}</p>
                          </td>
                          <td className="py-3.5 px-4 max-w-[240px]">
                            <p className="text-ink truncate">
                              {app.projectTitle || 'Untitled Draft'}
                            </p>
                            <p className="font-mono text-xs text-muted">{app.referenceCode}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-xs whitespace-nowrap ${STATUS_META[app.status].colorClass}`}
                            >
                              {STATUS_META[app.status].label}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                            {formatCurrency(app.requestedAmount)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-muted text-right tabular-nums whitespace-nowrap">
                            {formatDate(app.updatedAt)}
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

        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <form
              onSubmit={handlePasswordChangeSubmit}
              className="lg:col-span-7 bg-surface border border-line rounded-xl p-5 sm:p-7 space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-ink">
                    Change Admin Password
                  </h2>
                  <p className="text-sm text-muted mt-1">
                    Update the sign-in password for{' '}
                    <span className="font-mono text-xs text-ink">{ADMIN_EMAIL}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink px-2.5 py-1.5 rounded-md hover:bg-subtle shrink-0 cursor-pointer"
                >
                  {showPasswords ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      Hide
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      Show
                    </>
                  )}
                </button>
              </div>

              {passwordError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {passwordError}
                </div>
              )}

              {passwordSuccess && (
                <div
                  role="status"
                  className="p-3.5 rounded-lg bg-forest-soft border border-forest/20 text-xs text-ink"
                >
                  {passwordSuccess}
                </div>
              )}

              <div>
                <label htmlFor="adm-pw-current" className="block text-sm font-medium text-ink mb-1.5">
                  Current password
                </label>
                <input
                  id="adm-pw-current"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="adm-pw-new" className="block text-sm font-medium text-ink mb-1.5">
                    New password
                  </label>
                  <input
                    id="adm-pw-new"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="adm-pw-confirm" className="block text-sm font-medium text-ink mb-1.5">
                    Confirm new password
                  </label>
                  <input
                    id="adm-pw-confirm"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
                >
                  {passwordBusy ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </form>

            <aside className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 sm:p-7 space-y-4 self-start">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">
                  Send Password Reset Email
                </h2>
                <p className="text-sm text-muted mt-1 leading-relaxed">
                  Email a one-time password reset link to{' '}
                  <span className="font-mono text-xs text-ink">{ADMIN_EMAIL}</span> via Firebase
                  Authentication.
                </p>
              </div>

              {resetEmailError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                >
                  {resetEmailError}
                </div>
              )}

              {resetEmailMessage && (
                <div
                  role="status"
                  className="p-3.5 rounded-lg bg-forest-soft border border-forest/20 text-xs text-ink flex items-start gap-2"
                >
                  <MailCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{resetEmailMessage}</span>
                </div>
              )}

              <button
                type="button"
                disabled={resetEmailBusy}
                onClick={handleSendResetEmail}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-ink border border-line bg-canvas rounded-lg hover:bg-subtle disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-forest" aria-hidden="true" />
                {resetEmailBusy ? 'Sending…' : 'Send Reset Link'}
              </button>

              <p className="text-xs text-muted leading-relaxed pt-2 border-t border-line">
                Only <span className="font-mono">{ADMIN_EMAIL}</span> (with verified email) has
                administrator privileges. Admin sign-in is available exclusively at{' '}
                <span className="font-mono">/admin-login</span>.
              </p>
            </aside>
          </div>
        )}
      </div>

      {/* User CRUD Modal */}
      <AdminUserModal
        isOpen={userModalOpen}
        editingUser={editingUser}
        isSaving={savingUser}
        onClose={() => {
          setUserModalOpen(false);
          setEditingUser(null);
        }}
        onSave={handleSubmitUser}
      />

      {/* Grant CRUD Modal */}
      <AdminGrantModal
        isOpen={grantModalOpen}
        editingGrant={editingGrant}
        isSaving={savingGrant}
        onClose={() => {
          setGrantModalOpen(false);
          setEditingGrant(null);
        }}
        onSave={handleSubmitGrant}
      />

      {/* Review Decision Modal */}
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
              <label htmlFor="adm-rev-status" className="block text-sm font-medium text-ink mb-1.5">
                Decision status
              </label>
              <select
                id="adm-rev-status"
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
              <label htmlFor="adm-rev-notes" className="block text-sm font-medium text-ink mb-1.5">
                Reviewer feedback (visible to applicant)
              </label>
              <textarea
                id="adm-rev-notes"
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
                disabled={savingReview}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 cursor-pointer"
              >
                {savingReview ? 'Saving…' : 'Save Decision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
