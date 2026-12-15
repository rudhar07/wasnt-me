'use client';

import type { PlayerId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useState } from 'react';
import { nameOf } from '@/lib/events';
import { TextEffect } from '../fx/TextEffect';
import { boardStage, clampX, seatOffset } from './anchors';
import { CardBack } from './MiniCard';

export const SHOWN_MS = 1000;

// Beats of the trip, as fractions of SHOWN_MS: lift off, top of the hop, land, wobble to a stop.
const TIMES = [0, 0.12, 0.5, 0.72, 0.8, 0.88, 1];

/**
 * Someone showed a card: a face-down card pops up off them, somersaults in a big hop across
 * to the theorist, and lands with a wobble. Which card stays secret: only its back is ever drawn.
 */
export function ShownCardMoment({ game, by, to }: { game: PlayerView; by: PlayerId; to: PlayerId }) {
  const [path] = useState(() => {
    const stage = boardStage();
    // Ride just under the players strip, with a big hop in the middle, taking off and landing
    // over the case board: never over the notebook or the hand beside it, or (on a phone) the
    // tabs above it. The card is about 110px across at its biggest, and tilts as it lands.
    const drop = 90;
    const at = (p: { x: number; y: number }) => ({ x: clampX(p.x, stage, 68), y: Math.max(p.y + drop, stage.top + 80) });
    const a = at(seatOffset(game, by));
    const b = at(seatOffset(game, to));
    return { from: a, mid: { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 90 }, to: b, label: clampX((a.x + b.x) / 2, stage, 128) };
  });
  const { from, mid, to: end, label } = path;
  const dir = end.x >= from.x ? 1 : -1;
  const meId = game.me?.id ?? null;
  const line = `${nameOf(game, by, meId)} showed ${to === meId ? 'you' : nameOf(game, to, meId)} a card`;
  return (
    <div className="relative">
      {/* Who showed whom, word by word, just under the card's path. Never which card. */}
      <motion.div
        className="absolute top-1/2 left-1/2 w-64 -translate-x-1/2 text-center"
        style={{ marginLeft: label, marginTop: Math.max(from.y, end.y) + 80 }}
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: SHOWN_MS / 1000, times: [0, 0.85, 1] }}
      >
        <TextEffect as="p" per="word" preset="slide" delay={0.1} className="inline-block -rotate-1 bg-panel px-3 py-1 font-mono text-sm leading-snug text-ink shadow-[0_3px_8px_rgb(0_0_0/0.35)]">
          {line}
        </TextEffect>
      </motion.div>
      <motion.div
        style={{ transformPerspective: 700 }}
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{
          opacity: [0, 1, 1, 1, 1, 1, 0],
          scale: [0.4, 1.25, 1.35, 0.85, 1.1, 0.95, 0.8],
          x: [from.x, from.x, mid.x, end.x, end.x, end.x, end.x],
          y: [from.y, from.y - 20, mid.y, end.y, end.y - 8, end.y, end.y],
          // Turns a full somersault on the way…
          rotateY: [0, 0, 180 * dir, 360 * dir, 360 * dir, 360 * dir, 360 * dir],
          // …then wobbles side to side as it lands.
          rotate: [-10 * dir, -14 * dir, 10 * dir, -16 * dir, 12 * dir, -6 * dir, 0],
        }}
        transition={{ duration: SHOWN_MS / 1000, times: TIMES, ease: 'easeInOut' }}
      >
        <CardBack />
      </motion.div>
    </div>
  );
}
