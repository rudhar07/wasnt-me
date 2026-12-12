'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';

/**
 * Wraps the action bar and makes the whole thing jump for joy when it becomes your turn:
 * a squash, a leap, a bouncy landing, and a "Your turn!" sticker that slams on over it and
 * floats away. `turn` is a key for "my turn number N" (null when it isn't my turn); a new
 * one after the first render sets it off, so a reload mid-turn stays calm. The sticker takes
 * no clicks and no space.
 */
export function TurnJump({ turn, children }: { turn: string | null; children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const sticker = useRef<HTMLDivElement>(null);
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
    if (sticker.current) {
      animate([
        [sticker.current, { opacity: [0, 1], scale: [2.4, 0.9, 1.05, 1], rotate: [-18, -4, -8, -6] }, { duration: 0.42, ease: 'easeOut' }],
        [sticker.current, { opacity: 0, y: -26, scale: 0.9 }, { delay: 0.6, duration: 0.35, ease: 'easeIn' }],
        [sticker.current, { y: 0 }, { duration: 0 }],
      ]);
    }
  }, [turn, fewer, scope, animate]);
  return (
    <>
      <div ref={scope} className="origin-bottom">
        {children}
      </div>
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden>
        <div
          ref={sticker}
          className="-rotate-2 rounded-sm border-[3px] border-accent bg-panel/90 px-4 py-1 font-display text-xl tracking-wider text-accent-text uppercase shadow-md"
          // Only motion rotates it, so a CSS rotate can't stack on top.
          style={{ opacity: 0 }}
        >
          <Ink name="point" className="rotate-90" /> Your turn!
        </div>
      </div>
    </>
  );
}
