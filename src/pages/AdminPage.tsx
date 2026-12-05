import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { CampusCrest } from '../components/CampusCrest';
import { EmailVerificationNotice, SignInMethodsPanel } from '../components/SignInMethodsPanel';
import { BOOTSTRAPPED_ADMIN_EMAIL, useAuth } from '../context/AuthContext';
import {
  createAdminNotice,
  decideCancellation,
  deleteAdminEvent,
  deleteAdminMessage,
  deleteAdminNotice,
  fetchAdminOverview,
  formatFirebaseErrorMessage,
  saveAdminEvent,
  seedSampleCampusData,
  updateAdminMessageStatus,
} from '../services/campusFirestore';
import { EVENT_CATEGORIES } from '../types';
import type {
  AdminOverviewData,
  CampusEvent,
  CampusNotice,
  EventCategory,
  RegistrationStatus,
} from '../types';
import { formatDateDisplay } from '../utils/formatters';

interface AdminPageProps {
  events: CampusEvent[];
  notices: CampusNotice[];
  onRefreshAll: () => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Typographic Card (No Photo)', value: '' },
  {
    label: 'IT Lab & Hackathon',
    value: '/src/assets/images/event_tech_symposium_1796154649936.jpg',
  },
  {
    label: 'Law Moot Court Hall',
    value: '/src/assets/images/event_law_moot_1796154649233.jpg',
  },
  {
    label: 'Cultural Courtyard & Mushaira',
    value: '/src/assets/images/event_cultural_gala_1796154648459.jpg',
  },
  {
    label: 'Campus Cricket Oval',
    value: '/src/assets/images/event_sports_cricket_1796154650018.jpg',
  },
  {
    label: 'Jinnah Hall Auditorium',
    value: '/src/assets/images/event_career_summit_1796154648907.jpg',
  },
];

interface EventFormState {
  id: string | null;
  title: string;
  category: EventCategory;
  event_date: string;
  event_time: string;
  venue: string;
  description: string;
  deadline: string;
  participant_limit: number;
  image: string;
}

const EMPTY_EVENT_FORM: EventFormState = {
  id: null,
  title: '',
  category: 'Academic',
  event_date: '2027-01-25',
  event_time: '10:00',
  venue: '',
  description: '',
  deadline: '2027-01-20',
  participant_limit: 50,
  image: '',
};

export function AdminPage({ events, notices, onRefreshAll }: AdminPageProps) {
  const { user, logout } = useAuth();

  const [authError, setAuthError] = useState('');

  // Dashboard state
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashTab, setDashTab] = useState<'events' | 'registrations' | 'notices' | 'feedback'>(
    'events'
  );
  const [flash, setFlash] = useState('');
  const [dashError, setDashError] = useState('');
  const [seeding, setSeeding] = useState(false);

  // Event form modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState<EventFormState>(EMPTY_EVENT_FORM);
  const [eventModalError, setEventModalError] = useState('');
  const [eventSaving, setEventSaving] = useState(false);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);

  // Registration filter
  const [regStatusFilter, setRegStatusFilter] = useState<
    'all' | 'cancel_requested' | 'confirmed' | 'cancelled'
  >('all');

  // Notice form
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState('Academic');
  const [noticeAuthor, setNoticeAuthor] = useState('Office of Campus Administration');
  const [noticeSummary, setNoticeSummary] = useState('');
  const [noticePinned, setNoticePinned] = useState(false);
  const [noticeSaving, setNoticeSaving] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setDashLoading(true);
    setDashError('');
    try {
      const data = await fetchAdminOverview(events);
      setOverview(data);
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to load admin overview.');
    } finally {
      setDashLoading(false);
    }
  }, [user, events]);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadOverview();
    }
  }, [user, loadOverview]);

  useEffect(() => {
    if (!eventModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEventModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [eventModalOpen]);

  const handleAdminSignedIn = (signedUser: { email: string; role: string; verified: boolean }) => {
    setAuthError('');
    if (signedUser.verified && signedUser.role !== 'admin') {
      setAuthError(
        `Signed in as ${signedUser.email || 'this account'}, which does not have administrator privileges.`
      );
    }
  };

  const handleLoadSampleData = async () => {
    setDashError('');
    setFlash('');
    setSeeding(true);
    try {
      const seeded = await seedSampleCampusData(false);
      await onRefreshAll();
      await loadOverview();
      setFlash(
        seeded
          ? 'Sample campus events, notices, and reviews have been loaded into Firestore.'
          : 'All sample campus events and notices are already in Firestore.'
      );
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to load sample campus data.');
    } finally {
      setSeeding(false);
    }
  };

  const openCreateEvent = () => {
    setEventModalError('');
    setEventForm(EMPTY_EVENT_FORM);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CampusEvent) => {
    setEventModalError('');
    setEventForm({
      id: ev.id,
      title: ev.title,
      category: ev.category,
      event_date: ev.event_date,
      event_time: ev.event_time,
      venue: ev.venue,
      description: ev.description,
      deadline: ev.deadline,
      participant_limit: ev.participant_limit,
      image: ev.image,
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setEventModalError('');
    setDashError('');
    setFlash('');

    if (eventForm.title.trim().length < 3) {
      setEventModalError('Event title must be at least 3 characters.');
      return;
    }
    if (eventForm.venue.trim().length < 2) {
      setEventModalError('Event venue must be at least 2 characters.');
      return;
    }
    if (eventForm.description.trim().length < 10) {
      setEventModalError('Event description must be at least 10 characters.');
      return;
    }
    if (eventForm.deadline > eventForm.event_date) {
      setEventModalError('Registration deadline must be on or before the event date.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(eventForm.event_time.trim().slice(0, 5))) {
      setEventModalError('Please enter a valid start time.');
      return;
    }

    setEventSaving(true);
    try {
      const msg = await saveAdminEvent(eventForm.id, {
        title: eventForm.title.trim(),
        category: eventForm.category,
        event_date: eventForm.event_date,
        event_time: eventForm.event_time,
        venue: eventForm.venue.trim(),
        description: eventForm.description.trim(),
        deadline: eventForm.deadline,
        participant_limit: Number(eventForm.participant_limit),
        image: eventForm.image,
      });
      setFlash(msg);
      setEventModalOpen(false);
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setEventModalError(formatFirebaseErrorMessage(err) || 'Unable to save event.');
    } finally {
      setEventSaving(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    setDashError('');
    setFlash('');
    try {
      await deleteAdminEvent(eventId);
      setConfirmDeleteEventId(null);
      setFlash('Event and associated registrations removed.');
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete event.');
    }
  };

  const handleCancellationDecision = async (
    regId: string,
    eventId: string,
    currentStatus: RegistrationStatus,
    decision: 'approve' | 'reject'
  ) => {
    setDashError('');
    setFlash('');
    try {
      const msg = await decideCancellation(regId, eventId, currentStatus, decision);
      setFlash(msg);
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update registration.');
    }
  };

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    setFlash('');

    if (noticeTitle.trim().length < 3) {
      setDashError('Notice title must be at least 3 characters.');
      return;
    }
    if (noticeSummary.trim().length < 10) {
      setDashError('Notice summary must be at least 10 characters.');
      return;
    }
    if (noticeAuthor.trim().length > 0 && noticeAuthor.trim().length < 2) {
      setDashError('Issuing office must be at least 2 characters.');
      return;
    }

    setNoticeSaving(true);
    try {
      await createAdminNotice({
        title: noticeTitle.trim(),
        category: noticeCategory,
        author: noticeAuthor.trim(),
        summary: noticeSummary.trim(),
        pinned: noticePinned,
      });
      setFlash('Campus notice published.');
      setNoticeTitle('');
      setNoticeSummary('');
      setNoticePinned(false);
      await onRefreshAll();
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to publish notice.');
    } finally {
      setNoticeSaving(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    setDashError('');
    setFlash('');
    try {
      await deleteAdminNotice(id);
      setFlash('Notice deleted.');
      await onRefreshAll();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete notice.');
    }
  };

  const handleToggleMessageStatus = async (id: string, nextStatus: 'unread' | 'resolved') => {
    setDashError('');
    try {
      await updateAdminMessageStatus(id, nextStatus);
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to update message.');
    }
  };

  const handleDeleteMessage = async (id: string) => {
    setDashError('');
    try {
      await deleteAdminMessage(id);
      await loadOverview();
    } catch (err) {
      setDashError(formatFirebaseErrorMessage(err) || 'Unable to delete message.');
    }
  };

  // --- MULTI-PROVIDER ADMIN SIGN-IN GATE ---
  if (!user || user.role !== 'admin') {
    const isUnverifiedAdminEmail =
      user !== null &&
      !user.verified &&
      user.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    return (
      <main className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center px-6 py-12">
        <div className="w-full rounded-xl border border-white/80 bg-white/92 p-8 shadow-xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9A3412]">
                Administration Console
              </p>
              <h1 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]">
                Administrator Sign in
              </h1>
              <p className="mt-1 text-xs text-[#57534E]">
                PU Pothohar Campus · Gujar Khan
              </p>
            </div>
            <CampusCrest className="h-11 w-11 shrink-0" />
          </div>

          {isUnverifiedAdminEmail ? (
            <div className="mt-5">
              <EmailVerificationNotice />
            </div>
          ) : (
            user &&
            user.role !== 'admin' && (
              <div className="mt-4 border border-[#D97706]/40 bg-[#D97706]/5 px-4 py-3 text-xs leading-relaxed text-[#9A3412]">
                Signed in as{' '}
                <span className="font-mono font-semibold">
                  {user.email || user.phoneNumber || user.name}
                </span>
                . Campus administrator authorization (
                <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span> or an approved roster
                admin account) is required to unlock this console.
              </div>
            )
          )}

          {authError && (
            <div
              role="alert"
              className="mt-4 border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
            >
              {authError}
            </div>
          )}

          {!isUnverifiedAdminEmail && (
            <div className="mt-6 space-y-4">
              <SignInMethodsPanel variant="admin" onSignedIn={handleAdminSignedIn} />

              {user && (
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#44403C] hover:border-[#1C1917]"
                >
                  Sign out
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  // --- AUTHENTICATED ADMIN DASHBOARD ---
  const filteredRegs = (overview?.registrations || []).filter((r) =>
    regStatusFilter === 'all' ? true : r.status === regStatusFilter
  );

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
            Administration · {user.name}
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">
            Campus Management Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(events.length < 10 || notices.length < 8) && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleLoadSampleData}
              className="cursor-pointer border border-[#1E3A8A] bg-white px-4 py-2.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A]/5 disabled:opacity-60"
            >
              {seeding ? 'Loading Sample Data...' : 'Load Sample Campus Data'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateEvent}
            className="inline-flex cursor-pointer items-center gap-2 bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554]"
          >
            <Plus className="h-4 w-4" />
            Add New Event
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="mt-6 grid grid-cols-2 divide-y divide-[#E5DEC9] border border-[#E5DEC9] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-5 transition-colors hover:bg-[#FAF7F0]/60">
          <p className="text-xs font-medium text-[#78716C]">Total Events</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            <AnimatedCounter value={overview?.metrics.totalEvents ?? events.length} />
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#57534E]">
            {overview?.metrics.upcomingEvents ?? 0} upcoming
          </p>
        </div>
        <div className="p-5 transition-colors hover:bg-[#FAF7F0]/60">
          <p className="text-xs font-medium text-[#78716C]">Active Registrations</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            <AnimatedCounter value={overview?.metrics.activeRegistrations ?? 0} />
          </p>
          <p className="mt-0.5 text-xs text-[#57534E]">Confirmed &amp; pending</p>
        </div>
        <div className="p-5 transition-colors hover:bg-[#FAF7F0]/60">
          <p className="text-xs font-medium text-[#78716C]">Cancellation Requests</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#9A3412]">
            <AnimatedCounter value={overview?.metrics.pendingCancellations ?? 0} />
          </p>
          <p className="mt-0.5 text-xs text-[#57534E]">Awaiting decision</p>
        </div>
        <div className="p-5 transition-colors hover:bg-[#FAF7F0]/60">
          <p className="text-xs font-medium text-[#78716C]">Unread Inquiries</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1C1917]">
            <AnimatedCounter value={overview?.metrics.unreadMessages ?? 0} />
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#57534E]">
            Avg rating: {overview?.metrics.avgRating ?? '—'} / 5
          </p>
        </div>
      </div>

      <AnimatePresence>
        {flash && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-6 flex items-center justify-between border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-3 text-sm font-medium text-[#14532D]"
          >
            <span>{flash}</span>
            <button
              type="button"
              onClick={() => setFlash('')}
              aria-label="Dismiss notification"
              className="cursor-pointer p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
        {dashError && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-6 border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
          >
            {dashError}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation Tabs */}
      <div className="mt-8 flex flex-wrap gap-1 border border-[#E5DEC9] bg-white/92 px-3 backdrop-blur-md">
        {(
          [
            { key: 'events', label: `Manage Events (${events.length})` },
            {
              key: 'registrations',
              label: `Registrations & Cancellations (${overview?.registrations.length ?? 0})`,
            },
            {
              key: 'notices',
              label: `Notices & Inquiries (${notices.length} / ${overview?.messages.length ?? 0})`,
            },
            { key: 'feedback', label: `Student Feedback (${overview?.feedback.length ?? 0})` },
          ] as const
        ).map((tab) => {
          const active = dashTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setDashTab(tab.key)}
              className={`relative cursor-pointer whitespace-nowrap px-4 py-3 text-xs font-semibold transition-colors ${
                active ? 'text-[#1E3A8A]' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="admin-tab-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#1E3A8A]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MANAGE EVENTS */}
      {dashTab === 'events' && (
        <section className="mt-6 overflow-x-auto border border-[#E5DEC9] bg-white">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                <th className="px-5 py-3.5">Title &amp; Venue</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Registered</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-[#FBF9F5]">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-[#1C1917]">{ev.title}</p>
                    <p className="mt-0.5 text-xs text-[#78716C]">{ev.venue}</p>
                  </td>
                  <td className="px-5 py-4 text-xs font-medium text-[#44403C]">{ev.category}</td>
                  <td className="px-5 py-4 font-mono text-xs tabular-nums text-[#44403C]">
                    {formatDateDisplay(ev.event_date)}
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-xs tabular-nums font-medium text-[#1C1917]">
                    {ev.registered_count} / {ev.participant_limit}
                  </td>
                  <td className="px-5 py-4 text-right">
                    {confirmDeleteEventId === ev.id ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="text-xs text-[#9A3412]">Delete event &amp; passes?</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev.id)}
                          className="cursor-pointer bg-[#9A3412] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEventId(null)}
                          className="cursor-pointer border border-[#D6CEBE] bg-white px-2.5 py-1 text-xs text-[#44403C]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEditEvent(ev)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEventId(ev.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* TAB 2: REGISTRATIONS & CANCELLATIONS */}
      {dashTab === 'registrations' && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: 'All Registrations' },
                { key: 'cancel_requested', label: 'Pending Cancellations' },
                { key: 'confirmed', label: 'Confirmed' },
                { key: 'cancelled', label: 'Cancelled' },
              ] as const
            ).map((f) => {
              const active = regStatusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setRegStatusFilter(f.key)}
                  className={`relative cursor-pointer border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#1E3A8A] text-white'
                      : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#1C1917]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-reg-filter"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 bg-[#1E3A8A]"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto border border-[#E5DEC9] bg-white">
            {dashLoading ? (
              <p className="p-6 text-sm text-[#78716C]">Loading registrations...</p>
            ) : filteredRegs.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#57534E]">
                No registrations match the selected status filter.
              </p>
            ) : (
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-5 py-3.5">Roll &amp; Dept</th>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0]">
                  {filteredRegs.map((reg) => (
                    <tr key={reg.id} className="hover:bg-[#FBF9F5]">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#1C1917]">
                          {reg.first_name} {reg.last_name}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-[#78716C]">{reg.phone}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-mono text-xs font-medium text-[#1C1917]">
                          {reg.roll_number}
                        </p>
                        <p className="mt-0.5 text-xs text-[#57534E]">
                          {reg.department} · Semester {reg.semester}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-[#1C1917]">{reg.event_title}</p>
                        {reg.notes && (
                          <p className="mt-0.5 text-xs italic text-[#78716C]">
                            Note: {reg.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs font-semibold">
                        {reg.status === 'confirmed' && (
                          <span className="text-[#14532D]">Confirmed</span>
                        )}
                        {reg.status === 'cancel_requested' && (
                          <span className="text-[#9A3412]">Cancellation Requested</span>
                        )}
                        {reg.status === 'cancelled' && (
                          <span className="text-[#78716C]">Cancelled</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {reg.status === 'cancel_requested' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleCancellationDecision(reg.id, reg.event_id, reg.status, 'approve')
                              }
                              className="cursor-pointer bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12]"
                            >
                              Approve Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleCancellationDecision(reg.id, reg.event_id, reg.status, 'reject')
                              }
                              className="cursor-pointer border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917]"
                            >
                              Keep Pass
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-xs tabular-nums text-[#78716C]">
                            {formatDateDisplay(reg.registration_date.slice(0, 10))}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: NOTICES & INQUIRIES */}
      {dashTab === 'notices' && (
        <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <form
              onSubmit={handleCreateNotice}
              className="space-y-4 border border-[#E5DEC9] bg-white p-6"
            >
              <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                Publish Campus Notice
              </h2>

              <div>
                <label htmlFor="ntc-title" className="block text-xs font-semibold text-[#1C1917]">
                  Notice Title
                </label>
                <input
                  id="ntc-title"
                  type="text"
                  required
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ntc-cat" className="block text-xs font-semibold text-[#1C1917]">
                    Category
                  </label>
                  <select
                    id="ntc-cat"
                    value={noticeCategory}
                    onChange={(e) => setNoticeCategory(e.target.value)}
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Technical">Technical</option>
                    <option value="Campus Operations">Campus Operations</option>
                    <option value="Sports">Sports</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ntc-auth" className="block text-xs font-semibold text-[#1C1917]">
                    Issuing Office
                  </label>
                  <input
                    id="ntc-auth"
                    type="text"
                    value={noticeAuthor}
                    onChange={(e) => setNoticeAuthor(e.target.value)}
                    className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ntc-sum" className="block text-xs font-semibold text-[#1C1917]">
                  Summary
                </label>
                <textarea
                  id="ntc-sum"
                  rows={3}
                  required
                  value={noticeSummary}
                  onChange={(e) => setNoticeSummary(e.target.value)}
                  className="mt-1 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917]"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={noticePinned}
                  onChange={(e) => setNoticePinned(e.target.checked)}
                />
                Pin notice to top of Notice Board
              </label>

              <button
                type="submit"
                disabled={noticeSaving}
                className="w-full cursor-pointer bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
              >
                {noticeSaving ? 'Publishing...' : 'Publish Notice'}
              </button>
            </form>

            <div className="divide-y divide-[#E5DEC9] border border-[#E5DEC9] bg-white">
              {notices.map((n) => (
                <div key={n.id} className="flex items-start justify-between gap-3 p-4">
                  <div>
                    <p className="text-xs font-semibold text-[#1E3A8A]">
                      {n.category} · {formatDateDisplay(n.date)}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">{n.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNotice(n.id)}
                    aria-label={`Delete notice ${n.title}`}
                    className="cursor-pointer p-1 text-[#9A3412] hover:opacity-75"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="border border-[#E5DEC9] bg-white">
              <div className="border-b border-[#E5DEC9] bg-[#FAF7F0] px-6 py-4">
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Student Inquiries &amp; Messages
                </h2>
              </div>

              {!overview || overview.messages.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#57534E]">
                  No contact inquiries received yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E5DEC9]">
                  {overview.messages.map((msg) => (
                    <div key={msg.id} className="p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-[#78716C]">
                            <span className="font-semibold text-[#1C1917]">{msg.name}</span> ·{' '}
                            <span className="font-mono">{msg.email}</span>
                          </p>
                          <h3 className="mt-1 font-serif text-lg font-semibold text-[#1C1917]">
                            {msg.subject}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMessageStatus(
                                msg.id,
                                msg.status === 'unread' ? 'resolved' : 'unread'
                              )
                            }
                            className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 text-xs font-semibold ${
                              msg.status === 'resolved'
                                ? 'border-[#14532D]/30 bg-[#14532D]/5 text-[#14532D]'
                                : 'border-[#D6CEBE] bg-white text-[#9A3412]'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {msg.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            aria-label="Delete message"
                            className="cursor-pointer p-1 text-[#78716C] hover:text-[#9A3412]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#44403C]">{msg.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: STUDENT FEEDBACK */}
      {dashTab === 'feedback' && (
        <section className="mt-6 border border-[#E5DEC9] bg-white">
          {!overview || overview.feedback.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#57534E]">
              No feedback reviews submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E5DEC9]">
              {overview.feedback.map((fb) => (
                <div key={fb.id} className="flex flex-col justify-between gap-4 p-6 sm:flex-row">
                  <div>
                    <p className="text-xs font-semibold text-[#1E3A8A]">{fb.event_title}</p>
                    <p className="mt-1 text-sm font-semibold text-[#1C1917]">{fb.user_name}</p>
                    {fb.comments && (
                      <p className="mt-1.5 text-sm text-[#44403C]">"{fb.comments}"</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold tabular-nums text-[#9A3412]">
                      <Star className="h-4 w-4 fill-[#D97706] text-[#D97706]" />
                      {fb.rating} / 5
                    </span>
                    <p className="mt-1 font-mono text-xs tabular-nums text-[#78716C]">
                      {formatDateDisplay(fb.created_at.slice(0, 10))}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ADD / EDIT EVENT MODAL */}
      <AnimatePresence>
        {eventModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-event-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setEventModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-[#D6CEBE] bg-[#FBF9F5] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-6 py-4">
                <h2
                  id="admin-event-modal-title"
                  className="font-serif text-2xl font-semibold text-[#1C1917]"
                >
                  {eventForm.id ? 'Edit Campus Event' : 'Add New Campus Event'}
                </h2>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Close modal"
                  onClick={() => setEventModalOpen(false)}
                  className="cursor-pointer border border-[#E5DEC9] p-1.5 text-[#57534E] hover:border-[#1C1917] hover:text-[#1C1917]"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

            <form onSubmit={handleSaveEvent} className="space-y-4 p-6">
              {eventModalError && (
                <div
                  role="alert"
                  className="border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
                >
                  {eventModalError}
                </div>
              )}

              <div>
                <label htmlFor="ev-title" className="block text-xs font-semibold text-[#1C1917]">
                  Event Title
                </label>
                <input
                  id="ev-title"
                  type="text"
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="mt-1 w-full border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ev-cat" className="block text-xs font-semibold text-[#1C1917]">
                    Category
                  </label>
                  <select
                    id="ev-cat"
                    value={eventForm.category}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, category: e.target.value as EventCategory })
                    }
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ev-limit" className="block text-xs font-semibold text-[#1C1917]">
                    Participant Limit
                  </label>
                  <input
                    id="ev-limit"
                    type="number"
                    min={1}
                    max={2000}
                    required
                    value={eventForm.participant_limit}
                    onChange={(e) =>
                      setEventForm({ ...eventForm, participant_limit: Number(e.target.value) })
                    }
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3.5 py-2 font-mono text-sm text-[#1C1917]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ev-date" className="block text-xs font-semibold text-[#1C1917]">
                    Event Date
                  </label>
                  <input
                    id="ev-date"
                    type="date"
                    required
                    value={eventForm.event_date}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setEventForm((prev) => ({
                        ...prev,
                        event_date: nextDate,
                        deadline: prev.deadline > nextDate ? nextDate : prev.deadline,
                      }));
                    }}
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label htmlFor="ev-time" className="block text-xs font-semibold text-[#1C1917]">
                    Start Time
                  </label>
                  <input
                    id="ev-time"
                    type="time"
                    required
                    value={eventForm.event_time}
                    onChange={(e) => setEventForm({ ...eventForm, event_time: e.target.value })}
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ev-deadline"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Registration Deadline
                  </label>
                  <input
                    id="ev-deadline"
                    type="date"
                    required
                    max={eventForm.event_date}
                    value={eventForm.deadline}
                    onChange={(e) => setEventForm({ ...eventForm, deadline: e.target.value })}
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm text-[#1C1917]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ev-venue" className="block text-xs font-semibold text-[#1C1917]">
                    Venue
                  </label>
                  <input
                    id="ev-venue"
                    type="text"
                    required
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    placeholder="IT Block, Lab 1"
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                  />
                </div>
                <div>
                  <label htmlFor="ev-img" className="block text-xs font-semibold text-[#1C1917]">
                    Cover Photography
                  </label>
                  <select
                    id="ev-img"
                    value={eventForm.image}
                    onChange={(e) => setEventForm({ ...eventForm, image: e.target.value })}
                    className="mt-1 w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917]"
                  >
                    {IMAGE_PRESETS.map((p) => (
                      <option key={p.label} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="ev-desc" className="block text-xs font-semibold text-[#1C1917]">
                    Description
                  </label>
                  <span className="font-mono text-[11px] text-[#78716C]">
                    min 10 chars ({eventForm.description.trim().length}/1500)
                  </span>
                </div>
                <textarea
                  id="ev-desc"
                  rows={4}
                  required
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="mt-1 w-full border border-[#D6CEBE] bg-white px-3.5 py-2 text-sm text-[#1C1917]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#E5DEC9] pt-4">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#44403C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={eventSaving}
                  className="cursor-pointer bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60"
                >
                  {eventSaving
                    ? 'Saving...'
                    : eventForm.id
                      ? 'Save Changes'
                      : 'Publish Event'}
                </button>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
