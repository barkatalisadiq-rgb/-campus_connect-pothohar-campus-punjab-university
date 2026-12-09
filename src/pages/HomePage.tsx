import { ArrowRight, Calendar, MapPin, Pin } from 'lucide-react';
import { motion } from 'motion/react';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { CampusCrest } from '../components/CampusCrest';
import { EventImage } from '../components/EventImage';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import type { CampusEvent, CampusNotice, PortalSettings } from '../types';
import { formatDateDisplay, formatTimeDisplay, todayYmd } from '../utils/formatters';

interface HomePageProps {
  events: CampusEvent[];
  notices: CampusNotice[];
  portalSettings: PortalSettings;
  onNavigate: (page: AppPage, eventId?: string) => void;
}

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

export function HomePage({ events, notices, portalSettings, onNavigate }: HomePageProps) {
  const { user } = useAuth();
  const today = todayYmd();
  const upcomingEvents = events.filter((e) => e.event_date >= today);
  const featuredEvents = upcomingEvents.slice(0, 3);
  const pinnedNotices = notices.slice(0, 3);
  const nextDeadlineEvent = upcomingEvents.find((e) => e.deadline >= today);

  const deptLabel =
    portalSettings.departments.length <= 3
      ? `${portalSettings.departments.join(' & ')} Departments`
      : `${portalSettings.departments.slice(0, 2).join(', ')} +${portalSettings.departments.length - 2} More`;

  return (
    <main>
      {/* Institutional Hero Split */}
      <section className="border-b border-white/40">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-6 py-12 lg:grid-cols-12 lg:py-16">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
            className="flex flex-col justify-between rounded-xl border border-white/80 bg-white/92 p-7 shadow-lg backdrop-blur-md sm:p-9 lg:col-span-6"
          >
            <div>
              <div className="flex items-center gap-3.5">
                <motion.div
                  whileHover={{ rotate: -4, scale: 1.04 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                >
                  <CampusCrest className="h-12 w-12 shrink-0" />
                </motion.div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
                    {portalSettings.campusName}
                  </p>
                  <p className="text-sm font-medium text-[#57534E]">
                    {portalSettings.campusSubtitle}
                  </p>
                </div>
              </div>

              <h1 className="mt-8 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#1C1917] sm:text-5xl">
                Campus events, student passes, and official notices in one place.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#44403C]">
                Discover upcoming academic colloquiums, department hackathons, moot court rounds, and
                cultural gatherings at {portalSettings.campusSubtitle}. Reserve your seat with your
                university roll number and manage every registration cleanly.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate('events')}
                className="group inline-flex cursor-pointer items-center gap-2 bg-[#0F2557] px-6 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                Explore Events
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>

              {user ? (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onNavigate('my-registrations')}
                  className="cursor-pointer border border-[#D6CEBE] bg-white px-5 py-3 text-sm font-semibold text-[#1C1917] transition-colors duration-150 hover:border-[#1C1917] hover:bg-[#F3EFE6]"
                >
                  View My Passes
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onNavigate('signup')}
                  className="cursor-pointer border border-[#D6CEBE] bg-white px-5 py-3 text-sm font-semibold text-[#1C1917] transition-colors duration-150 hover:border-[#1C1917] hover:bg-[#F3EFE6]"
                >
                  Create Student Account
                </motion.button>
              )}

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate('campus-life')}
                className="cursor-pointer border border-blue-800 bg-[#0F2557] px-5 py-3 text-sm font-semibold text-sky-100 transition-colors duration-150 hover:bg-[#172554]"
              >
                Societies &amp; Resources
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.06, ease: EASE_EDITORIAL }}
            className="lg:col-span-6"
          >
            <figure className="group flex h-full flex-col overflow-hidden border border-[#E5DEC9] bg-white shadow-lg">
              <div className="relative min-h-[280px] flex-1 overflow-hidden bg-[#F3EFE6]">
                <img
                  src="/assets/aistudio/image_f282cf78.png"
                  alt="University of the Punjab Pothohar Campus Gujar Khan building and main entrance"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] lg:h-full"
                />
              </div>
              <figcaption className="border-t border-[#E5DEC9] bg-[#FAF7F0] px-4 py-2.5 font-serif text-xs italic text-[#57534E]">
                Fig. 1 — {portalSettings.campusName}, {portalSettings.campusSubtitle}.
              </figcaption>
            </figure>
          </motion.div>
        </div>

        {/* Dark Blue Operational Utility Strip (4-Column Full Width) */}
        <div className="border-t border-blue-900 bg-[#0F2557]">
          <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-blue-800/80 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              onClick={() => onNavigate('events')}
              className="group relative cursor-pointer bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] px-6 py-4 text-left text-white transition-colors hover:from-[#172554] hover:to-[#1E40AF]"
            >
              <span className="absolute inset-x-0 top-0 h-[3px] bg-sky-400" />
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Upcoming Calendar
              </p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white transition-colors group-hover:text-sky-200">
                <AnimatedCounter value={upcomingEvents.length} /> Active Events
              </p>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              onClick={() => onNavigate('campus-life')}
              className="group relative cursor-pointer bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] px-6 py-4 text-left text-white transition-colors hover:from-[#172554] hover:to-[#1E40AF]"
            >
              <span className="absolute inset-x-0 top-0 h-[3px] bg-emerald-400" />
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Participating Faculties
              </p>
              <p
                className="mt-1 truncate text-base font-semibold text-white transition-colors group-hover:text-sky-200"
                title={portalSettings.departments.join(', ')}
              >
                {deptLabel}
              </p>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              onClick={() =>
                nextDeadlineEvent && user
                  ? onNavigate('register', nextDeadlineEvent.id)
                  : onNavigate('events')
              }
              className="group relative cursor-pointer bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] px-6 py-4 text-left text-white transition-colors hover:from-[#172554] hover:to-[#1E40AF]"
            >
              <span className="absolute inset-x-0 top-0 h-[3px] bg-amber-400" />
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Next Registration Cutoff
              </p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-amber-300 transition-transform duration-150 group-hover:translate-x-0.5">
                {nextDeadlineEvent ? formatDateDisplay(nextDeadlineEvent.deadline) : 'Check Schedule'}
              </p>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              onClick={() => onNavigate('contact')}
              className="group relative cursor-pointer bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] px-6 py-4 text-left text-white transition-colors hover:from-[#172554] hover:to-[#1E40AF]"
            >
              <span className="absolute inset-x-0 top-0 h-[3px] bg-cyan-400" />
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
                Campus Helpdesk
              </p>
              <p className="mt-1 truncate font-mono text-sm font-semibold tabular-nums text-white transition-colors group-hover:text-sky-200">
                {portalSettings.helpdeskShort}
              </p>
            </motion.button>
          </div>
        </div>
      </section>

      {/* Featured Upcoming Events */}
      <section className="mx-auto max-w-6xl px-6 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border border-white/80 bg-white/92 p-6 shadow-sm backdrop-blur-md">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#57534E]">
              Semester Schedule
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
              Upcoming Campus Gatherings
            </h2>
          </div>
          <motion.button
            type="button"
            whileHover={{ x: 2 }}
            onClick={() => onNavigate('events')}
            className="group inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#1E3A8A] hover:underline"
          >
            View all events
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
          </motion.button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {featuredEvents.map((ev, index) => {
            const seatsLeft = Math.max(0, ev.participant_limit - ev.registered_count);
            return (
              <motion.article
                key={ev.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(index * 0.05, 0.15),
                  ease: EASE_EDITORIAL,
                }}
                whileHover={{ y: -4 }}
                className="group flex flex-col border border-[#E5DEC9] bg-white transition-shadow duration-200 hover:border-[#C7BFA9] hover:shadow-lg"
              >
                <EventImage
                  src={ev.image}
                  alt={ev.title}
                  category={ev.category}
                  title={ev.title}
                  className="h-48 w-full"
                />
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                      <span className="font-semibold text-[#9A3412]">{ev.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateDisplay(ev.event_date)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatTimeDisplay(ev.event_time)}
                      </span>
                    </div>

                    <h3 className="mt-2 font-serif text-xl font-semibold leading-snug text-[#1C1917] transition-colors group-hover:text-[#1E3A8A]">
                      {ev.title}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                      {ev.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-[#F0EAE0] pt-4">
                    <div className="flex items-center justify-between text-xs text-[#57534E]">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
                        <span className="truncate">{ev.venue}</span>
                      </span>
                      <span className="shrink-0 font-mono tabular-nums font-medium text-[#1C1917]">
                        <AnimatedCounter value={seatsLeft} /> seats left
                      </span>
                    </div>

                    <div className="mt-4">
                      {ev.is_registered ? (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() => onNavigate('my-registrations')}
                          className="w-full cursor-pointer border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-2 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#14532D]/10"
                        >
                          Registered · View Pass
                        </motion.button>
                      ) : (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.98 }}
                          onClick={() =>
                            user
                              ? onNavigate('register', ev.id)
                              : onNavigate('events')
                          }
                          className="w-full cursor-pointer bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
                        >
                          {user ? 'Register for Event' : 'Inspect & Register'}
                        </motion.button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Notice Board Excerpt */}
      <section className="mx-auto max-w-6xl px-6 pb-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border border-white/80 bg-white/92 p-6 shadow-sm backdrop-blur-md">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#57534E]">
              Official Bulletins
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">
              Campus Notice Board
            </h2>
          </div>
          <motion.button
            type="button"
            whileHover={{ x: 2 }}
            onClick={() => onNavigate('notices')}
            className="group inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#1E3A8A] hover:underline"
          >
            Read all notices
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
          </motion.button>
        </div>

        <div className="mt-6 divide-y divide-[#E5DEC9] border border-[#E5DEC9] bg-white/95 shadow-sm backdrop-blur-md">
          {pinnedNotices.map((notice) => (
            <button
              key={notice.id}
              type="button"
              onClick={() => onNavigate('notices')}
              className="group flex w-full cursor-pointer flex-col justify-between gap-4 p-6 text-left transition-colors duration-150 hover:bg-[#FAF7F0] md:flex-row md:items-start"
            >
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                  {notice.pinned && (
                    <>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412]">
                        <Pin className="h-3 w-3 transition-transform duration-200 group-hover:-rotate-12" />
                        Pinned
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-medium text-[#1E3A8A]">{notice.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{notice.author}</span>
                </div>
                <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#1C1917] transition-colors group-hover:text-[#1E3A8A]">
                  {notice.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#44403C]">{notice.summary}</p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums text-[#78716C]">
                <Calendar className="h-3.5 w-3.5" />
                <span>{formatDateDisplay(notice.date)}</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
