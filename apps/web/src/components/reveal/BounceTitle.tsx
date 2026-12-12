'use client';

import { motion } from 'motion/react';

/**
 * A big shout across the top of the report ("CASE CLOSED!") whose letters drop in one at a time
 * and bounce into place. Decorative: the headline under it says the same thing for screen readers.
 * Words stay together, so on a narrow phone it wraps between words, never inside one.
 */
export function BounceTitle({ text, show, replay, instant, className = '' }: { text: string; show: boolean; replay: boolean; instant: boolean; className?: string }) {
  let n = 0;
  return (
    <p aria-hidden className={`flex flex-wrap justify-center gap-x-[0.3em] font-display tracking-wide uppercase select-none ${className}`}>
      {text.split(' ').map((word, w) => (
        <span key={w} className="inline-flex whitespace-nowrap">
          {[...word].map((ch, i) => {
            const k = n++;
            return (
              <motion.span
                key={i}
                className="inline-block"
                initial={replay ? false : { opacity: 0, y: -70, scale: 0.2, rotate: k % 2 ? 25 : -25 }}
                animate={show ? { opacity: 1, y: 0, scale: 1, rotate: 0 } : undefined}
                transition={instant ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 11, delay: 0.15 + k * 0.055, opacity: { duration: 0.1, delay: 0.15 + k * 0.055 } }}
              >
                {ch}
              </motion.span>
            );
          })}
        </span>
      ))}
    </p>
  );
}
