'use client';

import { motion, useAnimate } from 'motion/react';
import { useEffect, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { RollingNumber } from './RollingNumber';

/**
 * A fat, Duolingo-style "Case cracked" progress bar: how many cards the notebook has ruled out,
 * against the most it can (all but one per category). A thick rounded track with a glossy
 * fill that springs forward, overshooting a little, each time it grows. Turns green once it's
 * full and the notes really are solved (so it never says "done" while they contradict themselves).
 *
 * The fill slides (translateX) instead of stretching, so its rounded end and highlight
 * never get squashed, and it's transform-only, which keeps it smooth on cheap phones.
 */
export function CrackedBar({ done, max, solved }: { done: number; max: number; solved: boolean }) {
  const frac = max > 0 ? Math.min(1, done / max) : 0;
  // Any progress at all shows as a rounded nub, never a sliver.
  const shown = frac === 0 ? 0 : 0.07 + 0.93 * frac;
  const full = frac >= 1 && solved;
  const fewer = useFewerAnimations();

  // Each step forward (not the first render): remembered as a numbered "gain" so its effects replay.
  const [prev, setPrev] = useState(done);
  const [gain, setGain] = useState<{ id: number; n: number } | null>(null);
  if (done !== prev) {
    setPrev(done);
    if (done > prev) setGain((g) => ({ id: (g?.id ?? 0) + 1, n: done - prev }));
  }

  // The whole bar bulges, fat for a moment, as the fill lurches forward.
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (!gain) return;
    animate(scope.current, { scaleY: [1, 1.45, 0.9, 1], scaleX: [1, 1.025, 0.995, 1] }, { duration: 0.45, ease: 'easeOut' });
  }, [gain, animate, scope]);

  return (
    // A laptop 900px tall or less runs it all on one line (label, bar, count): the cards get the height.
    <div className="flex flex-col gap-1 lg:[@media(max-height:900px)]:flex-row lg:[@media(max-height:900px)]:items-center lg:[@media(max-height:900px)]:gap-2">
      <div className="flex h-4 items-center justify-between lg:[@media(max-height:900px)]:contents">
        <span className="panel-title lg:[@media(max-height:900px)]:shrink-0">Case cracked</span>
        <span className={`relative font-mono text-[11px] font-bold transition-colors duration-300 lg:[@media(max-height:900px)]:order-last lg:[@media(max-height:900px)]:shrink-0 ${full ? 'text-ok' : 'text-ink'}`} aria-hidden>
          {/* "+1" pops up just left of the count, rises and fades, clear of the label. */}
          {gain && !fewer && (
            <motion.span
              key={gain.id}
              className="pointer-events-none absolute top-1/2 right-full z-10 mr-1.5 -mt-2.5 text-sm leading-5 font-black text-ok [text-shadow:0_2px_0_rgb(0_0_0/0.5)]"
              initial={{ y: 6, scale: 0.4, opacity: 0 }}
              animate={{ y: [6, -6, -18], scale: [0.4, 1.4, 1], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.9, ease: 'easeOut', times: [0, 0.25, 1], opacity: { duration: 0.9, times: [0, 0.15, 0.7, 1] } }}
            >
              +{gain.n}
            </motion.span>
          )}
          <RollingNumber value={Math.min(done, max)} />
          <span className="text-muted">/{max}</span>
        </span>
      </div>
      <div ref={scope} className="lg:[@media(max-height:900px)]:min-w-0 lg:[@media(max-height:900px)]:flex-1">
        <div
          role="progressbar"
          aria-label="Case cracked"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={Math.min(done, max)}
          aria-valuetext={`${Math.min(done, max)} of ${max} cards ruled out`}
          className="relative h-[18px] w-full overflow-hidden rounded-full bg-panel-2 shadow-[inset_0_2px_0_rgb(0_0_0/0.35)] ring-1 ring-line"
        >
          {/* Slides in from the left; its far side is twice the track wide, so an overshoot
              past the end never opens a gap at the start. */}
          <motion.div
            className="absolute inset-0"
            initial={false}
            animate={{ x: `${(shown - 1) * 100}%` }}
            transition={{ type: 'spring', stiffness: 280, damping: 15 }}
          >
            <div
              className={`absolute inset-y-0 right-0 w-[200%] overflow-hidden rounded-full shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)] transition-colors duration-300 ${full ? 'bg-ok' : 'bg-accent'}`}
            >
              {/* The glossy highlight stripe along the top. */}
              <span className="absolute top-[3px] right-2 h-1 w-[calc(50%-1rem)] rounded-full bg-paper/15" />
              {/* A glint of light sweeps along the fill after each step forward. It covers the
                  track-wide stretch ending at the fill's head and is clipped to the fill. */}
              {gain && !fewer && (
                <span className="absolute inset-y-0 right-0 w-1/2">
                  <motion.span
                    key={gain.id}
                    className="absolute inset-0 bg-[linear-gradient(100deg,transparent_35%,rgb(207_194_165/0.2)_50%,transparent_65%)]"
                    initial={{ x: '-100%' }}
                    animate={{ x: '100%' }}
                    transition={{ duration: 0.75, ease: 'easeInOut', delay: 0.15 }}
                  />
                </span>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
