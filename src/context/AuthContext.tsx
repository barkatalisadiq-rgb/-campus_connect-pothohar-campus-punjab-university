import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  fetchPortalSettings,
  seedInitialCampusDataIfEmpty,
} from '../services/campusFirestore';
import type { AuthUser, UserAccessStatus, UserRole } from '../types';

export type AppPage =
  | 'home'
  | 'events'
  | 'register'
  | 'my-registrations'
  | 'notices'
  | 'campus-life'
  | 'contact'
  | 'login'
  | 'signup'
  | 'admin';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'barkatalisadiq@gmail.com';
export const PASSWORD_RESET_TTL_MS = 5 * 60 * 1000;

export function formatAuthError(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Authentication failed. Please try again.';
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing login.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication Settings.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This password reset link has expired or already been used. Please request a fresh link.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete authentication.';
  }
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  signInWithGoogle: (department?: string) => Promise<AuthUser>;
  signInWithEmail: (email: string, password: string, department?: string) => Promise<AuthUser>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string,
    department?: string
  ) => Promise<AuthUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  verifyResetCode: (oobCode: string) => Promise<string>;
  confirmEmailPasswordReset: (oobCode: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PENDING_DEPT_PREFIX = 'cc_login_dept_v1_';

function savePendingDepartment(uid: string, department?: string): void {
  const clean = (department || '').trim().slice(0, 60);
  if (!clean) return;
  try {
    localStorage.setItem(`${PENDING_DEPT_PREFIX}${uid}`, clean);
  } catch {
    // Ignore storage errors
  }
}

function readPendingDepartment(uid: string): string {
  try {
    return (localStorage.getItem(`${PENDING_DEPT_PREFIX}${uid}`) || '').trim().slice(0, 60);
  } catch {
    return '';
  }
}

function clearPendingDepartment(uid: string): void {
  try {
    localStorage.removeItem(`${PENDING_DEPT_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

async function resolveAuthUser(fbUser: FirebaseUser, preferredDepartment?: string): Promise<AuthUser> {
  const email = (fbUser.email || '').trim().toLowerCase();
  const verified = Boolean(fbUser.emailVerified);
  const providerId = fbUser.providerData[0]?.providerId || 'password';
  const rawName = (fbUser.displayName || (email ? email.split('@')[0] : '') || 'Campus Member').trim();
  const displayName = (rawName.length >= 2 ? rawName : 'Campus Member').slice(0, 100);
  const phoneString = (fbUser.phoneNumber || '').slice(0, 30);
  const nowIso = new Date().toISOString();

  const cleanPreferredDept = (preferredDepartment || '').trim().slice(0, 60);
  if (cleanPreferredDept) {
    savePendingDepartment(fbUser.uid, cleanPreferredDept);
  }
  const pendingDept = cleanPreferredDept || readPendingDepartment(fbUser.uid);

  let isRosterAdmin = false;
  if (verified) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      isRosterAdmin = adminSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `admins/${fbUser.uid}`);
    }
  }

  const isBootstrappedAdmin = email === BOOTSTRAPPED_ADMIN_EMAIL && Boolean(fbUser.emailVerified);
  const role: UserRole = isBootstrappedAdmin || isRosterAdmin ? 'admin' : 'student';
  let accessStatus: UserAccessStatus = role === 'admin' ? 'approved' : 'pending';
  let resolvedDepartment = pendingDept;

  if (verified) {
    try {
      const [userSnap, portalSettings] = await Promise.all([
        getDoc(doc(db, 'users', fbUser.uid)),
        fetchPortalSettings(),
      ]);
      const userRef = doc(db, 'users', fbUser.uid);

      if (!userSnap.exists()) {
        accessStatus =
          role === 'admin'
            ? 'approved'
            : portalSettings.requireUserApproval
              ? 'pending'
              : 'approved';

        await setDoc(userRef, {
          uid: fbUser.uid,
          name: displayName,
          email: (fbUser.email || '').slice(0, 190),
          phoneNumber: phoneString,
          department: resolvedDepartment,
          providerId: providerId.slice(0, 40),
          role,
          accessStatus,
          lastLoginAt: nowIso,
          createdAt: serverTimestamp(),
        });
        clearPendingDepartment(fbUser.uid);
      } else {
        const existingData = userSnap.data() as {
          accessStatus?: UserAccessStatus;
          phoneNumber?: string;
          name?: string;
          department?: string;
        };
        const storedStatus = existingData.accessStatus;
        accessStatus =
          role === 'admin'
            ? 'approved'
            : storedStatus === 'pending' ||
                storedStatus === 'approved' ||
                storedStatus === 'blocked'
              ? storedStatus
              : 'approved';

        resolvedDepartment = (pendingDept || existingData.department || '').trim().slice(0, 60);

        await updateDoc(userRef, {
          name: displayName || existingData.name || 'Campus Member',
          phoneNumber: phoneString || existingData.phoneNumber || '',
          department: resolvedDepartment,
          providerId: providerId.slice(0, 40),
          lastLoginAt: nowIso,
          accessStatus,
        });
        clearPendingDepartment(fbUser.uid);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
    }
  } else if (role === 'admin') {
    accessStatus = 'approved';
  }

  if (role === 'admin') {
    await seedInitialCampusDataIfEmpty().catch(() => false);
  }

  return {
    id: fbUser.uid,
    name: displayName,
    email: fbUser.email || '',
    phoneNumber: fbUser.phoneNumber || undefined,
    department: resolvedDepartment || undefined,
    verified,
    providerId,
    role,
    accessStatus,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      void resolveAuthUser(fbUser)
        .then((resolved) => {
          setUser(resolved);
        })
        .catch(() => {
          const verified = Boolean(fbUser.emailVerified);
          const isFallbackAdmin =
            (fbUser.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified;
          setUser({
            id: fbUser.uid,
            name: fbUser.displayName || 'Campus Member',
            email: fbUser.email || '',
            phoneNumber: fbUser.phoneNumber || undefined,
            department: readPendingDepartment(fbUser.uid) || undefined,
            verified,
            providerId: fbUser.providerData[0]?.providerId || 'password',
            role: isFallbackAdmin ? 'admin' : 'student',
            accessStatus: isFallbackAdmin ? 'approved' : 'pending',
          });
        })
        .finally(() => {
          setAuthReady(true);
        });
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (department?: string): Promise<AuthUser> => {
    const credential = await signInWithPopup(auth, googleProvider);
    const resolved = await resolveAuthUser(credential.user, department);
    setUser(resolved);
    setAuthReady(true);
    return resolved;
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string, department?: string): Promise<AuthUser> => {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const resolved = await resolveAuthUser(credential.user, department);
      setUser(resolved);
      setAuthReady(true);
      return resolved;
    },
    []
  );

  const signUpWithEmail = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      department?: string
    ): Promise<AuthUser> => {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      savePendingDepartment(credential.user.uid, department);
      const cleanName = name.trim().slice(0, 100);
      if (cleanName) {
        await updateProfile(credential.user, { displayName: cleanName });
      }
      await sendEmailVerification(credential.user);
      const resolved = await resolveAuthUser(credential.user, department);
      setUser(resolved);
      setAuthReady(true);
      return resolved;
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    const cleanEmail = email.trim();
    const issuedAt = Date.now();
    const allowedHosts = new Set([
      'pu-pothohar-campus.web.app',
      'pu-pothohar-campus.firebaseapp.com',
      'gen-lang-client-0896542661.firebaseapp.com',
      'localhost',
    ]);
    if (allowedHosts.has(window.location.hostname)) {
      try {
        await sendPasswordResetEmail(auth, cleanEmail, {
          url: `${window.location.origin}/?resetIssuedAt=${issuedAt}`,
          handleCodeInApp: false,
        });
        return;
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        if (code !== 'auth/unauthorized-continue-uri') {
          throw err;
        }
      }
    }
    await sendPasswordResetEmail(auth, cleanEmail);
  }, []);

  const verifyResetCode = useCallback(async (oobCode: string): Promise<string> => {
    return verifyPasswordResetCode(auth, oobCode);
  }, []);

  const confirmEmailPasswordReset = useCallback(
    async (oobCode: string, newPassword: string): Promise<void> => {
      await confirmPasswordReset(auth, oobCode, newPassword);
    },
    []
  );

  const resendVerificationEmail = useCallback(async (): Promise<void> => {
    if (!auth.currentUser) {
      throw new Error('No signed-in user found.');
    }
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!auth.currentUser) return null;
    await auth.currentUser.reload();
    const resolved = await resolveAuthUser(auth.currentUser);
    setUser(resolved);
    setAuthReady(true);
    return resolved;
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        verifyResetCode,
        confirmEmailPasswordReset,
        resendVerificationEmail,
        refreshAuthUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
