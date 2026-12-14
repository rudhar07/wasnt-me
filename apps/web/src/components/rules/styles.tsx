// The first-timer glow on the How to play button: a red ink halo that breathes until the
// manual has been opened once. It only runs when motion is welcome: never with the phone's
// reduced motion, and never with the in-app "Fewer animations".
const CSS = `
@keyframes wm-r-glow {
  0%, 100% { opacity: 0; }
  50% { opacity: 1; }
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-motion='reduced']) .wm-r-glow::after { animation: wm-r-glow 1.8s ease-in-out infinite; }
}
/* The glow lives on pseudo-elements: a steady ring on ::before, and on ::after the full glow
   painted once, whose opacity breathes (compositor only, nothing repainted per frame). The
   button itself never moves, so taps (and test robots waiting for it to hold still) land
   straight away. */
.wm-r-glow { position: relative; }
.wm-r-glow::before,
.wm-r-glow::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}
.wm-r-glow::before { box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-red) 45%, transparent); }
.wm-r-glow::after {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-red) 45%, transparent), 0 0 18px 3px color-mix(in srgb, var(--color-red) 30%, transparent);
  opacity: 0;
}
`;

/** Drop in anywhere the glow is used; React only adds it to the page once. */
export function RulesStyles() {
  return (
    <style href="wm-rules" precedence="default">
      {CSS}
    </style>
  );
}
