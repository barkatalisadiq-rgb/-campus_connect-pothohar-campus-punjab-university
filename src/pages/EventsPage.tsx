import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Search, Star, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CampusCrest } from '../components/CampusCrest';
import { EventImage } from '../components/EventImage';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import { fetchEventDetail } from '../services/campusFirestore';
import type { CampusEvent, EventFeedbackItem, PortalSettings } from '../types';
import { formatDateDisplay, formatTimeDisplay, todayYmd } from '../utils/formatters';

interface EventsPageProps {
  events: CampusEvent[];
  loading: boolean;
  flashMessage: string;
  portalSettings: PortalSettings;
  onDismissFlash: () => void;
  onNavigate: (page: AppPage, eventId?: string) => void;
}

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

export function EventsPage({
  events,
  loading,
  flashMessage,
  portalSettings,
  onDismissFlash,
  onNavigate,
}: EventsPageProps) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [timeframe, setTimeframe] = useState<'all' | 'upcoming' | 'past'>('all');

  const [detailEvent, setDetailEvent] = useState<CampusEvent | null>(null);
  const [detailFeedback, setDetailFeedback] = useState<EventFeedbackItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const today = todayYmd();

  useEffect(() => {
    if (!detailEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailEvent(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailEvent]);

  const filteredEvents = events.filter((ev) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.description.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'All' || ev.category === selectedCategory;
    const isPast = ev.event_date < today;
    const matchesTime =
      timeframe === 'all' ||
      (timeframe === 'upcoming' && !isPast) ||
      (timeframe === 'past' && isPast);
    return matchesSearch && matchesCategory && matchesTime;
  });

  const openDetailModal = async (ev: CampusEvent) => {
    setDetailEvent(ev);
    setDetailFeedback([]);
    setDetailLoading(true);
    try {
      const data = await fetchEventDetail(ev.id, user?.id ?? null);
      setDetailEvent(data.event);
      setDetailFeedback(data.feedback);
    } catch {
      // Keep event card summary if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const detailIsPast = detailEvent ? detailEvent.event_date < today : false;
  const detailDeadlineClosed = detailEvent ? detailEvent.deadline < today : false;
  const detailIsFull = detailEvent
    ? detailEvent.participant_limit - detailEvent.registered_count <= 0
    : false;

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8">
        <div className="flex flex-col-reverse items-start justify-between gap-4 border-b border-[#E5DEC9] pb-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
              {portalSettings.campusName} · {portalSettings.campusSubtitle}
            </p>
            <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">Campus Events</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#57534E]">
              Browse academic symposia, technical competitions, sports tournaments, and student society
              gatherings. Select any open event to reserve your seat.
            </p>
          </div>
          <motion.div
            whileHover={{ rotate: -4, scale: 1.04 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          >
            <CampusCrest className="h-20 w-20 shrink-0" />
          </motion.div>
        </div>

        <AnimatePresence>
          {flashMessage && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              className="mt-6 flex items-center justify-between gap-4 border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-3 text-sm font-medium text-[#14532D]"
            >
              <span>{flashMessage}</span>
              <button
                type="button"
                onClick={onDismissFlash}
                aria-label="Dismiss notice"
                className="cursor-pointer p-1 text-[#14532D] hover:opacity-75"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search and Filters */}
        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, description, or venue..."
                aria-label="Search events"
                className="w-full border border-[#D6CEBE] bg-white py-2.5 pr-9 pl-10 text-sm text-[#1C1917] transition-colors placeholder:text-[#78716C] focus:border-[#1E3A8A] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-[#78716C] hover:text-[#1C1917]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 border border-[#E5DEC9] bg-[#F3EFE6] p-1">
              {(
                [
                  { key: 'all', label: 'All Dates' },
                  { key: 'upcoming', label: 'Upcoming' },
                  { key: 'past', label: 'Past' },
                ] as const
              ).map((tab) => {
                const active = timeframe === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTimeframe(tab.key)}
                    className={`relative cursor-pointer whitespace-nowrap px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-[#1C1917]' : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="events-timeframe-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 bg-white shadow-xs dark:bg-[#2A3344]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                'All',
                ...Array.from(
                  new Set([...portalSettings.eventCategories, ...events.map((ev) => ev.category)])
                ),
              ].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`relative cursor-pointer whitespace-nowrap border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#1E3A8A] text-white'
                        : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#1C1917]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="events-category-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 bg-[#1E3A8A]"
                      />
                    )}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              })}
            </div>

            {!loading && (
              <p className="font-mono text-xs tabular-nums text-[#57534E]">
                Showing {filteredEvents.length} of {events.length}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="h-96 border border-[#E5DEC9] bg-white p-6 animate-pulse" />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-10 border border-[#E5DEC9] bg-white p-12 text-center"
        >
          <p className="font-serif text-xl font-medium text-[#1C1917]">No matching events found</p>
          <p className="mt-2 text-sm text-[#57534E]">
            Try clearing your search query or switching to a different category.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setTimeframe('all');
            }}
            className="mt-5 cursor-pointer border border-[#D6CEBE] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#1C1917] hover:border-[#1C1917]"
          >
            Reset Filters
          </motion.button>
        </motion.div>
      ) : (
        <motion.div
          layout
          className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          <AnimatePresence mode="popLayout">
            {filteredEvents.map((ev, index) => {
              const isPast = ev.event_date < today;
              const deadlineClosed = ev.deadline < today;
              const spotsLeft = ev.participant_limit - ev.registered_count;
              const isFull = spotsLeft <= 0;
              const fillRatio = Math.min(
                100,
                Math.round((ev.registered_count / ev.participant_limit) * 100)
              );

              return (
                <motion.article
                  key={ev.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(index * 0.03, 0.18),
                    ease: EASE_EDITORIAL,
                  }}
                  whileHover={{ y: -4 }}
                  className="group flex flex-col border border-[#E5DEC9] bg-white transition-shadow duration-200 hover:border-[#C7BFA9] hover:shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => openDetailModal(ev)}
                    className="cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-[#1E3A8A]"
                  >
                    <EventImage
                      src={ev.image}
                      alt={ev.title}
                      category={ev.category}
                      title={ev.title}
                      className="h-48 w-full"
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                        <span className="font-semibold text-[#9A3412]">{ev.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDateDisplay(ev.event_date)}
                        </span>
                        {isPast && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#78716C]">Past Event</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openDetailModal(ev)}
                        className="mt-2 cursor-pointer text-left"
                      >
                        <h2 className="font-serif text-xl font-semibold leading-snug text-[#1C1917] transition-colors group-hover:text-[#1E3A8A]">
                          {ev.title}
                        </h2>
                      </button>

                      <div className="mt-2.5 space-y-1 text-xs text-[#57534E]">
                        <p className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
                          <span className="font-mono tabular-nums">
                            {formatTimeDisplay(ev.event_time)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{ev.venue}</span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
                          <span>
                            Register by{' '}
                            <span className="font-mono tabular-nums font-medium text-[#1C1917]">
                              {formatDateDisplay(ev.deadline)}
                            </span>
                          </span>
                        </p>
                      </div>

                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#44403C]">
                        {ev.description}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-[#F0EAE0] pt-4">
                      <div className="flex items-center justify-between text-xs text-[#57534E]">
                        <span className="font-mono tabular-nums">
                          {ev.registered_count} of {ev.participant_limit} seats taken
                        </span>
                        {ev.avg_rating !== null && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-[#1C1917]">
                            <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                            {ev.avg_rating} ({ev.feedback_count})
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[#F3EFE6]">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: fillRatio / 100 }}
                          transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                          className={`h-full w-full origin-left ${
                            isFull ? 'bg-[#9A3412]' : 'bg-[#1E3A8A]'
                          }`}
                        />
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        {isPast ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => openDetailModal(ev)}
                            className="w-full cursor-pointer border border-[#D6CEBE] bg-[#FAF7F0] px-4 py-2 text-xs font-semibold text-[#44403C] transition-colors hover:border-[#1C1917]"
                          >
                            Event Ended · View Summary &amp; Reviews
                          </motion.button>
                        ) : ev.is_registered ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onNavigate('my-registrations')}
                            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-2 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#14532D]/10"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {ev.user_registration_status === 'cancel_requested'
                              ? 'Cancellation Requested'
                              : 'You are registered'}
                          </motion.button>
                        ) : deadlineClosed ? (
                          <span className="block w-full border border-[#E5DEC9] bg-[#F5F5F4] px-4 py-2 text-center text-xs font-medium text-[#78716C]">
                            Registration closed
                          </span>
                        ) : isFull ? (
                          <span className="block w-full border border-[#9A3412]/30 bg-[#9A3412]/5 px-4 py-2 text-center text-xs font-medium text-[#9A3412]">
                            Event is full
                          </span>
                        ) : user ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onNavigate('register', ev.id)}
                            className="w-full cursor-pointer bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
                          >
                            Register
                          </motion.button>
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onNavigate('login', ev.id)}
                            className="w-full cursor-pointer border border-[#1E3A8A] bg-white px-4 py-2 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A] hover:text-white"
                          >
                            Log in to register
                          </motion.button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Event Details & Student Reviews Modal */}
      <AnimatePresence>
        {detailEvent && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-detail-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setDetailEvent(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#D6CEBE] bg-[#FBF9F5] shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] bg-white px-6 py-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9A3412]">
                    {detailEvent.category} · {formatDateDisplay(detailEvent.event_date)}
                  </p>
                  <h2
                    id="event-detail-title"
                    className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]"
                  >
                    {detailEvent.title}
                  </h2>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  aria-label="Close details"
                  onClick={() => setDetailEvent(null)}
                  className="cursor-pointer border border-[#E5DEC9] p-1.5 text-[#57534E] transition-colors hover:border-[#1C1917] hover:text-[#1C1917]"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              <div className="space-y-6 p-6">
                <div className="grid grid-cols-1 gap-4 border border-[#E5DEC9] bg-white p-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-[#78716C]">Schedule</p>
                    <p className="mt-0.5 font-mono text-xs font-medium tabular-nums text-[#1C1917]">
                      {formatDateDisplay(detailEvent.event_date)} ·{' '}
                      {formatTimeDisplay(detailEvent.event_time)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Venue</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-[#1C1917]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
                      <span>{detailEvent.venue}</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Capacity</p>
                    <p className="mt-0.5 font-mono text-xs font-medium tabular-nums text-[#1C1917]">
                      {detailEvent.registered_count} / {detailEvent.participant_limit} registered
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#1C1917]">About This Event</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
                    {detailEvent.description}
                  </p>
                </div>

                <div className="border-t border-[#E5DEC9] pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                      Student Feedback
                    </h3>
                    {detailEvent.avg_rating !== null && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#1C1917]">
                        Average: {detailEvent.avg_rating} / 5 ({detailEvent.feedback_count} reviews)
                      </span>
                    )}
                  </div>

                  {detailLoading ? (
                    <p className="mt-3 text-xs text-[#78716C]">Loading reviews...</p>
                  ) : detailFeedback.length === 0 ? (
                    <p className="mt-3 text-sm text-[#78716C]">
                      No student reviews submitted yet for this event.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-[#E5DEC9] border border-[#E5DEC9] bg-white">
                      {detailFeedback.map((fb, idx) => (
                        <motion.div
                          key={fb.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.04, duration: 0.2 }}
                          className="p-4"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#1C1917]">{fb.user_name}</span>
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-[#9A3412]">
                              <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" />
                              {fb.rating} / 5
                            </span>
                          </div>
                          {fb.comments && (
                            <p className="mt-1.5 text-sm text-[#44403C]">"{fb.comments}"</p>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>

                {!detailIsPast && (
                  <div className="flex items-center justify-end gap-3 border-t border-[#E5DEC9] pt-4">
                    <button
                      type="button"
                      onClick={() => setDetailEvent(null)}
                      className="cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#44403C] hover:border-[#1C1917]"
                    >
                      Close
                    </button>
                    {detailEvent.is_registered ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          setDetailEvent(null);
                          onNavigate('my-registrations');
                        }}
                        className="cursor-pointer border border-[#14532D]/30 bg-[#14532D]/10 px-5 py-2 text-xs font-semibold text-[#14532D]"
                      >
                        View My Pass
                      </motion.button>
                    ) : !detailDeadlineClosed && !detailIsFull ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => {
                          const targetId = detailEvent.id;
                          setDetailEvent(null);
                          onNavigate(user ? 'register' : 'login', targetId);
                        }}
                        className="cursor-pointer bg-[#1E3A8A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#172554]"
                      >
                        {user ? 'Register Now' : 'Log in to Register'}
                      </motion.button>
                    ) : null}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
