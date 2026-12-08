'use client';

import { motion, type TargetAndTransition, type Transition } from 'motion/react';
import type { Mark } from '@/lib/notebook';

interface Feel {
  from: TargetAndTransition;
  to: TargetAndTransition;
  transition: Transition;
}

/** How each mark lands: every one has its own hand-feel, all well under 400ms. */
const FEEL: Record<Mark, Feel> = {
  // A rubber stamp: comes down big and crooked, thumps flat, rests at a slight tilt.
  x: {
    from: { scale: 1.8, rotate: -24, opacity: 0 },
    to: { scale: 1, rotate: -6, opacity: 1 },
    transition: { type: 'spring', stiffness: 700, damping: 26, mass: 0.6 },
  },
  // A confident tick that pops up past full size and settles.
  check: {
    from: { scale: 0.2, opacity: 0 },
    to: { scale: 1, opacity: 1 },
    transition: { type: 'spring', stiffness: 600, damping: 14, mass: 0.6 },
  },
  // Unsure: a little head-shake wobble.
  maybe: {
    from: { scale: 0.6, rotate: 0, opacity: 0 },
    to: { scale: 1, rotate: [0, -18, 14, -7, 0], opacity: 1 },
    transition: { duration: 0.36, ease: 'easeOut' },
  },
  // Clearing back to blank just fades the dot in.
  '': {
    from: { opacity: 0 },
    to: { opacity: 1 },
    transition: { duration: 0.15 },
  },
};

/**
 * The symbol inside a notebook cell. Key it by the mark so a new mark lands fresh; with
 * `stamp` off (first paint of the notebook) it simply appears in its resting pose.
 */
export function MarkStamp({ mark, stamp, children }: { mark: Mark; stamp: boolean; children: React.ReactNode }) {
  const feel = FEEL[mark];
  // Resting pose of the stamp (keeps a ✗ tilted even when it didn't animate in).
  const rest = mark === 'x' ? { rotate: -6 } : {};
  return (
    <>
      <motion.span
        className="inline-block"
        initial={stamp ? feel.from : false}
        animate={stamp ? feel.to : { ...rest, opacity: 1 }}
        transition={feel.transition}
      >
        {children}
      </motion.span>
      {/* A ✗ thumps down hard enough to leave a faint ink ring (centred on the cell). */}
      {stamp && mark === 'x' && (
        <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <motion.span
            className="size-7 rounded-full border-2 border-muted"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.5, 1.15], opacity: [0.5, 0] }}
            transition={{ duration: 0.32, ease: 'easeOut', delay: 0.05 }}
          />
        </span>
      )}
    </>
  );
}
