'use client';

import type { PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { playIfOn } from '@/lib/sound';
import { CountUp } from '../score/CountUp';
import { myGame, ratingOf, ratingReason, statsOf, type Rating } from './stats';

/** Seconds before the first card lands, and between one card and the next. */
const FIRST = 0.25;
const GAP = 0.22;

/** Each rating's ink: the top one in evidence red, the others quieter. */
const RATING_INK: Record<Rating, string> = {
  Sherlock: 'border-accent text-accent-text',
  Sharp: 'border-pen text-pen',
  Rookie: 'border-muted text-muted',
};

/**
 * Your game in numbers: small index cards dealt onto the desk one after another, each number
 * ticking up as it lands, then a rubber stamp rating the game (Rookie, Sharp or Sherlock).
 * Spectators get the table's numbers and no stamp. One compact row, so it never pushes Rematch
 * far down a phone. Seen before (or with fewer animations) it shows the final numbers at once.
 */
export function StatCards({ game, replay, soundOn }: { game: PlayerView; replay: boolean; soundOn: boolean }) {
  const stats = useMemo(() => statsOf(game), [game]);
  const mine = useMemo(() => myGame(game), [game]);
  const rating = mine ? ratingOf(mine) : null;
  const fewer = useFewerAnimations();
  // Decided once, as it mounts: motion's `initial` must not change afterwards.
  const [still] = useState(() => replay || fewer);
  const stampAt = FIRST + stats.length * GAP + 0.35;
  useEffect(() => {
    if (still || !soundOn) return;
    const timers = stats.map((_, i) => window.setTimeout(() => playIfOn('shown'), (FIRST + i * GAP + 0.12) * 1000));
    if (rating) timers.push(window.setTimeout(() => playIfOn('stamp'), (stampAt + 0.1) * 1000));
    return () => timers.forEach((t) => window.clearTimeout(t));
    // Once, as the cards come in.
  }, []);
  return (
    <section className="mt-4" aria-label={mine ? 'Your game in numbers' : 'The game in numbers'} data-testid="reveal-stats">
      <ul className="grid grid-cols-5 gap-1.5 sm:gap-3">
        {stats.map((s, i) => (
          <motion.li
            key={s.key}
            className="paper-slip min-w-0 border-t-[3px] border-accent px-0.5 pt-1 pb-1.5 text-center odd:-rotate-2 even:rotate-1"
            title={s.long}
            // Dealt in from below, spinning a little, and landing with a bounce.
            initial={still ? false : { opacity: 0, y: 36, scale: 0.6, rotate: i % 2 ? 14 : -14 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 14, delay: FIRST + i * GAP, opacity: { duration: 0.12, delay: FIRST + i * GAP } }}
          >
            {/* The rolling digits read out one by one ("2 4"): say the stat once, as words. */}
            <span className="sr-only">
              {s.long}: {s.value}
            </span>
            <p aria-hidden className="truncate font-mono text-[9px] tracking-[0.08em] text-muted uppercase sm:text-[11px]">
              {s.label}
            </p>
            <p aria-hidden className="font-display text-2xl leading-tight text-ink sm:text-3xl">
              <CountUp value={s.value} from={still ? s.value : 0} delay={FIRST + i * GAP + 0.1} duration={0.6} />
            </p>
          </motion.li>
        ))}
      </ul>
      {mine && rating && (
        <div className="mt-2 flex items-center justify-end gap-3 pr-1" data-testid="reveal-rating">
          <motion.p
            className="min-w-0 font-mono text-[11px] text-muted"
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, delay: still ? 0 : stampAt + 0.25 }}
          >
            {ratingReason(mine, rating)}
          </motion.p>
          {/* The verdict on your game, thumped down once the last card is in. */}
          <motion.span
            className={`shrink-0 rounded-sm border-[3px] bg-panel px-2 py-0.5 font-mono text-base font-black tracking-[0.18em] uppercase ${RATING_INK[rating]}`}
            initial={still ? false : { scale: 2.8, opacity: 0, rotate: 12 }}
            animate={{ scale: still ? 1 : [2.8, 0.88, 1.08, 1], opacity: 1, rotate: -6 }}
            transition={
              still
                ? { duration: 0 }
                : {
                    scale: { delay: stampAt, duration: 0.36, times: [0, 0.4, 0.7, 1], ease: 'easeOut' },
                    rotate: { delay: stampAt, duration: 0.16, ease: 'easeIn' },
                    opacity: { delay: stampAt, duration: 0.06 },
                  }
            }
          >
            <span className="sr-only">Rating: </span>
            {rating}
          </motion.span>
        </div>
      )}
    </section>
  );
}
