'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Wraps the action bar and makes the whole thing jump for joy when it becomes your turn:
 * a squash, a leap and a bouncy landing. The turn's one announcement is the banner at the
 * top; a sticker here used to say it again right over the bar's instructions. `turn` is a
 * key for "my turn number N" (null when it isn't my turn); a new one after the first render
 * sets it off, so a reload mid-turn stays calm.
 */
export function TurnJump({ turn, children }: { turn: string | null; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const fewer = useFewerAnimations();
  const was = useRef(turn);
  useEffect(() => {
    const fresh = turn !== null && turn !== was.current;
    was.current = turn;
    if (!fresh || fewer || !scope.current) return;
    animate(
      scope.current,
      { y: [0, 4, -22, 0, -7, 0], scaleY: [1, 0.86, 1.08, 0.92, 1.03, 1], scaleX: [1, 1.06, 0.96, 1.04, 0.99, 1] },
      { duration: 0.75, times: [0, 0.12, 0.38, 0.62, 0.8, 1], ease: 'easeOut' },
    );
  }, [turn, fewer, scope, animate]);
  return (
    <div ref={scope} className="origin-bottom">
      {children}
    </div>
  );
}
