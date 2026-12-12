'use client';

import { useAnimate } from 'motion/react';
import { useEffect } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';

/**
 * The alarm clock in a timer. Shown for the last ten seconds, it rattles on every tick, and harder as
 * time runs out: a nervous jiggle at first, a full ring from five, a frantic leap in the last three.
 */
export function AlarmClock({ secs }: { secs: number | null }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const fewer = useFewerAnimations();
  useEffect(() => {
    if (fewer || secs === null || secs <= 0 || secs > 10 || !scope.current) return;
    if (secs <= 3) {
      animate(
        scope.current,
        { rotate: [0, -30, 28, -26, 22, -16, 10, 0], scale: [1, 1.6, 1.5, 1.5, 1.4, 1.3, 1.15, 1], y: [0, -4, -3, -4, -2, -1, 0, 0] },
        { duration: 0.6, ease: 'easeInOut' },
      );
    } else if (secs <= 5) {
      animate(scope.current, { rotate: [0, -24, 22, -20, 16, -10, 6, 0], scale: [1, 1.35, 1.3, 1.25, 1.2, 1.1, 1.05, 1] }, { duration: 0.6, ease: 'easeInOut' });
    } else {
      animate(scope.current, { rotate: [0, -14, 12, -8, 4, 0], scale: [1, 1.15, 1.1, 1.05, 1, 1] }, { duration: 0.4, ease: 'easeInOut' });
    }
  }, [secs, fewer, scope, animate]);
  return (
    <span ref={scope} className="inline-block origin-[50%_70%]" aria-hidden>
      <Ink name="alarm" />
    </span>
  );
}
