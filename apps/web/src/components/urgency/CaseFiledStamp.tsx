'use client';

import { useAnimate } from 'motion/react';
import { useEffect, useRef } from 'react';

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
      [scope.current, { opacity: [0, 1], scale: [1.6, 0.94, 1], rotate: [-14, -6] }, { duration: 0.32, ease: 'easeOut' }],
      [scope.current, { scale: [1, 1.04, 1] }, { duration: 0.18 }],
      [scope.current, { opacity: 0, y: -10 }, { delay: 0.75, duration: 0.35, ease: 'easeIn' }],
      [scope.current, { y: 0 }, { duration: 0 }],
    ]);
  }, [filed, scope, animate]);
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden>
      <div
        ref={scope}
        className="rounded-md border-2 border-ok bg-bg/85 px-3 py-1 font-mono text-sm font-black tracking-[0.2em] text-ok uppercase shadow-lg shadow-black/40"
        // Only motion rotates it: a CSS `rotate` here would stack on top (about -12deg) and
        // tip the stamp off the bottom of a phone's action bar.
        style={{ opacity: 0 }}
      >
        📁 Case filed
      </div>
    </div>
  );
}
