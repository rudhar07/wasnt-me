/**
 * Keeping a bit of the board in the part of the screen nothing is pinned over. A board scrolls
 * under bars that stay put (the tabs and the action bar on a phone, the turn note and the action
 * bar on a laptop), so a card the browser "scrolled into view" can still sit hidden under one.
 */

/** The nearest ancestor that scrolls (the board column on a laptop), else the page. */
function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/** Pinned bars that could cover `el`: sticky or fixed, as wide as half the scroller or more. */
function pinnedBars(el: HTMLElement, scroller: HTMLElement | null, minWidth: number): HTMLElement[] {
  const found = new Set<HTMLElement>();
  const look = (box: Element) => {
    for (const child of Array.from(box.children)) {
      if (!(child instanceof HTMLElement) || child.contains(el)) continue;
      const style = getComputedStyle(child);
      if (style.display === 'contents') {
        look(child);
        continue;
      }
      if ((style.position === 'sticky' || style.position === 'fixed') && child.getBoundingClientRect().width >= minWidth) found.add(child);
    }
  };
  // The scroller's own pinned children, then everything pinned beside the board's ancestors
  // (the page's tabs and the phone's action bar).
  for (let p = el.parentElement; p; p = p.parentElement) {
    look(p);
    if (p === document.body) break;
  }
  if (scroller) look(scroller);
  return [...found];
}

/** The strip of the scroller's height that no pinned bar covers, in viewport px. */
function clearBand(el: HTMLElement, scroller: HTMLElement | null): { top: number; bottom: number } {
  const box = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, width: window.innerWidth };
  let top = Math.max(0, box.top);
  let bottom = Math.min(window.innerHeight, box.bottom);
  const mid = (top + bottom) / 2;
  for (const bar of pinnedBars(el, scroller, box.width / 2)) {
    const r = bar.getBoundingClientRect();
    // Off screen, or a tall panel rather than a bar: not something to dodge.
    if (r.height === 0 || r.bottom <= top || r.top >= bottom || r.height > (bottom - top) / 2) continue;
    if ((r.top + r.bottom) / 2 < mid) top = Math.max(top, r.bottom);
    else bottom = Math.min(bottom, r.top);
  }
  return { top, bottom };
}

/**
 * Scrolls just enough that `el` sits clear of the pinned bars (with a little air). Taller than the
 * clear strip, its top goes first. Returns whether it had to move.
 */
export function bringClear(el: HTMLElement, { smooth = false, gap = 8 }: { smooth?: boolean; gap?: number } = {}): boolean {
  const scroller = scrollerOf(el);
  const band = clearBand(el, scroller);
  const r = el.getBoundingClientRect();
  let dy = 0;
  if (r.top < band.top + gap || r.height > band.bottom - band.top - 2 * gap) dy = r.top - (band.top + gap);
  else if (r.bottom > band.bottom - gap) dy = r.bottom - (band.bottom - gap);
  if (Math.abs(dy) < 1) return false;
  const behavior: ScrollBehavior = smooth ? 'smooth' : 'auto';
  if (scroller) scroller.scrollBy({ top: dy, behavior });
  else window.scrollBy({ top: dy, behavior });
  return true;
}
