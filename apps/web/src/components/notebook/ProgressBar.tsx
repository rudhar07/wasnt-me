'use client';

import { motion, useAnimate } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Shimmer } from '../urgency/Shimmer';

/**
 * A fat, rounded progress bar under the notebook header that fills as cards get ruled out,
 * measured against the most that can be (all but one per category). It always takes the same
 * height, so it never nudges the table. The fill slides in on a springy overshoot, the whole
 * bar bulges each time it grows, and it turns green when it's full and the notes really are
 * solved (so it never says "done" while they contradict themselves).
 */
export function ProgressBar({ done, total, solved }: { done: number; total: number; solved: boolean }) {
  const frac = total > 0 ? Math.min(1, done / total) : 0;
  const full = frac >= 1 && solved;
  const fewer = useFewerAnimations();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const shown = useRef(done);
  // Each step forward re-keys a bright sweep along the fill.
  const [last, setLast] = useState(done);
  const [sweep, setSweep] = useState(0);
  if (done !== last) {
    setLast(done);
    if (done > last) setSweep((n) => n + 1);
  }
  useEffect(() => {
    const grew = done > shown.current;
    shown.current = done;
    if (!grew || fewer || !scope.current) return;
    // A fat little gulp as the bar swallows another card.
    animate(scope.current, { scaleY: [1, 1.7, 0.85, 1.1, 1], scaleX: [1, 1.015, 1] }, { duration: 0.45, ease: 'easeOut' });
  }, [done, fewer, animate, scope]);
  return (
    <div className="px-3 py-2 short:py-1">
      <div
        ref={scope}
        role="progressbar"
        aria-label="Cards ruled out"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(done, total)}
        className="relative h-3 w-full overflow-hidden rounded-full bg-panel-2 shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]"
      >
        {/* A fill slid in from the left, so its rounded end never gets squashed. It runs a
            fifth wider than the track, off the left edge, so the spring's overshoot past full
            never opens a gap there. */}
        <motion.div
          className={`absolute inset-y-0 right-0 left-[-20%] rounded-full transition-colors duration-300 ${full ? 'bg-ok' : 'bg-accent'}`}
          initial={false}
          animate={{ x: `${((frac - 1) / 1.2) * 100}%` }}
          transition={{ type: 'spring', stiffness: 320, damping: 14 }}
        >
          {/* Duolingo's shine: a pale stripe along the top of the fill. */}
          <span aria-hidden className="absolute inset-x-2 top-[3px] h-[3px] rounded-full bg-white/35" />
          {sweep > 0 && !fewer && (
            <span aria-hidden className="absolute inset-0 overflow-hidden rounded-full">
              <Shimmer key={sweep} delay={0.12} duration={0.55} />
            </span>
          )}
        </motion.div>
      </div>
    </div>
  );
}
