'use client';

import type { Category, Selection } from '@wasnt-me/engine';
import { AnimatePresence, motion } from 'motion/react';
import { Ink } from '@/components/icons/Ink';
import { CrackedBar } from './CrackedBar';
import { DropTag } from './DropTag';
import { RollingNumber } from './RollingNumber';

/** How many cards in a category the notebook hasn't ruled out yet. */
export function leftIn(cat: Category, ruledOut: Set<string>): number {
  return cat.cards.reduce((n, card) => n + (ruledOut.has(card.id) ? 0 : 1), 0);
}

/** One category's bar. Turns green with a little pop (and a target, then a ✓ once you pick it) when it's down to one card. */
function CategoryBar({ cat, ruledOut, picked }: { cat: Category; ruledOut: Set<string>; picked?: string }) {
  const left = leftIn(cat, ruledOut);
  const narrowed = left === 1;
  // Everything ruled out means the notes contradict themselves: the empty bar blushes and shakes.
  const empty = left === 0;
  // The last card standing is the one picked on the board: the target becomes a tick.
  const locked = narrowed && !!picked && !ruledOut.has(picked);
  return (
    <div className="flex flex-1 items-center gap-1" title={empty ? `${cat.label}: nothing left, check your notes` : `${cat.label}: ${left} left`}>
      <motion.div
        className="flex flex-1 gap-0.5"
        initial={false}
        animate={narrowed ? { scaleY: [1, 1.9, 1], x: 0 } : empty ? { scaleY: 1, x: [0, -3, 3, -2, 0] } : { scaleY: 1, x: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        {cat.cards.map((card, i) => (
          <span
            key={card.id}
            className={`h-1.5 flex-1 overflow-hidden rounded-full transition-colors duration-300 ${empty ? 'bg-bad/40' : 'bg-line'}`}
            aria-hidden
          >
            {/* The fill drains out of its slot when the card is ruled out, and springs back if it isn't.
                A tiny per-segment delay makes several cards going at once ripple left to right. */}
            <motion.span
              className={`block h-full origin-left rounded-full transition-colors duration-300 ${card.id === picked ? 'bg-accent' : narrowed ? 'bg-ok' : 'bg-muted'}`}
              initial={false}
              animate={{ scaleX: ruledOut.has(card.id) ? 0 : 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30, delay: i * 0.025 }}
            />
          </span>
        ))}
      </motion.div>
      {/* Reserved slot, so the marker appearing never nudges the bars. */}
      <span className="flex w-3.5 shrink-0 justify-center text-[11px] leading-none" aria-hidden>
        <AnimatePresence initial={false} mode="popLayout">
          {narrowed && (
            <motion.span
              key={locked ? 'locked' : 'target'}
              className={locked ? 'font-bold text-ok' : 'flex text-ok'}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 16 }}
            >
              {locked ? '✓' : <Ink name="target" size={12} />}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}

/**
 * The board's progress meter: a fat "Case cracked" bar on top, then one small segmented bar
 * per category (one segment per card) and a running count of cards still to rule out.
 * Fixed height, so the card grid below never jumps when it changes.
 */
export function SuspectMeter({
  cats,
  ruledOut,
  solved,
  selection,
  lockedOut = false,
}: {
  cats: Category[];
  ruledOut: Set<string>;
  solved: boolean;
  /** Out of accusations after a wrong one: the nudge mustn't tell them to accuse. */
  lockedOut?: boolean;
  /** The cards picked on the board, so their segments light up in the accent colour. */
  selection: Selection;
}) {
  const total = cats.reduce((n, cat) => n + leftIn(cat, ruledOut), 0);
  const cards = cats.reduce((n, cat) => n + cat.cards.length, 0);
  // Counted in the bar's own unit (cards still to cross out, the last one in each row is the
  // answer), so "6/18 cracked" sits beside "12 to rule out", never beside "16 suspects left".
  const toGo = cats.reduce((n, cat) => n + Math.max(0, leftIn(cat, ruledOut) - 1), 0);
  return (
    // Every line is a fixed height, so the card grid below never jumps when it changes.
    <div className="flex flex-col gap-1.5 short:flex-row short:items-end short:gap-3 lg:[@media(max-height:900px)]:flex-row lg:[@media(max-height:900px)]:items-end lg:[@media(max-height:900px)]:gap-3" data-testid="suspect-meter">
      <div className="min-w-0 short:flex-1 lg:[@media(max-height:900px)]:flex-1">
        <CrackedBar done={cards - total} max={cards - cats.length} solved={solved} />
      </div>
      {/* Sideways phones (and short laptops) skip the per-row segments: each row's heading already says how many are left. */}
      <div className="flex items-center gap-2 short:hidden lg:[@media(max-height:900px)]:hidden">
        {cats.map((cat) => (
          <CategoryBar key={cat.id} cat={cat} ruledOut={ruledOut} picked={selection[cat.id]} />
        ))}
      </div>
      {/* One fixed-height line: the running total, swapped for a nudge once the notes point at one answer. */}
      <div className="relative h-4 overflow-hidden font-mono text-[11px] leading-4 short:h-[18px] short:shrink-0 short:leading-[18px] lg:[@media(max-height:900px)]:h-[18px] lg:[@media(max-height:900px)]:shrink-0 lg:[@media(max-height:900px)]:leading-[18px]" aria-hidden>
        <AnimatePresence initial={false} mode="wait">
          {solved ? (
            <motion.div
              key="solved"
              className="font-semibold text-ok"
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -10, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              <motion.span
                className="mr-1 inline-block"
                initial={{ rotate: 0 }}
                animate={{ rotate: [0, -16, 12, 0] }}
                transition={{ duration: 0.38, delay: 0.15, ease: 'easeInOut' }}
              >
                <Ink name="detective" size={13} />
              </motion.span>
              {lockedOut ? 'Looks solved.' : 'Looks solved, accuse?'}
            </motion.div>
          ) : (
            <motion.div
              key="total"
              className="text-muted"
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 10, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              <RollingNumber value={toGo} className="font-semibold text-ink" /> more to rule out<DropTag value={toGo} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
