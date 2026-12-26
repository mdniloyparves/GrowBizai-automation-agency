import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../data/catalogDefaults';
import { auth, isMockMode } from '../lib/firebase';
import {
  DISPOSABLE_EMAIL_ERROR_MESSAGE,
  checkAdminMembership,
  getOrCreateUserProfile,
  isDisposableEmail,
  isSuperAdminEmail,
  normalizeEmailForTrialCheck,
} from '../services/firestoreService';
import type { UserProfile, UserRole } from '../types/domain';

export interface EmailSignUpResult {
  ok: boolean;
  email?: string;
  verificationSent?: boolean;
  error?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  emailVerified: boolean;
  isAdmin: boolean;
  isMockAuth: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<UserProfile | null>;
  signUpWithEmail: (params: {
    name: string;
    email: string;
    password: string;
  }) => Promise<EmailSignUpResult>;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string }>;
  reloadUserVerification: () => Promise<boolean>;
  mockSignIn: (role: UserRole, email?: string) => Promise<UserProfile>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const MOCK_SESSION_KEY = 'growbizai_mock_session';

function mapFirebaseAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method).';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase Authentication. Please check your connection.';
    case 'auth/unauthorized-domain':
      return 'This app domain is not authorized yet in Firebase Console (Authentication → Settings → Authorized domains).';
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminFlag, setIsAdminFlag] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const hydrateUserProfile = useCallback(async (firebaseUser: User): Promise<UserProfile | null> => {
    const email = firebaseUser.email ?? 'client@growbizai.io';
    if (isDisposableEmail(email)) {
      setAuthError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      setProfile(null);
      setIsAdminFlag(false);
      if (auth) {
        try {
          await firebaseSignOut(auth);
        } catch {
          // ignore sign-out error on disposable domain rejection
        }
      }
      return null;
    }

    const displayName =
      (firebaseUser.displayName ?? '').trim() || email.split('@')[0] || 'GrowBizAI Client';
    const isVerifiedSuperAdmin = isSuperAdminEmail(firebaseUser.email) && firebaseUser.emailVerified;

    try {
      const loadedProfile = await getOrCreateUserProfile({
        uid: firebaseUser.uid,
        email,
        displayName,
        emailVerified: firebaseUser.emailVerified,
      });
      const adminCheck =
        isVerifiedSuperAdmin ||
        (await checkAdminMembership(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.emailVerified,
        ));
      const resolvedRole: UserRole = adminCheck ? 'ADMIN' : 'CLIENT';
      const finalProfile: UserProfile = {
        ...loadedProfile,
        normalizedEmail: loadedProfile.normalizedEmail || normalizeEmailForTrialCheck(email),
        role: resolvedRole,
      };
      setProfile(finalProfile);
      setIsAdminFlag(resolvedRole === 'ADMIN');
      return finalProfile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === DISPOSABLE_EMAIL_ERROR_MESSAGE) {
        setAuthError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
        setProfile(null);
        setIsAdminFlag(false);
        return null;
      }
      console.error('Failed to hydrate user profile from Firestore:', err);
      const fallbackRole: UserRole = isVerifiedSuperAdmin ? 'ADMIN' : 'CLIENT';
      const fallbackProfile: UserProfile = {
        uid: firebaseUser.uid,
        email,
        normalizedEmail: normalizeEmailForTrialCheck(email),
        displayName,
        role: fallbackRole,
        company: '',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setProfile(fallbackProfile);
      setIsAdminFlag(fallbackRole === 'ADMIN');
      return fallbackProfile;
    }
  }, []);

  useEffect(() => {
    if (isMockMode || !auth) {
      try {
        const saved = localStorage.getItem(MOCK_SESSION_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as UserProfile;
          if (isDisposableEmail(parsed.email)) {
            localStorage.removeItem(MOCK_SESSION_KEY);
          } else {
            const resolvedRole: UserRole =
              parsed.role === 'ADMIN' || isSuperAdminEmail(parsed.email) ? 'ADMIN' : 'CLIENT';
            setProfile({
              ...parsed,
              normalizedEmail: parsed.normalizedEmail || normalizeEmailForTrialCheck(parsed.email),
              role: resolvedRole,
              createdAt: new Date(parsed.createdAt),
              updatedAt: new Date(parsed.updatedAt),
            });
            setIsAdminFlag(resolvedRole === 'ADMIN');
          }
        }
      } catch {
        // ignore parse errors
      }
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await hydrateUserProfile(firebaseUser);
      } else {
        setProfile(null);
        setIsAdminFlag(false);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [hydrateUserProfile]);

  const signInWithGoogle = useCallback(async (): Promise<UserProfile | null> => {
    setAuthError(null);
    if (isMockMode || !auth) {
      setAuthError('Firebase Auth keys are not configured; use Demo Client or Demo Admin sign-in.');
      return null;
    }
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      if (isDisposableEmail(cred.user.email)) {
        await firebaseSignOut(auth);
        setUser(null);
        setProfile(null);
        setIsAdminFlag(false);
        setAuthError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
        return null;
      }
      setUser(cred.user);
      return await hydrateUserProfile(cred.user);
    } catch (err) {
      const msg = mapFirebaseAuthError(err, 'Unable to sign in with Google.');
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
      return null;
    }
  }, [hydrateUserProfile]);

  const signUpWithEmail = useCallback(
    async ({
      name,
      email,
      password,
    }: {
      name: string;
      email: string;
      password: string;
    }): Promise<EmailSignUpResult> => {
      setAuthError(null);
      if (isMockMode || !auth) {
        const msg = 'Firebase Authentication is not configured in this environment.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim();

      if (isDisposableEmail(cleanEmail)) {
        setAuthError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
        return { ok: false, error: DISPOSABLE_EMAIL_ERROR_MESSAGE };
      }
      if (password.length < 6) {
        const msg = 'Password must be at least 6 characters long.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }

        let verificationSent = false;
        try {
          await sendEmailVerification(cred.user);
          verificationSent = true;
        } catch (verifyErr) {
          setAuthError(
            mapFirebaseAuthError(
              verifyErr,
              'Account created, but we could not send the verification email yet. Click Resend below.',
            ),
          );
        }

        setUser(cred.user);
        await hydrateUserProfile(cred.user);
        return {
          ok: true,
          email: cred.user.email ?? cleanEmail,
          verificationSent,
        };
      } catch (err) {
        const msg = mapFirebaseAuthError(err, 'Unable to create account. Please try again.');
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    [hydrateUserProfile],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile | null> => {
      setAuthError(null);
      if (isMockMode || !auth) {
        setAuthError('Firebase Authentication is not configured in this environment.');
        return null;
      }

      const cleanEmail = email.trim().toLowerCase();
      if (isDisposableEmail(cleanEmail)) {
        setAuthError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
        return null;
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        setUser(cred.user);
        return await hydrateUserProfile(cred.user);
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err, 'Unable to sign in with email and password.'));
        return null;
      }
    },
    [hydrateUserProfile],
  );

  const resendVerificationEmail = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!auth?.currentUser) {
      return { ok: false, message: 'No signed-in account found. Please sign in first.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return {
        ok: true,
        message: `Verification email re-sent to ${auth.currentUser.email}. Please check your Inbox and Spam/Junk folder.`,
      };
    } catch (err) {
      return {
        ok: false,
        message: mapFirebaseAuthError(
          err,
          'Could not resend verification email. Please wait a minute and try again.',
        ),
      };
    }
  }, []);

  const reloadUserVerification = useCallback(async (): Promise<boolean> => {
    if (!auth?.currentUser) return false;
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      setUser(refreshed);
      await hydrateUserProfile(refreshed);
      return Boolean(refreshed.emailVerified);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Unable to refresh verification status.'));
      return false;
    }
  }, [hydrateUserProfile]);

  const mockSignIn = useCallback(async (role: UserRole, customEmail?: string): Promise<UserProfile> => {
    if (!isMockMode || !import.meta.env.DEV) {
      throw new Error('Mock sign-in is disabled.');
    }
    setAuthError(null);
    const email =
      customEmail ||
      (role === 'ADMIN' ? BOOTSTRAPPED_ADMIN_EMAIL : 'founder@acmelogistics.io');
    if (isDisposableEmail(email)) {
      setAuthError(DISPOSABLE_EMAIL_ERROR_MESSAGE);
      throw new Error(DISPOSABLE_EMAIL_ERROR_MESSAGE);
    }
    const resolvedRole: UserRole = isSuperAdminEmail(email) ? 'ADMIN' : role;
    const uid = resolvedRole === 'ADMIN' ? 'demo-admin-uid' : 'demo-client-uid';
    const created: UserProfile = {
      uid,
      email,
      normalizedEmail: normalizeEmailForTrialCheck(email),
      displayName: resolvedRole === 'ADMIN' ? 'GrowBizAI Director' : 'Elena Rostova',
      role: resolvedRole,
      company: resolvedRole === 'ADMIN' ? 'GrowBizAI Venture Studio' : 'Acme Logistics',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(created));
    setProfile(created);
    setIsAdminFlag(resolvedRole === 'ADMIN');
    setAuthReady(true);
    return created;
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    if (isMockMode || !auth) {
      localStorage.removeItem(MOCK_SESSION_KEY);
      setProfile(null);
      setIsAdminFlag(false);
      return;
    }
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
    setIsAdminFlag(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await hydrateUserProfile(user);
    }
  }, [user, hydrateUserProfile]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const emailVerified = Boolean(
    profile && !isDisposableEmail(profile.email) && (isMockMode || user?.emailVerified),
  );

  const computedIsAdmin =
    isAdminFlag ||
    profile?.role === 'ADMIN' ||
    (isSuperAdminEmail(profile?.email) && (isMockMode || Boolean(user?.emailVerified)));

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      authReady,
      emailVerified,
      isAdmin: computedIsAdmin,
      isMockAuth: isMockMode,
      authError,
      signInWithGoogle,
      signUpWithEmail,
      signInWithEmail,
      resendVerificationEmail,
      reloadUserVerification,
      mockSignIn,
      signOut,
      refreshProfile,
      clearAuthError,
    }),
    [
      user,
      profile,
      authReady,
      emailVerified,
      computedIsAdmin,
      authError,
      signInWithGoogle,
      signUpWithEmail,
      signInWithEmail,
      resendVerificationEmail,
      reloadUserVerification,
      mockSignIn,
      signOut,
      refreshProfile,
      clearAuthError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
