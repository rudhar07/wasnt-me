'use client';

import type { Category } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { RollingNumber } from './RollingNumber';

/** How many cards in a category the notebook hasn't ruled out yet. */
export function leftIn(cat: Category, ruledOut: Set<string>): number {
  return cat.cards.reduce((n, card) => n + (ruledOut.has(card.id) ? 0 : 1), 0);
}

/** One category's bar. Turns green with a little pop (and a 🎯) once it's down to one card. */
function CategoryBar({ cat, ruledOut }: { cat: Category; ruledOut: Set<string> }) {
  const left = leftIn(cat, ruledOut);
  const narrowed = left === 1;
  return (
    <div className="flex flex-1 items-center gap-1" title={`${cat.label}: ${left} left`}>
      <motion.div
        className="flex flex-1 gap-0.5"
        initial={false}
        animate={narrowed ? { scaleY: [1, 1.9, 1] } : { scaleY: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        {cat.cards.map((card) => (
          <span key={card.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
            {/* The fill drains out of its slot when the card is ruled out, and springs back if it isn't. */}
            <motion.span
              className={`block h-full origin-left rounded-full transition-colors duration-300 ${narrowed ? 'bg-ok' : 'bg-muted'}`}
              initial={false}
              animate={{ scaleX: ruledOut.has(card.id) ? 0 : 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            />
          </span>
        ))}
      </motion.div>
      {/* Reserved slot, so the marker appearing never nudges the bars. */}
      <span className="flex w-3.5 shrink-0 justify-center text-[11px] leading-none" aria-hidden>
        <AnimatePresence initial={false}>
          {narrowed && (
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 16 }}
            >
              🎯
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}

/**
 * A compact "suspects left" meter: one segmented bar per category, one segment per card.
 * Fixed height, so the card grid below never jumps when it changes.
 */
export function SuspectMeter({ cats, ruledOut }: { cats: Category[]; ruledOut: Set<string> }) {
  const total = cats.reduce((n, cat) => n + leftIn(cat, ruledOut), 0);
  return (
    <div className="flex h-10 flex-col justify-center gap-1.5" data-testid="suspect-meter">
      <div className="flex items-center gap-2">
        {cats.map((cat) => (
          <CategoryBar key={cat.id} cat={cat} ruledOut={ruledOut} />
        ))}
      </div>
      <div className="font-mono text-[11px] text-muted" aria-hidden>
        <RollingNumber value={total} className="font-semibold text-ink" /> {total === 1 ? 'suspect' : 'suspects'} left
      </div>
    </div>
  );
}
