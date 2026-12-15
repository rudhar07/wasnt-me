/**
 * Low-power mode: on a slow phone the page drops its costliest purely decorative effect, the
 * frosted-glass blur behind the bars and dialogs (redrawn on every frame anything moves behind
 * it), and keeps everything else. Marked on <html> as data-power="low" for CSS (globals.css).
 *
 * It comes on when the phone says it is small (4 GB of memory or less, or 4 cores or fewer), or
 * when the page keeps stalling: several long frames close together. Once on it stays on for the
 * tab's life. `localStorage['wm:low-power']` = 'on' / 'off' forces it either way (for testing).
 */

export const LOW_POWER_KEY = 'wm:low-power';
const SESSION_KEY = 'wm:low-power-seen';

/** A frame (or task) this long counts as a stall. */
const STALL_MS = 100;
/** This many stalls inside WINDOW_MS turns low-power mode on. */
const STALLS = 6;
const WINDOW_MS = 15_000;
/** The first moments after a load are busy on any phone (fonts, the first render): not counted. */
const GRACE_MS = 4000;

type Nav = { deviceMemory?: number; hardwareConcurrency: number };

/** What the device says about itself, before anything has run. Used by the inline head script too. */
export function smallDevice(nav: Nav): boolean {
  return (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) || (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4);
}

function forced(): 'on' | 'off' | null {
  try {
    const v = localStorage.getItem(LOW_POWER_KEY);
    return v === 'on' || v === 'off' ? v : null;
  } catch {
    return null;
  }
}

function setLow(on: boolean): void {
  if (on) document.documentElement.dataset.power = 'low';
  else delete document.documentElement.dataset.power;
}

/** Decide now, then watch for stalls. Returns a cleanup. */
export function startLowPower(): () => void {
  if (typeof window === 'undefined') return () => {};
  const force = forced();
  if (force) {
    setLow(force === 'on');
    return () => {};
  }
  let seen = false;
  try {
    seen = sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {}
  if (seen || smallDevice(navigator)) {
    setLow(true);
    return () => {};
  }
  const types = PerformanceObserver.supportedEntryTypes ?? [];
  const type = types.includes('long-animation-frame') ? 'long-animation-frame' : types.includes('longtask') ? 'longtask' : null;
  if (!type) return () => {};
  const stalls: number[] = [];
  const observer = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.duration < STALL_MS || e.startTime < GRACE_MS) continue;
      stalls.push(e.startTime);
      while (stalls.length && stalls[0]! < e.startTime - WINDOW_MS) stalls.shift();
      if (stalls.length >= STALLS) {
        setLow(true);
        try {
          sessionStorage.setItem(SESSION_KEY, '1');
        } catch {}
        observer.disconnect();
        return;
      }
    }
  });
  try {
    observer.observe({ type, buffered: false });
  } catch {
    return () => {};
  }
  return () => observer.disconnect();
}

/** The same first decision as an inline <head> script, so a small phone never paints the blur. */
export const LOW_POWER_HEAD_SCRIPT = `try{var f=localStorage.getItem("${LOW_POWER_KEY}"),n=navigator;if(f==="on"||(f!=="off"&&(sessionStorage.getItem("${SESSION_KEY}")==="1"||(n.deviceMemory!==void 0&&n.deviceMemory<=4)||(n.hardwareConcurrency>0&&n.hardwareConcurrency<=4))))document.documentElement.setAttribute("data-power","low")}catch(e){}`;
