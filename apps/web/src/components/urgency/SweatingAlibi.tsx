'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi, type AlibiMood } from '../Mascot';

/** Where each bead of sweat starts (across the face) and when it drips. */
const DROPS = [
  { left: '8%', delay: 0 },
  { left: '82%', delay: 0.35 },
  { left: '45%', delay: 0.7 },
];

/**
 * The little Alibi in the top bar. In the last few seconds of your clock it shakes like a leaf
 * and pours sweat; otherwise it just sits there with its mood. With Fewer animations it keeps
 * its panicked face but stays still.
 */
export function SweatingAlibi({ size, mood, sweating }: { size: number; mood: AlibiMood; sweating: boolean }) {
  const fewer = useFewerAnimations();
  const shaking = sweating && !fewer;
  return (
    <span className="relative inline-flex" aria-hidden>
      <motion.span
        className="inline-flex"
        animate={shaking ? { x: [0, -2.5, 2.5, -2, 2, 0], y: [0, -1, 0, -1, 0, 0], rotate: [0, -7, 7, -5, 5, 0], scale: [1, 1.06, 1, 1.06, 1, 1] } : { x: 0, y: 0, rotate: 0, scale: 1 }}
        transition={shaking ? { duration: 0.35, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
      >
        <Alibi size={size} mood={mood} title={null} />
      </motion.span>
      {shaking &&
        DROPS.map(({ left, delay }, i) => (
          <motion.span
            key={i}
            className="pointer-events-none absolute top-0.5 size-2 rounded-full rounded-tl-none bg-sky-300"
            style={{ left, rotate: 45 }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: [0, 5, 18], opacity: [0, 1, 0], scale: [0.6, 1.1, 0.8] }}
            transition={{ duration: 0.9, delay, repeat: Infinity, repeatDelay: 0.15, ease: 'easeIn' }}
          />
        ))}
    </span>
  );
}
