'use client';

import { motion, type TargetAndTransition, type Transition } from 'motion/react';
import { useState } from 'react';
import type { Mark } from '@/lib/notebook';
import { useFewerAnimations } from '@/lib/motionPref';

interface Feel {
  from: TargetAndTransition;
  to: TargetAndTransition;
  transition: Transition;
}

/** How each mark lands: every one has its own hand-feel, big enough to see from arm's length. */
const FEEL: Record<Mark, Feel> = {
  // A rubber stamp: slams down huge and crooked, squashes flat, rebounds, rests at a tilt.
  x: {
    from: { scale: 2.2, rotate: -30, opacity: 0 },
    to: { scale: [2.2, 0.82, 1.12, 1], rotate: [-30, 2, -9, -6], opacity: [0, 1, 1, 1] },
    transition: { duration: 0.38, times: [0, 0.4, 0.7, 1], ease: 'easeOut' },
  },
  // A confident tick that springs up way past full size and wobbles to rest.
  check: {
    from: { scale: 0.2, rotate: -25, opacity: 0 },
    to: { scale: [0.2, 1.6, 0.86, 1.1, 1], rotate: [-25, 10, -5, 2, 0], opacity: [0, 1, 1, 1, 1] },
    transition: { duration: 0.5, times: [0, 0.35, 0.6, 0.8, 1], ease: 'easeOut' },
  },
  // Unsure: pops up and shakes its head hard.
  maybe: {
    from: { scale: 0.4, rotate: 0, opacity: 0 },
    to: { scale: [0.4, 1.5, 1], rotate: [0, -28, 22, -14, 7, 0], opacity: 1 },
    transition: { duration: 0.5, ease: 'easeOut' },
  },
  // Clearing back to blank: the dot pops back in.
  '': {
    from: { scale: 0.3, opacity: 0 },
    to: { scale: [0.3, 1.4, 1], opacity: 1 },
    transition: { duration: 0.25, ease: 'easeOut' },
  },
};

/** The colour of the ink each mark splashes. */
const INK: Partial<Record<Mark, string>> = {
  x: 'var(--color-accent-text)',
  check: 'var(--color-ok)',
  maybe: 'var(--color-warn)',
};

const DROPS = 6;
/** How far the ink drops fly (px): short enough to stay inside a 44px cell. */
const SPLASH = 17;

/**
 * The symbol inside a notebook cell. Key it by the mark so a new mark lands fresh; with
 * `stamp` off (first paint of the notebook) it simply appears in its resting pose.
 */
export function MarkStamp({ mark, stamp, children }: { mark: Mark; stamp: boolean; children: React.ReactNode }) {
  const fewer = useFewerAnimations();
  const feel = FEEL[mark];
  const ink = INK[mark];
  // Decided once, at mount: a mark already there when the notebook opened keeps still even after
  // `stamp` turns on, so flipping it never replays every cell. New marks remount (keyed by mark).
  const [stampIn] = useState(stamp);
  // Resting pose of the stamp (keeps a ✗ tilted even when it didn't animate in).
  const rest = mark === 'x' ? { rotate: -6 } : {};
  return (
    <>
      <motion.span
        className="relative z-[1] inline-block"
        initial={stampIn ? feel.from : false}
        animate={stampIn ? feel.to : { ...rest, opacity: 1 }}
        transition={feel.transition}
      >
        {children}
      </motion.span>
      {/* Every mark thumps down hard enough to splash a ring of ink (centred on the cell). */}
      {stampIn && ink && !fewer && <InkSplat color={ink} />}
    </>
  );
}

function InkSplat({ color }: { color: string }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <motion.span
        className="absolute size-8 rounded-full border-[3px]"
        style={{ borderColor: color }}
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.25], opacity: [0.9, 0] }}
        transition={{ duration: 0.4, ease: 'easeOut', delay: 0.08 }}
      />
      {Array.from({ length: DROPS }, (_, i) => {
        const a = (i / DROPS) * Math.PI * 2 + 0.4;
        const r = SPLASH * (i % 2 ? 0.7 : 1);
        return (
          <motion.span
            key={i}
            className="absolute size-1.5 rounded-full"
            style={{ background: color }}
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.3, 0.4], opacity: [1, 1, 0] }}
            transition={{ duration: 0.42, ease: 'easeOut', delay: 0.1 }}
          />
        );
      })}
    </span>
  );
}
