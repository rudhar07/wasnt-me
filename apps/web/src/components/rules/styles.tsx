// Keyframes for the rules: the picture cards' looping icons, the trophy bounce and the
// first-timer glow on the How to play button. They only run when motion is welcome: never
// with the phone's reduced motion, and never with the in-app "Fewer animations".
const CSS = `
@keyframes wm-r-in { from { opacity: 0; translate: 0 12px; scale: .95; } }
@keyframes wm-r-tap { 0%, 60%, 100% { scale: 1; } 30% { scale: .8; translate: 0 2px; } }
@keyframes wm-r-ring { 0%, 25% { opacity: 0; scale: .6; } 35% { opacity: .9; } 70%, 100% { opacity: 0; scale: 1.5; } }
@keyframes wm-r-wiggle { 0%, 100% { rotate: 0deg; } 25% { rotate: -14deg; } 75% { rotate: 14deg; } }
@keyframes wm-r-bounce { 0%, 100% { translate: 0 0; } 40% { translate: 0 -6px; } 60% { translate: 0 0; scale: 1.08 .92; } }
@keyframes wm-r-spin { 0% { rotate: 0deg; } 60%, 100% { rotate: 360deg; } }
@keyframes wm-r-float { 0%, 100% { translate: 0 2px; } 50% { translate: 0 -4px; } }
@keyframes wm-r-pulse { 0%, 100% { scale: 1; } 15% { scale: 1.2; } 30% { scale: 1; } 45% { scale: 1.12; } }
@keyframes wm-r-slide { 0%, 100% { translate: -5px 0; } 50% { translate: 5px 0; } }
@keyframes wm-r-glow {
  0%, 100% { box-shadow: 0 0 0 0 rgb(255 90 54 / 0); }
  50% { box-shadow: 0 0 0 3px rgb(255 90 54 / .55), 0 0 22px 4px rgb(255 90 54 / .45); }
}
@media (prefers-reduced-motion: no-preference) {
  html:not([data-motion='reduced']) .wm-r-in { animation: wm-r-in .45s cubic-bezier(.2,.9,.25,1.25) backwards; }
  html:not([data-motion='reduced']) .wm-r-anim-tap { animation: wm-r-tap 1.6s ease-in-out infinite; }
  html:not([data-motion='reduced']) .wm-r-anim-wiggle { animation: wm-r-wiggle 1.3s ease-in-out infinite; }
  html:not([data-motion='reduced']) .wm-r-anim-bounce { animation: wm-r-bounce 1.3s ease-in-out infinite; }
  html:not([data-motion='reduced']) .wm-r-anim-spin { animation: wm-r-spin 2.2s cubic-bezier(.5,0,.3,1) infinite; }
  html:not([data-motion='reduced']) .wm-r-anim-float { animation: wm-r-float 2.4s ease-in-out infinite; }
  html:not([data-motion='reduced']) .wm-r-anim-pulse { animation: wm-r-pulse 1.5s ease-in-out infinite; }
  html:not([data-motion='reduced']) .wm-r-anim-slide { animation: wm-r-slide 1.6s ease-in-out infinite; }
  html:not([data-motion='reduced']) .wm-r-ring { animation: wm-r-ring 1.6s ease-out infinite; }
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
  box-shadow: 0 0 0 2px rgb(255 90 54 / .5);
}
`;

/** Drop in anywhere the rules' animations are used; React only adds it to the page once. */
export function RulesStyles() {
  return (
    <style href="wm-rules" precedence="default">
      {CSS}
    </style>
  );
}
