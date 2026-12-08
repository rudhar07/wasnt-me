'use client';

import type { Card } from '@wasnt-me/engine';
import { motion } from 'motion/react';

/**
 * The "nobody could disprove it" beat: the named cards lined up under a spotlight, then the
 * explanation. Everything here is decorative timing; layout is fixed from the first frame so
 * the buttons below never move.
 */
export function NobodyMoment({ cards, children }: { cards: Card[]; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <ul aria-hidden className="relative flex flex-wrap justify-center gap-2 rounded-xl border border-line bg-panel-2 p-3">
        {cards.map((card, i) => (
          <motion.li
            key={card.id}
            className="flex items-center gap-1.5 rounded-lg border border-warn/60 bg-panel px-2.5 py-1.5 text-sm font-semibold"
            initial={{ opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 600, damping: 24, delay: 0.05 + i * 0.06 }}
          >
            <span className="text-lg">{card.emoji}</span>
            {card.short}
          </motion.li>
        ))}
      </ul>
      {children}
    </div>
  );
}
