'use client';

import type { CardId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { MiniCard } from './MiniCard';

export type Outcome = 'closed' | 'pip' | 'out';

const STAMP: Record<Outcome, { text: string; tone: string }> = {
  closed: { text: 'CASE CLOSED ✅', tone: 'border-ok text-ok' },
  pip: { text: 'PIP 📎', tone: 'border-bad text-bad' },
  out: { text: 'OUT 🔒', tone: 'border-bad text-bad' },
};

/** Beats of the accusation, in seconds. A shorter cut when the game has just ended, so the reveal isn't kept waiting. */
export function accusationBeats(quick: boolean, cards: number) {
  const roll = quick ? 0.15 : 0.45;
  const gap = quick ? 0.1 : 0.18;
  const stamp = roll + cards * gap + 0.1;
  const total = stamp + (quick ? 0.45 : 0.75);
  return { roll, gap, stamp, total };
}

/** An accusation: a drumroll, the accused cards slam down one by one, then the verdict stamp. */
export function AccusationMoment({ game, cards, outcome }: { game: PlayerView; cards: CardId[]; outcome: Outcome }) {
  const quick = game.phase === 'GAME_OVER';
  const { roll, gap, stamp } = accusationBeats(quick, cards.length);
  const verdict = STAMP[outcome];
  const wrong = outcome !== 'closed';
  return (
    // A wrong verdict rattles the table when the stamp lands. Only this overlay moves, never the page.
    <motion.div
      className="flex flex-col items-center gap-4"
      animate={wrong ? { x: [0, -14, 12, -9, 6, -3, 0], y: [0, 4, -3, 2, -1, 0, 0] } : undefined}
      transition={wrong ? { delay: stamp + 0.12, duration: 0.4, ease: 'easeOut' } : undefined}
    >
      {/* Drumroll: an empty table that trembles in anticipation. */}
      <motion.div
        className="font-mono text-xs font-black tracking-[0.3em] text-muted"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0], x: [0, -2, 2, -2, 2, 0] }}
        transition={{ duration: roll + 0.1, ease: 'linear' }}
      >
        🥁 ACCUSATION
      </motion.div>
      <div className="relative flex gap-2">
        {cards.map((id, i) => (
          <motion.div
            key={id}
            initial={{ opacity: 0, scale: 2.2, y: -40, rotate: i % 2 ? 10 : -10 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: (i - (cards.length - 1) / 2) * 2 }}
            transition={{ delay: roll + i * gap, duration: 0.16, ease: [0.5, 0, 0.75, 0] }}
          >
            <MiniCard caseId={game.caseId} id={id} />
          </motion.div>
        ))}
        {/* The verdict, stamped across the cards. */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            className={`stamp whitespace-nowrap ${verdict.tone}`}
            initial={{ opacity: 0, scale: 3, rotate: -4 }}
            animate={{ opacity: 1, scale: 1, rotate: -12 }}
            transition={{ delay: stamp, duration: 0.14, ease: [0.5, 0, 0.75, 0] }}
          >
            {verdict.text}
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
