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
  placeholder = 'CODE',
}: {
  value: string;
  /** Whether the real input has focus, to show where the next letter goes. */
  focused?: boolean;
  placeholder?: string;
}) {
  return (
    <div aria-hidden className="grid h-full grid-cols-4 gap-1.5">
      {Array.from(placeholder).map((hint, i) => {
        const ch = value[i];
        const next = focused && i === value.length;
        return (
          <div
            key={i}
            className={`relative flex min-h-11 items-center justify-center rounded-lg border bg-panel-2 font-mono text-xl uppercase transition-colors duration-150 ${
              next ? 'border-accent' : 'border-line'
            }`}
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
          </div>
        );
      })}
    </div>
  );
}
