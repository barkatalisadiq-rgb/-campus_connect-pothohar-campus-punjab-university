import { useState } from 'react';
import { BookOpen, Calendar, ExternalLink, Search, Shield, Users, X } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppPage } from '../context/AuthContext';
import type { CampusResource, CampusSociety, PortalSettings } from '../types';
import { formatDateDisplay } from '../utils/formatters';

interface CampusLifePageProps {
  societies: CampusSociety[];
  resources: CampusResource[];
  loading: boolean;
  portalSettings: PortalSettings;
  onNavigate: (page: AppPage) => void;
}

const EASE_EDITORIAL = [0.16, 1, 0.3, 1] as const;

export function CampusLifePage({
  societies,
  resources,
  loading,
  portalSettings,
  onNavigate,
}: CampusLifePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'societies' | 'resources'>('all');

  const q = searchQuery.trim().toLowerCase();
  const visibleSocieties = societies.filter(
    (s) =>
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q)
  );
  const visibleResources = resources.filter(
    (r) =>
      !q ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q)
  );

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      {/* Header Banner */}
      <div className="border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
              {portalSettings.campusName} · {portalSettings.campusSubtitle}
            </p>
            <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">
              Societies &amp; Campus Resources
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
              Explore official student societies, faculty-advised clubs, examination datesheets,
              campus shuttle routes, and digital academic guides.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="cursor-pointer whitespace-nowrap bg-[#0F2557] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
          >
            Browse Upcoming Events
          </button>
        </div>

        {/* Filter & Search Row */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search societies, transport routes, datesheets..."
              className="w-full border border-[#D6CEBE] bg-white py-2 pr-9 pl-10 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#1E3A8A] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-[#78716C]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 border border-[#E5DEC9] bg-[#F3EFE6] p-1">
            {(
              [
                { key: 'all', label: 'All Directory' },
                { key: 'societies', label: `Societies (${societies.length})` },
                { key: 'resources', label: `Resources (${resources.length})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`cursor-pointer px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'bg-[#0F2557] text-white' : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary Dark Blue Strip */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
            Student Societies
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{societies.length} Active</p>
          <p className="mt-0.5 text-xs text-blue-100">Technical, Law, Literary &amp; Sports Clubs</p>
        </div>
        <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
            Official Guides &amp; Links
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">{resources.length} Listed</p>
          <p className="mt-0.5 text-xs text-blue-100">Datesheets, Shuttle Timings &amp; Portals</p>
        </div>
        <div className="rounded-xl border border-blue-800 bg-gradient-to-br from-[#0F2557] via-[#172554] to-[#1E3A8A] p-5 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
            Active Faculties
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
            {portalSettings.departments.length} Departments
          </p>
          <p className="mt-0.5 truncate text-xs text-blue-100">
            {portalSettings.departments.join(' · ')}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 border border-[#E5DEC9] bg-white animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {(activeTab === 'all' || activeTab === 'societies') && (
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5DEC9] pb-3">
                <Users className="h-5 w-5 text-[#1E3A8A]" />
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  Student Societies &amp; Clubs
                </h2>
              </div>

              {visibleSocieties.length === 0 ? (
                <p className="mt-4 border border-[#E5DEC9] bg-white p-8 text-center text-sm text-[#57534E]">
                  No campus societies match your search.
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
                  {visibleSocieties.map((soc, idx) => (
                    <motion.article
                      key={soc.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.2), ease: EASE_EDITORIAL }}
                      className="flex flex-col justify-between border border-[#E5DEC9] bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="rounded bg-[#0F2557] px-2.5 py-0.5 font-semibold text-white">
                            {soc.department}
                          </span>
                          <span className="font-mono text-[11px] text-[#57534E]">{soc.schedule}</span>
                        </div>
                        <h3 className="mt-3 font-serif text-xl font-semibold text-[#1C1917]">
                          {soc.name}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
                          {soc.description}
                        </p>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#F0EAE0] pt-3 text-xs">
                        <div>
                          <span className="text-[#78716C]">Faculty Advisor</span>
                          <p className="mt-0.5 font-semibold text-[#1C1917]">{soc.advisor}</p>
                        </div>
                        <div>
                          <span className="text-[#78716C]">Student Lead</span>
                          <p className="mt-0.5 font-semibold text-[#1C1917]">{soc.president}</p>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </section>
          )}

          {(activeTab === 'all' || activeTab === 'resources') && (
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5DEC9] pb-3">
                <BookOpen className="h-5 w-5 text-[#1E3A8A]" />
                <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                  Official Resources, Schedules &amp; Downloads
                </h2>
              </div>

              {visibleResources.length === 0 ? (
                <p className="mt-4 border border-[#E5DEC9] bg-white p-8 text-center text-sm text-[#57534E]">
                  No campus resources match your search.
                </p>
              ) : (
                <div className="mt-5 divide-y divide-[#E5DEC9] border border-[#E5DEC9] bg-white shadow-xs">
                  {visibleResources.map((res) => (
                    <div
                      key={res.id}
                      className="flex flex-col justify-between gap-4 p-6 transition-colors hover:bg-[#FAF7F0] md:flex-row md:items-center"
                    >
                      <div className="max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#9A3412]">
                            <Shield className="h-3 w-3" />
                            {res.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[#78716C]">
                            <Calendar className="h-3 w-3" />
                            {formatDateDisplay(res.date)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#1C1917]">
                          {res.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#44403C]">
                          {res.description}
                        </p>
                      </div>

                      {res.url && /^https?:\/\//i.test(res.url) && (
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1.5 bg-[#0F2557] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172554]"
                        >
                          Open Resource
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
