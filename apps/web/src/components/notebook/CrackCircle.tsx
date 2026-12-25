'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/** How long a row's "cracked" moment stays on the page before it lifts off (ms). */
export const CRACK_MS = 1900;

/** A loop drawn in one go by a hurried marker: it overshoots where it started. */
const LOOP = 'M 12 30 C 4 20, 18 6, 46 5 C 74 4, 97 10, 96 22 C 95 34, 70 38, 46 37 C 22 36, 3 31, 6 19 C 8 12, 18 8, 30 7';

const RED = 'var(--color-accent-text)';
/** Ink flicked off the marker as the loop closes: angle (deg) and reach (px). */
const FLECKS: [number, number][] = [
  [-150, 20],
  [-110, 15],
  [-60, 22],
  [-20, 14],
  [30, 19],
  [80, 13],
  [130, 18],
];

/**
 * The last card standing in a category gets circled in red marker: the loop draws itself round
 * the card's name and a few drops of ink fly off the pen. Sits over its (relative) cell, ignores
 * the pointer, hidden from screen readers (the "N left" pill already says it). With Fewer
 * animations the loop is just there, drawn, with no ink flying.
 */
export function CrackCircle() {
  const fewer = useFewerAnimations();
  return (
    <span aria-hidden className="pointer-events-none absolute -inset-x-0.5 inset-y-0 z-[2]">
      <motion.svg
        viewBox="0 0 100 42"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
        initial={{ opacity: 1 }}
        animate={{ opacity: [1, 1, 0] }}
        transition={{ duration: CRACK_MS / 1000, times: [0, 0.8, 1], ease: 'easeIn' }}
      >
        <motion.path
          d={LOOP}
          fill="none"
          stroke={RED}
          strokeWidth={3}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: fewer ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: fewer ? 0 : 0.45, ease: [0.4, 0, 0.3, 1], delay: 0.05 }}
        />
      </motion.svg>
      {!fewer && (
        // Spat from the loop's end, at the top left of the card name.
        <span className="absolute top-[18%] left-[28%]">
          {FLECKS.map(([deg, r], i) => {
            const a = (deg * Math.PI) / 180;
            return (
              <motion.span
                key={i}
                className="absolute size-1.5 rounded-full"
                style={{ background: RED }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.4, 0.5], opacity: [1, 1, 0] }}
                transition={{ duration: 0.45, ease: 'easeOut', delay: 0.42 + (i % 3) * 0.03 }}
              />
            );
          })}
        </span>
      )}
    </span>
  );
}

/**
 * A category's label as the row cracks: rubber-stamped down onto the page, big and crooked, then
 * flat. `on` keys a fresh stamp; with Fewer animations (or off) it just sits there.
 */
export function StampedLabel({ on, children }: { on: boolean; children: React.ReactNode }) {
  const fewer = useFewerAnimations();
  const stamp = on && !fewer;
  return (
    <motion.span
      // Remounts as the moment starts and ends, so each start stamps afresh and the end just rests.
      key={stamp ? 'stamp' : 'rest'}
      className="inline-block origin-left"
      initial={stamp ? { scale: 1.9, rotate: -10, opacity: 0 } : false}
      animate={stamp ? { scale: [1.9, 0.9, 1.06, 1], rotate: [-10, 1, -2, 0], opacity: [0, 1, 1, 1] } : { scale: 1, rotate: 0, opacity: 1 }}
      transition={{ duration: 0.4, times: [0, 0.45, 0.75, 1], ease: 'easeOut' }}
    >
      {children}
    </motion.span>
  );
}
