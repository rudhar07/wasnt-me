'use client';

import { motion } from 'motion/react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * The room code as four boxes on the form, one per letter, each struck on as you type. Purely visual: the real input sits on top (with see-through text) and does all the
 * typing, so keyboards, autofill, screen readers and tests still talk to one <input>.
 */
export function CodeSlots({
  value,
  focused = false,
  invalid = false,
  selected = false,
  placeholder = 'CODE',
}: {
  value: string;
  /** Whether the real input has focus, to show where the next letter goes. */
  focused?: boolean;
  /** The whole code is selected in the input: shown like selected text, so a key replaces it all. */
  selected?: boolean;
  /** Ink the blanks red after a code that can't be right. */
  invalid?: boolean;
  placeholder?: string;
}) {
  const fewer = useFewerAnimations();
  return (
    <div aria-hidden className="grid h-full grid-cols-4 gap-1.5 min-[360px]:gap-2">
      {Array.from(placeholder).map((_, i) => {
        const ch = value[i];
        const next = focused && !selected && i === value.length;
        return (
          <div
            key={i}
            className={`relative flex min-h-14 items-center justify-center rounded-sm border-2 bg-bg/70 font-mono text-3xl leading-none text-ink uppercase shadow-[inset_0_2px_5px_rgb(0_0_0/0.55)] transition-colors duration-150 ${
              invalid ? 'border-bad text-bad' : next || (selected && ch) ? 'border-accent-text' : ch ? 'border-muted' : 'border-line'
            }`}
          >
            {ch ? (
              // Keyed by the letter: each one is struck on, the slug hitting the paper a touch
              // hard, so it lands slightly crooked and inked darker for a moment.
              <motion.span
                key={ch}
                className={`inline-block ${selected ? 'rounded-sm bg-ink px-1 text-bg' : ''}`}
                initial={{ y: -6, scale: 1.25, opacity: 0.4 }}
                animate={{ y: 0, scale: 1, opacity: 1, rotate: i % 2 ? 1.5 : -1.5 }}
                transition={{ duration: 0.09, ease: 'easeOut' }}
              >
                {ch}
              </motion.span>
            ) : next ? (
              <motion.span
                className="h-7 w-0.5 bg-accent-text"
                animate={fewer ? { opacity: 1 } : { opacity: [1, 1, 0, 0] }}
                transition={fewer ? { duration: 0 } : { duration: 1, times: [0, 0.5, 0.55, 1], repeat: Infinity }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
