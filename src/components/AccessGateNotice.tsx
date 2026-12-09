import { useState } from 'react';
import { Clock, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { CampusCrest } from './CampusCrest';
import { useAuth } from '../context/AuthContext';
import type { PortalSettings } from '../types';

interface AccessGateNoticeProps {
  portalSettings: PortalSettings;
}

export function AccessGateNotice({ portalSettings }: AccessGateNoticeProps) {
  const { user, refreshAuthUser, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  if (!user || user.role === 'admin' || user.accessStatus === 'approved') {
    return null;
  }

  const isBlocked = user.accessStatus === 'blocked';

  const handleCheckStatus = async () => {
    setChecking(true);
    setStatusMessage('');
    try {
      const updated = await refreshAuthUser();
      if (updated?.accessStatus === 'approved') {
        setStatusMessage('Your account is approved! Unlocking portal...');
      } else if (updated?.accessStatus === 'blocked') {
        setStatusMessage('Access is currently restricted by the campus administrator.');
      } else {
        setStatusMessage('Still awaiting administrator approval. Please check back shortly.');
      }
    } catch {
      setStatusMessage('Unable to refresh status right now. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-14rem)] max-w-xl items-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full rounded-xl border border-white/80 bg-white/95 p-8 shadow-xl backdrop-blur-md"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-5">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
                isBlocked
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {isBlocked ? <ShieldAlert className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9A3412]">
                {portalSettings.campusName} · {portalSettings.campusSubtitle}
              </p>
              <h1 className="mt-0.5 font-serif text-2xl font-semibold text-[#1C1917]">
                {isBlocked ? 'Account Login Restricted' : 'Awaiting Admin Approval'}
              </h1>
            </div>
          </div>
          <CampusCrest className="h-10 w-10 shrink-0" />
        </div>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#44403C]">
          <div className="rounded-lg border border-[#E5DEC9] bg-[#FAF7F0] px-4 py-3 text-xs">
            <p className="font-semibold text-[#1C1917]">Signed in as {user.name}</p>
            <p className="mt-0.5 font-mono text-[#57534E]">
              {user.email || user.phoneNumber || user.id}
            </p>
          </div>

          {isBlocked ? (
            <p>
              Your student login access has been disabled or paused by the campus administrator. If
              you believe this is a mistake, contact the Student Affairs desk at{' '}
              <span className="font-mono font-medium text-[#1E3A8A]">
                {portalSettings.contactEmail || portalSettings.contactPhone}
              </span>
              .
            </p>
          ) : (
            <p>
              Your account is registered and now visible in the Administrator Approval Queue. Once
              approved by the campus admin, you will be able to register for events, manage passes,
              and submit inquiries.
            </p>
          )}

          {statusMessage && (
            <p className="rounded border border-[#D6CEBE] bg-[#FAF7F0] px-3.5 py-2 text-xs font-medium text-[#1C1917]">
              {statusMessage}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#E5DEC9] pt-5">
          {!isBlocked && (
            <button
              type="button"
              disabled={checking}
              onClick={handleCheckStatus}
              className="inline-flex cursor-pointer items-center gap-2 bg-[#1E3A8A] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : 'Check Approval Status'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex cursor-pointer items-center gap-2 border border-[#D6CEBE] bg-white px-4 py-2.5 text-xs font-semibold text-[#44403C] transition-colors hover:border-[#1C1917]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </motion.div>
    </main>
  );
}
