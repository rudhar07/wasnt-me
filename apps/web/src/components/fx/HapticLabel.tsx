'use client';

import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';

/**
 * Opt-in iOS haptic tick for one button.
 *
 * iOS has no navigator.vibrate, but Safari 18+ gives a Taptic tick when a real tap toggles an
 * `<input type="checkbox" switch>`. A scripted .click() no longer ticks (iOS 26.5+), so the
 * finger has to land on a `<label>` for that switch. This lays an invisible label over the
 * wrapped button; the tap toggles the switch (tick) and is then passed on with button.click().
 *
 * Kept safe on purpose:
 * - Only where vibrate is missing (iOS). Android and desktop get the children untouched, so
 *   buzz()/haptic() and every pointer event work exactly as before.
 * - Nothing with fewer animations.
 * - The label and switch are aria-hidden and unfocusable, so the button keeps its accessible
 *   name, focus, keyboard and screen reader activation (those never touch the overlay).
 * - A disabled (or aria-disabled) button: the switch isn't toggled and nothing is clicked.
 * - The label's own clicks stop here; only the forwarded button click bubbles up.
 *
 * Trade-off: on iOS the button's own :hover/:active styles won't show while it's wrapped,
 * because the finger is on the overlay. `className` styles the wrapper (e.g. "flex-1" when the
 * button grows inside a flex row).
 */
export function HapticLabel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const fewer = useFewerAnimations();
  const wrap = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Decided after mount so the server and first client render match.
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setIos(typeof navigator !== 'undefined' && typeof navigator.vibrate !== 'function' && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0);
  }, []);

  if (!ios || fewer) return <>{children}</>;

  const target = () => wrap.current?.querySelector<HTMLElement>('button, a[href], [role="button"]') ?? null;

  const onClick = (e: React.MouseEvent<HTMLLabelElement>) => {
    e.stopPropagation();
    // The switch's own click (the label's default action) bubbles back through here: ignore it.
    if (e.target === input.current) return;
    const btn = target();
    if (!btn || btn.matches(':disabled, [aria-disabled="true"]')) {
      e.preventDefault();
      return;
    }
    btn.click();
  };

  return (
    <span ref={wrap} className={`relative inline-flex ${className}`}>
      {children}
      <label aria-hidden="true" className="absolute inset-0 cursor-pointer opacity-0 [touch-action:manipulation]" onClick={onClick}>
        {/* @ts-expect-error: `switch` is a Safari-only attribute React doesn't know yet. */}
        <input ref={input} type="checkbox" switch="" tabIndex={-1} className="pointer-events-none absolute size-px opacity-0" />
      </label>
    </span>
  );
}
