'use client';

import { motion } from 'motion/react';

/**
 * A thin bar under the notebook header that fills as cards get ruled out, measured against
 * the most that can be (all but one per category). Always rendered at the same height, so it
 * never nudges the table; it springs forward with each ✗ and turns green when it's full and
 * the notes really are solved (so it never says "done" while they contradict themselves).
 */
export function ProgressBar({ done, total, solved }: { done: number; total: number; solved: boolean }) {
  const frac = total > 0 ? Math.min(1, done / total) : 0;
  const full = frac >= 1 && solved;
  return (
    <div
      role="progressbar"
      aria-label="Cards ruled out"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(done, total)}
      className="h-1 w-full overflow-hidden bg-panel-2"
    >
      <motion.div
        className={`h-full origin-left transition-colors duration-300 ${full ? 'bg-ok' : 'bg-accent'}`}
        initial={false}
        animate={{ scaleX: frac }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      />
    </div>
  );
}
