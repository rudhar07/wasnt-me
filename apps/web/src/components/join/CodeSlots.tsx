'use client';

import { motion } from 'motion/react';

/**
 * Four letter tiles drawn under the real room-code input. Purely visual: the
 * input sits on top (with see-through text) and does all the typing, so
 * keyboards, autofill, screen readers and tests still talk to one <input>.
 */
export function CodeSlots({ value, placeholder = 'CODE' }: { value: string; placeholder?: string }) {
  return (
    <div aria-hidden className="grid h-full grid-cols-4 gap-1.5">
      {Array.from(placeholder).map((hint, i) => {
        const ch = value[i];
        return (
          <div
            key={i}
            className="flex min-h-11 items-center justify-center rounded-lg border border-line bg-panel-2 font-mono text-xl uppercase"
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
            ) : (
              <span className="text-muted/50">{hint}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
