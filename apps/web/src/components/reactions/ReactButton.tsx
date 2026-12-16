'use client';

import type { ReactionId } from '@wasnt-me/server/protocol';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ReactionGlyph } from './ReactionGlyph';
import { pageBucket, REACTION_ORDER, REACTION_WORDS, takeReactToken } from './store';

/** How long "one at a time" stays on the slip after a tap the allowance didn't cover. */
const EASY_MS = 1_500;

/**
 * The "react" button (top bar, lobby photo, incident report): one tap lays out the reactions on a
 * paper slip just below it, one tap on a reaction sends it and puts the slip away (or, with the
 * allowance spent for a moment, keeps it up and says so). Escape, Tab or a tap anywhere else
 * puts it away too, and focus goes back to the button. Arrow keys move along the slip.
 *
 * The slip hangs in a portal, fixed under the button: inside the bar it would sit under the
 * phone's sticky section tabs.
 */
export function ReactButton({
  onReact,
  className,
  label,
  testId = 'react-button',
}: {
  onReact: (r: ReactionId) => void;
  className: string;
  label?: string;
  /** The report's button needs its own: the top bar's stays on the page underneath it. */
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  // Out of reactions for a moment: the slip stays up and says so, instead of a tap that does nothing.
  const [easy, setEasy] = useState(false);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    setEasy(false);
    if (refocus) button.current?.focus();
  }, []);

  const place = useCallback(() => {
    const r = button.current?.getBoundingClientRect();
    if (r) setAt({ top: Math.round(r.bottom + 6), right: Math.max(8, Math.round(window.innerWidth - r.right - 4)) });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  // Lined up with the button's right edge, the slip can run off the left of a narrow phone (the
  // button sits well in from the right of the top bar or the report): slide it back on screen.
  useLayoutEffect(() => {
    const left = slip.current?.getBoundingClientRect().left;
    if (!open || !at || left === undefined || left >= 8) return;
    setAt({ ...at, right: Math.max(8, at.right - (8 - left)) });
  }, [open, at]);

  // Into the slip once it's on the page: the first time it opens, it's drawn only after the button
  // has been measured, and focus left on the button meant Escape and the arrows did nothing.
  const placed = open && at !== null;
  useEffect(() => {
    if (placed) slip.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [placed]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!slip.current?.contains(t) && !button.current?.contains(t)) close(false);
    };
    // The slip is pinned under the button: if a scroll carries the button away, put it away. Any
    // scroll counts, not just the page's (the incident report scrolls inside itself), but only
    // one that moves the button (a log scrolling to its newest line leaves the slip be).
    const from = button.current?.getBoundingClientRect().top;
    const scrolled = () => {
      if (button.current?.getBoundingClientRect().top !== from) close(false);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', scrolled, { capture: true, passive: true });
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', scrolled, { capture: true });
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

  useEffect(() => {
    if (!easy) return;
    const t = window.setTimeout(() => setEasy(false), EASY_MS);
    return () => window.clearTimeout(t);
  }, [easy]);

  const send = (r: ReactionId) => {
    // The server drops anything past this allowance anyway: don't send what it would only drop.
    if (!takeReactToken(pageBucket, Date.now())) {
      setEasy(true);
      return;
    }
    onReact(r);
    close(true);
  };

  // Focus gone somewhere else (a dialog that just opened takes it, say): the slip goes too, or it
  // floats on over that dialog with its buttons still live.
  const onBlur = (e: React.FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (to && !slip.current?.contains(to) && !button.current?.contains(to)) close(false);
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
        aria-label={label ? undefined : 'React'}
        title="React"
        data-testid={testId}
      >
        <ReactionGlyph id="react" className={label ? 'size-5' : 'size-6'} />
        {label}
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
            onBlur={onBlur}
            style={{ top: at.top, right: at.right }}
            // A slip of paper torn off for the table to see: two rows on a phone, one on a wider screen.
            className="paper-slip fixed z-50 grid w-max max-w-[calc(100vw-1rem)] grid-cols-3 gap-1 p-1.5 sm:grid-cols-6"
          >
            {REACTION_ORDER.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => send(r)}
                data-testid={`react-${r}`}
                className="press flex min-h-12 min-w-[5.25rem] flex-col items-center justify-center gap-1 rounded-sm px-1.5 py-1 font-mono text-[11px] leading-none font-bold hover:bg-paper-2 focus-visible:bg-paper-2"
              >
                <ReactionGlyph id={r} className="size-5" />
                {REACTION_WORDS[r]}
              </button>
            ))}
            {/* Always there (a live region has to be in place before it speaks); empty, it takes back the grid's gap. */}
            <p role="status" className={`col-span-full text-center font-mono text-[11px] leading-tight ${easy ? 'py-0.5' : '-mt-1'}`}>
              {easy ? 'Easy… one at a time.' : ''}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
