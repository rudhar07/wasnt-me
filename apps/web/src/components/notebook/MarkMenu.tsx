'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MARK_LABEL, type Mark } from '@/lib/notebook';
import { MarkGlyph } from './MarkGlyph';

/** The four choices, in tap order, each with a short word under its glyph. */
const CHOICES: [Mark, string, string][] = [
  ['x', 'No', 'text-accent-text'],
  ['check', 'Has', 'text-ok'],
  ['maybe', 'Maybe', 'text-warn'],
  ['', 'Clear', 'text-muted'],
];

const W = 4 * 56 + 12;
const H = 76;

/**
 * Hold a notebook cell (or right-click it) for this: every mark at once, big enough for a thumb,
 * so a phone player can put down the one they mean in one go instead of tapping round the cycle.
 * Opens over the cell, kept inside the screen. Escape, a tap outside or a pick closes it, and
 * focus goes back to the cell.
 */
export function MarkMenu({
  anchor,
  label,
  current,
  onPick,
  onClose,
}: {
  anchor: HTMLElement;
  label: string;
  current: Mark;
  onPick: (m: Mark) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - W / 2), vw - W - 8);
    // Above the cell when there's room (the thumb is below it), else below.
    const top = r.top - H - 6 >= 8 ? r.top - H - 6 : Math.min(r.bottom + 6, vh - H - 8);
    setPos({ left, top });
  }, [anchor]);

  // Start on the mark the cell has, so arrows move from there.
  useEffect(() => {
    if (!pos) return;
    const items = box.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]');
    const i = Math.max(0, CHOICES.findIndex(([m]) => m === current));
    items?.[i]?.focus({ preventScroll: true });
  }, [pos]);

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) close(false);
    };
    // Scrolling the notebook would leave it floating over the wrong cell.
    const scrolled = () => close(false);
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('scroll', scrolled, true);
    window.addEventListener('resize', scrolled);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('scroll', scrolled, true);
      window.removeEventListener('resize', scrolled);
    };
  });

  const close = (refocus: boolean) => {
    if (refocus && anchor.isConnected) anchor.focus({ preventScroll: true });
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = Array.from(box.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (j: number) => items[(j + items.length) % items.length]?.focus();
    if (e.key === 'Escape') close(true);
    else if (e.key === 'Tab') close(true);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return createPortal(
    <div
      ref={box}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className="paper fixed z-[60] flex gap-1 rounded-sm border-2 border-ink/40 p-1.5 select-none"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width: W }}
    >
      {CHOICES.map(([m, word, tone]) => (
        <button
          key={m || 'blank'}
          type="button"
          role="menuitemradio"
          aria-checked={m === current}
          aria-label={MARK_LABEL[m]}
          tabIndex={-1}
          onClick={() => {
            onPick(m);
            close(true);
          }}
          className={`press flex h-16 w-14 flex-col items-center justify-center gap-0.5 rounded-sm font-ui text-[12px] font-bold hover:bg-ink/10 focus-visible:bg-ink/10 ${tone} ${m === current ? 'bg-ink/10 ring-2 ring-ink/40' : ''}`}
        >
          <MarkGlyph mark={m} className="size-8" />
          <span className="text-ink">{word}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
