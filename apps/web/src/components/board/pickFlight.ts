/**
 * A picked card's name flies off the card up into its row's slot in the theory (the "· Priya"
 * beside the row's label), on a little arc. Plain DOM and one requestAnimationFrame loop: it
 * re-reads both ends every frame, so the board scrolling under it (the next row being brought
 * into view straight after a tap) never leaves it landing in the wrong place.
 */

type Pt = { x: number; y: number };

/** How long a flight takes, ms. Short: the pick itself is already shown on the card. */
export const FLIGHT_MS = 420;

/** Ease out, a quick launch that settles into the slot. */
export function easeOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

/**
 * Where the flying chip is at progress `t` (0..1, already eased) from `a` to `b`: a straight line
 * lifted into an arc whose height grows with the distance (capped), so a short hop stays small.
 */
export function flightPoint(a: Pt, b: Pt, t: number): Pt {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const lift = Math.min(60, dist * 0.35);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - lift * 4 * t * (1 - t) };
}

const centre = (r: DOMRect): Pt => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** On screen and not under something pinned over it (the turn note, the tabs, the action bar). */
export function inSight(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const { x, y } = centre(r);
  if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
  const hit = document.elementFromPoint(x, y);
  return !!hit && (el === hit || el.contains(hit));
}

/**
 * Send a small paper copy of `text` from `from` into `to`, then call `onLand`. Returns a function
 * that calls the flight off (no landing), or null when it can't fly (either end out of sight):
 * the caller then just pops the slot in place.
 */
export function flyPick(from: Element, to: Element, text: string, onLand: () => void): (() => void) | null {
  if (typeof window === 'undefined' || !inSight(to)) return null;
  const fromBox = from.getBoundingClientRect();
  if (fromBox.bottom < 0 || fromBox.top > window.innerHeight || !fromBox.width) return null;
  const chip = document.createElement('div');
  chip.setAttribute('aria-hidden', 'true');
  // A scrap of index card with the name written on it; paper in both themes.
  chip.className =
    'index-card pointer-events-none fixed top-0 left-0 z-[70] bg-panel px-1.5 py-0.5 font-hand text-base leading-none whitespace-nowrap text-ink shadow-[0_4px_8px_rgb(0_0_0/0.35)] will-change-transform';
  chip.textContent = text;
  const a0 = centre(fromBox);
  chip.style.transform = `translate(${a0.x}px, ${a0.y}px) translate(-50%, -50%) scale(1.15) rotate(-10deg)`;
  document.body.appendChild(chip);
  const start = performance.now();
  let raf = 0;
  const step = (now: number) => {
    const raw = (now - start) / FLIGHT_MS;
    const t = easeOut(raw);
    const a = centre(from.isConnected ? from.getBoundingClientRect() : fromBox);
    const b = centre(to.getBoundingClientRect());
    const p = flightPoint(a, b, t);
    // Leaves the card at card-label size and shrinks into the slot's smaller hand, with a spin.
    const scale = 1.15 - 0.35 * t;
    const rot = -10 * (1 - t) + 4 * Math.sin(t * Math.PI);
    chip.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${scale}) rotate(${rot}deg)`;
    chip.style.opacity = raw > 0.9 ? String(Math.max(0, (1 - raw) * 10)) : '1';
    if (raw >= 1) {
      chip.remove();
      onLand();
      return;
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(raf);
    chip.remove();
  };
}
