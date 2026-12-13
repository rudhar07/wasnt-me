/**
 * Keeping Alibi (and his speech bubbles) off the things players tap. Everything here looks at
 * what is actually painted under a box, so a card scrolled out of its clipped panel doesn't count.
 */

/**
 * Anything a player can tap or type into, and the cards in their hand: those aren't buttons, but
 * a phone's Hand tab is the only place to read them, so he gets out of their way too.
 */
const CONTROL =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="slider"], [role="link"], [role="menuitem"], [data-card]';

export type Rect = { left: number; top: number; right: number; bottom: number };

/**
 * Whether any control is showing under this box (sampled every `step` px, edges included).
 * `self` and everything inside it is looked through, so Alibi never counts himself.
 */
export function coversControl(rect: Rect, self: Element | null, step = 16): boolean {
  if (typeof document === 'undefined') return false;
  const l = Math.max(0, rect.left + 2);
  const r = Math.min(window.innerWidth - 1, rect.right - 2);
  const t = Math.max(0, rect.top + 2);
  const b = Math.min(window.innerHeight - 1, rect.bottom - 2);
  if (r <= l || b <= t) return false;
  const nx = Math.max(2, Math.ceil((r - l) / step) + 1);
  const ny = Math.max(2, Math.ceil((b - t) / step) + 1);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x = l + ((r - l) * i) / (nx - 1);
      const y = t + ((b - t) * j) / (ny - 1);
      const top = document.elementsFromPoint(x, y).find((el) => !self?.contains(el));
      if (top?.closest(CONTROL)) return true;
    }
  }
  return false;
}

/** Whether a box fits on screen with a small margin. */
export function onScreen(rect: Rect, margin = 4): boolean {
  return rect.left >= margin && rect.top >= margin && rect.right <= window.innerWidth - margin && rect.bottom <= window.innerHeight - margin;
}
