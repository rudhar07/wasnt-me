'use client';

import { motion, useReducedMotion } from 'motion/react';
import { Ink } from '../icons/Ink';

/**
 * The crown perched on the leader's avatar. It drops in with a bounce when someone takes the top spot, and when the
 * lead changes hands it flies across from the old leader (`layoutId`, inside the board's LayoutGroup).
 */
export function Crown({ moved = false }: { moved?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      layoutId="crown"
      aria-hidden
      className="pointer-events-none absolute -top-3.5 -left-2 leading-none text-warn drop-shadow select-none"
      // Drops from high above, big, and bounces onto the leader's head.
      initial={moved || reduce ? false : { y: -70, scale: 2.2, rotate: 30, opacity: 0 }}
      animate={{ y: 0, scale: 1, rotate: -18, opacity: 1 }}
      transition={{
        type: 'spring',
        stiffness: 420,
        damping: 9,
        delay: 0.15,
        opacity: { duration: 0.1, delay: 0.15 },
        layout: { type: 'spring', stiffness: 320, damping: 18 },
      }}
    >
      <Ink name="crown" size={20} weight="fill" />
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
