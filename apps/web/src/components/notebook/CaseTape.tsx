'use client';

import { motion, useAnimate } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { newlyNarrowed, type CaseProgress } from '@/lib/notebook';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * A thin strip of evidence tape along the bottom of the top bar that runs out as the player's own
 * notebook rules cards out (measured against the most that can be: all but one per group). A
 * bright glint runs along the tape each time it grows, and it gives a little thump when a group
 * comes down to its last card. Turns green once the notes really are solved. Drawn as transforms
 * only, so it never lays the page out again; it takes the same height from the start.
 */
export function CaseTape({ progress, gameId }: { progress: CaseProgress; gameId: string }) {
  const { crossed, total, narrowed, solved } = progress;
  const fewer = useFewerAnimations();
  const frac = total > 0 ? Math.min(1, crossed / total) : 0;

  // Each step forward re-keys the glint (none on the first paint, or for a new game).
  const last = useRef({ gameId, crossed });
  const [glint, setGlint] = useState(0);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const lastNarrowed = useRef<{ gameId: string; cats: readonly string[] } | null>(null);
  const narrowedSig = narrowed.join('|');
  useEffect(() => {
    const prev = last.current;
    last.current = { gameId, crossed };
    if (prev.gameId === gameId && crossed > prev.crossed && !fewer) setGlint((n) => n + 1);
  }, [crossed, gameId, fewer]);
  useEffect(() => {
    const prev = lastNarrowed.current;
    lastNarrowed.current = { gameId, cats: narrowed };
    const fresh = newlyNarrowed(prev && prev.gameId === gameId ? prev.cats : null, narrowed);
    if (!fresh.length || fewer || !scope.current) return;
    // A thump: the tape swells and flashes as a group is pinned down to one card.
    animate(scope.current, { scaleY: [1, 2.6, 0.8, 1.3, 1] }, { duration: 0.5, ease: 'easeOut', delay: 0.15 });
    const flash = scope.current.querySelector<HTMLElement>('[data-flash]');
    if (flash) animate(flash, { opacity: [0, 0.9, 0] }, { duration: 0.55, ease: 'easeOut', delay: 0.15 });
    // Only a change in which groups are down to one matters, not every re-render.
  }, [narrowedSig, gameId]);

  return (
    <div
      ref={scope}
      role="progressbar"
      aria-label="Case progress: cards ruled out in your notebook"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(crossed, total)}
      aria-valuetext={`${Math.min(crossed, total)} of ${total} ruled out`}
      data-testid="case-tape"
      className="relative h-1 origin-center overflow-x-clip bg-ink/10"
    >
      <motion.div
        className={`absolute inset-0 overflow-hidden transition-colors duration-500 ${solved ? 'bg-ok' : 'bg-accent'}`}
        style={{
          // Evidence tape: dark diagonal bands printed across the red.
          backgroundImage: 'repeating-linear-gradient(-45deg, rgb(28 26 23 / 0.45) 0 3px, transparent 3px 8px)',
        }}
        initial={false}
        animate={{ x: `${(frac - 1) * 100}%` }}
        transition={fewer ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 34 }}
      >
        {glint > 0 && (
          <motion.span
            key={glint}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3"
            style={{ background: 'linear-gradient(90deg, transparent, rgb(255 248 230 / 0.85), transparent)' }}
            initial={{ x: '-100%' }}
            animate={{ x: '300%' }}
            transition={{ duration: 0.6, delay: 0.1, ease: 'easeInOut' }}
          />
        )}
        <span data-flash aria-hidden className="pointer-events-none absolute inset-0 bg-sticky opacity-0" />
      </motion.div>
    </div>
  );
}
