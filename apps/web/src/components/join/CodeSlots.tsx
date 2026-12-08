'use client';

import { motion } from 'motion/react';

/**
 * Four letter tiles drawn under the real room-code input. Purely visual: the
 * input sits on top (with see-through text) and does all the typing, so
 * keyboards, autofill, screen readers and tests still talk to one <input>.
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
  /** Flash the tiles red after a code that can't be right. */
  invalid?: boolean;
  placeholder?: string;
}) {
  const full = value.length === placeholder.length;
  return (
    <div aria-hidden className="grid h-full grid-cols-4 gap-1.5">
      {Array.from(placeholder).map((hint, i) => {
        const ch = value[i];
        const next = focused && i === value.length;
        return (
          <motion.div
            key={i}
            className={`relative flex min-h-11 items-center justify-center rounded-lg border font-mono text-xl uppercase transition-colors duration-150 ${
              invalid
                ? 'border-bad/70 bg-bad/10'
                : full
                  ? 'border-accent/70 bg-accent/10'
                  : next ? 'border-accent bg-panel-2' : 'border-line bg-panel-2'
            }`}
            // Once the code is complete the tiles do a quick wave, left to right.
            initial={false}
            animate={full ? { y: [0, -5, 0] } : { y: 0 }}
            transition={full ? { duration: 0.3, delay: i * 0.05, ease: 'easeOut' } : { duration: 0.15 }}
          >
            {ch ? (
              // Keyed by the letter, so each new letter pops in fresh.
              <motion.span
                key={ch}
                className="inline-block"
                initial={{ scale: 0.4, y: 6, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 700, damping: 16 }}
              >
                {ch}
              </motion.span>
            ) : next ? (
              // A blinking caret in the tile the next letter lands in.
              <motion.span
                className="h-6 w-0.5 rounded-full bg-accent"
                animate={{ opacity: [1, 1, 0, 0] }}
                transition={{ duration: 1, times: [0, 0.5, 0.55, 1], repeat: Infinity }}
              />
            ) : (
              <span className="text-muted/50">{hint}</span>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
