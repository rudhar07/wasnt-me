'use client';

import { motion, useReducedMotion } from 'motion/react';

/**
 * The 👑 perched on the leader's avatar. It pops on when someone takes the top spot, and when the
 * lead changes hands it flies across from the old leader (`layoutId`, inside the board's LayoutGroup).
 */
export function Crown({ moved = false }: { moved?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      layoutId="crown"
      aria-hidden
      className="pointer-events-none absolute -top-2.5 -left-1.5 text-sm leading-none drop-shadow select-none"
      initial={moved || reduce ? false : { scale: 0, rotate: -40, opacity: 0 }}
      animate={{ scale: 1, rotate: -18, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 16, layout: { type: 'spring', stiffness: 380, damping: 28 } }}
    >
      👑
    </motion.span>
  );
}

/** Who wears the crown: whoever is on top, as long as they've scored and aren't tied for it. */
export function leaderOf<T extends { id: string; points: number; wins: number }>(rows: T[]): string | null {
  const [top, next] = rows;
  if (!top || top.points <= 0) return null;
  if (next && next.points === top.points && next.wins === top.wins) return null;
  return top.id;
}
