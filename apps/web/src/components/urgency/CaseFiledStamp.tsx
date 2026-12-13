'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Ink } from '@/components/icons/Ink';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * A small rubber stamp that thumps onto the action bar's top corner when your theory goes in,
 * then lifts away. It says THEORY OUT (CASE FILED read like an accusation). It sits on the bar's
 * top edge, clear of the "waiting for…" line the bar shows under it, and takes no space or clicks.
 */
export function CaseFiledStamp({ filed }: { filed: boolean }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const fewer = useFewerAnimations();
  const was = useRef(filed);
  useEffect(() => {
    const rose = filed && !was.current;
    was.current = filed;
    if (!rose || !scope.current) return;
    if (fewer) {
      // Fewer animations: it simply shows, holds and fades, without the slam.
      animate([
        [scope.current, { opacity: [0, 1], scale: 1, rotate: -6 }, { duration: 0.15 }],
        [scope.current, { opacity: 0 }, { delay: 0.8, duration: 0.2 }],
        [scope.current, { scale: 0 }, { duration: 0 }],
      ]);
      return;
    }
    animate([
      [scope.current, { opacity: [0, 1, 1, 1], scale: [2.4, 0.86, 1.08, 1], rotate: [-24, -2, -8, -6] }, { duration: 0.36, times: [0, 0.4, 0.7, 1], ease: 'easeOut' }],
      [scope.current, { opacity: 0, y: -10 }, { delay: 0.55, duration: 0.3, ease: 'easeIn' }],
      // Folded back to nothing between theories, so a tilted stamp, even an invisible one, never
      // pokes out past the bar.
      [scope.current, { y: 0, scale: 0 }, { duration: 0 }],
    ]);
  }, [filed, fewer, scope, animate]);
  return (
    <div className="pointer-events-none absolute top-0 right-3 z-20 -translate-y-1/2" aria-hidden>
      <div
        ref={scope}
        className="flex items-center gap-1 rounded-sm border-2 border-accent bg-panel px-2 py-0.5 font-mono text-xs font-black tracking-[0.2em] whitespace-nowrap text-accent-text uppercase shadow-md"
        // Only motion rotates it: a CSS `rotate` here would stack on top. Hidden, it's scaled to nothing.
        style={{ opacity: 0, transform: 'scale(0)' }}
      >
        <Ink name="files" /> Theory out
      </div>
    </div>
  );
}
