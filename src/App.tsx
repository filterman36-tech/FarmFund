import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import {
  type ActiveView,
  type AdminTab,
  type ApplicationStatus,
  type EntityType,
  type FarmOperationType,
  type GrantApplication,
  type GrantProgram,
  type PortalTab,
  type UserProfile,
} from './types';
import { GRANT_PROGRAMS } from './data/grants';
import {
  FIELD_LIMITS,
  clampNumber,
  clampText,
  generateReferenceCode,
  type AdminUserInput,
  type ApplicationDraftInput,
  type GrantProgramInput,
} from './lib/validation';
import {
  AUTHORIZATION_FEE_DISCLOSURE,
  AUTHORIZATION_FEE_RATE,
  computeAuthorizationFee,
  generateFeeReceiptCode,
} from './lib/fees';
import { notifyNewApplication } from './lib/telegram';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { LandingView } from './components/LandingView';
import { GrantDetailModal } from './components/GrantDetailModal';
import { AuthModal } from './components/AuthModal';
import { ClientPortal } from './components/ClientPortal';
import { ApplicationWizard } from './components/ApplicationWizard';
import { GrantAwardPopup } from './components/GrantAwardPopup';
import { AdminPanel } from './components/AdminPanel';
import { AdminLoginView } from './components/AdminLoginView';
import { WithdrawalModal } from './components/WithdrawalModal';

function isAdminLoginPath(pathname: string): boolean {
  return /^\/admin-login\/?$/i.test(pathname);
}

function isAdminPanelPath(pathname: string): boolean {
  return /^\/admin\/?$/i.test(pathname);
}

function mapAdminAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet. Enable it in Firebase Console → Authentication → Sign-in method.';
    case 'auth/user-not-found':
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Invalid administrator email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 6–8 characters).';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign in again before changing the password.';
    default:
      return err instanceof Error ? err.message : 'Authentication request failed.';
  }
}

function FarmFundNowApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const p = window.location.pathname;
    if (isAdminLoginPath(p) || isAdminPanelPath(p)) return 'admin-login';
    return 'landing';
  });
  const [portalTab, setPortalTab] = useState<PortalTab>('applications');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminAuthInfo, setAdminAuthInfo] = useState<string | null>(null);

  const [firestoreGrants, setFirestoreGrants] = useState<GrantProgram[] | null>(null);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [applications, setApplications] = useState<GrantApplication[]>([]);
  const [allApplications, setAllApplications] = useState<GrantApplication[]>([]);
  const [savedGrantIds, setSavedGrantIds] = useState<Set<string>>(new Set());
  const [loadingData, setLoadingData] = useState(false);

  const grantsFromFirestore = firestoreGrants !== null && firestoreGrants.length > 0;
  const activeGrants = grantsFromFirestore ? firestoreGrants : GRANT_PROGRAMS;

  // Modals & transient workflow state
  const [inspectedGrant, setInspectedGrant] = useState<GrantProgram | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingGrant, setPendingGrant] = useState<GrantProgram | null>(null);

  const [wizardGrant, setWizardGrant] = useState<GrantProgram | null>(null);
  const [editingApplication, setEditingApplication] = useState<GrantApplication | null>(null);
  const [isSavingApplication, setIsSavingApplication] = useState(false);

  // Withdrawal / authorization fee gate
  const [withdrawalApp, setWithdrawalApp] = useState<GrantApplication | null>(null);
  const [isFeeBusy, setIsFeeBusy] = useState(false);

  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'info' } | null>(null);
  const inFlightWorkspaceRef = useRef<Map<string, Promise<void>>>(new Map());

  const showToast = useCallback((text: string, tone: 'success' | 'info' = 'success') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const loadUserWorkspace = useCallback((firebaseUser: FirebaseUser): Promise<void> => {
    const uid = firebaseUser.uid;
    const existingPromise = inFlightWorkspaceRef.current.get(uid);
    if (existingPromise) {
      return existingPromise;
    }

    const workPromise = (async () => {
      setLoadingData(true);
      try {
        // 1. Check / Load UserProfile
        const profileRef = doc(db, 'users', uid);
        let loadedProfile: UserProfile | null = null;
        let profileSnap;
        try {
          profileSnap = await getDoc(profileRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }

        if (profileSnap.exists()) {
          loadedProfile = profileSnap.data() as UserProfile;
        } else {
          const email = clampText(firebaseUser.email || '', FIELD_LIMITS.emailMax);
          const fullName = clampText(
            firebaseUser.displayName || email.split('@')[0] || 'Grower',
            FIELD_LIMITS.fullNameMax,
          );
          if (email && firebaseUser.emailVerified) {
            try {
              await setDoc(profileRef, {
                uid,
                email,
                fullName,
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
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              // If another tab created the document concurrently, fall back to reading it.
              try {
                const retrySnap = await getDoc(profileRef);
                if (retrySnap.exists()) {
                  loadedProfile = retrySnap.data() as UserProfile;
                } else {
                  handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
                }
              } catch {
                handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
              }
            }
            if (!loadedProfile) {
              try {
                const createdSnap = await getDoc(profileRef);
                if (createdSnap.exists()) {
                  loadedProfile = createdSnap.data() as UserProfile;
                }
              } catch (err) {
                handleFirestoreError(err, OperationType.GET, `users/${uid}`);
              }
            }
          }
        }
        setProfile(loadedProfile);

        // 2. Check Admin status (strictly verified admin@farmfundnow.com only)
        const adminFlag =
          firebaseUser.emailVerified &&
          (firebaseUser.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
        setIsAdmin(adminFlag);

      // 3. Load Saved Grants
      try {
        const savedQuery = query(
          collection(db, 'users', uid, 'savedGrants'),
          where('ownerUid', '==', uid),
          limit(50),
        );
        const savedSnap = await getDocs(savedQuery);
        const ids = new Set<string>();
        savedSnap.forEach((d) => ids.add(d.id));
        setSavedGrantIds(ids);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/savedGrants`);
      }

      // 4. Load User's Applications
      try {
        const appQuery = query(
          collection(db, 'applications'),
          where('applicantUid', '==', uid),
          limit(50),
        );
        const appSnap = await getDocs(appQuery);
        const rows: GrantApplication[] = [];
        appSnap.forEach((d) => {
          rows.push({ id: d.id, ...(d.data() as Omit<GrantApplication, 'id'>) });
        });
        rows.sort((a, b) => {
          const tA = a.updatedAt ? a.updatedAt.toMillis() : 0;
          const tB = b.updatedAt ? b.updatedAt.toMillis() : 0;
          return tB - tA;
        });
        setApplications(rows);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'applications');
      }
      } finally {
        setLoadingData(false);
        inFlightWorkspaceRef.current.delete(uid);
      }
    })();

    inFlightWorkspaceRef.current.set(uid, workPromise);
    return workPromise;
  }, []);

  const loadPublicGrants = useCallback(async () => {
    try {
      const snap = await getDocs(query(collection(db, 'grants'), limit(100)));
      const rows: GrantProgram[] = [];
      snap.forEach((d) => {
        const data = d.data() as Omit<GrantProgram, 'id'> & { id?: string };
        rows.push({ ...data, id: d.id });
      });
      rows.sort((a, b) => a.deadline.localeCompare(b.deadline));
      setFirestoreGrants(rows);
    } catch {
      // Keep bundled starter catalog visible if grants collection has not been readable yet.
      setFirestoreGrants([]);
    }
  }, []);

  useEffect(() => {
    loadPublicGrants();
  }, [loadPublicGrants]);

  const loadAdminQueue = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'applications'), limit(100)));
      const rows: GrantApplication[] = [];
      snap.forEach((d) => {
        rows.push({ id: d.id, ...(d.data() as Omit<GrantApplication, 'id'>) });
      });
      rows.sort((a, b) => {
        const tA = a.updatedAt ? a.updatedAt.toMillis() : 0;
        const tB = b.updatedAt ? b.updatedAt.toMillis() : 0;
        return tB - tA;
      });
      setAllApplications(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'applications');
    }
  }, [isAdmin]);

  const loadAdminUsers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      const rows: UserProfile[] = [];
      snap.forEach((d) => {
        rows.push(d.data() as UserProfile);
      });
      rows.sort((a, b) => {
        const tA = a.updatedAt ? a.updatedAt.toMillis() : 0;
        const tB = b.updatedAt ? b.updatedAt.toMillis() : 0;
        return tB - tA;
      });
      setAdminUsers(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  }, [isAdmin]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setAdminLoading(true);
    try {
      await Promise.all([loadAdminUsers(), loadAdminQueue(), loadPublicGrants()]);
    } finally {
      setAdminLoading(false);
    }
  }, [isAdmin, loadAdminUsers, loadAdminQueue, loadPublicGrants]);

  const navigateUrl = useCallback((path: string, replace = false) => {
    if (window.location.pathname === path) return;
    if (replace) {
      window.history.replaceState({}, '', path);
    } else {
      window.history.pushState({}, '', path);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const p = window.location.pathname;
      if (isAdminLoginPath(p) || isAdminPanelPath(p)) {
        setActiveView(isAdmin ? 'admin' : 'admin-login');
      } else {
        setActiveView('landing');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isAdmin]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        const verifiedAdmin =
          firebaseUser.emailVerified &&
          (firebaseUser.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase();
        setIsAdmin(verifiedAdmin);
        const onAdminRoute =
          isAdminLoginPath(window.location.pathname) || isAdminPanelPath(window.location.pathname);
        if (onAdminRoute && verifiedAdmin) {
          setActiveView('admin');
          navigateUrl('/admin', true);
        }
        loadUserWorkspace(firebaseUser);
      } else {
        setProfile(null);
        setIsAdmin(false);
        setApplications([]);
        setAllApplications([]);
        setAdminUsers([]);
        setSavedGrantIds(new Set());
        setActiveView((prev) => {
          if (prev === 'admin') {
            navigateUrl('/admin-login', true);
            return 'admin-login';
          }
          return prev;
        });
      }
    });
    return unsubscribe;
  }, [loadUserWorkspace, navigateUrl]);

  useEffect(() => {
    if (activeView === 'portal' && portalTab === 'review' && isAdmin && user) {
      loadAdminQueue();
    }
    if (activeView === 'admin' && isAdmin && user) {
      loadAdminData();
    }
  }, [activeView, portalTab, isAdmin, user, loadAdminQueue, loadAdminData]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    let signedInUser: FirebaseUser;
    try {
      const result = await signInWithPopup(auth, googleProvider);
      signedInUser = result.user;
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Sign-in window closed before completing.'
          : 'Could not complete Google sign-in. Please try again.';
      setAuthError(msg);
      setAuthBusy(false);
      return;
    }

    setAuthModalOpen(false);
    setAuthBusy(false);
    if (pendingGrant) {
      setWizardGrant(pendingGrant);
      setEditingApplication(null);
      setPendingGrant(null);
      setActiveView('apply');
    } else {
      setActiveView('portal');
      setPortalTab('applications');
    }
    showToast('Signed in to FarmFundNow');
    await loadUserWorkspace(signedInUser);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAdminAuthError(null);
    setAdminAuthInfo(null);
    navigateUrl('/');
    setActiveView('landing');
    showToast('Signed out', 'info');
  };

  const handleNavigateLanding = (sectionId?: string) => {
    navigateUrl('/');
    setActiveView('landing');
    if (sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenPortal = (tab: PortalTab = 'applications') => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    navigateUrl('/');
    setPortalTab(tab);
    setActiveView('portal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminEmailSignIn = async (email: string, password: string) => {
    setAdminAuthBusy(true);
    setAdminAuthError(null);
    setAdminAuthInfo(null);
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const signedInEmail = (result.user.email || '').toLowerCase();
      if (signedInEmail !== ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        setAdminAuthError(`Only ${ADMIN_EMAIL} is authorized to access the admin panel.`);
        return;
      }
      if (!result.user.emailVerified) {
        setAdminAuthInfo(
          `Please verify ${ADMIN_EMAIL} using the verification link in your inbox, then click "I Have Verified My Email".`,
        );
        return;
      }
      setIsAdmin(true);
      setAdminTab('overview');
      setActiveView('admin');
      navigateUrl('/admin', true);
      showToast('Signed in to Admin Panel');
      await loadUserWorkspace(result.user);
    } catch (err) {
      setAdminAuthError(mapAdminAuthError(err));
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleSendAdminPasswordReset = async (): Promise<{ ok: boolean; error?: string }> => {
    setAdminAuthBusy(true);
    setAdminAuthError(null);
    setAdminAuthInfo(null);
    try {
      await sendPasswordResetEmail(auth, ADMIN_EMAIL);
      const msg = `Password reset link sent to ${ADMIN_EMAIL}. Check your inbox to set a new password.`;
      setAdminAuthInfo(msg);
      return { ok: true };
    } catch (err) {
      const msg = mapAdminAuthError(err);
      setAdminAuthError(msg);
      return { ok: false, error: msg };
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleChangeAdminPassword = async (
    currentPassword: string,
    newPassword: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const current = auth.currentUser;
    if (!current || !current.email || current.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      return { ok: false, error: 'You must be signed in as the administrator.' };
    }
    try {
      const credential = EmailAuthProvider.credential(current.email, currentPassword);
      await reauthenticateWithCredential(current, credential);
      await updatePassword(current, newPassword);
      showToast('Admin password updated');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: mapAdminAuthError(err) };
    }
  };

  const handleResendAdminVerification = async () => {
    const current = auth.currentUser;
    if (!current) return;
    setAdminAuthBusy(true);
    setAdminAuthError(null);
    try {
      await sendEmailVerification(current);
      setAdminAuthInfo(`Verification email resent to ${ADMIN_EMAIL}.`);
    } catch (err) {
      setAdminAuthError(mapAdminAuthError(err));
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleCheckAdminVerification = async () => {
    const current = auth.currentUser;
    if (!current) return;
    setAdminAuthBusy(true);
    setAdminAuthError(null);
    try {
      await current.reload();
      if (current.emailVerified && (current.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        await current.getIdToken(true);
        setIsAdmin(true);
        setAdminTab('overview');
        setActiveView('admin');
        navigateUrl('/admin', true);
        showToast('Email verified. Welcome to the Admin Panel.');
        await loadUserWorkspace(current);
      } else {
        setAdminAuthError('Email is still not verified. Open the link in your inbox and try again.');
      }
    } catch (err) {
      setAdminAuthError(mapAdminAuthError(err));
    } finally {
      setAdminAuthBusy(false);
    }
  };

  const handleApplyGrant = (grant?: GrantProgram) => {
    const targetGrant = grant || activeGrants[0] || GRANT_PROGRAMS[0];
    setInspectedGrant(null);
    if (!user) {
      setPendingGrant(targetGrant);
      setAuthModalOpen(true);
      return;
    }
    setWizardGrant(targetGrant);
    setEditingApplication(null);
    setActiveView('apply');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditApplication = (app: GrantApplication) => {
    const grant = activeGrants.find((g) => g.id === app.grantId) || activeGrants[0] || GRANT_PROGRAMS[0];
    setWizardGrant(grant);
    setEditingApplication(app);
    setActiveView('apply');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSaveGrant = async (grant: GrantProgram) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const path = `users/${user.uid}/savedGrants/${grant.id}`;
    const docRef = doc(db, 'users', user.uid, 'savedGrants', grant.id);
    const alreadySaved = savedGrantIds.has(grant.id);
    try {
      if (alreadySaved) {
        await deleteDoc(docRef);
        setSavedGrantIds((prev) => {
          const next = new Set(prev);
          next.delete(grant.id);
          return next;
        });
        showToast('Removed from saved grants', 'info');
      } else {
        await setDoc(docRef, {
          ownerUid: user.uid,
          grantId: grant.id,
          grantTitle: clampText(grant.title, FIELD_LIMITS.grantTitleMax),
          deadline: clampText(grant.deadlineLabel, 40),
          createdAt: serverTimestamp(),
        });
        setSavedGrantIds((prev) => new Set(prev).add(grant.id));
        showToast('Saved grant to your account');
      }
    } catch (err) {
      handleFirestoreError(err, alreadySaved ? OperationType.DELETE : OperationType.CREATE, path);
    }
  };

  const handleSaveApplication = async (
    input: ApplicationDraftInput,
    mode: 'draft' | 'submit',
  ) => {
    if (!user || !wizardGrant) return;
    setIsSavingApplication(true);
    const isSubmitting = mode === 'submit';
    const referenceCode = editingApplication?.referenceCode ?? generateReferenceCode();

    const sanitizedBase = {
      farmName: clampText(input.farmName, FIELD_LIMITS.farmNameMax),
      entityType: input.entityType,
      state: clampText(input.state, FIELD_LIMITS.stateMax),
      county: clampText(input.county, FIELD_LIMITS.countyMax),
      contactPhone: clampText(input.contactPhone, FIELD_LIMITS.phoneMax),
      primaryCommodity: clampText(input.primaryCommodity, FIELD_LIMITS.primaryCommodityMax),
      yearsOperating: clampNumber(input.yearsOperating, 0, FIELD_LIMITS.maxYears),
      acresAffected: clampNumber(input.acresAffected, 0, FIELD_LIMITS.maxAcres),
      projectTitle: clampText(input.projectTitle, FIELD_LIMITS.projectTitleMax),
      requestedAmount: clampNumber(input.requestedAmount, 0, FIELD_LIMITS.maxAmount),
      matchingAmount: clampNumber(input.matchingAmount, 0, FIELD_LIMITS.maxAmount),
      completionMonths: clampNumber(
        input.completionMonths,
        FIELD_LIMITS.minCompletionMonths,
        FIELD_LIMITS.maxCompletionMonths,
      ),
      projectSummary: clampText(input.projectSummary, FIELD_LIMITS.projectSummaryMax),
      expectedImpact: clampText(input.expectedImpact, FIELD_LIMITS.expectedImpactMax),
      budgetBreakdown: clampText(input.budgetBreakdown, FIELD_LIMITS.budgetBreakdownMax),
      attestationAccepted: isSubmitting ? true : Boolean(input.attestationAccepted),
    };

    try {
      if (editingApplication) {
        const ref = doc(db, 'applications', editingApplication.id);
        await updateDoc(ref, {
          ...sanitizedBase,
          status: isSubmitting ? 'submitted' : 'draft',
          submittedAt: isSubmitting ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
      } else {
        const newId = `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const ref = doc(db, 'applications', newId);
        await setDoc(ref, {
          applicantUid: user.uid,
          applicantEmail: clampText(user.email || '', FIELD_LIMITS.emailMax),
          referenceCode,
          grantId: wizardGrant.id,
          grantTitle: clampText(wizardGrant.title, FIELD_LIMITS.grantTitleMax),
          grantCategory: clampText(wizardGrant.category, FIELD_LIMITS.grantCategoryMax),
          status: isSubmitting ? 'submitted' : 'draft',
          ...sanitizedBase,
          reviewerNotes: '',
          submittedAt: isSubmitting ? serverTimestamp() : null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          // Authorization fee ledger fields (populated on payment, defaults here).
          authorizationFeeRate: 0,
          authorizationFeeCents: 0,
          totalChargeCents: 0,
          feeStatus: 'unpaid',
          feePaidAt: null,
          fundsReleased: false,
        });
      }

      if (isSubmitting) {
        const notice = await notifyNewApplication({
          referenceCode,
          grantCode: wizardGrant.code,
          grantTitle: wizardGrant.title,
          requestedAmount: sanitizedBase.requestedAmount,
          matchingAmount: sanitizedBase.matchingAmount,
          completionMonths: sanitizedBase.completionMonths,
          farmName: sanitizedBase.farmName,
          entityType: sanitizedBase.entityType,
          state: sanitizedBase.state,
          county: sanitizedBase.county,
          contactPhone: sanitizedBase.contactPhone,
          primaryCommodity: sanitizedBase.primaryCommodity,
          yearsOperating: sanitizedBase.yearsOperating,
          acresAffected: sanitizedBase.acresAffected,
          projectTitle: sanitizedBase.projectTitle,
          projectSummary: sanitizedBase.projectSummary,
          expectedImpact: sanitizedBase.expectedImpact,
          budgetBreakdown: sanitizedBase.budgetBreakdown,
          applicantEmail: user.email || '',
        });
        if (!notice.ok && notice.error !== 'not configured') {
          showToast('Application submitted, but the Telegram alert failed.', 'info');
        }
      }

      await loadUserWorkspace(user);
      setEditingApplication(null);
      setWizardGrant(null);
      setPortalTab('applications');
      setActiveView('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(
        isSubmitting
          ? 'Application submitted online for review.'
          : 'Draft saved to your portal.',
      );
    } catch (err) {
      handleFirestoreError(
        err,
        editingApplication ? OperationType.UPDATE : OperationType.CREATE,
        editingApplication ? `applications/${editingApplication.id}` : 'applications',
      );
    } finally {
      setIsSavingApplication(false);
    }
  };

  const handleDeleteDraft = async (appId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'applications', appId));
      setApplications((prev) => prev.filter((a) => a.id !== appId));
      showToast('Draft deleted', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `applications/${appId}`);
    }
  };

  const handleWithdrawApplication = async (appId: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'applications', appId), {
        status: 'withdrawn',
        updatedAt: serverTimestamp(),
      });
      await loadUserWorkspace(user);
      showToast('Application withdrawn', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${appId}`);
    }
  };

  /** Stage 1: record the authorization fee, gate funds release behind it. */
  const handlePayAuthorizationFee = async (app: GrantApplication) => {
    if (!user) return;
    if (app.status !== 'approved') {
      showToast('Only approved applications can be funded.', 'info');
      return;
    }
    if (app.feeStatus === 'paid') {
      showToast('Authorization fee already paid.', 'info');
      return;
    }
    setIsFeeBusy(true);
    const breakdown = computeAuthorizationFee(app.requestedAmount);
    try {
      // Immutable audit record first — a failed app update still leaves a trail.
      await setDoc(doc(db, 'withdrawals', `wth_${app.id}`), {
        applicationId: app.id,
        ownerUid: user.uid,
        referenceCode: app.referenceCode,
        grantId: app.grantId,
        grantTitle: clampText(app.grantTitle, FIELD_LIMITS.grantTitleMax),
        grantAmountCents: breakdown.amountCents,
        authorizationFeeCents: breakdown.feeCents,
        authorizationFeeRate: AUTHORIZATION_FEE_RATE,
        authorizationFeeRateBps: Math.round(AUTHORIZATION_FEE_RATE * 10_000),
        totalChargeCents: breakdown.totalCents,
        disclosureText: AUTHORIZATION_FEE_DISCLOSURE,
        receiptCode: generateFeeReceiptCode(),
        method: 'recorded',
        paidAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'applications', app.id), {
        authorizationFeeRate: AUTHORIZATION_FEE_RATE,
        authorizationFeeCents: breakdown.feeCents,
        totalChargeCents: breakdown.totalCents,
        feeStatus: 'paid',
        feePaidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await loadUserWorkspace(user);
      showToast('Authorization fee recorded. Grant funds cleared for release.');
      setWithdrawalApp(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${app.id}`);
    } finally {
      setIsFeeBusy(false);
    }
  };

  /** Stage 2: funds release, only reachable once the fee is paid. */
  const handleReleaseGrantFunds = async (app: GrantApplication) => {
    if (!user) return;
    if (app.feeStatus !== 'paid') {
      showToast('Pay the authorization fee first.', 'info');
      return;
    }
    setIsFeeBusy(true);
    try {
      await updateDoc(doc(db, 'applications', app.id), {
        fundsReleased: true,
        updatedAt: serverTimestamp(),
      });
      await loadUserWorkspace(user);
      showToast('Grant funds released.');
      setWithdrawalApp(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${app.id}`);
    } finally {
      setIsFeeBusy(false);
    }
  };

  const handleSaveProfile = async (data: {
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
  }) => {
    if (!user) return;
    const ref = doc(db, 'users', user.uid);
    const payload = {
      fullName: clampText(data.fullName, FIELD_LIMITS.fullNameMax),
      farmName: clampText(data.farmName, FIELD_LIMITS.farmNameMax),
      entityType: data.entityType,
      state: clampText(data.state, FIELD_LIMITS.stateMax),
      county: clampText(data.county, FIELD_LIMITS.countyMax),
      phone: clampText(data.phone, FIELD_LIMITS.phoneMax),
      totalAcres: clampNumber(data.totalAcres, 0, FIELD_LIMITS.maxAcres),
      primaryOperation: data.primaryOperation,
      yearsOperating: clampNumber(data.yearsOperating, 0, FIELD_LIMITS.maxYears),
      beginningFarmer: Boolean(data.beginningFarmer),
      organicCertified: Boolean(data.organicCertified),
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(ref, payload);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              ...payload,
              updatedAt: prev.updatedAt as Timestamp,
            }
          : prev,
      );
      showToast('Farm profile saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleAdminUpdateApplication = async (
    appId: string,
    status: Exclude<ApplicationStatus, 'draft' | 'withdrawn'>,
    reviewerNotes: string,
  ) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'applications', appId), {
        status,
        reviewerNotes: clampText(reviewerNotes, FIELD_LIMITS.reviewerNotesMax),
        updatedAt: serverTimestamp(),
      });
      await loadAdminQueue();
      await loadUserWorkspace(user);
      showToast('Review decision saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `applications/${appId}`);
    }
  };

  const handleAdminSaveUser = async (input: AdminUserInput, existingUid: string | null) => {
    if (!user || !isAdmin) return;
    const sanitized = {
      email: clampText(input.email, FIELD_LIMITS.emailMax),
      fullName: clampText(input.fullName, FIELD_LIMITS.fullNameMax),
      farmName: clampText(input.farmName, FIELD_LIMITS.farmNameMax),
      entityType: input.entityType,
      state: clampText(input.state, FIELD_LIMITS.stateMax),
      county: clampText(input.county, FIELD_LIMITS.countyMax),
      phone: clampText(input.phone, FIELD_LIMITS.phoneMax),
      totalAcres: clampNumber(input.totalAcres, 0, FIELD_LIMITS.maxAcres),
      primaryOperation: input.primaryOperation,
      yearsOperating: clampNumber(input.yearsOperating, 0, FIELD_LIMITS.maxYears),
      beginningFarmer: Boolean(input.beginningFarmer),
      organicCertified: Boolean(input.organicCertified),
    };
    try {
      if (existingUid) {
        await updateDoc(doc(db, 'users', existingUid), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        showToast('User profile updated');
      } else {
        const uid =
          (input.uid && input.uid.trim()) ||
          `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        await setDoc(doc(db, 'users', uid), {
          uid,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('User profile created');
      }
      await loadAdminUsers();
      if (existingUid === user.uid) {
        await loadUserWorkspace(user);
      }
    } catch (err) {
      handleFirestoreError(
        err,
        existingUid ? OperationType.UPDATE : OperationType.CREATE,
        existingUid ? `users/${existingUid}` : 'users',
      );
    }
  };

  const handleAdminDeleteUser = async (uid: string) => {
    if (!user || !isAdmin || uid === user.uid) return;
    try {
      await deleteDoc(doc(db, 'users', uid));
      setAdminUsers((prev) => prev.filter((u) => u.uid !== uid));
      showToast('User profile deleted', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  };

  const handleAdminSaveGrant = async (input: GrantProgramInput, isEditing: boolean) => {
    if (!user || !isAdmin) return;
    const sanitized = {
      code: clampText(input.code.toUpperCase(), FIELD_LIMITS.grantCodeMax),
      title: clampText(input.title, FIELD_LIMITS.grantTitleMax),
      sponsor: clampText(input.sponsor, FIELD_LIMITS.grantSponsorMax),
      sponsorType: input.sponsorType,
      category: input.category,
      fundingMin: clampNumber(input.fundingMin, 0, FIELD_LIMITS.maxAmount),
      fundingMax: clampNumber(input.fundingMax, input.fundingMin, FIELD_LIMITS.maxAmount),
      costSharePercent: clampNumber(input.costSharePercent, 0, 100),
      deadline: clampText(input.deadline, 10),
      deadlineLabel: clampText(input.deadlineLabel, FIELD_LIMITS.grantDeadlineLabelMax),
      closingSoon: Boolean(input.closingSoon),
      minAcres: clampNumber(input.minAcres, 0, FIELD_LIMITS.maxAcres),
      maxYearsExperience:
        input.maxYearsExperience === null
          ? null
          : clampNumber(input.maxYearsExperience, 0, FIELD_LIMITS.maxYears),
      eligibleOperations: input.eligibleOperations.slice(0, 6),
      summary: clampText(input.summary, FIELD_LIMITS.grantSummaryMax),
      description: clampText(input.description, FIELD_LIMITS.grantDescriptionMax),
      eligibilityHighlights: input.eligibilityHighlights
        .slice(0, FIELD_LIMITS.grantListMax)
        .map((line) => clampText(line, FIELD_LIMITS.grantListItemMax)),
      requiredDocuments: input.requiredDocuments
        .slice(0, FIELD_LIMITS.grantListMax)
        .map((line) => clampText(line, FIELD_LIMITS.grantListItemMax)),
      imageUrl: clampText(input.imageUrl, FIELD_LIMITS.grantImageUrlMax),
      imageAlt: clampText(input.imageAlt, FIELD_LIMITS.grantImageAltMax),
      motif: input.motif,
    };
    const grantId = clampText(input.id, FIELD_LIMITS.idMax);
    try {
      if (isEditing) {
        await updateDoc(doc(db, 'grants', grantId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        showToast('Grant program updated');
      } else {
        await setDoc(doc(db, 'grants', grantId), {
          id: grantId,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Grant program created');
      }
      await loadPublicGrants();
    } catch (err) {
      handleFirestoreError(
        err,
        isEditing ? OperationType.UPDATE : OperationType.CREATE,
        `grants/${grantId}`,
      );
    }
  };

  const handleAdminDeleteGrant = async (grantId: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'grants', grantId));
      await loadPublicGrants();
      showToast('Grant program deleted', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `grants/${grantId}`);
    }
  };

  const handleSeedStarterGrants = async () => {
    if (!user || !isAdmin) return;
    try {
      await Promise.all(
        GRANT_PROGRAMS.map((grant) =>
          setDoc(doc(db, 'grants', grant.id), {
            id: grant.id,
            code: grant.code,
            title: grant.title,
            sponsor: grant.sponsor,
            sponsorType: grant.sponsorType,
            category: grant.category,
            fundingMin: grant.fundingMin,
            fundingMax: grant.fundingMax,
            costSharePercent: grant.costSharePercent,
            deadline: grant.deadline,
            deadlineLabel: grant.deadlineLabel,
            closingSoon: grant.closingSoon,
            minAcres: grant.minAcres,
            maxYearsExperience: grant.maxYearsExperience,
            eligibleOperations: grant.eligibleOperations,
            summary: grant.summary,
            description: grant.description,
            eligibilityHighlights: grant.eligibilityHighlights,
            requiredDocuments: grant.requiredDocuments,
            imageUrl: grant.imageUrl || '',
            imageAlt: grant.imageAlt || '',
            motif: grant.motif,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ),
      );
      await loadPublicGrants();
      showToast('Starter grant programs imported to database');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'grants');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <p className="font-display text-xl text-muted">Loading FarmFundNow…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Header
        user={user}
        activeView={activeView}
        onNavigateLanding={handleNavigateLanding}
        onOpenPortal={handleOpenPortal}
        onOpenAuth={() => {
          setPendingGrant(null);
          setAuthError(null);
          setAuthModalOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      {activeView === 'landing' && (
        <LandingView
          user={user}
          grants={activeGrants}
          savedGrantIds={savedGrantIds}
          onToggleSave={handleToggleSaveGrant}
          onInspectGrant={(grant) => setInspectedGrant(grant)}
          onApplyGrant={(grant) => handleApplyGrant(grant)}
          onOpenAuth={() => {
            setPendingGrant(null);
            setAuthError(null);
            setAuthModalOpen(true);
          }}
          onOpenPortal={() => handleOpenPortal('applications')}
        />
      )}

      {activeView === 'portal' && user && (
        <ClientPortal
          activeTab={portalTab}
          onChangeTab={setPortalTab}
          isAdmin={isAdmin}
          loadingData={loadingData}
          profile={profile}
          grants={activeGrants}
          applications={applications}
          allApplications={allApplications}
          savedGrantIds={savedGrantIds}
          onStartNewGrant={(grant) => handleApplyGrant(grant)}
          onEditApplication={handleEditApplication}
          onDeleteDraft={handleDeleteDraft}
          onWithdrawApplication={handleWithdrawApplication}
          onToggleSaveGrant={handleToggleSaveGrant}
          onSaveProfile={handleSaveProfile}
          onAdminUpdateApplication={handleAdminUpdateApplication}
          onOpenWithdrawal={(app) => setWithdrawalApp(app)}
        />
      )}

      {activeView === 'admin-login' && (
        <AdminLoginView
          isBusy={adminAuthBusy}
          errorMessage={adminAuthError}
          infoMessage={adminAuthInfo}
          needsEmailVerification={Boolean(
            user &&
              (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
              !user.emailVerified,
          )}
          onSignIn={handleAdminEmailSignIn}
          onSendResetEmail={async () => {
            await handleSendAdminPasswordReset();
          }}
          onResendVerification={handleResendAdminVerification}
          onCheckVerification={handleCheckAdminVerification}
          onSignOut={handleSignOut}
          onBackHome={() => handleNavigateLanding()}
        />
      )}

      {activeView === 'admin' && user && isAdmin && (
        <AdminPanel
          currentAdminUid={user.uid}
          activeTab={adminTab}
          onChangeTab={setAdminTab}
          users={adminUsers}
          grants={activeGrants}
          grantsFromFirestore={grantsFromFirestore}
          applications={allApplications}
          loading={adminLoading}
          onBackToPortal={() => handleOpenPortal('applications')}
          onRefresh={loadAdminData}
          onSaveUser={handleAdminSaveUser}
          onDeleteUser={handleAdminDeleteUser}
          onSaveGrant={handleAdminSaveGrant}
          onDeleteGrant={handleAdminDeleteGrant}
          onSeedStarterGrants={handleSeedStarterGrants}
          onUpdateApplication={handleAdminUpdateApplication}
          onChangeAdminPassword={handleChangeAdminPassword}
          onSendAdminPasswordReset={handleSendAdminPasswordReset}
        />
      )}

      {activeView === 'apply' && user && wizardGrant && (
        <ApplicationWizard
          grant={wizardGrant}
          grants={activeGrants}
          existingApplication={editingApplication}
          profile={profile}
          isSaving={isSavingApplication}
          onSelectGrant={(selected) => setWizardGrant(selected)}
          onCancel={() => {
            setEditingApplication(null);
            setActiveView('portal');
            setPortalTab('applications');
          }}
          onSave={handleSaveApplication}
        />
      )}

      <GrantDetailModal
        grant={inspectedGrant}
        isSaved={inspectedGrant ? savedGrantIds.has(inspectedGrant.id) : false}
        onClose={() => setInspectedGrant(null)}
        onToggleSave={handleToggleSaveGrant}
        onStartApplication={(grant) => handleApplyGrant(grant)}
      />

      <AuthModal
        isOpen={authModalOpen}
        isBusy={authBusy}
        errorMessage={authError}
        pendingGrant={pendingGrant}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
      />

      {withdrawalApp && (
        <WithdrawalModal
          application={withdrawalApp}
          isBusy={isFeeBusy}
          onClose={() => setWithdrawalApp(null)}
          onPayFee={handlePayAuthorizationFee}
          onReleaseFunds={handleReleaseGrantFunds}
        />
      )}

      <GrantAwardPopup
        enabled={activeView === 'landing' && !inspectedGrant && !authModalOpen}
        grants={activeGrants}
        onInspectGrant={(grant) => setInspectedGrant(grant)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-lg border border-line bg-surface text-sm font-medium text-ink"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FarmFundNowApp />
    </ErrorBoundary>
  );
}
