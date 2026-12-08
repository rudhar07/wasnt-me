'use client';

import type { CardId, PlayerId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useState } from 'react';
import { seatOffset } from './anchors';
import { MiniCard } from './MiniCard';

export const CASE_FILE_MS = 1200;

/** A theory: its cards fly up into a case file, which shuts and slides off to the next player. */
export function CaseFileMoment({ game, cards, next }: { game: PlayerView; cards: CardId[]; next: PlayerId | null }) {
  // Where to send the folder is read once, when the theory lands.
  const [to] = useState(() => seatOffset(game, next));
  const total = CASE_FILE_MS / 1000;
  return (
    <motion.div
      className="relative"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{
        opacity: [0, 1, 1, 0],
        scale: [0.9, 1, 1, 0.3],
        x: [0, 0, 0, to.x],
        y: [0, 0, 0, to.y],
        rotate: [0, 0, 0, to.x > 0 ? 8 : -8],
      }}
      transition={{ duration: total, times: [0, 0.1, 0.7, 1], ease: 'easeIn' }}
    >
      <div className="case-folder-tab absolute -top-4 left-4 h-5 w-24" />
      <div className="case-folder relative flex h-40 w-[19rem] items-end justify-center gap-2 px-3 pb-4 sm:h-44 sm:w-[22rem]">
        <span className="absolute top-2 left-4 font-mono text-[11px] font-black tracking-[0.2em] text-[#5a3d10]">CASE FILE</span>
        {cards.map((id, i) => (
          <motion.div
            key={id}
            initial={{ y: '70vh', rotate: i % 2 ? 12 : -12, opacity: 0 }}
            animate={{ y: 0, rotate: (i - (cards.length - 1) / 2) * 3, opacity: 1 }}
            transition={{ delay: i * 0.08, duration: 0.35, ease: [0.2, 0.8, 0.3, 1] }}
          >
            <MiniCard caseId={game.caseId} id={id} />
          </motion.div>
        ))}
        {/* The front flap swings shut over the cards. */}
        <motion.div
          className="case-folder absolute inset-x-0 bottom-0 h-3/5 origin-bottom"
          style={{ transformPerspective: 700 }}
          initial={{ rotateX: 92 }}
          animate={{ rotateX: 0 }}
          transition={{ delay: 0.55, duration: 0.25, ease: 'easeIn' }}
        />
      </div>
    </motion.div>
  );
}
