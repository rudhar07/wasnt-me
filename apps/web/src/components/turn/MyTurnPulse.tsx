'use client';

import { motion } from 'motion/react';
import { RED, withAlpha } from '@/lib/palette';

// Sparks burst from the avatar: angle (deg) and distance (px), kept short so they stay inside the strip.
const SPARKS: [number, number][] = [
  [-90, 15],
  [-30, 17],
  [30, 16],
  [90, 15],
  [150, 14],
  [210, 14],
];

/**
 * A one-shot "it's you!" flourish over your own chip: a ring that swells out of the border and a
 * little burst of sparks from the avatar. Mount it with a fresh key each time your turn starts.
 * Purely decorative and click-through.
 */
export function MyTurnPulse() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      <motion.span
        className="absolute inset-0 rounded-lg"
        initial={{ boxShadow: `0 0 0 0px ${withAlpha(RED, 0.85)}` }}
        animate={{
          boxShadow: [`0 0 0 0px ${withAlpha(RED, 1)}`, `0 0 0 12px ${withAlpha(RED, 0)}`, `0 0 0 0px ${withAlpha(RED, 0.9)}`, `0 0 0 10px ${withAlpha(RED, 0)}`, `0 0 0 0px ${withAlpha(RED, 0.7)}`, `0 0 0 8px ${withAlpha(RED, 0)}`],
        }}
        transition={{ duration: 1.5, ease: 'easeOut', times: [0, 0.3, 0.33, 0.63, 0.66, 1] }}
      />
      {/* Centred on the avatar: chip padding (8px) + half the avatar (14px). */}
      {SPARKS.map(([deg, dist], i) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <motion.span
            key={i}
            className="absolute top-1/2 left-[22px] -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-accent"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.5 }}
            animate={{ x: Math.cos(rad) * dist, y: Math.sin(rad) * dist, opacity: [0, 1, 0], scale: [0.5, 1.8, 0.6] }}
            transition={{ duration: 0.6, delay: 0.05 + i * 0.02, ease: 'easeOut' }}
          />
        );
      })}
    </span>
  );
}
