'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';

/** Where each spark flies to, from the middle of the button (px). */
const SPARKS = [
  { x: -62, y: -26, d: 0 },
  { x: 56, y: -30, d: 0.05 },
  { x: -44, y: 20, d: 0.1 },
  { x: 66, y: 16, d: 0.08 },
  { x: 4, y: -40, d: 0.12 },
  { x: -18, y: -34, d: 0.03 },
  { x: 28, y: 24, d: 0.14 },
  { x: -70, y: -4, d: 0.07 },
];

/**
 * A "you're done" sparkle around a button: a flash ring and a big burst of stars when it
 * appears, then one star in the corner that twinkles now and then. Only these decorations
 * move; the button inside stays put and keeps every click. With fewer animations there are no
 * decorations at all (motion's reduced motion would still loop the star's opacity forever).
 */
export function DoneSparkle({ className = '', children }: { className?: string; children: React.ReactNode }) {
  const fewer = useFewerAnimations();
  if (fewer) return <div className={`relative flex ${className}`}>{children}</div>;
  return (
    <div className={`relative flex ${className}`}>
      {children}
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
        <motion.span
          className="absolute inset-0 rounded-lg"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0], boxShadow: ['0 0 0 0 rgb(217 160 74 / 0.9)', '0 0 0 6px rgb(217 160 74 / 0.5)', '0 0 0 16px rgb(217 160 74 / 0)'] }}
          transition={{ duration: 0.7, delay: 0.15, ease: 'easeOut' }}
        />
        {/* Each spark ends shrunk to nothing as well as faded: left at any size, the ones flung
            downward hang invisible under the action bar and give the board's column some scroll. */}
        {SPARKS.map((s, i) => (
          <motion.span
            key={i}
            className={`absolute text-warn ${i % 2 ? 'text-xs' : 'text-sm'}`}
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{ x: s.x, y: s.y, scale: [0, 1.6, 0], opacity: [0, 1, 0], rotate: i % 2 ? -120 : 120 }}
            transition={{ duration: 0.75, delay: 0.15 + s.d, ease: 'easeOut' }}
          >
            <Ink name="sparkle" weight="fill" />
          </motion.span>
        ))}
      </span>
      <motion.span
        className="pointer-events-none absolute -top-2 -right-1.5 text-sm text-warn"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1.4, 0.8, 1.3, 0], opacity: [0, 1, 0.6, 1, 0], rotate: [0, 45, 90, 135, 180] }}
        transition={{ duration: 1.4, delay: 0.6, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }}
        aria-hidden
      >
        <Ink name="sparkle" />
      </motion.span>
    </div>
  );
}
