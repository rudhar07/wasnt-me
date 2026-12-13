'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Ink } from '@/components/icons/Ink';

/**
 * A rubber stamp that thumps down over the action bar when your theory goes in, then
 * lifts away. It sits in the bar's positioned container, takes no space and no clicks.
 */
export function CaseFiledStamp({ filed }: { filed: boolean }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const was = useRef(filed);
  useEffect(() => {
    const rose = filed && !was.current;
    was.current = filed;
    if (!rose || !scope.current) return;
    animate([
      [scope.current, { opacity: [0, 1, 1, 1], scale: [2.8, 0.86, 1.08, 1], rotate: [-24, -2, -8, -6] }, { duration: 0.42, times: [0, 0.4, 0.7, 1], ease: 'easeOut' }],
      [scope.current, { scale: [1, 1.08, 1] }, { duration: 0.22 }],
      [scope.current, { opacity: 0, y: -10 }, { delay: 0.75, duration: 0.35, ease: 'easeIn' }],
      // Folded back to nothing between theories: a tilted stamp, even an invisible one, pokes out
      // under the action bar and gives the board's column a few pixels of scroll.
      [scope.current, { y: 0, scale: 0 }, { duration: 0 }],
    ]);
  }, [filed, scope, animate]);
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden>
      <div
        ref={scope}
        className="rounded-sm border-[3px] border-accent bg-panel/85 px-4 py-1 font-mono text-base font-black tracking-[0.2em] text-accent-text uppercase mix-blend-multiply"
        // Only motion rotates it: a CSS `rotate` here would stack on top (about -12deg) and
        // tip the stamp off the bottom of a phone's action bar. Hidden, it's scaled to nothing.
        style={{ opacity: 0, transform: 'scale(0)' }}
      >
        <Ink name="files" /> Case filed
      </div>
    </div>
  );
}
