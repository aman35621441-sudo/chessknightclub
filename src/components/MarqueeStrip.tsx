import React from 'react';

const RIBBON_ITEMS = [
  'MIND MASTERS OPEN SEASON 2 — STARTS 3RD JANUARY 2027',
  '4 CATEGORIES: UNDER 19 • UNDER 15 • UNDER 13 • OPEN',
  'OPEN 1ST PRIZE ₹4,000 • TOP 10 RECOGNIZED PER CATEGORY',
  'CKC ACADEMY — 4-WEEK / 12-SESSION BEGINNER PROGRAM CONCEPT',
  'PERMANENT CKC PLAYER ID FORMAT: CKC-2026-000001',
];

export const MarqueeStrip: React.FC = () => {
  const repeated = [...RIBBON_ITEMS, ...RIBBON_ITEMS];

  return (
    <div
      className="liquid-glass-subtle relative overflow-hidden border-y border-white/12 py-3"
      aria-label="Chess Knight Club highlights ticker"
    >
      <div className="animate-marquee items-center gap-8 whitespace-nowrap">
        {repeated.map((item, idx) => (
          <div key={idx} className="inline-flex items-center gap-8">
            <span className="inline-flex items-center gap-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-200">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              {item}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
