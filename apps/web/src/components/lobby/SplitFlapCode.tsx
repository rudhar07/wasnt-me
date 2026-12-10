'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useState } from 'react';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const STEP_MS = 70;
/** Steps before each tile lands, so they settle left to right like a departures board. */
const settleAt = (i: number) => 5 + i * 3;

const flapped = new Set<string>();

const randomLetter = () => ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));

/**
 * The room code as a row of split-flap tiles that clatter through a few letters and land.
 * The real letters are always the DOM text (copyable, readable by tests and screen readers);
 * the scrambled letters are drawn by a ::before so they never leak into the text content.
 */
export function SplitFlapCode({
  code,
  bump = 0,
  className = '',
  ...rest
}: {
  code: string;
  /** Bump this (e.g. on copy) to make the tiles do a quick hop, left to right. */
  bump?: number;
  className?: string;
  'data-testid'?: string;
}) {
  const reduce = useReducedMotion();
  const letters = code.split('');
  const [step, setStep] = useState<number | null>(null);
  const [scramble, setScramble] = useState<string[]>([]);

  // Before the first paint, so the real code doesn't flash up and then start flipping.
  // Once per code: the invite panel remounts when it moves around the lobby, and the
  // departures-board clatter shouldn't replay every time.
  useLayoutEffect(() => {
    if (reduce || flapped.has(code)) return;
    flapped.add(code);
    setScramble(code.split('').map(randomLetter));
    setStep(0);
  }, [code, reduce]);

  useEffect(() => {
    if (step === null) return;
    if (step > settleAt(letters.length - 1)) {
      setStep(null);
      return;
    }
    const t = window.setTimeout(() => {
      setScramble((s) => s.map((ch, i) => (step + 1 < settleAt(i) ? randomLetter() : ch)));
      setStep(step + 1);
    }, STEP_MS);
    return () => window.clearTimeout(t);
  }, [step, letters.length]);

  return (
    // Inline-block tiles, not flex items, and the hinge as an ::after rather than a span: flex
    // items and positioned elements each count as their own line, so selecting or copying the
    // code would come out one letter per line.
    <p className={`text-center ${className}`} {...rest}>
      {letters.map((ch, i) => {
        const flapping = step !== null && step < settleAt(i);
        const shown = flapping ? (scramble[i] ?? ch) : ch;
        return (
          <motion.span
            key={`${i}-${bump}`}
            // First time: each tile drops onto the board from above, tilted, and bounces into place.
            // On copy: a big hop left to right, each with a little squash.
            initial={bump ? { y: 0 } : reduce ? false : { y: -70, rotate: i % 2 ? 14 : -14, opacity: 0 }}
            animate={bump ? { y: [0, -18, 0, -4, 0], scale: [1, 1.18, 0.92, 1.04, 1] } : { y: 0, rotate: 0, opacity: 1 }}
            transition={
              bump
                ? { duration: 0.5, delay: i * 0.06, times: [0, 0.35, 0.6, 0.8, 1], ease: 'easeOut' }
                : { type: 'spring', stiffness: 420, damping: 11, delay: i * 0.07, opacity: { duration: 0.12, delay: i * 0.07 } }
            }
            // The ::after is the hinge across the middle of each tile.
            className="relative mx-1 inline-block w-[1.15em] overflow-hidden rounded-xl border border-line bg-panel-2 py-1 text-center align-middle [perspective:400px] after:pointer-events-none after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-bg/70"
          >
            <motion.span
              key={flapping ? `${shown}-${step}` : 'landed'}
              data-flap={shown}
              // Each flap swings right over; the final letter lands with a fat springy pop.
              initial={reduce || step === null ? false : flapping ? { rotateX: -110, opacity: 0.5 } : { rotateX: -110, scale: 1.5, opacity: 0.6 }}
              animate={{ rotateX: 0, scale: 1, opacity: 1 }}
              transition={flapping ? { duration: 0.06, ease: 'easeOut' } : { type: 'spring', stiffness: 520, damping: 12 }}
              className={`relative inline-block origin-top ${
                flapping ? 'text-transparent before:absolute before:inset-0 before:text-center before:text-accent before:content-[attr(data-flap)]' : ''
              }`}
            >
              {ch}
            </motion.span>
          </motion.span>
        );
      })}
    </p>
  );
}
