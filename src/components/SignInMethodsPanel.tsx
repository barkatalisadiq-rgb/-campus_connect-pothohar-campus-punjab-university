import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  formatAuthError,
  PASSWORD_RESET_TTL_MS,
  useAuth,
} from '../context/AuthContext';
import { fetchPortalSettings } from '../services/campusFirestore';
import { DEFAULT_DEPARTMENTS } from '../types';
import type { AuthUser } from '../types';

interface SignInMethodsPanelProps {
  variant?: 'default' | 'admin' | 'compact';
  initialEmailMode?: 'login' | 'signup';
  departments?: string[];
  onSignedIn?: (user: AuthUser) => void;
}

interface PasswordStrength {
  hasUpper: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  hasMinLen: boolean;
  isValid: boolean;
}

function evaluatePasswordStrength(pwd: string): PasswordStrength {
  const hasUpper = /[A-Z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSpecial = /[^A-Za-z0-9]/.test(pwd);
  const hasMinLen = pwd.length >= 8;
  return {
    hasUpper,
    hasNumber,
    hasSpecial,
    hasMinLen,
    isValid: hasUpper && hasNumber && hasSpecial && hasMinLen,
  };
}

function PasswordRequirementsHint({ password }: { password: string }) {
  const strength = evaluatePasswordStrength(password);
  const items = [
    { label: '1 Capital (A-Z)', ok: strength.hasUpper },
    { label: '1 Number (0-9)', ok: strength.hasNumber },
    { label: '1 Special (@#$!)', ok: strength.hasSpecial },
    { label: '8+ Characters', ok: strength.hasMinLen },
  ];

  return (
    <div className="mt-2 grid grid-cols-2 gap-1.5" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.label}
          className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
            item.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : password.length > 0
                ? 'border-[#9A3412]/35 bg-[#9A3412]/5 text-[#9A3412]'
                : 'border-[#E5DEC9] bg-[#FAF7F0] text-[#78716C]'
          }`}
        >
          <span
            className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm ${
              item.ok ? 'bg-emerald-600 text-white' : 'border border-current/40'
            }`}
          >
            {item.ok && <Check className="h-2.5 w-2.5" />}
          </span>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

interface ResetSessionRecord {
  email: string;
  requestedAt: number;
  expiresAt: number;
}

const RESET_SESSION_KEY = 'cc_password_reset_session_v1';
const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

function readResetSession(): ResetSessionRecord | null {
  try {
    const raw = localStorage.getItem(RESET_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResetSessionRecord>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.requestedAt === 'number' &&
      typeof parsed.expiresAt === 'number'
    ) {
      return {
        email: parsed.email,
        requestedAt: parsed.requestedAt,
        expiresAt: parsed.expiresAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeResetSession(session: ResetSessionRecord | null): void {
  try {
    if (!session) {
      localStorage.removeItem(RESET_SESSION_KEY);
    } else {
      localStorage.setItem(RESET_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function EmailVerificationNotice({ onVerified }: { onVerified?: (user: AuthUser) => void }) {
  const { user, resendVerificationEmail, refreshAuthUser, logout } = useAuth();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user || user.verified) return null;

  const handleResend = async () => {
    setError('');
    setStatus('');
    setBusy(true);
    try {
      await resendVerificationEmail();
      setStatus(`Verification link sent to ${user.email}. Check your inbox or spam folder.`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefresh = async () => {
    setError('');
    setStatus('');
    setBusy(true);
    try {
      const updated = await refreshAuthUser();
      if (updated?.verified) {
        setStatus('Email verified.');
        onVerified?.(updated);
      } else {
        setError('Your email is not verified yet. Please click the link sent to your inbox.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-[#D97706]/40 bg-[#FAF7F0] p-5 text-sm"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-[#9A3412]">
        Email Verification Required
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-[#44403C]">
        Signed in as <span className="font-mono font-semibold text-[#1C1917]">{user.email}</span>.
        Please verify your email address from your inbox to unlock registrations, inquiries, and
        protected campus actions.
      </p>

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-[#9A3412]">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="mt-3 text-xs font-medium text-[#14532D]">
          {status}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          disabled={busy}
          onClick={handleRefresh}
          className="cursor-pointer bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
        >
          {busy ? 'Checking...' : "I've Verified — Continue"}
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          disabled={busy}
          onClick={handleResend}
          className="cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] hover:border-[#1C1917] disabled:opacity-60"
        >
          Resend Email
        </motion.button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void logout()}
          className="cursor-pointer px-2 py-2 text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
        >
          Sign out
        </button>
      </div>
    </motion.div>
  );
}

export function SignInMethodsPanel({
  variant = 'default',
  initialEmailMode = 'login',
  departments,
  onSignedIn,
}: SignInMethodsPanelProps) {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    verifyResetCode,
    confirmEmailPasswordReset,
  } = useAuth();

  const [method, setMethod] = useState<'google' | 'email'>('google');
  const [emailMode, setEmailMode] = useState<'login' | 'signup'>(initialEmailMode);
  const [availableDepartments, setAvailableDepartments] = useState<string[]>(
    departments && departments.length > 0 ? departments : DEFAULT_DEPARTMENTS
  );
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // 5-minute password reset link timer state
  const [resetSession, setResetSession] = useState<ResetSessionRecord | null>(() =>
    readResetSession()
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  // In-app reset link completion (?mode=resetPassword&oobCode=...)
  const [oobCode, setOobCode] = useState<string | null>(null);
  const [oobEmail, setOobEmail] = useState<string>('');
  const [oobExpiredByTimer, setOobExpiredByTimer] = useState(false);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (departments && departments.length > 0) {
      setAvailableDepartments(departments);
      return;
    }
    let mounted = true;
    void fetchPortalSettings()
      .then((settings) => {
        if (mounted && settings.departments.length > 0) {
          setAvailableDepartments(settings.departments);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [departments]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    const codeParam = params.get('oobCode');
    const issuedParam = Number(params.get('resetIssuedAt') || '0');

    if (modeParam === 'resetPassword' && codeParam) {
      setMethod('email');
      setOobCode(codeParam);
      const localSess = readResetSession();
      const refIssued = issuedParam || localSess?.requestedAt || 0;
      if (refIssued > 0 && Date.now() - refIssued > PASSWORD_RESET_TTL_MS) {
        setOobExpiredByTimer(true);
        setError('This password reset link expired after the 5-minute security window.');
        return;
      }

      void verifyResetCode(codeParam)
        .then((verifiedEmail) => {
          setOobEmail(verifiedEmail);
          setEmail(verifiedEmail);
        })
        .catch((err) => {
          setOobExpiredByTimer(true);
          setError(formatAuthError(err));
        });
    }
  }, [verifyResetCode]);

  useEffect(() => {
    if (!resetSession) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetSession]);

  const remainingMs = resetSession ? Math.max(0, resetSession.expiresAt - nowMs) : 0;
  const isResetActive = Boolean(resetSession && remainingMs > 0);
  const isResetExpired = Boolean(resetSession && remainingMs <= 0);

  const switchMethod = (next: 'google' | 'email') => {
    setMethod(next);
    setError('');
    setInfo('');
  };

  const isAdminVariant = variant === 'admin';

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    if (!isAdminVariant && !selectedDepartment.trim()) {
      setError('Please select your department before continuing.');
      return;
    }
    setSubmitting(true);
    try {
      const signed = await signInWithGoogle(isAdminVariant ? undefined : selectedDepartment);
      onSignedIn?.(signed);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!isAdminVariant && !selectedDepartment.trim()) {
      setError('Please select your department before signing in.');
      return;
    }
    if (emailMode === 'signup' && !isAdminVariant && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    const strength = evaluatePasswordStrength(password);
    if (!strength.isValid) {
      setError(
        'Password must be at least 8 characters and include 1 Capital letter (A-Z), 1 Number (0-9), and 1 Special character (@#$!).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const dept = isAdminVariant ? undefined : selectedDepartment;
      const signed =
        emailMode === 'signup' && !isAdminVariant
          ? await signUpWithEmail(fullName, email, password, dept)
          : await signInWithEmail(email, password, dept);

      if (!signed.verified) {
        setInfo(
          `Verification link sent to ${signed.email}. Please verify your email from your inbox to continue.`
        );
      }
      onSignedIn?.(signed);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (overrideEmail?: string) => {
    setError('');
    setInfo('');
    const targetEmail = (overrideEmail ?? email).trim();
    if (!targetEmail) {
      setError('Enter your email address first, then click Forgot password.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(targetEmail);
      const requestedAt = Date.now();
      const nextSession: ResetSessionRecord = {
        email: targetEmail,
        requestedAt,
        expiresAt: requestedAt + PASSWORD_RESET_TTL_MS,
      };
      writeResetSession(nextSession);
      setResetSession(nextSession);
      setNowMs(requestedAt);
      setOobCode(null);
      setOobExpiredByTimer(false);
      setInfo(
        `Password reset link sent to ${targetEmail}. For security, use the link within 05:00 minutes.`
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode) return;
    setError('');
    setInfo('');

    if (oobExpiredByTimer || (resetSession && Date.now() > resetSession.expiresAt)) {
      setOobExpiredByTimer(true);
      setError('This reset link expired after 5 minutes. Please request a fresh password reset link.');
      return;
    }

    const strength = evaluatePasswordStrength(newResetPassword);
    if (!strength.isValid) {
      setError(
        'New password must be at least 8 characters and include 1 Capital letter (A-Z), 1 Number (0-9), and 1 Special character (@#$!).'
      );
      return;
    }

    setSubmitting(true);
    try {
      await confirmEmailPasswordReset(oobCode, newResetPassword);
      writeResetSession(null);
      setResetSession(null);
      setOobCode(null);
      setNewResetPassword('');
      window.history.replaceState({}, '', window.location.pathname);
      setInfo('Password updated successfully! You can now sign in with your new password.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const emailPasswordStrength = evaluatePasswordStrength(password);

  return (
    <div className="space-y-4">
      {/* Student Department Selection on Login / Sign Up */}
      {!isAdminVariant && !oobCode && (
        <div className="rounded-lg border border-blue-200 bg-[#FAF7F0] p-3.5 dark:border-blue-800/70 dark:bg-[#0F2557]/35">
          <label
            htmlFor={`auth-dept-${variant}`}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]"
          >
            <Building2 className="h-3.5 w-3.5 text-[#1E3A8A]" />
            Your Department <span className="text-[#9A3412]">*</span>
          </label>
          <select
            id={`auth-dept-${variant}`}
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              if (error.toLowerCase().includes('department')) setError('');
            }}
            className="mt-1.5 w-full rounded border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
          >
            <option value="">-- Select Your Department --</option>
            {availableDepartments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 2-Provider Switcher (Google & Email) */}
      <div className="grid grid-cols-2 border border-[#E5DEC9] bg-[#F3EFE6] p-1">
        {(
          [
            { key: 'google', label: 'Google', icon: null },
            { key: 'email', label: 'Email', icon: Mail },
          ] as const
        ).map((tab) => {
          const active = method === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchMethod(tab.key)}
              className={`relative flex cursor-pointer items-center justify-center gap-1.5 py-2 text-xs font-semibold transition-colors ${
                active ? 'text-[#1E3A8A]' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`auth-method-${variant}`}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 bg-white shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-xs font-medium text-[#9A3412]"
          >
            {error}
          </motion.div>
        )}

        {info && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-3 text-xs font-medium text-[#14532D]"
          >
            {info}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {method === 'google' && (
          <motion.div
            key="google"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
            className="space-y-3"
          >
            {variant !== 'compact' && (
              <p className="text-xs leading-relaxed text-[#57534E]">
                {isAdminVariant
                  ? 'Sign in with your authorized campus administrator Google account.'
                  : 'Continue instantly with your verified Google account.'}
              </p>
            )}
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              disabled={submitting}
              onClick={handleGoogle}
              className="flex w-full cursor-pointer items-center justify-center gap-3 bg-[#1E3A8A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                />
              </svg>
              {submitting ? 'Signing in...' : 'Continue with Google'}
            </motion.button>
          </motion.div>
        )}

        {method === 'email' && oobCode && (
          <motion.form
            key="reset-confirm"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            onSubmit={handleCompletePasswordReset}
            className="space-y-4 border border-[#1E3A8A]/25 bg-[#FAF7F0] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A8A]">
                <KeyRound className="h-4 w-4" />
                Complete Password Reset
              </div>
              {resetSession && (
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    isResetActive ? 'text-[#1E3A8A]' : 'text-[#9A3412]'
                  }`}
                >
                  {isResetActive ? formatCountdown(remainingMs) : 'EXPIRED'}
                </span>
              )}
            </div>

            {oobExpiredByTimer || isResetExpired ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#9A3412]">
                  Your 5-minute password reset link has expired for security. Request a new reset
                  link below.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleForgotPassword(oobEmail || resetSession?.email || email)}
                    className="inline-flex cursor-pointer items-center gap-1.5 bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#172554]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Request New 5-Min Link
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOobCode(null);
                      setOobExpiredByTimer(false);
                      window.history.replaceState({}, '', window.location.pathname);
                    }}
                    className="cursor-pointer border border-[#D6CEBE] bg-white px-3 py-2 text-xs font-semibold text-[#57534E]"
                  >
                    Back to Sign in
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-[#57534E]">
                  Setting new password for{' '}
                  <span className="font-mono font-semibold text-[#1C1917]">
                    {oobEmail || email}
                  </span>
                </p>
                <div>
                  <label htmlFor="reset-new-pass" className="block text-xs font-semibold text-[#1C1917]">
                    New Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="reset-new-pass"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newResetPassword}
                      onChange={(e) => setNewResetPassword(e.target.value)}
                      placeholder="e.g., Campus@2027"
                      className="w-full border border-[#D6CEBE] bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#1C1917]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword((s) => !s)}
                      aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-[#78716C] hover:text-[#1C1917]"
                    >
                      {showResetPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <PasswordRequirementsHint password={newResetPassword} />
                </div>
                <button
                  type="submit"
                  disabled={submitting || !evaluatePasswordStrength(newResetPassword).isValid}
                  className="w-full cursor-pointer bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#172554] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {submitting ? 'Updating Password...' : 'Save New Password'}
                </button>
              </>
            )}
          </motion.form>
        )}

        {method === 'email' && !oobCode && (
          <motion.form
            key="email"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
            onSubmit={handleEmailSubmit}
            className="space-y-3.5"
          >
            {!isAdminVariant && (
              <div className="flex items-center justify-between border-b border-[#F0EAE0] pb-2 text-xs">
                <span className="font-medium text-[#57534E]">
                  {emailMode === 'login' ? 'Sign in with Email' : 'Create Student Account'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode((m) => (m === 'login' ? 'signup' : 'login'));
                    setError('');
                    setInfo('');
                  }}
                  className="cursor-pointer font-semibold text-[#1E3A8A] hover:underline"
                >
                  {emailMode === 'login' ? 'Create an account' : 'Already have an account?'}
                </button>
              </div>
            )}

            {/* 5-Minute Password Reset Timer Card */}
            {resetSession && (
              <div
                className={`rounded-lg border px-3.5 py-3 text-xs ${
                  isResetActive
                    ? 'border-blue-800 bg-[#0F2557] text-white'
                    : 'border-[#9A3412]/40 bg-[#9A3412]/10 text-[#9A3412]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {isResetActive ? (
                      <Clock className="h-3.5 w-3.5 text-sky-300" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                    {isResetActive ? 'Reset Link Active (5-Min Window)' : 'Reset Link Expired'}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                      isResetActive
                        ? 'bg-white/15 text-sky-200'
                        : 'bg-[#9A3412] text-white'
                    }`}
                  >
                    {isResetActive ? formatCountdown(remainingMs) : '00:00'}
                  </span>
                </div>
                <p
                  className={`mt-1.5 text-[11px] leading-relaxed ${
                    isResetActive ? 'text-blue-100' : 'text-[#7C2D12]'
                  }`}
                >
                  {isResetActive
                    ? `Sent to ${resetSession.email}. Complete your password change before the 5-minute countdown ends.`
                    : `The reset link sent to ${resetSession.email} expired after 5 minutes. Request a new link to continue.`}
                </p>
                {isResetExpired && (
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleForgotPassword(resetSession.email)}
                      className="inline-flex cursor-pointer items-center gap-1 bg-[#1E3A8A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#172554]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Send New Link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        writeResetSession(null);
                        setResetSession(null);
                      }}
                      className="cursor-pointer text-[11px] font-semibold underline"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            )}

            {emailMode === 'signup' && !isAdminVariant && (
              <div>
                <label
                  htmlFor={`auth-name-${variant}`}
                  className="block text-xs font-semibold text-[#1C1917]"
                >
                  Full name
                </label>
                <input
                  id={`auth-name-${variant}`}
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Barkat Ali"
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor={`auth-email-${variant}`}
                className="block text-xs font-semibold text-[#1C1917]"
              >
                Email address
              </label>
              <input
                id={`auth-email-${variant}`}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isAdminVariant ? 'barkatalisadiq@gmail.com' : 'student@gmail.com'}
                className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor={`auth-pass-${variant}`}
                  className="block text-xs font-semibold text-[#1C1917]"
                >
                  Password
                </label>
                {emailMode === 'login' && (
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    className="cursor-pointer text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                  >
                    {isResetActive ? `Reset active (${formatCountdown(remainingMs)})` : 'Forgot password?'}
                  </button>
                )}
              </div>
              <div className="relative mt-1">
                <input
                  id={`auth-pass-${variant}`}
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="e.g., Campus@2027"
                  className="w-full border border-[#D6CEBE] bg-[#FBF9F5] py-2.5 pr-10 pl-3.5 text-sm text-[#1C1917] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-[#78716C] hover:text-[#1C1917]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <PasswordRequirementsHint password={password} />
            </div>

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              disabled={submitting || !emailPasswordStrength.isValid}
              className="w-full cursor-pointer bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting
                ? 'Please wait...'
                : emailMode === 'signup' && !isAdminVariant
                  ? 'Create Account'
                  : 'Sign in with Email'}
            </motion.button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
