'use client';

import { motion } from 'motion/react';

export type Verdict = 'solved' | 'cold' | 'dropped';

const STAMPS: Record<Verdict, { text: string; className: string }> = {
  solved: { text: 'CASE CLOSED', className: 'border-ok text-ok' },
  cold: { text: 'COLD CASE', className: 'border-sky-300 text-sky-300' },
  dropped: { text: 'CASE DROPPED', className: 'border-muted text-muted' },
};

/**
 * The rubber stamp slammed across the answer cards once they're all out. Purely decorative.
 * Once the reveal settles it shrinks into a small badge just under the cards' bottom-right corner,
 * so it never stays over the answers people want to read.
 */
export function Stamp({
  verdict,
  show,
  settled = false,
  instant = false,
}: {
  verdict: Verdict;
  show: boolean;
  /** The reveal is over: tuck the stamp out of the way. */
  settled?: boolean;
  instant?: boolean;
}) {
  const stamp = STAMPS[verdict];
  if (!show) return null;
  if (settled) {
    return (
      <div aria-hidden className="pointer-events-none absolute top-full right-1 z-20 mt-1">
        <motion.span
          layoutId="reveal-stamp"
          className={`block rounded border-2 bg-bg px-1.5 py-px font-mono text-[10px] font-black tracking-[0.18em] whitespace-nowrap ${stamp.className}`}
          initial={false}
          animate={{ rotate: -6 }}
          transition={instant ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 30 }}
        >
          {stamp.text}
        </motion.span>
      </div>
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      <motion.span
        layoutId="reveal-stamp"
        className={`rounded-md border-4 bg-bg/70 px-4 py-1 font-mono text-2xl font-black tracking-[0.18em] whitespace-nowrap backdrop-blur-[1px] sm:text-3xl ${stamp.className}`}
        initial={instant ? false : { scale: 2.6, opacity: 0, rotate: -4 }}
        animate={{ scale: 1, opacity: 1, rotate: -12 }}
        transition={{ type: 'spring', stiffness: 700, damping: 24, mass: 0.8, opacity: { duration: 0.08 } }}
      >
        {stamp.text}
      </motion.span>
    </div>
  );
}
