import { buzz } from './haptics';
import { prefersFewerAnimations } from './motionPref';

/** A refused tap: two quick soft knocks under the thumb (Android only, Vibration on). */
export const REFUSED_BUZZ = [14, 45, 14] as const;

/** The class that shakes a refused button side to side (globals.css; skipped with fewer animations). */
export const REFUSED_CLASS = 'wm-refused';

/** The shake now playing on a button, to stop before a fresh one starts. */
const stops = new WeakMap<HTMLElement, () => void>();

/**
 * Something the player can't do yet was tapped (Make theory with a row unpicked, Accuse with a
 * gap): the button shakes "no" and the phone gives a short buzz. The hint saying why is already
 * on screen; this only draws the eye to it. Starts over on every tap, even mid-shake.
 */
export function refuse(el: Element | null): void {
  buzz(REFUSED_BUZZ);
  if (!(el instanceof HTMLElement) || prefersFewerAnimations()) return;
  stops.get(el)?.();
  el.classList.remove(REFUSED_CLASS);
  // Read layout so removing and re-adding the class restarts the animation.
  void el.offsetWidth;
  el.classList.add(REFUSED_CLASS);
  // Its own shake ending, not an animation inside it (the label breathing, the fill).
  const onEnd = (e: AnimationEvent) => {
    if (e.target === el) done();
  };
  const done = () => {
    el.classList.remove(REFUSED_CLASS);
    el.removeEventListener('animationend', onEnd);
    window.clearTimeout(timer);
    stops.delete(el);
  };
  el.addEventListener('animationend', onEnd);
  // In case it never runs (hidden, reduced motion): don't leave it on.
  const timer = window.setTimeout(done, 600);
  stops.set(el, done);
}
