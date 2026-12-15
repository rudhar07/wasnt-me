'use client';

import type { CardId, PlayerId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useState } from 'react';
import { nameOf } from '@/lib/events';
import { TextEffect } from '../fx/TextEffect';
import { boardShift } from './anchors';
import { MiniCard } from './MiniCard';

export const NOBODY_MS = 1600;
/** When the stamp lands, as a fraction of NOBODY_MS (the sound is timed to it). */
export const NOBODY_STAMP_AT = 0.42;

/** The line under the stamp: a nudge for the theorist, plain news for everyone else. */
export function nobodyLine(game: PlayerView, player: PlayerId): string {
  const meId = game.me?.id ?? null;
  if (player === meId) {
    return game.leakerMode ? 'Unless you hold one, they could be the answer… or the Leaker is bluffing' : 'Unless you hold one, these could be the answer!';
  }
  return `Nobody could show ${nameOf(game, player, meId)} a card`;
}

/**
 * Nobody could disprove a theory: the most useful clue in the game, so it gets its own beat.
 * The theory's cards slide in, each shakes its head, and a NOBODY stamp slams down over them.
 * Public only: the theory's cards are on the table for everyone already.
 */
export function NobodyMoment({ game, player, cards }: { game: PlayerView; player: PlayerId; cards: CardId[] }) {
  const s = NOBODY_MS / 1000;
  const [shift] = useState(boardShift);
  return (
    <div className="relative flex flex-col items-center gap-5" style={shift}>
      <div className="relative flex gap-2">
        {cards.map((id, i) => (
          <motion.div
            key={id}
            initial={{ opacity: 0, y: 40, rotate: (i - 1) * 8 }}
            animate={{ opacity: [0, 1, 1, 1, 1, 0], y: [40, 0, 0, 0, 0, 0], rotate: [(i - 1) * 8, (i - 1) * 3, -6, 6, 0, 0] }}
            transition={{ duration: s, times: [0, 0.14, 0.26, 0.32, 0.38, 1], delay: i * 0.05, ease: 'easeOut' }}
          >
            <MiniCard caseId={game.caseId} extras={game.extras} id={id} />
          </motion.div>
        ))}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            className="stamp -rotate-12 whitespace-nowrap border-accent text-accent-text"
            initial={{ opacity: 0, scale: 2.6 }}
            animate={{ opacity: [0, 0, 1, 1, 0], scale: [2.6, 2.6, 0.95, 1, 1] }}
            transition={{ duration: s, times: [0, NOBODY_STAMP_AT - 0.08, NOBODY_STAMP_AT, 0.9, 1], ease: 'easeIn' }}
          >
            NOBODY HAD ONE
          </motion.div>
        </div>
      </div>
      <motion.div className="w-72 text-center" animate={{ opacity: [0, 0, 1, 1, 0] }} transition={{ duration: s, times: [0, 0.4, 0.48, 0.92, 1] }}>
        <TextEffect as="p" per="word" preset="slide" delay={0.7} speedReveal={1.5} className="inline-block -rotate-1 bg-panel px-3 py-1 font-mono text-sm leading-snug text-ink shadow-[0_3px_8px_rgb(0_0_0/0.35)]">
          {nobodyLine(game, player)}
        </TextEffect>
      </motion.div>
    </div>
  );
}
