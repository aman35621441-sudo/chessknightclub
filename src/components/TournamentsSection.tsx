import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Clock,
  Info,
  MapPin,
  Medal,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { MIND_MASTERS_SEASON_2 } from '../data/clubData';
import { TournamentCategory } from '../types/ckc';

interface TournamentsSectionProps {
  onOpenRegister: (categoryId: TournamentCategory['id']) => void;
}

type CategoryFilter = 'all' | TournamentCategory['id'];

export const TournamentsSection: React.FC<TournamentsSectionProps> = ({
  onOpenRegister,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<CategoryFilter>('all');

  const filteredCategories =
    selectedFilter === 'all'
      ? MIND_MASTERS_SEASON_2.categories
      : MIND_MASTERS_SEASON_2.categories.filter((c) => c.id === selectedFilter);

  return (
    <section
      id="tournaments"
      className="border-t border-white/10 bg-transparent py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Top Frosted Monochrome Glass 2-Column Intro */}
        <div className="liquid-glass rounded-2xl p-6 shadow-2xl sm:p-10">
          <div className="text-center">
            <p className="font-mono-id text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400">
              Featured Tournament
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
              {MIND_MASTERS_SEASON_2.title}{' '}
              <span className="text-zinc-300">
                — {MIND_MASTERS_SEASON_2.seasonLabel}
              </span>
            </h2>
          </div>

          <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="liquid-glass-subtle overflow-hidden rounded-xl p-2 shadow-xl">
                <img
                  src="/images/tournament-showcase.jpg"
                  alt="Mind Masters Open Chess Tournament showcase pieces"
                  className="aspect-[16/10] w-full rounded-lg object-cover grayscale contrast-125"
                />
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white">
                  Organizer: {MIND_MASTERS_SEASON_2.organizer}
                </span>
                <span className="rounded-full border border-white/15 bg-black/40 px-3 py-1 font-mono-id text-[11px] font-semibold text-zinc-200">
                  Starts {MIND_MASTERS_SEASON_2.startDateLabel}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-zinc-200">
                {MIND_MASTERS_SEASON_2.formatSummary}. Open to eligible youth and Open
                category players, with Top 3 cash prizes + medals + certificates and
                Ranks 4th–10th recognized with medals + certificates in every category.
              </p>

              <div className="mt-5 grid gap-3 text-xs sm:grid-cols-3">
                <div className="liquid-glass-subtle rounded-lg p-3">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <MapPin className="h-3.5 w-3.5 text-zinc-200" />
                    Venue
                  </span>
                  <span className="mt-1 block text-zinc-400">To be confirmed</span>
                </div>
                <div className="liquid-glass-subtle rounded-lg p-3">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <Clock className="h-3.5 w-3.5 text-zinc-200" />
                    Time Control
                  </span>
                  <span className="mt-1 block text-zinc-400">To be confirmed</span>
                </div>
                <div className="liquid-glass-subtle rounded-lg p-3">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <Calendar className="h-3.5 w-3.5 text-zinc-200" />
                    Round Count
                  </span>
                  <span className="mt-1 block text-zinc-400">To be confirmed</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenRegister('open')}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold text-black shadow-[0_0_24px_rgba(255,255,255,0.2)] transition-colors hover:bg-zinc-200"
                >
                  Pre-Register Now
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <span className="text-xs font-medium text-zinc-300">
                  Open 1st Prize Highlight:{' '}
                  <strong className="text-white">₹4,000</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Frosted Monochrome 2x2 Large Typographic Category Showcase */}
        <div className="editorial-taupe-frame mt-10 px-6 py-10 text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:px-12 sm:py-14">
          <div className="mx-auto max-w-2xl text-center">
            <Trophy className="mx-auto h-9 w-9 text-white" />
            <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Total Prize Pool Summary:{' '}
              <span className="text-white underline decoration-white/30 underline-offset-4">
                ₹{MIND_MASTERS_SEASON_2.publishedTotalPrizeSummaryInr.toLocaleString('en-IN')}
              </span>
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300 sm:text-sm">
              <Info className="mr-1 inline h-3.5 w-3.5 text-white" />
              {MIND_MASTERS_SEASON_2.categorySumNote}
            </p>
          </div>

          <div className="mx-auto mt-10 grid max-w-4xl gap-6 sm:grid-cols-2">
            {MIND_MASTERS_SEASON_2.categories.map((cat) => (
              <div
                key={cat.id}
                className="liquid-glass-subtle flex items-start gap-5 rounded-xl p-5"
              >
                <div className="shrink-0">
                  <p className="font-display text-3xl font-extrabold leading-none text-white sm:text-4xl">
                    ₹{cat.entryFeeInr}
                  </p>
                  <span className="mt-1 block font-mono-id text-[10px] uppercase tracking-wider text-zinc-400">
                    Entry Fee
                  </span>
                </div>
                <div className="text-xs leading-relaxed text-zinc-300">
                  <p className="font-display text-sm font-bold text-white">
                    {cat.dayLabel} — {cat.name}
                  </p>
                  <p className="mt-1">
                    Pool:{' '}
                    <strong className="text-white">
                      ₹{cat.categoryPrizePoolInr.toLocaleString('en-IN')}
                    </strong>{' '}
                    • 1st ₹{cat.top3Prizes[0].cashInr?.toLocaleString('en-IN')}, 2nd ₹
                    {cat.top3Prizes[1].cashInr?.toLocaleString('en-IN')}, 3rd ₹
                    {cat.top3Prizes[2].cashInr?.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Detailed Category Filter Tabs & Prize Cards */}
        <div className="liquid-glass mt-10 rounded-2xl p-6 shadow-2xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <h3 className="font-display text-xl font-bold text-white">
                Category Prize &amp; Recognition Breakdown
              </h3>
              <p className="mt-1 text-xs text-zinc-400">
                {MIND_MASTERS_SEASON_2.top10RuleSummary}
              </p>
            </div>

            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Filter tournament categories"
            >
              {(
                [
                  { id: 'all', label: 'All (4)' },
                  { id: 'u19', label: 'Day 1: U19' },
                  { id: 'u15', label: 'Day 2: U15' },
                  { id: 'u13', label: 'Day 3: U13' },
                  { id: 'open', label: 'Day 4: Open' },
                ] as const
              ).map((tab) => {
                const active = selectedFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedFilter(tab.id)}
                    className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-white text-black'
                        : 'border border-white/15 bg-white/[0.05] text-zinc-300 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`mt-6 grid gap-5 ${
              filteredCategories.length === 1
                ? 'mx-auto max-w-xl grid-cols-1'
                : 'md:grid-cols-2 xl:grid-cols-4'
            }`}
          >
            {filteredCategories.map((cat) => {
              const isOpen = cat.id === 'open';
              return (
                <article
                  key={cat.id}
                  className={`flex flex-col justify-between rounded-xl p-5 transition-all ${
                    isOpen
                      ? 'liquid-glass border-white/35 shadow-[0_14px_40px_rgba(255,255,255,0.08)]'
                      : 'liquid-glass-subtle'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-id text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                        {cat.dayLabel}
                      </span>
                      <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono-id text-[11px] font-bold text-white">
                        ₹{cat.entryFeeInr}
                      </span>
                    </div>

                    <h4 className="mt-2.5 font-display text-xl font-bold text-white">
                      {cat.name}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {cat.eligibilityNote}
                    </p>

                    <div className="mt-4 flex items-center justify-between rounded-lg border border-white/10 bg-black/35 px-3 py-2">
                      <span className="text-xs text-zinc-400">Category Pool</span>
                      <span className="font-display text-base font-extrabold text-white">
                        ₹{cat.categoryPrizePoolInr.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      {cat.top3Prizes.map((tier) => (
                        <div
                          key={tier.rankLabel}
                          className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                            tier.highlighted
                              ? 'border border-white/35 bg-white/12'
                              : 'border border-white/10 bg-black/25'
                          }`}
                        >
                          <div>
                            <span className="font-semibold text-white">
                              {tier.rankLabel}
                            </span>
                            <span className="block text-[10px] text-zinc-400">
                              Cash + {tier.extras.join(' + ')}
                            </span>
                          </div>
                          <span className="font-mono-id font-bold text-white">
                            ₹{tier.cashInr?.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-dashed border-white/20 bg-black/25 p-2.5 text-[11px] text-zinc-300">
                      <Medal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white" />
                      <span>{cat.meritRecognition}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenRegister(cat.id)}
                    className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold transition-all ${
                      isOpen
                        ? 'bg-white text-black hover:bg-zinc-200'
                        : 'border border-white/25 bg-white/[0.06] text-white hover:border-white/50 hover:bg-white/15'
                    }`}
                  >
                    Pre-Register ({cat.name})
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </article>
              );
            })}
          </div>

          <div className="liquid-glass-subtle mt-6 flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 text-xs text-zinc-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <span>
                <strong className="text-white">Registration Notice:</strong>{' '}
                Server-verified payments (Razorpay / Cashfree / PhonePe / PayU) activate
                once merchant gateway keys are enabled. Pre-Register saves your order in
                the database with no charge today.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-white">
              <Award className="h-4 w-4" />
              <span>Top 10 Recognized Per Category</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
