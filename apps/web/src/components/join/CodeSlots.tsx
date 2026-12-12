'use client';

import { motion } from 'motion/react';

/**
 * The room code as a typewriter field on a paper slip: four blanks, each letter struck on as
 * you type. Purely visual: the real input sits on top (with see-through text) and does all the
 * typing, so keyboards, autofill, screen readers and tests still talk to one <input>.
 */
export function CodeSlots({
  value,
  focused = false,
  invalid = false,
  placeholder = 'CODE',
}: {
  value: string;
  /** Whether the real input has focus, to show where the next letter goes. */
  focused?: boolean;
  /** Ink the blanks red after a code that can't be right. */
  invalid?: boolean;
  placeholder?: string;
}) {
  return (
    <div aria-hidden className="grid h-full grid-cols-4 gap-2">
      {Array.from(placeholder).map((_, i) => {
        const ch = value[i];
        const next = focused && i === value.length;
        return (
          <div
            key={i}
            className={`relative flex min-h-12 items-end justify-center border-b-2 pb-1 font-mono text-3xl leading-none uppercase transition-colors duration-150 ${
              invalid ? 'border-bad text-bad' : next ? 'border-accent' : 'border-ink/70'
            }`}
          >
            {ch ? (
              // Keyed by the letter: each one is struck on, the slug hitting the paper a touch
              // hard, so it lands slightly crooked and inked darker for a moment.
              <motion.span
                key={ch}
                className="inline-block"
                initial={{ y: -6, scale: 1.25, opacity: 0.4 }}
                animate={{ y: 0, scale: 1, opacity: 1, rotate: i % 2 ? 1.5 : -1.5 }}
                transition={{ duration: 0.09, ease: 'easeOut' }}
              >
                {ch}
              </motion.span>
            ) : next ? (
              <motion.span
                className="mb-0.5 h-7 w-0.5 bg-accent"
                animate={{ opacity: [1, 1, 0, 0] }}
                transition={{ duration: 1, times: [0, 0.5, 0.55, 1], repeat: Infinity }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
