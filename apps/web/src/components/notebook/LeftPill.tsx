'use client';

import { Target } from '@/components/icons/Phosphor';
import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { RollingNumber } from './RollingNumber';

const TONE = {
  open: 'border-ink/30 text-muted',
  // One card standing: probably the answer for this category.
  one: 'border-ok/60 bg-ok/15 text-ok font-bold',
  // Every card crossed off means a mark somewhere is wrong.
  none: 'border-bad/60 bg-bad/10 text-bad',
};

/**
 * "N left" pill on a category heading: how many of its cards could still be the answer. Down to
 * one, it names that card instead ("Solved: Intern"), so a solved category reads at a glance.
 */
export function LeftPill({ left, lone }: { left: number; lone?: string }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduce = useFewerAnimations();
  const shown = useRef(left);
  useEffect(() => {
    if (shown.current === left) return;
    shown.current = left;
    if (reduce) return;
    if (left === 1) {
      // Down to one: the pill leaps up, spins a little and lands with a bounce.
      animate(scope.current, { scale: [1, 0.6, 1.6, 0.9, 1.1, 1], rotate: [0, -8, 10, -5, 2, 0], y: [0, 0, -6, 0, -2, 0] }, { duration: 0.6, ease: 'easeOut' });
      return;
    }
    // A hard squeeze as the count drops: the pill visibly gulps, overshoots, then settles.
    animate(scope.current, { scale: [1, 0.65, 1.3, 0.95, 1] }, { duration: 0.42, ease: 'easeOut' });
  }, [left, animate, scope, reduce]);
  const tone = left === 1 ? TONE.one : left === 0 ? TONE.none : TONE.open;
  return (
    <span
      ref={scope}
      title={left === 1 ? 'Only one card left in this category: your answer for it' : left === 0 ? 'Everything is crossed off: a mark must be wrong' : undefined}
      className={`ml-2 inline-flex origin-left items-center rounded-full border px-2 py-0.5 align-middle short:py-0 font-ui text-[12px] font-bold tracking-normal normal-case tabular-nums transition-colors duration-300 ${tone}`}
    >
      {left === 1 && (
        <Target aria-hidden weight="bold" className="mr-1 size-3.5" />
      )}
      {left === 1 && lone ? (
        <>Solved: {lone}</>
      ) : (
        <>
          <RollingNumber value={left} />
          &nbsp;left{left === 0 && ' · check your marks'}
        </>
      )}
    </span>
  );
}
