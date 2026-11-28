import React from 'react';
import { DEFAULT_SITE_CMS_CONFIG } from '../data/cmsDefaults';

interface MarqueeStripProps {
  items?: string[];
}

export const MarqueeStrip: React.FC<MarqueeStripProps> = ({
  items = DEFAULT_SITE_CMS_CONFIG.marquee.items,
}) => {
  const activeItems = items.length > 0 ? items : DEFAULT_SITE_CMS_CONFIG.marquee.items;
  const repeated = [...activeItems, ...activeItems];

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
