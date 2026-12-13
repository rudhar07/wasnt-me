'use client';

import type { CardId, PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { puffFrom } from '@/lib/confetti';
import { useFewerAnimations } from '@/lib/motionPref';
import { Burst, Sparkles } from '../moments/Burst';
import { MiniCard } from './MiniCard';
import { Ink } from '../icons/Ink';

export type Outcome = 'closed' | 'pip' | 'out';

export const STAMP: Record<Outcome, { text: string; tone: string; ink: string }> = {
  closed: { text: 'CASE CLOSED', tone: 'border-ok text-ok', ink: 'var(--color-ok)' },
  pip: { text: 'ON A PIP', tone: 'border-accent text-accent-text', ink: 'var(--color-bad)' },
  out: { text: 'OUT', tone: 'border-accent text-accent-text', ink: 'var(--color-bad)' },
};

/** Beats of the accusation, in seconds. A shorter cut when the game has just ended, so the reveal isn't kept waiting. */
export function accusationBeats(quick: boolean, cards: number) {
  const roll = quick ? 0.15 : 0.35;
  const gap = quick ? 0.1 : 0.15;
  const stamp = roll + cards * gap + 0.1;
  // Long enough after the stamp for the verdict to read and a wrong one's head-shake to finish.
  const total = stamp + (quick ? 0.45 : 0.7);
  return { roll, gap, stamp, total };
}

/** How long a card takes to come down, and the stamp. */
export const CARD_FALL = 0.16;
export const STAMP_FALL = 0.16;

/**
 * The table's shake for the whole moment, as keyframes: a small thump as each card lands, then a
 * big quake when the stamp comes down (a rattle for a wrong verdict, a heavy drop for a right one).
 */
function quake(b: ReturnType<typeof accusationBeats>, cards: number, wrong: boolean) {
  const at: number[] = [0];
  const x: number[] = [0];
  const y: number[] = [0];
  const add = (t: number, dx: number, dy: number) => {
    at.push(Math.min(t / b.total, 1));
    x.push(dx);
    y.push(dy);
  };
  for (let i = 0; i < cards; i++) {
    const hit = b.roll + i * b.gap + CARD_FALL;
    add(hit, 0, 0);
    add(hit + 0.03, i % 2 ? 3 : -3, 6);
    add(hit + 0.08, 0, 0);
  }
  const hit = b.stamp + STAMP_FALL;
  const big = wrong ? [[-22, 10], [18, -6], [-14, 6], [10, -3], [-5, 2]] : [[0, 18], [0, -6], [0, 4], [0, -2], [0, 1]];
  add(hit, 0, 0);
  big.forEach(([dx, dy], k) => add(hit + 0.04 + k * 0.06, dx!, dy!));
  add(Math.min(hit + 0.4, b.total), 0, 0);
  if (at[at.length - 1]! < 1) add(b.total, 0, 0);
  return { x, y, times: at };
}

/**
 * Animate.css's headShake, as motion keyframes: a "no no" wag with a little turn, all done in the
 * first half of the run and then still.
 */
const HEAD_SHAKE = {
  x: [0, -6, 5, -3, 2, 0, 0],
  rotateY: [0, -9, 7, -5, 3, 0, 0],
  times: [0, 0.065, 0.185, 0.315, 0.435, 0.5, 1],
};

/** An accusation: a drumroll, the accused cards slam down one by one, then the verdict stamp SLAMS. */
export function AccusationMoment({ game, cards, outcome, quick }: { game: PlayerView; cards: CardId[]; outcome: Outcome; quick: boolean }) {
  const beats = accusationBeats(quick, cards.length);
  const { roll, gap, stamp } = beats;
  const verdict = STAMP[outcome];
  const wrong = outcome !== 'closed';
  const shake = quake(beats, cards.length, wrong);
  // The moment the stamp hits the table.
  const hit = stamp + STAMP_FALL;
  const stampRef = useRef<HTMLDivElement>(null);
  const fewer = useFewerAnimations();
  // A wrong one: the accused cards shake their heads once the stamp lands, done before the moment ends.
  const shakeHead = wrong && !fewer;
  const headShake = quick ? 0.55 : 1;
  // A right accusation: a puff of confetti flies off the stamp as it lands.
  useEffect(() => {
    if (wrong) return;
    const id = window.setTimeout(() => puffFrom(stampRef.current, { count: 20, velocity: 24 }), hit * 1000);
    return () => window.clearTimeout(id);
  }, [wrong, hit]);
  return (
    // The whole overlay quakes with each hit. Only this overlay moves, never the page.
    <motion.div
      className="flex flex-col items-center gap-4"
      animate={{ x: shake.x, y: shake.y }}
      transition={{ duration: beats.total, times: shake.times, ease: 'easeOut' }}
    >
      {/* Drumroll: an empty table that trembles in anticipation. */}
      <motion.div
        className="bg-manila px-4 py-1 font-display text-2xl tracking-[0.2em] text-ink uppercase shadow-[0_6px_16px_rgb(0_0_0/0.4)]"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1.1, 1], x: [0, -4, 4, -4, 4, 0] }}
        transition={{ duration: roll + 0.15, ease: 'linear' }}
      >
        <Ink name="gavel" size={22} weight="bold" className="mr-2" />
        ACCUSATION
      </motion.div>
      <div className="relative flex gap-2">
        {cards.map((id, i) => (
          <motion.div
            key={id}
            initial={{ opacity: 0, scale: 3, y: -160, rotate: i % 2 ? 24 : -24 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: (i - (cards.length - 1) / 2) * 2 }}
            transition={{ delay: roll + i * gap, duration: CARD_FALL, ease: [0.5, 0, 0.75, 0] }}
          >
            <motion.div
              style={{ transformPerspective: 600 }}
              animate={shakeHead ? { x: HEAD_SHAKE.x, rotateY: HEAD_SHAKE.rotateY } : undefined}
              transition={{ delay: hit, duration: headShake, times: HEAD_SHAKE.times, ease: 'easeInOut' }}
            >
              <MiniCard caseId={game.caseId} id={id} />
            </motion.div>
          </motion.div>
        ))}
        {/* The verdict, stamped across the cards: a shockwave and a spray of ink as it hits. */}
        <div className="absolute inset-0 flex items-center justify-center">
          <Burst delay={stamp + STAMP_FALL - 0.02} color={verdict.ink} reach={3.4} />
          <Sparkles delay={stamp + STAMP_FALL - 0.02} color={verdict.ink} reach={180} />
          <motion.div
            ref={stampRef}
            className={`stamp whitespace-nowrap ${verdict.tone}`}
            initial={{ opacity: 0, scale: 4, rotate: 8 }}
            // Down hard, squashes flat on the table, then a little rebound.
            animate={{ opacity: 1, scale: [4, 1, 1.15, 0.96, 1], rotate: -12 }}
            transition={{
              delay: stamp,
              scale: { delay: stamp, duration: STAMP_FALL + 0.24, times: [0, 0.4, 0.6, 0.8, 1], ease: ['easeIn', 'easeOut', 'easeInOut', 'easeOut'] },
              rotate: { delay: stamp, duration: STAMP_FALL, ease: 'easeIn' },
              opacity: { delay: stamp, duration: 0.05 },
            }}
          >
            {verdict.text}
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
