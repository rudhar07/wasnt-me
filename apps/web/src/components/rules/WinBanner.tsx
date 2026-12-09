'use client';

import { useFewerAnimations } from '@/lib/motionPref';
import { RulesStyles } from './styles';

/** One bar saying how you win, with a trophy that bounces. */
export function WinBanner({ text, delayMs = 360 }: { text: string; delayMs?: number }) {
  const fewer = useFewerAnimations();
  return (
    <>
      <RulesStyles />
      <div
        className="wm-r-in flex items-center gap-2.5 rounded-xl border-2 border-accent/40 bg-accent/10 px-3 py-2"
        style={{ animationDelay: `${delayMs}ms` }}
      >
        <span aria-hidden className={`shrink-0 text-xl leading-none ${fewer ? '' : 'wm-r-anim-bounce'}`}>
          🏆
        </span>
        <p className="text-sm font-bold">
          <span className="sr-only">To win: </span>
          {text}
        </p>
      </div>
    </>
  );
}
