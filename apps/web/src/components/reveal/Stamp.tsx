'use client';

import { motion } from 'motion/react';
import { Burst, Sparkles } from '../moments/Burst';

export type Verdict = 'solved' | 'cold' | 'dropped';

const STAMPS: Record<Verdict, { text: string; className: string; ink: string }> = {
  solved: { text: 'CASE CLOSED', className: 'border-accent text-accent-text', ink: 'var(--color-accent)' },
  cold: { text: 'COLD CASE', className: 'border-pen text-pen', ink: 'var(--color-pen)' },
  dropped: { text: 'CASE DROPPED', className: 'border-muted text-muted', ink: 'var(--color-muted)' },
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
          className={`block -rotate-3 rounded-sm border-2 bg-panel px-1.5 py-px font-mono text-[10px] font-black tracking-[0.18em] whitespace-nowrap ${stamp.className}`}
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
      {/* The shockwave as it hits the paper, then a spray of ink. */}
      {!instant && <Burst delay={0.1} color={stamp.ink} reach={4.2} />}
      {!instant && <Sparkles delay={0.1} color={stamp.ink} reach={240} />}
      <motion.span
        layoutId="reveal-stamp"
        className={`rounded-sm border-[5px] bg-panel/60 px-4 py-1.5 font-mono text-3xl font-black tracking-[0.18em] whitespace-nowrap mix-blend-multiply sm:border-[6px] sm:px-6 sm:py-2 sm:text-5xl ${stamp.className}`}
        // Comes down from way above the table and SLAMS: a squash on impact, then a jolt back.
        initial={instant ? false : { scale: 4.5, opacity: 0, rotate: 10 }}
        animate={{ scale: [4.5, 1, 1.12, 0.97, 1], opacity: 1, rotate: -12 }}
        transition={
          instant
            ? { duration: 0 }
            : { scale: { duration: 0.42, times: [0, 0.28, 0.5, 0.75, 1], ease: ['easeIn', 'easeOut', 'easeInOut', 'easeOut'] }, rotate: { duration: 0.14, ease: 'easeIn' }, opacity: { duration: 0.06 } }
        }
      >
        {stamp.text}
      </motion.span>
    </div>
  );
}
