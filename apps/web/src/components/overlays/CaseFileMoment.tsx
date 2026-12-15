'use client';

import { findCard, gameCase, type CardId, type PlayerId, type PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useState } from 'react';
import { TextEffect } from '../fx/TextEffect';
import { boardStage, clampX, seatOffset } from './anchors';
import { MiniCard } from './MiniCard';

export const CASE_FILE_MS = 1500;

/** Manila card stock (the desk token, with a fallback), the front flap a shade lighter. */
const MANILA = 'var(--color-manila-dark-2, #4A3C29)';
const MANILA_FLAP = 'linear-gradient(180deg, color-mix(in srgb, var(--color-cream) 5%, transparent), transparent 40%), var(--color-manila-dark-2, #4A3C29)';

/** A theory: its cards are tossed into a case file, which shuts and is flung in a big arc to the next player. */
export function CaseFileMoment({ game, cards, next }: { game: PlayerView; cards: CardId[]; next: PlayerId | null }) {
  // Where it plays and where to send the folder are read once, when the theory lands. It opens
  // over the middle of the case board and is flung up towards the next player without leaving
  // the board's width, so it never lies over the notebook (or the hand) on a laptop.
  const [{ at, to, swing }] = useState(() => {
    const stage = boardStage();
    const seat = seatOffset(game, next);
    // At the top of its arc the folder is still at 70% (about 250px wide, tilted): keep it in.
    const to = { x: clampX(seat.x, stage, 60), y: seat.y };
    return { at: stage.centre, to, swing: clampX(stage.centre.x + (to.x - stage.centre.x) * 0.45, stage, 135) };
  });
  const total = CASE_FILE_MS / 1000;
  const side = to.x > at.x ? 1 : -1;
  const c = gameCase(game);
  const line = `${cards.map((id) => findCard(c, id)?.short ?? id).join(', ')}?`;
  return (
    <motion.div
      className="relative"
      initial={{ opacity: 0, scale: 0.5, x: at.x, y: at.y }}
      // Pops up big, holds while it fills, crouches, then is flung in a high arc over to the next player.
      animate={{
        opacity: [0, 1, 1, 1, 1, 1, 0],
        scale: [0.5, 1.08, 1, 1, 0.92, 0.7, 0.25],
        scaleY: [1, 1, 1, 1, 0.82, 1.1, 1],
        x: [at.x, at.x, at.x, at.x, at.x, swing, to.x],
        y: [at.y, at.y, at.y, at.y, at.y + 12, Math.min(to.y, at.y) - 160, to.y],
        rotate: [0, 0, 0, 0, 0, side * 22, side * 50],
      }}
      transition={{ duration: total, times: [0, 0.1, 0.16, 0.6, 0.68, 0.84, 1], ease: 'easeInOut' }}
    >
      {/* The theory itself, word by word, above the folder while the cards drop in. */}
      <TextEffect
        as="p"
        per="word"
        preset="slide"
        delay={0.15}
        speedReveal={0.6}
        className="font-hand absolute inset-x-0 -top-14 mx-auto w-fit max-w-full -rotate-1 bg-panel px-3 py-0.5 text-center text-xl leading-tight text-ink shadow-[0_3px_8px_rgb(0_0_0/0.35)] sm:text-2xl"
      >
        {line}
      </TextEffect>
      <div className="folder-tab absolute -top-4 left-4 h-5 w-24 rounded-t-md" style={{ background: MANILA }} />
      <div
        className="folder relative flex h-40 w-[19rem] items-end justify-center gap-2 rounded-md rounded-tl-none px-3 pb-4 shadow-[0_14px_30px_rgb(0_0_0/0.45)] sm:h-44 sm:w-[22rem]"
        style={{ background: MANILA }}
      >
        <span className="absolute top-2 left-4 -rotate-2 rounded-sm border-2 border-accent bg-panel px-1.5 font-mono text-[11px] font-black tracking-[0.2em] text-accent-text">CASE FILE</span>
        {cards.map((id, i) => (
          <motion.div
            key={id}
            // Each card is tossed up from below, spinning, and drops into the folder.
            initial={{ y: '70vh', x: (i - (cards.length - 1) / 2) * 60, rotate: i % 2 ? 200 : -200, scale: 1.4, opacity: 0 }}
            animate={{ y: 0, x: 0, rotate: (i - (cards.length - 1) / 2) * 3, scale: 1, opacity: 1 }}
            transition={{ delay: i * 0.08, type: 'spring', stiffness: 260, damping: 16, opacity: { duration: 0.1, delay: i * 0.08 } }}
          >
            <MiniCard caseId={game.caseId} extras={game.extras} id={id} />
          </motion.div>
        ))}
        {/* The front flap swings shut over the cards. */}
        <motion.div
          className="absolute inset-x-0 bottom-0 h-3/5 origin-bottom rounded-md shadow-[0_-2px_6px_rgb(0_0_0/0.25)]"
          style={{ transformPerspective: 700, background: MANILA_FLAP }}
          initial={{ rotateX: 92 }}
          animate={{ rotateX: 0 }}
          transition={{ delay: 0.55, duration: 0.25, ease: 'easeIn' }}
        />
      </div>
    </motion.div>
  );
}
