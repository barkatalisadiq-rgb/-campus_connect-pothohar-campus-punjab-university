import { useState } from 'react';
import { Calendar, Pin, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { CampusNotice, PortalSettings } from '../types';
import { formatDateDisplay } from '../utils/formatters';

interface NoticesPageProps {
  notices: CampusNotice[];
  loading: boolean;
  portalSettings: PortalSettings;
}

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

export function NoticesPage({ notices, loading, portalSettings }: NoticesPageProps) {
  const [selectedCat, setSelectedCat] = useState('All');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const categories = [
    'All',
    ...Array.from(new Set([...portalSettings.noticeCategories, ...notices.map((n) => n.category)])),
  ];

  const visible = notices.filter((n) => {
    const matchesCat = selectedCat === 'All' || n.category === selectedCat;
    const matchesPinned = !pinnedOnly || n.pinned;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      n.title.toLowerCase().includes(q) ||
      n.summary.toLowerCase().includes(q) ||
      n.author.toLowerCase().includes(q);
    return matchesCat && matchesPinned && matchesQuery;
  });

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8">
        <div className="border-b border-[#E5DEC9] pb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
            Official Circulars &amp; Announcements
          </p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">
            Campus Notice Board
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Verified departmental notices, examination memos, and campus schedules from{' '}
            {portalSettings.campusName} · {portalSettings.campusSubtitle}.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search circulars or issuing office..."
                aria-label="Search notices"
                className="w-full border border-[#D6CEBE] bg-white py-2 pr-9 pl-10 text-sm text-[#1C1917] transition-colors placeholder:text-[#78716C] focus:border-[#1E3A8A] focus:outline-none"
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

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => setPinnedOnly((p) => !p)}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border px-3.5 py-2 text-xs font-semibold transition-colors ${
                pinnedOnly
                  ? 'border-[#9A3412] bg-[#9A3412] text-white'
                  : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#9A3412] hover:text-[#9A3412]'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              Pinned Only
            </motion.button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => {
                const active = selectedCat === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCat(cat)}
                    className={`relative cursor-pointer whitespace-nowrap border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#1E3A8A] text-white'
                        : 'border-[#E5DEC9] bg-white text-[#44403C] hover:border-[#1C1917]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="notices-cat-active"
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
                {visible.length} {visible.length === 1 ? 'circular' : 'circulars'}
              </p>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 border border-[#E5DEC9] bg-white animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 border border-[#E5DEC9] bg-white p-10 text-center"
        >
          <p className="font-serif text-lg text-[#1C1917]">No notices match your current filter</p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setSelectedCat('All');
              setPinnedOnly(false);
              setSearchQuery('');
            }}
            className="mt-4 cursor-pointer border border-[#D6CEBE] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#1C1917] hover:border-[#1C1917]"
          >
            Show All Notices
          </motion.button>
        </motion.div>
      ) : (
        <div className="mt-8 divide-y divide-[#E5DEC9] border border-[#E5DEC9] bg-white shadow-sm">
          <AnimatePresence initial={false}>
            {visible.map((notice, idx) => (
              <motion.article
                key={notice.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{
                  duration: 0.2,
                  delay: Math.min(idx * 0.025, 0.14),
                  ease: EASE_EDITORIAL,
                }}
                className="group flex flex-col justify-between gap-4 p-6 transition-colors duration-150 hover:bg-[#FAF7F0]/75 md:flex-row md:items-start"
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
                    <span className="font-semibold text-[#1E3A8A]">{notice.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{notice.author}</span>
                  </div>
                  <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[#1C1917] transition-colors group-hover:text-[#1E3A8A]">
                    {notice.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#44403C]">{notice.summary}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums text-[#78716C]">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{formatDateDisplay(notice.date)}</span>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}
    </main>
  );
}
