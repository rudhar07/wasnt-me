'use client';

import { useRef } from 'react';
import { LOG_MIN, logMax } from './useLogSize';

/**
 * The handle along the top edge of the desktop incident log. Drag it up to give the log more
 * room, or focus it and use the arrow keys (Home/End for smallest/largest). Double-click puts
 * it back to the default size.
 */
export function LogGrip({
  height,
  current,
  onResize,
  onDragging,
}: {
  /** The chosen height, or null while the layout's default is in use. */
  height: number | null;
  /** Measures the log's height right now (the default isn't known up front). */
  current: () => number;
  onResize: (h: number | null, save?: boolean) => void;
  onDragging: (on: boolean) => void;
}) {
  const drag = useRef<{ y: number; h: number; last: number } | null>(null);

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize incident log"
      aria-valuemin={LOG_MIN}
      aria-valuemax={typeof window === 'undefined' ? undefined : logMax()}
      aria-valuenow={height ?? undefined}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      className="group absolute inset-x-0 -top-3 z-10 hidden h-3 cursor-row-resize touch-none items-center justify-center outline-none lg:flex"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const h = current();
        drag.current = { y: e.clientY, h, last: h };
        onDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.last = d.h + (d.y - e.clientY);
        onResize(d.last, false);
      }}
      onPointerUp={() => {
        const d = drag.current;
        if (!d) return;
        drag.current = null;
        onDragging(false);
        onResize(d.last);
      }}
      onPointerCancel={() => {
        drag.current = null;
        onDragging(false);
      }}
      onDoubleClick={() => onResize(null)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 80 : 24;
        const h = height ?? current();
        if (e.key === 'ArrowUp') onResize(h + step);
        else if (e.key === 'ArrowDown') onResize(h - step);
        else if (e.key === 'Home') onResize(LOG_MIN);
        else if (e.key === 'End') onResize(logMax());
        else return;
        e.preventDefault();
      }}
    >
      <span
        aria-hidden
        className="h-1 w-14 rounded-full bg-line transition-[background-color,width] group-hover:w-20 group-hover:bg-accent/70 group-focus-visible:w-20 group-focus-visible:bg-accent group-active:bg-accent"
      />
    </div>
  );
}
