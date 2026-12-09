import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Star, XCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AccessGateNotice } from '../components/AccessGateNotice';
import { EventImage } from '../components/EventImage';
import { EmailVerificationNotice } from '../components/SignInMethodsPanel';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import {
  fetchMyRegistrations,
  formatFirebaseErrorMessage,
  requestCancellation,
  submitFeedback,
} from '../services/campusFirestore';
import type { PortalSettings, StudentRegistration } from '../types';
import { isSportsEventCategory } from '../types';
import { formatDateDisplay, formatTimeDisplay, todayYmd } from '../utils/formatters';

interface MyRegistrationsPageProps {
  portalSettings: PortalSettings;
  onNavigate: (page: AppPage) => void;
  onRefreshEvents: () => void;
}

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

const RATING_LABELS: Record<number, string> = {
  1: '1 - Very poor',
  2: '2 - Poor',
  3: '3 - Average',
  4: '4 - Good',
  5: '5 - Excellent',
};

export function MyRegistrationsPage({
  portalSettings,
  onNavigate,
  onRefreshEvents,
}: MyRegistrationsPageProps) {
  const { user } = useAuth();
  const [items, setItems] = useState<StudentRegistration[]>([]);
  const [loading, setLoading] = useState(false);
  const [flash, setFlash] = useState('');
  const [error, setError] = useState('');

  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [hoverRating, setHoverRating] = useState<Record<string, number>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<
    Record<string, { rating: number; comments: string }>
  >({});

  const loadRegistrations = useCallback(async () => {
    if (!user || !user.verified) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchMyRegistrations(user.id);
      setItems(data);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err) || 'Unable to load registrations.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  if (!user) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border border-[#E5DEC9] bg-white p-8 text-center shadow-sm">
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">My Registrations</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Sign in with Google or Email to view your event passes, request cancellations, or submit
            post-event feedback.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onNavigate('login')}
            className="mt-6 cursor-pointer bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
          >
            Sign in
          </motion.button>
        </div>
      </main>
    );
  }

  if (!user.verified) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border border-[#E5DEC9] bg-white p-8 shadow-sm">
          <h1 className="font-serif text-3xl font-semibold text-[#1C1917]">My Registrations</h1>
          <div className="mt-4">
            <EmailVerificationNotice />
          </div>
        </div>
      </main>
    );
  }

  if (user.role !== 'admin' && user.accessStatus !== 'approved') {
    return <AccessGateNotice portalSettings={portalSettings} />;
  }

  const today = todayYmd();

  const handleCancelRequest = async (registrationId: string) => {
    setFlash('');
    setError('');
    try {
      await requestCancellation(registrationId);
      setFlash('Cancellation request sent to the campus administrator.');
      setConfirmCancelId(null);
      await loadRegistrations();
      onRefreshEvents();
    } catch (err) {
      setError(formatFirebaseErrorMessage(err) || 'Unable to send cancellation request.');
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent, eventId: string) => {
    e.preventDefault();
    setFlash('');
    setError('');
    const draft = feedbackDrafts[eventId] || { rating: 5, comments: '' };
    try {
      await submitFeedback(user.id, user.name, eventId, draft.rating, draft.comments);
      setFlash('Thank you! Your event feedback has been submitted.');
      await loadRegistrations();
      onRefreshEvents();
    } catch (err) {
      setError(formatFirebaseErrorMessage(err) || 'Unable to submit feedback.');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
          Student Passes · {user.name}
        </p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">My Registrations</h1>
        <p className="mt-2 text-sm text-[#57534E]">
          Review your confirmed campus event passes, request seat cancellations, or leave feedback
          once an event concludes.
        </p>
      </div>

      <AnimatePresence>
        {flash && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-6 border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-3 text-sm font-medium text-[#14532D]"
          >
            {flash}
          </motion.div>
        )}
        {error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-6 border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {[1, 2].map((idx) => (
            <div key={idx} className="h-72 border border-[#E5DEC9] bg-white animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 border border-[#E5DEC9] bg-white p-12 text-center shadow-sm"
        >
          <p className="font-serif text-xl font-medium text-[#1C1917]">
            You have not registered for any events yet
          </p>
          <p className="mt-2 text-sm text-[#57534E]">
            Browse the campus calendar to reserve your seat in upcoming seminars, labs, or sports
            tournaments.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => onNavigate('events')}
            className="mt-6 cursor-pointer bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
          >
            Browse Events
          </motion.button>
        </motion.div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {items.map((reg, index) => {
            const ev = reg.event!;
            const ended = ev.event_date < today;
            const draft = feedbackDrafts[ev.id] || { rating: 5, comments: '' };
            const activeStars = hoverRating[ev.id] || draft.rating;

            return (
              <motion.article
                key={reg.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  delay: Math.min(index * 0.05, 0.2),
                  ease: EASE_EDITORIAL,
                }}
                whileHover={{ y: -3 }}
                className="group flex flex-col border border-[#E5DEC9] bg-white transition-shadow duration-200 hover:border-[#C7BFA9] hover:shadow-lg"
              >
                <EventImage
                  src={ev.image}
                  alt={ev.title}
                  category={ev.category}
                  title={ev.title}
                  className="h-44 w-full"
                />

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                      <span className="font-semibold text-[#9A3412]">{ev.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateDisplay(ev.event_date)} at {formatTimeDisplay(ev.event_time)}
                      </span>
                      {ended && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Past</span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] transition-colors group-hover:text-[#1E3A8A]">
                      {ev.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#57534E]">{ev.venue}</p>

                    <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#F0EAE0] py-3 text-xs">
                      <div>
                        <span className="text-[#78716C]">Roll Number</span>
                        <p className="mt-0.5 font-mono font-medium text-[#1C1917]">
                          {reg.roll_number}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#78716C]">Department &amp; Semester</span>
                        <p className="mt-0.5 font-medium text-[#1C1917]">
                          {reg.department} · Semester {reg.semester}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#78716C]">
                          {isSportsEventCategory(ev.category)
                            ? 'Role & Registered On'
                            : 'Registered On'}
                        </span>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[#1C1917]">
                          {isSportsEventCategory(ev.category) && (
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                                (reg.participant_role || 'Player') === 'Player'
                                  ? 'bg-[#0F2557] text-white'
                                  : 'border border-[#1E3A8A]/30 bg-blue-50 text-[#1E3A8A]'
                              }`}
                            >
                              {reg.participant_role || 'Player'}
                            </span>
                          )}
                          <span className="font-mono tabular-nums">
                            {formatDateDisplay(reg.registration_date.slice(0, 10))}
                          </span>
                        </p>
                      </div>
                      <div>
                        <span className="text-[#78716C]">Pass Status</span>
                        <p className="mt-0.5 flex items-center gap-1 font-semibold">
                          {reg.status === 'confirmed' && (
                            <span className="inline-flex items-center gap-1 text-[#14532D]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Confirmed
                            </span>
                          )}
                          {reg.status === 'cancel_requested' && (
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <Clock className="h-3.5 w-3.5" />
                              Cancel Requested
                            </span>
                          )}
                          {reg.status === 'cancelled' && (
                            <span className="inline-flex items-center gap-1 text-[#78716C]">
                              <XCircle className="h-3.5 w-3.5" />
                              Cancelled
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {reg.custom_fields && Object.keys(reg.custom_fields).length > 0 && (
                      <div className="mt-3 space-y-1 border-b border-[#F0EAE0] pb-3 text-xs">
                        {Object.entries(reg.custom_fields).map(([label, val]) => (
                          <div key={label} className="flex justify-between gap-2">
                            <span className="text-[#78716C]">{label}:</span>
                            <span className="font-medium text-[#1C1917]">{val}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-5">
                    {!ended && reg.status === 'confirmed' && (
                      <AnimatePresence mode="wait">
                        {confirmCancelId === reg.id ? (
                          <motion.div
                            key="confirm"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.16 }}
                            className="border border-[#9A3412]/30 bg-[#9A3412]/5 p-3.5"
                          >
                            <p className="flex items-center gap-1.5 text-xs font-medium text-[#9A3412]">
                              <AlertCircle className="h-4 w-4 shrink-0" />
                              Send cancellation request to the campus admin?
                            </p>
                            <div className="mt-3 flex items-center gap-2">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                onClick={() => handleCancelRequest(reg.id)}
                                className="cursor-pointer bg-[#9A3412] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12]"
                              >
                                Yes, request cancellation
                              </motion.button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="cursor-pointer border border-[#D6CEBE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#44403C]"
                              >
                                Keep seat
                              </button>
                            </div>
                          </motion.div>
                        ) : (
                          <motion.button
                            key="trigger"
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setConfirmCancelId(reg.id)}
                            className="cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#9A3412] transition-colors hover:border-[#9A3412]"
                          >
                            Request Cancellation
                          </motion.button>
                        )}
                      </AnimatePresence>
                    )}

                    {!ended && reg.status === 'cancel_requested' && (
                      <p className="text-xs text-[#B45309]">
                        Your cancellation request is pending administrator review.
                      </p>
                    )}

                    {ended && reg.status !== 'cancelled' && reg.my_feedback && (
                      <div className="border border-[#E5DEC9] bg-[#FAF7F0] p-4">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#14532D]">Feedback submitted</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#1C1917]">
                            <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                            {reg.my_feedback.rating} / 5
                          </span>
                        </div>
                        {reg.my_feedback.comments && (
                          <p className="mt-1.5 text-sm italic text-[#44403C]">
                            "{reg.my_feedback.comments}"
                          </p>
                        )}
                      </div>
                    )}

                    {ended && reg.status !== 'cancelled' && !reg.my_feedback && (
                      <form
                        onSubmit={(e) => handleFeedbackSubmit(e, ev.id)}
                        className="space-y-3 border border-[#E5DEC9] bg-[#FAF7F0] p-4"
                      >
                        <p className="font-serif text-base font-semibold text-[#1C1917]">
                          Share Event Feedback
                        </p>
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="block text-xs font-semibold text-[#44403C]">
                              Rating
                            </span>
                            <span className="font-mono text-xs tabular-nums font-medium text-[#9A3412]">
                              {RATING_LABELS[activeStars]}
                            </span>
                          </div>
                          <div
                            className="mt-1.5 flex items-center gap-1.5"
                            onMouseLeave={() =>
                              setHoverRating((prev) => ({ ...prev, [ev.id]: 0 }))
                            }
                          >
                            {[1, 2, 3, 4, 5].map((starValue) => {
                              const filled = starValue <= activeStars;
                              return (
                                <motion.button
                                  key={starValue}
                                  type="button"
                                  aria-label={`Rate ${starValue} out of 5`}
                                  whileHover={{ scale: 1.18 }}
                                  whileTap={{ scale: 0.9 }}
                                  onMouseEnter={() =>
                                    setHoverRating((prev) => ({ ...prev, [ev.id]: starValue }))
                                  }
                                  onClick={() =>
                                    setFeedbackDrafts((prev) => ({
                                      ...prev,
                                      [ev.id]: { ...draft, rating: starValue },
                                    }))
                                  }
                                  className="cursor-pointer p-1 focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                                >
                                  <Star
                                    className={`h-5 w-5 transition-colors ${
                                      filled
                                        ? 'fill-[#D97706] text-[#D97706]'
                                        : 'text-[#D6CEBE]'
                                    }`}
                                  />
                                </motion.button>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`comments-${ev.id}`}
                            className="block text-xs font-semibold text-[#44403C]"
                          >
                            Comments (optional)
                          </label>
                          <textarea
                            id={`comments-${ev.id}`}
                            rows={2}
                            maxLength={1000}
                            value={draft.comments}
                            onChange={(e) =>
                              setFeedbackDrafts((prev) => ({
                                ...prev,
                                [ev.id]: { ...draft, comments: e.target.value },
                              }))
                            }
                            placeholder="What worked well or could be improved?"
                            className="mt-1 w-full border border-[#D6CEBE] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:outline-none"
                          />
                        </div>

                        <motion.button
                          type="submit"
                          whileTap={{ scale: 0.98 }}
                          className="cursor-pointer bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
                        >
                          Send feedback
                        </motion.button>
                      </form>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </main>
  );
}
