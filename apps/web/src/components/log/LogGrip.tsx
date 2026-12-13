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
  const drag = useRef<{ y: number; h: number; last: number; moved: boolean } | null>(null);

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize incident log"
      aria-valuemin={LOG_MIN}
      aria-valuemax={typeof window === 'undefined' ? undefined : logMax()}
      // At the layout's own height too: with no value a screen reader can't say how tall it is
      // (or how far the arrow keys have to go). Folded to the strip it's under the minimum.
      aria-valuenow={Math.round(Math.max(LOG_MIN, height ?? current()))}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      className="group absolute inset-x-0 -top-3 z-10 hidden h-3 cursor-row-resize touch-none items-center justify-center outline-none lg:flex"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const h = current();
        drag.current = { y: e.clientY, h, last: h, moved: false };
        onDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.last = d.h + (d.y - e.clientY);
        d.moved = true;
        onResize(d.last, false);
      }}
      onPointerUp={() => {
        const d = drag.current;
        if (!d) return;
        drag.current = null;
        onDragging(false);
        // A plain click (or the first half of the reset double-click) isn't a resize: it would
        // pin the default height in place, and the log would stop following the window.
        if (d.moved) onResize(d.last);
      }}
      onPointerCancel={() => {
        const d = drag.current;
        drag.current = null;
        onDragging(false);
        // Keep what the drag reached on screen, and remember it.
        if (d?.moved) onResize(d.last);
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
      {/* At rest in the muted ink, not the panel line: that was ~1.5:1 on the desk, so there
          was nothing to see that the log could be dragged taller. */}
      <span
        aria-hidden
        className="h-1 w-14 rounded-full bg-muted/70 transition-[background-color,width] group-hover:w-20 group-hover:bg-accent/70 group-focus-visible:w-20 group-focus-visible:bg-accent group-active:bg-accent"
      />
    </div>
  );
}
