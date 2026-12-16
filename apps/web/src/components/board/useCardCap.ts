'use client';

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** A card's size of choice at the least (px): below it, the board first tries smaller cards that fit... */
const MIN_CARD = 80;
/** ...down to this (px), where every label still reads; below it the board scrolls instead. */
const FLOOR = 64;
/** Gap between two categories side by side (px): the wrapper's gap-x-6. */
const COL_GAP = 24;

const px = (v: string) => parseFloat(v) || 0;

/** How the rows are laid out on a laptop or bigger. */
type Fit = {
  /** Categories side by side (2 or 3) or one under another (1). With 3, a fourth category gets the
   *  next band to itself, across the whole board. */
  cols: Cols;
  /** Cards per line in a six-card row. */
  across: 6 | 3;
  /** Cards per line in a four-card row. */
  four: 4 | 2;
  /** Cards per line in a five-card row (Even deal's spare When). */
  five: 5 | 3;
  /** Cards per line in a seven-card row (Even deal's spares). */
  seven: 7 | 4;
  card: number;
};

type Cols = 1 | 2 | 3;

/** Whether row i of count sits alone in the last band and spans the whole board (three across only). */
const spans = (cols: Cols, i: number, count: number) => cols === 3 && i === count - 1 && count % 3 === 1;

/** What a row is made of, measured off the board as it stands. */
type Row = { n: number; label: number };

/**
 * On a laptop or bigger, picks the layout that gives the biggest cards which still let the whole
 * board fit its column's height: categories one under another or two side by side, six cards to a
 * line or three, or (on a very wide screen) three categories side by side. Measured from what is really there: the pinned turn note, the case report, the
 * current theory's index card, My theories (folded), the action bar, each row's label and each
 * card's caption. When nothing fits even at MIN_CARD, it takes the layout that leaves the least
 * to scroll, at MIN_CARD.
 *
 * Sets data-fit (1, 2 or 3 columns), --across, --four, --five, --seven and --card-cap on the rows' wrapper.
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
      clear(wrap);
      return;
    }
    // A couple of passes: a card's caption can wrap (or stop wrapping) at the new size.
    for (let pass = 0; pass < 3; pass++) {
      const fit = choose(section, frame, cork, wrap);
      if (!fit) return;
      if (!apply(wrap, fit)) return;
    }
  };

  // Each render (a theory card coming or going, My theories appearing, a new game).
  useLayoutEffect(() => fitRef.current());

  // The window, the log's grip, the turn note or the action bar changing size, or the case report
  // and theory card above the rows (the theory card folds and unfolds on its own).
  useEffect(() => {
    const frame = frameRef.current;
    const section = frame?.parentElement;
    const wrap = wrapRef.current;
    const cork = wrap?.parentElement;
    if (!frame || !section) return;
    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => fitRef.current());
    };
    const ro = new ResizeObserver(fit);
    ro.observe(section);
    for (const el of section.children) if (el !== frame) ro.observe(el);
    if (cork && cork.firstElementChild && cork.firstElementChild !== wrap) ro.observe(cork.firstElementChild);
    // Fonts landing change every label's height.
    document.fonts?.ready.then(fit).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [frameRef, wrapRef]);
}

function clear(wrap: HTMLElement) {
  for (const p of ['--card-cap', '--across', '--four', '--five', '--seven']) wrap.style.removeProperty(p);
  delete wrap.dataset.fit;
}

/** Puts a layout on the wrapper; false when it was already there. */
function apply(wrap: HTMLElement, fit: Fit): boolean {
  const next = { cap: `${fit.card}px`, across: String(fit.across), four: String(fit.four), five: String(fit.five), seven: String(fit.seven), cols: String(fit.cols) };
  const same =
    wrap.style.getPropertyValue('--card-cap') === next.cap &&
    wrap.style.getPropertyValue('--across') === next.across &&
    wrap.style.getPropertyValue('--four') === next.four &&
    wrap.style.getPropertyValue('--five') === next.five &&
    wrap.style.getPropertyValue('--seven') === next.seven &&
    wrap.dataset.fit === next.cols;
  if (same) return false;
  wrap.style.setProperty('--card-cap', next.cap);
  wrap.style.setProperty('--across', next.across);
  wrap.style.setProperty('--four', next.four);
  wrap.style.setProperty('--five', next.five);
  wrap.style.setProperty('--seven', next.seven);
  wrap.dataset.fit = next.cols;
  return true;
}

function choose(section: HTMLElement, frame: HTMLElement, cork: HTMLElement, wrap: HTMLElement): Fit | null {
  const sr = section.getBoundingClientRect();
  const wr = wrap.getBoundingClientRect();
  const corkStyle = getComputedStyle(cork);
  // Everything above the rows (turn note, case report, theory card), in the column's own scrolled coordinates.
  const above = wr.top - sr.top - section.clientTop + section.scrollTop;
  // Below the rows on the cork: My theories, counted folded (opened, the column scrolls).
  let below = 0;
  let last = cork.lastElementChild as HTMLElement | null;
  // Not the line for screen readers after it: out of the flow, it sits at the cork's top, so the
  // room below came out hugely negative and every card grew to fill the width.
  while (last && getComputedStyle(last).position === 'absolute') last = last.previousElementSibling as HTMLElement | null;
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
  // A pixel spare, so rounding never leaves a 1px scroll.
  const avail = section.clientHeight - above - below - 1;

  const sets = [...wrap.querySelectorAll<HTMLElement>(':scope > fieldset')];
  if (!sets.length) return null;
  const rows: Row[] = [];
  // A card's height is its picture (`ratio` of its width: square, or wider than tall on a short
  // laptop) plus `extra`: the pin's room, the padding and the caption.
  let ratio = 1;
  let extra = 0;
  let gx = 0;
  let gy = 0;
  for (const set of sets) {
    const grid = set.querySelector<HTMLElement>('.board-grid');
    if (!grid || !grid.children.length) continue;
    const gs = getComputedStyle(grid);
    gx = px(gs.columnGap);
    gy = px(gs.rowGap);
    // The label above the cards: from the row's top to its cards' (a row beside a taller one stretches, so not its height).
    rows.push({ n: grid.children.length, label: grid.getBoundingClientRect().top - set.getBoundingClientRect().top });
    const pic = grid.querySelector<HTMLElement>('[data-art] > span');
    if (pic?.offsetWidth) ratio = pic.offsetHeight / pic.offsetWidth;
    for (const item of grid.children as HTMLCollectionOf<HTMLElement>) extra = Math.max(extra, item.offsetHeight - ratio * item.offsetWidth);
  }
  if (!rows.length) return null;
  const bandGap = px(getComputedStyle(wrap).rowGap);
  const width = wrap.clientWidth;

  /** Cards per line for a row of n cards in a column colW wide, at card width w. */
  const perLine = (n: number, across: 6 | 3, colW: number, w: number) => {
    if (n === 6) return across;
    // Seven (Even deal's spare in a six-card row): all on one line with six across, else four and three.
    if (n > 6) return across === 6 ? n : Math.ceil(n / 2);
    // A short row (four or five cards) goes on one line, or two lines where three cards to a line is all that fits.
    if (across === 6 || n * w + (n - 1) * gx <= colW) return n;
    return Math.ceil(n / 2);
  };

  /** Height of the rows in a layout at card width w, or Infinity when the cards don't fit across. */
  const colWidth = (cols: Cols) => (width - (cols - 1) * COL_GAP) / cols;
  const height = (cols: Cols, across: 6 | 3, w: number) => {
    const cardH = ratio * w + extra;
    const hs: number[] = [];
    for (const [i, r] of rows.entries()) {
      const colW = spans(cols, i, rows.length) ? width : colWidth(cols);
      const k = perLine(r.n, across, colW, w);
      if (k * w + (k - 1) * gx > colW + 0.5) return Infinity;
      const lines = Math.ceil(r.n / k);
      hs.push(r.label + lines * cardH + (lines - 1) * gy);
    }
    // Side by side, rows pair up into bands as tall as the taller of the two.
    const bands: number[] = [];
    for (let i = 0; i < hs.length; i += cols) bands.push(Math.max(...hs.slice(i, i + cols)));
    return bands.reduce((a, b) => a + b, 0) + (bands.length - 1) * bandGap;
  };

  const layouts: [Cols, 6 | 3][] = [
    [1, 6],
    [2, 6],
    [1, 3],
    [2, 3],
    // Very wide screens: Who, How and Where side by side, When (if on) across the band below.
    [3, 3],
  ];
  const fitFor = (cols: Cols, across: 6 | 3, w: number): Fit => {
    // Every short row lays out the same: where one spans the board (three across), at its width.
    const colFor = (n: number) => {
      const i = rows.findIndex((r) => r.n === n);
      return i >= 0 && spans(cols, i, rows.length) ? width : colWidth(cols);
    };
    return {
      cols,
      across,
      card: w,
      four: perLine(4, across, colFor(4), w) === 4 ? 4 : 2,
      five: perLine(5, across, colFor(5), w) === 5 ? 5 : 3,
      seven: across === 6 ? 7 : 4,
    };
  };

  /** The biggest card that fits, over every layout, never under min. */
  const biggest = (min: number) => {
    let best: Fit | null = null;
    for (const [cols, across] of layouts) {
      for (let w = Math.floor(width); w >= min && (!best || w > best.card); w--) {
        if (height(cols, across, w) <= avail) {
          best = fitFor(cols, across, w);
          break;
        }
      }
    }
    return best;
  };
  const fit = biggest(MIN_CARD) ?? biggest(FLOOR);
  if (fit) return fit;
  // Nothing fits: whichever layout leaves the least below the fold, its cards MIN_CARD where they
  // fit across, else as wide as fit (not under FLOOR).
  let least: { fit: Fit; h: number } | null = null;
  for (const [cols, across] of layouts) {
    for (let w = MIN_CARD; w >= FLOOR; w--) {
      const h = height(cols, across, w);
      if (h === Infinity) continue;
      if (h < (least?.h ?? Infinity)) least = { fit: fitFor(cols, across, w), h };
      break;
    }
  }
  return least?.fit ?? null;
}
