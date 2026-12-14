'use client';

import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Three dots that hop one after another, for "someone else is doing something" lines.
 * Decorative: screen readers get `spoken` (an ellipsis by default) instead. The hop is CSS
 * (keyframes below), so a long wait costs the page nothing per frame. With fewer animations
 * they sit still (reduced motion alone would stop the hop but keep them blinking).
 */
export function WaitingDots({ spoken = '…' }: { spoken?: string }) {
  const fewer = useFewerAnimations();
  return (
    <>
      {!fewer && <style href="wm-waiting-dots" precedence="default">{CSS}</style>}
      <span className="inline-flex" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className={`inline-block ${fewer ? '' : 'wm-waiting-dot'}`} style={fewer ? undefined : { animationDelay: `${i * 0.15}s` }}>
            .
          </span>
        ))}
      </span>
      {spoken && <span className="sr-only">{spoken}</span>}
    </>
  );
}

const CSS = `
.wm-waiting-dot { animation: wm-waiting-dot 1.2s ease-in-out infinite backwards; }
@keyframes wm-waiting-dot {
  0% { translate: 0 0; opacity: 0.35; }
  20% { translate: 0 -3px; opacity: 1; }
  40%, 100% { translate: 0 0; opacity: 0.35; }
}
`;

/** Splits a trailing "…" off a line so the dots can stand in for it. */
export function withoutEllipsis(line: string): string | null {
  return line.endsWith('…') ? line.slice(0, -1) : null;
}
