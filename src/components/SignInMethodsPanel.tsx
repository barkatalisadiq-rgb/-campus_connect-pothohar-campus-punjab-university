import React, { useEffect, useRef, useState } from 'react';
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import { Mail, Phone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatAuthError, useAuth } from '../context/AuthContext';
import type { AuthUser } from '../types';

interface SignInMethodsPanelProps {
  variant?: 'default' | 'admin' | 'compact';
  initialEmailMode?: 'login' | 'signup';
  onSignedIn?: (user: AuthUser) => void;
}

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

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
  onSignedIn,
}: SignInMethodsPanelProps) {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    startPhoneSignIn,
    confirmPhoneCode,
  } = useAuth();

  const [method, setMethod] = useState<'google' | 'email' | 'phone'>('google');
  const [emailMode, setEmailMode] = useState<'login' | 'signup'>(initialEmailMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const verifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    return () => {
      try {
        verifierRef.current?.clear();
      } catch {
        // Ignore cleanup errors
      }
      verifierRef.current = null;
    };
  }, []);

  const switchMethod = (next: 'google' | 'email' | 'phone') => {
    setMethod(next);
    setError('');
    setInfo('');
  };

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      const signed = await signInWithGoogle();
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

    if (emailMode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const signed =
        emailMode === 'signup'
          ? await signUpWithEmail(fullName, email, password)
          : await signInWithEmail(email, password);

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

  const handleForgotPassword = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Enter your email address first, then click Forgot password.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setInfo(`Password reset link sent to ${email.trim()}.`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!recaptchaContainerRef.current) return;

    const clean = phoneNumber.replace(/[\s-]/g, '');
    if (!/^(\+92|0)?[1-9][0-9]{7,14}$/.test(clean)) {
      setError('Enter a valid phone number (e.g., 03001234567 or +923001234567).');
      return;
    }

    setSubmitting(true);
    try {
      verifierRef.current?.clear();
      const { confirmationResult, verifier } = await startPhoneSignIn(
        clean,
        recaptchaContainerRef.current
      );
      verifierRef.current = verifier;
      setConfirmation(confirmationResult);
      setInfo('SMS verification code sent. Enter the 6-digit code below.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setError('');
    setInfo('');
    if (otpCode.trim().length < 6) {
      setError('Please enter the 6-digit SMS verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const signed = await confirmPhoneCode(confirmation, otpCode);
      onSignedIn?.(signed);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const isAdminVariant = variant === 'admin';

  return (
    <div className="space-y-4">
      {/* Provider Switcher */}
      <div className="grid grid-cols-3 border border-[#E5DEC9] bg-[#F3EFE6] p-1">
        {(
          [
            { key: 'google', label: 'Google', icon: null },
            { key: 'email', label: 'Email', icon: Mail },
            { key: 'phone', label: 'Phone', icon: Phone },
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

        {method === 'email' && (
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
                    onClick={handleForgotPassword}
                    className="cursor-pointer text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id={`auth-pass-${variant}`}
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>

            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              disabled={submitting}
              className="w-full cursor-pointer bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : emailMode === 'signup' && !isAdminVariant
                  ? 'Create Account'
                  : 'Sign in with Email'}
            </motion.button>
          </motion.form>
        )}

        {method === 'phone' && (
          <motion.div
            key="phone"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
            className="space-y-3.5"
          >
            {!confirmation ? (
              <form onSubmit={handleSendOtp} className="space-y-3.5">
                <div>
                  <label
                    htmlFor={`auth-phone-${variant}`}
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Mobile Number (SMS OTP)
                  </label>
                  <input
                    id={`auth-phone-${variant}`}
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="03001234567 or +923001234567"
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 font-mono text-sm text-[#1C1917] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#78716C]">
                    Pakistani numbers starting with 03... are automatically formatted with +92.
                  </p>
                </div>
                <motion.button
                  type="submit"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={submitting}
                  className="w-full cursor-pointer bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
                >
                  {submitting ? 'Sending OTP...' : 'Send SMS Code'}
                </motion.button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor={`auth-otp-${variant}`}
                      className="block text-xs font-semibold text-[#1C1917]"
                    >
                      6-Digit Verification Code
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmation(null);
                        setOtpCode('');
                        setError('');
                        setInfo('');
                      }}
                      className="cursor-pointer text-[11px] font-semibold text-[#1E3A8A] hover:underline"
                    >
                      Change number
                    </button>
                  </div>
                  <input
                    id={`auth-otp-${variant}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 font-mono text-sm tracking-widest text-[#1C1917] transition-colors focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#78716C]">
                    Using a Firebase Test Phone Number? Enter the test code you set in Firebase Console
                    directly (no real SMS is sent).
                  </p>
                </div>
                <div className="flex gap-2">
                  <motion.button
                    type="submit"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={submitting}
                    className="flex-1 cursor-pointer bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
                  >
                    {submitting ? 'Verifying...' : 'Verify & Sign In'}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={submitting}
                    onClick={handleSendOtp}
                    className="cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2.5 text-xs font-semibold text-[#1C1917] hover:border-[#1C1917] disabled:opacity-60"
                  >
                    Resend
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <div ref={recaptchaContainerRef} />
    </div>
  );
}
