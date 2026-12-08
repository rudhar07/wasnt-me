'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useState } from 'react';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const STEP_MS = 60;
/** Steps before each tile lands, so they settle left to right like a departures board. */
const settleAt = (i: number) => 5 + i * 3;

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
  useLayoutEffect(() => {
    if (reduce) return;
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
    <p className={`flex justify-center gap-2 ${className}`} {...rest}>
      {letters.map((ch, i) => {
        const flapping = step !== null && step < settleAt(i);
        const shown = flapping ? (scramble[i] ?? ch) : ch;
        return (
          <motion.span
            key={`${i}-${bump}`}
            initial={bump ? { y: 0 } : false}
            animate={bump ? { y: [0, -8, 0] } : { y: 0 }}
            transition={{ duration: 0.32, delay: i * 0.05, ease: 'easeOut' }}
            className="relative inline-flex w-[1.15em] justify-center overflow-hidden rounded-xl border border-line bg-panel-2 py-1 [perspective:400px]"
          >
            <motion.span
              key={flapping ? `${shown}-${step}` : 'landed'}
              data-flap={shown}
              initial={reduce || step === null ? false : { rotateX: -75, opacity: 0.6 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ duration: flapping ? 0.05 : 0.14, ease: 'easeOut' }}
              className={`relative inline-block origin-top ${
                flapping ? 'text-transparent before:absolute before:inset-0 before:text-center before:text-accent before:content-[attr(data-flap)]' : ''
              }`}
            >
              {ch}
            </motion.span>
            {/* The hinge across the middle of each tile. */}
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-bg/70" />
          </motion.span>
        );
      })}
    </p>
  );
}
