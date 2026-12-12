// The first-timer glow on the How to play button: a red ink halo that breathes until the
// manual has been opened once. It only runs when motion is welcome: never with the phone's
// reduced motion, and never with the in-app "Fewer animations".
const CSS = `
@keyframes wm-r-glow {
  0%, 100% { box-shadow: 0 0 0 0 rgb(200 40 30 / 0); }
  50% { box-shadow: 0 0 0 3px rgb(200 40 30 / .45), 0 0 18px 3px rgb(200 40 30 / .3); }
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-motion='reduced']) .wm-r-glow::before { animation: wm-r-glow 1.8s ease-in-out infinite; }
}
/* The glow lives on a pseudo-element and only animates box-shadow: the button itself never
   moves, so taps (and test robots waiting for it to hold still) land straight away. */
.wm-r-glow { position: relative; }
.wm-r-glow::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  box-shadow: 0 0 0 2px rgb(200 40 30 / .45);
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
