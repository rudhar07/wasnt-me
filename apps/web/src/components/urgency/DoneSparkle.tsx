'use client';

import { motion } from 'motion/react';

/** Where each spark flies to, from the middle of the button (px). */
const SPARKS = [
  { x: -46, y: -20, d: 0 },
  { x: 40, y: -22, d: 0.05 },
  { x: -30, y: 16, d: 0.1 },
  { x: 52, y: 12, d: 0.08 },
  { x: 4, y: -28, d: 0.12 },
];

/**
 * A "you're done" sparkle around a button: a little burst of stars when it appears, then
 * one star in the corner that twinkles now and then. Only these decorations move; the
 * button inside stays put and keeps every click.
 */
export function DoneSparkle({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`relative flex ${className}`}>
      {children}
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
        {SPARKS.map((s, i) => (
          <motion.span
            key={i}
            className="absolute text-[10px] text-warn"
            initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
            animate={{ x: s.x, y: s.y, scale: [0, 1.2, 0.6], opacity: [0, 1, 0], rotate: 90 }}
            transition={{ duration: 0.7, delay: 0.15 + s.d, ease: 'easeOut' }}
          >
            ✦
          </motion.span>
        ))}
      </span>
      <motion.span
        className="pointer-events-none absolute -top-1.5 -right-1 text-xs text-warn"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: [0, 1, 0.7, 1, 0], opacity: [0, 1, 0.6, 1, 0], rotate: [0, 45, 90, 135, 180] }}
        transition={{ duration: 1.6, delay: 0.6, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }}
        aria-hidden
      >
        ✨
      </motion.span>
    </div>
  );
}
