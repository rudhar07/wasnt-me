'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi, type AlibiMood } from '../Mascot';
import { Sunburst } from './Sunburst';
import { Ink } from '../icons/Ink';

/** How the game went for this player: won it, someone else did, or nobody did. */
export type HeroOutcome = 'win' | 'lose' | 'shrug';

type Keys = { y: number[]; scaleX: number[]; scaleY: number[]; rotate: number[] };

const ACTS: Record<HeroOutcome, { mood: AlibiMood; enter: Keys; times: number[]; duration: number; idle: Keys; idleFor: number }> = {
  // Three hops for joy, each a crouch, a stretched leap and a squashed landing, smaller each time.
  win: {
    mood: 'triumph',
    times: [0, 0.08, 0.25, 0.38, 0.45, 0.6, 0.72, 0.78, 0.9, 1],
    enter: {
      y: [0, 0, -56, 0, 0, -44, 0, 0, -32, 0],
      scaleY: [1, 0.76, 1.18, 0.8, 0.8, 1.14, 0.84, 0.84, 1.1, 1],
      scaleX: [1, 1.22, 0.88, 1.18, 1.18, 0.9, 1.14, 1.14, 0.94, 1],
      rotate: [0, 0, -10, 0, 0, 10, 0, 0, -6, 0],
    },
    duration: 1.5,
    // …then a happy bounce that keeps going.
    idle: { y: [0, -10, 0], scaleY: [1, 1.05, 1], scaleX: [1, 0.97, 1], rotate: [0, 0, 0] },
    idleFor: 0.9,
  },
  // A start of shock, then a long, dramatic slump.
  lose: {
    mood: 'caught',
    times: [0, 0.12, 0.3, 0.55, 0.8, 1],
    enter: {
      y: [0, -18, 0, 4, 12, 12],
      scaleY: [1, 1.12, 0.9, 1, 0.86, 0.86],
      scaleX: [1, 0.94, 1.1, 1, 1.08, 1.08],
      rotate: [0, 4, -2, 0, -8, -8],
    },
    duration: 1.6,
    // …and a slow, heavy sigh.
    idle: { y: [12, 8, 12], scaleY: [0.86, 0.91, 0.86], scaleX: [1.08, 1.04, 1.08], rotate: [-8, -5, -8] },
    idleFor: 2.6,
  },
  // A big "who knows?" shrug from side to side.
  shrug: {
    mood: 'shrug',
    times: [0, 0.2, 0.4, 0.6, 0.8, 1],
    enter: {
      y: [0, -10, 0, -8, 0, 0],
      scaleY: [1, 1.06, 0.94, 1.05, 0.96, 1],
      scaleX: [1, 0.96, 1.05, 0.96, 1.03, 1],
      rotate: [0, -12, 12, -8, 6, 0],
    },
    duration: 1.2,
    idle: { y: [0, -3, 0], scaleY: [1, 1, 1], scaleX: [1, 1, 1], rotate: [-3, 3, -3] },
    idleFor: 2.4,
  },
};

/** The rain cloud pops in once Alibi has slumped, then bobs gently on the spot. */
const cloudDrift = (delay: number) => ({
  opacity: { delay, duration: 0.3 },
  scale: { delay, type: 'spring' as const, stiffness: 300, damping: 14 },
  y: { delay, duration: 3, repeat: Infinity, ease: 'easeInOut' as const },
  x: { delay, duration: 3, repeat: Infinity, ease: 'easeInOut' as const },
});

/**
 * Alibi, big and centred at the top of the report: sweating while the file opens, then acting out
 * the verdict: jumping for joy when you won, slumping when someone else did, shrugging when nobody
 * did. Purely decorative. Skipped, it goes straight to the loop; with fewer animations it holds still.
 */
export function Hero({ outcome, landed, instant }: { outcome: HeroOutcome; landed: boolean; instant: boolean }) {
  const still = useFewerAnimations();
  const act = ACTS[outcome];
  const [entered, setEntered] = useState(false);
  const looping = entered || instant;
  return (
    <div aria-hidden className="relative flex size-32 items-center justify-center sm:size-36">
      {/* You won: rays of glory turn slowly behind Alibi. */}
      {landed && outcome === 'win' && <Sunburst instant={instant} />}
      <motion.div
        className="relative origin-bottom"
        animate={!landed || still ? undefined : looping ? act.idle : act.enter}
        transition={
          looping
            ? { duration: act.idleFor, repeat: Infinity, ease: 'easeInOut' }
            : { delay: 0.1, duration: act.duration, times: act.times, ease: 'easeInOut' }
        }
        onAnimationComplete={() => landed && setEntered(true)}
      >
        <Alibi size={112} mood={landed ? act.mood : 'panic'} animated title={null} />
      </motion.div>
      {/* Lost it: a little rain cloud drifts over Alibi. Sympathetic, not mocking. */}
      <AnimatePresence>
        {landed && outcome === 'lose' && (
          <motion.span
            className="pointer-events-none absolute -top-1 right-0 text-muted select-none"
            initial={instant ? false : { opacity: 0, y: -16, scale: 0.4 }}
            animate={still ? { opacity: 0.9 } : { opacity: 0.9, y: [0, -4, 0], x: [-3, 3, -3], scale: 1 }}
            transition={still ? { duration: 0 } : cloudDrift(instant ? 0 : 1.2)}
          >
            <Ink name="rain" size={30} weight="bold" />
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
