'use client';

import type { Card } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { Hop } from './Hop';
import { LastCardGlow } from './LastCardGlow';
import { StrikeName } from './StrikeName';

/** One suspect card on the board: a toggle button with its emoji, name and any tag. */
export function BoardCard({
  card,
  label,
  tag,
  selected,
  out,
  last,
  hops,
  onPick,
}: {
  card: Card;
  /** The button's accessible name. */
  label: string;
  tag: string | null;
  selected: boolean;
  /** Ruled out in the notebook. */
  out: boolean;
  /** The last card standing in its category. */
  last: boolean;
  /** Board-wide hop counter (the notes just pointed at one answer). */
  hops: number;
  onPick: () => void;
}) {
  const dim = out && !selected;
  return (
    <button
      data-testid={`board-${card.id}`}
      aria-pressed={selected}
      aria-label={label}
      onClick={onPick}
      className={`press relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-center ${
        selected
          ? 'border-accent bg-accent/15 ring-1 ring-accent'
          : dim
            ? 'border-line/50 bg-panel-2/50 hover:border-muted'
            : 'border-line bg-panel-2 hover:border-muted'
      }`}
    >
      <LastCardGlow on={last && !out && !selected} />
      {selected && (
        <motion.span
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 700, damping: 18 }}
          className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-ink"
          aria-hidden
        >
          ✓
        </motion.span>
      )}
      {/* Ruling a card out fades and shrinks its face rather than snapping it dim. */}
      <motion.span
        className="flex flex-col items-center gap-1"
        initial={false}
        animate={{ opacity: dim ? 0.45 : 1, scale: dim ? 0.94 : 1 }}
        // Going dim eases off; coming back springs, with a touch of overshoot, like it's glad to be back.
        transition={dim ? { duration: 0.25, ease: 'easeOut' } : { type: 'spring', stiffness: 500, damping: 18 }}
      >
        <Hop count={hops} active={!out}>
          <motion.span
            className="inline-block text-2xl leading-none"
            aria-hidden
            initial={false}
            animate={selected ? { scale: [1, 1.3, 1], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            {card.emoji}
          </motion.span>
        </Hop>
        <StrikeName name={card.name} struck={out} />
        {tag && <span className="font-mono text-[9px] text-muted">{tag}</span>}
      </motion.span>
    </button>
  );
}
