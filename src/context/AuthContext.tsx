import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { ConfirmationResult, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { seedInitialCampusDataIfEmpty } from '../services/campusFirestore';
import type { AuthUser, UserRole } from '../types';

export type AppPage =
  | 'home'
  | 'events'
  | 'register'
  | 'my-registrations'
  | 'notices'
  | 'contact'
  | 'login'
  | 'signup'
  | 'admin'
  | 'panaflex';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'barkatalisadiq@gmail.com';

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
    case 'auth/billing-not-enabled':
      return 'Real SMS OTP requires upgrading Firebase to the Blaze billing plan (or add a Test Phone Number in Firebase Console → Authentication → Sign-in method → Phone). Google & Email sign-in work free without billing.';
    case 'auth/operation-not-allowed': {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('region')) {
        return 'SMS for this country (+92 Pakistan) is blocked in Firebase Console → Authentication → Settings → SMS region policy. Enable Pakistan (+92) there to send SMS codes.';
      }
      if (msg.toLowerCase().includes('billing')) {
        return 'Real SMS OTP requires the Firebase Blaze plan (or use Test Phone Numbers in Firebase Console → Authentication → Sign-in method → Phone).';
      }
      return 'This sign-in method is not enabled in Firebase Authentication.';
    }
    case 'auth/invalid-phone-number':
      return 'Please enter a valid mobile number (for example +923001234567 or 03001234567).';
    case 'auth/invalid-verification-code':
      return 'The 6-digit verification code is incorrect. Please check and try again.';
    case 'auth/code-expired':
      return 'Verification code expired. Please request a new code.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete authentication.';
  }
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  signInWithGoogle: () => Promise<AuthUser>;
  signInWithEmail: (email: string, password: string) => Promise<AuthUser>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<AuthUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<AuthUser | null>;
  startPhoneSignIn: (
    phoneNumber: string,
    recaptchaContainer: HTMLElement
  ) => Promise<{ confirmationResult: ConfirmationResult; verifier: RecaptchaVerifier }>;
  confirmPhoneCode: (
    confirmationResult: ConfirmationResult,
    code: string
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function resolveAuthUser(fbUser: FirebaseUser): Promise<AuthUser> {
  const email = (fbUser.email || '').trim().toLowerCase();
  const isPhoneProvider = fbUser.providerData.some((p) => p.providerId === 'phone');
  const verified = Boolean(fbUser.emailVerified || isPhoneProvider);
  const providerId =
    fbUser.providerData[0]?.providerId || (fbUser.phoneNumber ? 'phone' : 'password');
  const displayName = (
    fbUser.displayName ||
    (email ? email.split('@')[0] : '') ||
    fbUser.phoneNumber ||
    'Campus Member'
  )
    .trim()
    .slice(0, 100);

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

  if (verified) {
    try {
      const userRef = doc(db, 'users', fbUser.uid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid: fbUser.uid,
          name: displayName.length >= 2 ? displayName : 'Campus Member',
          email: fbUser.email || '',
          role: 'student',
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
    }
  }

  if (role === 'admin') {
    await seedInitialCampusDataIfEmpty().catch(() => false);
  }

  return {
    id: fbUser.uid,
    name: displayName,
    email: fbUser.email || '',
    phoneNumber: fbUser.phoneNumber || undefined,
    verified,
    providerId,
    role,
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
          const isPhoneProvider = fbUser.providerData.some((p) => p.providerId === 'phone');
          const verified = Boolean(fbUser.emailVerified || isPhoneProvider);
          setUser({
            id: fbUser.uid,
            name: fbUser.displayName || fbUser.phoneNumber || 'Campus Member',
            email: fbUser.email || '',
            phoneNumber: fbUser.phoneNumber || undefined,
            verified,
            providerId: fbUser.providerData[0]?.providerId || 'password',
            role:
              (fbUser.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
              fbUser.emailVerified
                ? 'admin'
                : 'student',
          });
        })
        .finally(() => {
          setAuthReady(true);
        });
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthUser> => {
    const credential = await signInWithPopup(auth, googleProvider);
    const resolved = await resolveAuthUser(credential.user);
    setUser(resolved);
    setAuthReady(true);
    return resolved;
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const resolved = await resolveAuthUser(credential.user);
    setUser(resolved);
    setAuthReady(true);
    return resolved;
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthUser> => {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = name.trim().slice(0, 100);
      if (cleanName) {
        await updateProfile(credential.user, { displayName: cleanName });
      }
      await sendEmailVerification(credential.user);
      const resolved = await resolveAuthUser(credential.user);
      setUser(resolved);
      setAuthReady(true);
      return resolved;
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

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

  const startPhoneSignIn = useCallback(
    async (phoneNumber: string, recaptchaContainer: HTMLElement) => {
      const raw = phoneNumber.replace(/[\s-]/g, '');
      const normalized = raw.startsWith('0') && raw.length === 11 ? `+92${raw.slice(1)}` : raw;
      recaptchaContainer.innerHTML = '';
      const verifier = new RecaptchaVerifier(auth, recaptchaContainer, {
        size: 'invisible',
      });
      try {
        const confirmationResult = await signInWithPhoneNumber(auth, normalized, verifier);
        return { confirmationResult, verifier };
      } catch (err) {
        verifier.clear();
        throw err;
      }
    },
    []
  );

  const confirmPhoneCode = useCallback(
    async (confirmationResult: ConfirmationResult, code: string): Promise<AuthUser> => {
      const credential = await confirmationResult.confirm(code.trim());
      const resolved = await resolveAuthUser(credential.user);
      setUser(resolved);
      setAuthReady(true);
      return resolved;
    },
    []
  );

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
        resendVerificationEmail,
        refreshAuthUser,
        startPhoneSignIn,
        confirmPhoneCode,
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
