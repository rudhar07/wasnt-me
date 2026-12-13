'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** Smallest a capped card gets (px): any smaller and the labels stop fitting, so the board scrolls instead. */
const MIN_CARD = 80;

const px = (v: string) => parseFloat(v) || 0;

/**
 * On a laptop or bigger, caps every card (as --card-cap on the rows' wrapper) at the size that lets
 * the whole board fit its column's height, measured from what is really there: the pinned turn note,
 * the case report, the current theory's index card, My theories (folded), the action bar, each row's
 * label and caption. Never under MIN_CARD: then the column scrolls.
 */
export function useCardCap(frameRef: RefObject<HTMLElement | null>, wrapRef: RefObject<HTMLElement | null>) {
  const fitRef = useRef<() => void>(() => {});

  fitRef.current = () => {
    const frame = frameRef.current;
    const wrap = wrapRef.current;
    const section = frame?.parentElement;
    const cork = wrap?.parentElement;
    if (!frame || !wrap || !section || !cork) return;
    if (!window.matchMedia('(min-width: 64rem)').matches || !section.clientHeight) {
      wrap.style.removeProperty('--card-cap');
      return;
    }
    // A couple of passes: a card's caption can wrap (or stop wrapping) at the new size.
    for (let pass = 0; pass < 3; pass++) {
      const cap = measure(section, frame, cork, wrap);
      if (cap === null) return;
      const next = `${cap}px`;
      if (wrap.style.getPropertyValue('--card-cap') === next) return;
      wrap.style.setProperty('--card-cap', next);
    }
  };

  function measure(section: HTMLElement, frame: HTMLElement, cork: HTMLElement, wrap: HTMLElement): number | null {
    const sr = section.getBoundingClientRect();
    const wr = wrap.getBoundingClientRect();
    const corkStyle = getComputedStyle(cork);
    // Everything above the rows (turn note, case report, theory card), in the column's own scrolled coordinates.
    const above = wr.top - sr.top - section.clientTop + section.scrollTop;
    // Below the rows on the cork: My theories, counted folded (opened, the column scrolls).
    let below = 0;
    const last = cork.lastElementChild as HTMLElement | null;
    if (last && last !== wrap) {
      below = last.getBoundingClientRect().bottom - wr.bottom;
      if (last instanceof HTMLDetailsElement && last.open) {
        const summary = last.querySelector('summary');
        below -= last.offsetHeight - (summary?.offsetHeight ?? 0);
      }
    }
    const frameStyle = getComputedStyle(frame);
    below += px(corkStyle.paddingBottom) + px(corkStyle.borderBottomWidth) + px(frameStyle.paddingBottom) + px(frameStyle.borderBottomWidth);
    // The column's own pieces after the board (the action bar), with the gaps between them.
    const sectionStyle = getComputedStyle(section);
    const sectionGap = px(sectionStyle.rowGap);
    for (let el = frame.nextElementSibling as HTMLElement | null; el; el = el.nextElementSibling as HTMLElement | null) {
      if (getComputedStyle(el).display === 'none') continue;
      below += el.offsetHeight + sectionGap;
    }
    below += px(sectionStyle.paddingBottom);
    const avail = section.clientHeight - above - below;

    const sets = [...wrap.querySelectorAll<HTMLElement>(':scope > fieldset')];
    if (!sets.length) return null;
    // Rows side by side share a band.
    const bands = new Set(sets.map((f) => f.offsetTop)).size;
    const bandH = (avail - (bands - 1) * px(getComputedStyle(wrap).rowGap)) / bands;
    let card = Infinity;
    for (const set of sets) {
      const grid = set.querySelector<HTMLElement>('.board-grid');
      if (!grid || !grid.children.length) continue;
      const items = [...grid.children] as HTMLElement[];
      const lines = new Set(items.map((i) => i.offsetTop)).size;
      // The label above the cards, and how much taller than wide a card is (its caption).
      const label = set.offsetHeight - grid.offsetHeight;
      const extra = Math.max(...items.map((i) => i.offsetHeight - i.offsetWidth));
      card = Math.min(card, (bandH - label - (lines - 1) * px(getComputedStyle(grid).rowGap)) / lines - extra);
    }
    if (!Number.isFinite(card)) return null;
    return Math.max(MIN_CARD, Math.floor(card));
  }

  // Each render (a theory card coming or going, My theories appearing, a new game).
  useLayoutEffect(() => fitRef.current());

  // The window, the log's grip, the turn note or the action bar changing size.
  useEffect(() => {
    const frame = frameRef.current;
    const section = frame?.parentElement;
    if (!frame || !section) return;
    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => fitRef.current());
    };
    const ro = new ResizeObserver(fit);
    ro.observe(section);
    for (const el of section.children) if (el !== frame) ro.observe(el);
    // Fonts landing change every label's height.
    document.fonts?.ready.then(fit).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [frameRef]);
}
