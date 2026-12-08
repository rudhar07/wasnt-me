'use client';

import { useAnimate } from 'motion/react';
import { useEffect } from 'react';

/** The ⏰ in the timer chip. It rings (a quick rattle) once when five seconds are left. */
export function AlarmClock({ secs }: { secs: number | null }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  useEffect(() => {
    if (secs !== 5 || !scope.current) return;
    animate(scope.current, { rotate: [0, -22, 20, -18, 16, -10, 6, 0], scale: [1, 1.25, 1.25, 1.2, 1.15, 1.1, 1.05, 1] }, { duration: 0.6, ease: 'easeInOut' });
  }, [secs, scope, animate]);
  return (
    <span ref={scope} className="inline-block origin-[50%_70%]" aria-hidden>
      ⏰
    </span>
  );
}
