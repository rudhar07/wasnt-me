'use client';

import type { PlayerId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useState } from 'react';
import { seatOffset } from './anchors';
import { CardBack } from './MiniCard';

export const SHOWN_MS = 800;

/** Someone showed a card: a face-down card slides from them to the theorist. Which card stays secret. */
export function ShownCardMoment({ game, by, to }: { game: PlayerView; by: PlayerId; to: PlayerId }) {
  const [path] = useState(() => {
    const a = seatOffset(game, by);
    const b = seatOffset(game, to);
    // Ride just under the players strip, with a little hop in the middle.
    const drop = 90;
    return { from: { x: a.x, y: a.y + drop }, mid: { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) + drop - 30 }, to: { x: b.x, y: b.y + drop } };
  });
  const { from, mid, to: end } = path;
  const dir = end.x >= from.x ? 1 : -1;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{
        opacity: [0, 1, 1, 0],
        scale: [0.6, 1, 1, 0.7],
        x: [from.x, from.x, mid.x, end.x],
        y: [from.y, from.y, mid.y, end.y],
        rotate: [-6 * dir, -6 * dir, 4 * dir, 0],
      }}
      transition={{ duration: SHOWN_MS / 1000, times: [0, 0.15, 0.55, 1], ease: 'easeInOut' }}
    >
      <CardBack />
    </motion.div>
  );
}
