import { useEffect, useRef, useState } from 'react';
import { Bell, BellRing, Check, Megaphone, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import { subscribeCampusUpdates } from '../services/campusFirestore';
import type { CampusUpdate } from '../types';
import { formatDateDisplay } from '../utils/formatters';

interface UpdatesBellProps {
  onNavigate: (page: AppPage) => void;
}

const LAST_SEEN_KEY = 'cc_updates_last_seen_v1';
const NOTIFIED_IDS_KEY = 'cc_updates_notified_ids_v1';

function readNotifiedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_IDS_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function saveNotifiedIds(ids: Set<string>): void {
  try {
    const arr = Array.from(ids).slice(-40);
    localStorage.setItem(NOTIFIED_IDS_KEY, JSON.stringify(arr));
  } catch {
    // Ignore storage errors
  }
}

function readLastSeen(): string {
  try {
    return localStorage.getItem(LAST_SEEN_KEY) || '';
  } catch {
    return '';
  }
}

function saveLastSeen(iso: string): void {
  try {
    localStorage.setItem(LAST_SEEN_KEY, iso);
  } catch {
    // Ignore storage errors
  }
}

function fireBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/assets/aistudio/image_f282cf78.png',
    });
  } catch {
    // Ignore notification restrictions inside embedded iframes
  }
}

export function UpdatesBell({ onNavigate }: UpdatesBellProps) {
  const { user, authReady } = useAuth();
  const [updates, setUpdates] = useState<CampusUpdate[]>([]);
  const [open, setOpen] = useState(false);
  const [lastSeen, setLastSeen] = useState<string>(() => readLastSeen());
  const [liveToast, setLiveToast] = useState<CampusUpdate | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return Notification.permission;
    }
  );
  const initialSnapshotRef = useRef(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authReady || !user || !user.verified) {
      setUpdates([]);
      initialSnapshotRef.current = true;
      return;
    }

    const unsubscribe = subscribeCampusUpdates((items) => {
      setUpdates(items);
      const notified = readNotifiedIds();

      if (initialSnapshotRef.current) {
        initialSnapshotRef.current = false;
        // Notify once on sign-in for brand-new unseen announcement if permission granted
        const newest = items[0];
        if (newest && !notified.has(newest.id) && (!lastSeen || newest.created_at > lastSeen)) {
          fireBrowserNotification(newest.title, newest.body);
          notified.add(newest.id);
          saveNotifiedIds(notified);
        }
        return;
      }

      // Live real-time update pushed while user is signed in
      const freshItems = items.filter((it) => !notified.has(it.id));
      if (freshItems.length > 0) {
        const latest = freshItems[0];
        setLiveToast(latest);
        fireBrowserNotification(latest.title, latest.body);
        freshItems.forEach((f) => notified.add(f.id));
        saveNotifiedIds(notified);
      }
    });

    return () => unsubscribe();
  }, [authReady, user, lastSeen]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  if (!user || !user.verified) return null;

  const unreadCount = updates.filter((u) => !lastSeen || u.created_at > lastSeen).length;

  const markAllRead = () => {
    const nowIso = new Date().toISOString();
    setLastSeen(nowIso);
    saveLastSeen(nowIso);
  };

  const handleEnableDeviceAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        fireBrowserNotification(
          'Campus Connect Alerts Enabled',
          'You will now receive campus event, notice, and announcement alerts on this device.'
        );
      }
    } catch {
      // Ignore permission errors
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) markAllRead();
        }}
        aria-label="Campus updates and notifications"
        className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#D6CEBE] bg-white text-[#1C1917] transition-colors hover:border-[#1E3A8A] hover:text-[#1E3A8A]"
      >
        {unreadCount > 0 ? <BellRing className="h-4 w-4 text-[#1E3A8A]" /> : <Bell className="h-4 w-4" />}
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1E3A8A] px-1 font-mono text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Live Popup Toast for Incoming Device Updates */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className="fixed right-5 bottom-5 z-50 w-80 max-w-[calc(100vw-2.5rem)] rounded-xl border border-blue-700 bg-[#0F2557] p-4 text-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Megaphone className="h-3.5 w-3.5" />
                New Campus Update
              </div>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                aria-label="Close update toast"
                className="cursor-pointer text-blue-200 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-sm font-semibold">{liveToast.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-blue-100">{liveToast.body}</p>
            <button
              type="button"
              onClick={() => {
                setLiveToast(null);
                onNavigate((liveToast.targetPage as AppPage) || 'events');
              }}
              className="mt-3 cursor-pointer text-xs font-semibold text-sky-300 underline hover:text-white"
            >
              View Update →
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dropdown Feed */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="fixed top-16 right-4 left-4 z-50 rounded-xl border border-blue-800 bg-[#0F2557] text-white shadow-2xl sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 sm:w-88"
          >
            <div className="flex items-center justify-between border-b border-blue-800/80 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                  Website Alerts &amp; Updates
                </p>
                <p className="text-[11px] text-blue-200">Synced live to your account</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close alerts"
                className="cursor-pointer p-1 text-blue-200 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {notifPermission === 'default' && (
              <div className="border-b border-blue-800/80 bg-[#172554] px-4 py-2.5">
                <button
                  type="button"
                  onClick={handleEnableDeviceAlerts}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded bg-sky-400 px-3 py-1.5 text-xs font-bold text-[#0F2557] transition-colors hover:bg-sky-300"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  Enable Device Push Notifications
                </button>
              </div>
            )}

            {notifPermission === 'granted' && (
              <div className="flex items-center gap-1.5 border-b border-blue-800/80 bg-[#172554]/60 px-4 py-2 text-[11px] text-emerald-300">
                <Check className="h-3.5 w-3.5" />
                Device notifications active on this browser
              </div>
            )}

            <div className="max-h-72 divide-y divide-blue-800/70 overflow-y-auto">
              {updates.length === 0 ? (
                <p className="p-5 text-center text-xs text-blue-200">
                  No campus announcements pushed yet.
                </p>
              ) : (
                updates.map((upd) => (
                  <button
                    key={upd.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onNavigate((upd.targetPage as AppPage) || 'events');
                    }}
                    className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-[#172554]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-sky-300">
                      <span>{upd.type}</span>
                      <span className="font-mono text-blue-200">
                        {formatDateDisplay(upd.created_at.slice(0, 10))}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-white">{upd.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-blue-100">{upd.body}</p>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
