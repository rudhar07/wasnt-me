'use client';

import type { ReactionId } from '@wasnt-me/server/protocol';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ReactionGlyph } from './ReactionGlyph';
import { REACT_BURST, REACTION_ORDER, REACTION_WORDS, takeReactToken, type Bucket } from './store';

/**
 * The top bar's "react" button: one tap lays out the reactions on a paper slip just below it,
 * one tap on a reaction sends it and puts the slip away. Escape, Tab or a tap anywhere else
 * puts it away too, and focus goes back to the button. Arrow keys move along the slip.
 *
 * The slip hangs in a portal, fixed under the button: inside the bar it would sit under the
 * phone's sticky section tabs.
 */
export function ReactButton({ onReact, className }: { onReact: (r: ReactionId) => void; className: string }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  // The server drops anything past this allowance anyway: don't send what it would only drop.
  const bucket = useRef<Bucket>({ tokens: REACT_BURST, at: 0 });
  const id = useId();

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);

  const place = useCallback(() => {
    const r = button.current?.getBoundingClientRect();
    if (r) setAt({ top: Math.round(r.bottom + 6), right: Math.max(8, Math.round(window.innerWidth - r.right - 4)) });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    slip.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!slip.current?.contains(t) && !button.current?.contains(t)) close(false);
    };
    // The slip is pinned to the bar: if the page scrolls away under it, put it away.
    const scrolled = () => close(false);
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', scrolled, { passive: true });
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('scroll', scrolled);
      window.removeEventListener('resize', place);
    };
  }, [open, close, place]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      // Only the slip closes, not a dialog or anything else listening further up.
      e.stopPropagation();
      close(true);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      const items = [...(slip.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
      e.preventDefault();
    }
  };

  const send = (r: ReactionId) => {
    if (takeReactToken(bucket.current, Date.now())) onReact(r);
    close(true);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        onClick={() => (open ? close(false) : setOpen(true))}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label="React"
        title="React"
        data-testid="react-button"
      >
        <ReactionGlyph id="react" className="size-6" />
      </button>
      {open &&
        at &&
        createPortal(
          <div
            ref={slip}
            id={id}
            role="group"
            aria-label="Quick reactions"
            onKeyDown={onKey}
            style={{ top: at.top, right: at.right }}
            // A slip of paper torn off for the table to see: two rows on a phone, one on a wider screen.
            className="paper-slip fixed z-50 grid grid-cols-3 gap-1 p-1.5 sm:grid-cols-6"
          >
            {REACTION_ORDER.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => send(r)}
                data-testid={`react-${r}`}
                className="press flex min-h-12 min-w-[5.25rem] flex-col items-center justify-center gap-1 rounded-[2px] px-1.5 py-1 font-mono text-[11px] leading-none font-bold hover:bg-paper-2 focus-visible:bg-paper-2"
              >
                <ReactionGlyph id={r} className="size-5" />
                {REACTION_WORDS[r]}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
