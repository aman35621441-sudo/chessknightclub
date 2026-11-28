import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Megaphone } from 'lucide-react';
import { CLUB_ANNOUNCEMENTS } from '../data/clubData';
import { ckcService } from '../services/ckcService';
import { AnnouncementCategory, AnnouncementItem } from '../types/ckc';

type FilterOption = 'All' | AnnouncementCategory;

interface AnnouncementsSectionProps {
  refreshKey?: number;
}

export const AnnouncementsSection: React.FC<AnnouncementsSectionProps> = ({
  refreshKey = 0,
}) => {
  const [filter, setFilter] = useState<FilterOption>('All');
  const [announcements, setAnnouncements] =
    useState<AnnouncementItem[]>(CLUB_ANNOUNCEMENTS);
  const [expandedId, setExpandedId] = useState<string>(
    CLUB_ANNOUNCEMENTS[0]?.id ?? ''
  );

  useEffect(() => {
    void ckcService
      .getAnnouncements()
      .then((live) => {
        if (live.length > 0) {
          setAnnouncements(live);
          setExpandedId((prev) => prev || live[0].id);
        }
      })
      .catch(() => {
        // Keep static club announcements fallback if API unavailable
      });
  }, [refreshKey]);

  const items =
    filter === 'All'
      ? announcements
      : announcements.filter((a) => a.category === filter);

  return (
    <section
      id="announcements"
      className="border-y border-white/10 bg-black/20 py-16 backdrop-blur-md sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono-id text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400">
              Official Notices
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Club <span className="text-zinc-300">Announcements</span>
            </h2>
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter announcements"
          >
            {(['All', 'Tournaments', 'Academy', 'Platform'] as const).map((cat) => {
              const active = filter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(cat)}
                  className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white text-black'
                      : 'border border-white/15 bg-white/[0.05] text-zinc-300 hover:border-white/40 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <article
                key={item.id}
                className="liquid-glass rounded-2xl p-5 shadow-xl transition-all hover:border-white/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 font-mono-id text-[10px] font-semibold uppercase tracking-wider text-white">
                    <Megaphone className="h-3 w-3" />
                    {item.category}
                  </span>
                  <span className="font-mono-id text-[11px] text-zinc-400">
                    {item.statusTag}
                  </span>
                </div>

                <h3 className="mt-3 font-display text-lg font-bold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                  {item.summary}
                </p>

                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? '' : item.id)}
                  aria-expanded={isExpanded}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-zinc-300"
                >
                  {isExpanded ? 'Hide Details' : 'Read Full Notice'}
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {isExpanded && (
                  <ul className="mt-4 space-y-2 border-t border-white/10 pt-3.5 text-xs leading-relaxed text-zinc-200">
                    {item.details.map((line) => (
                      <li key={line} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
