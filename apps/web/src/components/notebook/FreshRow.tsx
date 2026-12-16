'use client';

/** How long a row stays lit (ms); the notebook takes the light away after this. */
export const FRESH_MS = 2400;

// Two slow pulses, then gone: opacity only, so the compositor runs it. The wash is faint enough that
// the greyest text on it keeps 4.5:1 (and left out while the row has the lighter pointed-at one); the cream lines along the row do the pointing. With Fewer
// animations it's simply there until the notebook takes it away.
const CSS = `
@keyframes wm-nb-fresh {
  0% { opacity: 0; }
  10%, 35% { opacity: 1; }
  50% { opacity: 0.35; }
  62%, 80% { opacity: 1; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-motion='reduced']) .wm-nb-fresh { animation: wm-nb-fresh ${FRESH_MS}ms ease-in-out both; }
}
`;

/** One cell's share of a lit-up notebook row ("look, this just changed"). Decoration only. */
export function FreshRow({ edge = false }: { edge?: boolean }) {
  return (
    <>
      <style href="wm-nb-fresh" precedence="default">
        {CSS}
      </style>
      <span
        aria-hidden
        data-fresh
        className={`wm-nb-fresh pointer-events-none absolute inset-0 border-y-2 border-cream bg-cream/6 [tr[data-linked]_&]:bg-transparent ${edge ? 'border-l-4' : ''}`}
      />
    </>
  );
}
