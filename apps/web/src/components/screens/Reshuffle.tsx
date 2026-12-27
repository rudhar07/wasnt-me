'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { RESHUFFLE_CARDS, RESHUFFLE_MS, reshuffleLayout } from '@/lib/reshuffle';

const TOTAL = RESHUFFLE_MS / 1000;
/** Moments in the shuffle, as fractions of the whole. */
const SHOWN = 0.07;
const PILED = 0.3;
const CUT = 0.4;
const RIFFLE_FROM = 0.46;
const RIFFLE_STEP = 0.016;
const FANNED = 0.8;

/**
 * Back to the lobby for a rematch: the old cards (backs only) sweep in off the table into one
 * pile, are cut and riffled back together, and fan out for a beat before the lobby. Over the
 * lobby as it fades in, never taking a tap, and gone in about a second.
 */
export function Reshuffle({ onDone }: { onDone: () => void }) {
  const fewer = useFewerAnimations();
  const [cards] = useState(() =>
    reshuffleLayout(RESHUFFLE_CARDS, window.innerWidth, window.innerHeight, Math.floor(Math.random() * 1e9)),
  );
  // Done when the last card has faded, or a beat later if the animation never reports back.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), RESHUFFLE_MS + 300);
    return () => window.clearTimeout(t);
  }, []);
  if (fewer) return null;
  const last = cards.length - 1;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center" data-testid="reshuffle">
      {cards.map((c, i) => {
        // Each card drops back onto the pile in turn: left, right, left… the riffle.
        const drop = RIFFLE_FROM + c.order * RIFFLE_STEP;
        const settle = drop + 0.06;
        const stack = -c.order * 1.2;
        return (
          <motion.span
            key={i}
            className="card-back absolute h-20 w-14 sm:h-24 sm:w-16"
            style={{ transformOrigin: '50% 140%', zIndex: c.order }}
            initial={{ x: c.from.x, y: c.from.y, rotate: c.from.rotate, opacity: 0 }}
            animate={{
              x: [c.from.x, c.from.x, 0, c.side * 44, c.side * 44, 0, 0, 0, 0],
              y: [c.from.y, c.from.y, stack, stack - 6, stack - 6, stack, stack, -10, -10],
              rotate: [c.from.rotate, c.from.rotate, (i % 3) - 1, c.side * 9, c.side * 9, 0, 0, c.fan, c.fan],
              opacity: [0, 1, 1, 1, 1, 1, 1, 1, 0],
              scale: [1, 1, 1, 1, 1, 1, 1, 1.04, 0.92],
            }}
            transition={{
              duration: TOTAL,
              times: [0, SHOWN, PILED, CUT, drop, settle, Math.max(settle, RIFFLE_FROM + last * RIFFLE_STEP + 0.06), FANNED, 1],
              ease: 'easeInOut',
            }}
            onAnimationComplete={i === last ? onDone : undefined}
          />
        );
      })}
    </div>
  );
}
