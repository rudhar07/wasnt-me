'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';

const STARS = 10;
/** How far the stars fly (px). Small enough to stay inside a 44px cell, so the scrolling
 *  notebook never grows a scrollbar for a moment at its right edge. */
const REACH = 16;

/**
 * A one-shot burst from the centre of its (relative) parent — for a ✓ placed in the Answer?
 * column: a green flash fills the cell, a ring shoots out and a spray of gold and green stars
 * spins away. Decorative only, skipped with Fewer animations.
 */
export function StarBurst({ onDone }: { onDone?: () => void }) {
  const fewer = useFewerAnimations();
  if (fewer) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <motion.span
        className="absolute inset-0 bg-ok/30"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0] }}
        transition={{ duration: 0.45, times: [0, 0.2, 1], ease: 'easeOut' }}
      />
      <motion.span
        className="absolute size-9 rounded-full border-[3px] border-ok"
        initial={{ scale: 0.2, opacity: 0 }}
        animate={{ scale: [0.2, 1.15], opacity: [1, 0] }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />
      {Array.from({ length: STARS }, (_, i) => {
        const a = (i / STARS) * Math.PI * 2 - Math.PI / 2;
        const r = REACH * (i % 2 ? 0.7 : 1);
        return (
          <motion.span
            key={i}
            className={`absolute flex leading-none ${i % 2 ? 'text-ok' : 'text-warn'}`}
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: [0, 1.6, 0], opacity: [1, 1, 0], rotate: i % 2 ? 120 : -120 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.04 }}
            onAnimationComplete={i === 0 ? onDone : undefined}
          >
            <Ink name="sparkle" size={11} weight="fill" />
          </motion.span>
        );
      })}
    </span>
  );
}
