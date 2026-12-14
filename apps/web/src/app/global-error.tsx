'use client';

import { PathIcon } from '@/components/screens/PathIcon';

/** Phosphor's FireExtinguisher, bold. */
const EXTINGUISHER = 'M219.45,44.51,170.07,29.7,185,22.93A12,12,0,1,0,175,1.08l-41.78,19A84.09,84.09,0,0,0,52,104V208a12,12,0,0,0,24,0V180H92v52a20,20,0,0,0,20,20h48a20,20,0,0,0,20-20V104a44.08,44.08,0,0,0-32-42.32V48.13L212.55,67.5A11.81,11.81,0,0,0,216,68a12,12,0,0,0,3.45-23.49ZM76,156V104a60.1,60.1,0,0,1,48-58.79V61.68A44.06,44.06,0,0,0,92,104v52Zm40,72V180h40v48Zm40-124v52H116V104a20,20,0,0,1,40,0Z';
import { useEffect } from 'react';
import { Alibi } from '@/components/Mascot';
import { useFewerAnimations } from '@/lib/motionPref';
import { CREAM, RED, RED_LIGHT } from '@/lib/palette';
import { reportError } from '@/lib/report';

// Last-resort boundary (the root layout itself failed), so no app styles and no web fonts: the
// desk is drawn here in plain CSS with the theme's colours written out (globals.css): the dark
// desk under the lamp, a charcoal file taped to it, typewriter-ish type, the one evidence red.
// Alibi's panic wobble and the copy easing in switch off with Fewer animations or when the phone
// asks for reduced motion.
const CSS = `
@keyframes ge-wobble { 0%, 60%, 100% { transform: rotate(0) } 10% { transform: rotate(-10deg) } 20% { transform: rotate(9deg) } 30% { transform: rotate(-7deg) } 40% { transform: rotate(5deg) } 50% { transform: rotate(-2deg) } }
@keyframes ge-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
@keyframes ge-spray { 0%, 100% { transform: rotate(-8deg) scale(1) } 50% { transform: rotate(6deg) scale(1.08) } }
.ge-alibi { display: inline-block; animation: ge-wobble 2.1s ease-in-out infinite; transform-origin: 50% 85% }
.ge-ext { display: inline-block; animation: ge-spray 0.9s ease-in-out infinite }
.ge-rise { animation: ge-rise 0.4s ease-out both }
.ge-home:hover { color: #ece3d0 }
@media (prefers-reduced-motion: reduce) { .ge-alibi, .ge-ext, .ge-rise { animation: none } }
.ge-still .ge-alibi, .ge-still .ge-ext, .ge-still .ge-rise { animation: none }
`;

const TYPE = "'Courier New', Courier, ui-monospace, monospace";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => reportError('react-root', error, error.digest), [error]);
  // The layout that marks the page for Fewer animations is what failed, so ask here.
  const still = useFewerAnimations();
  return (
    <html lang="en">
      <body
        className={still ? 'ge-still' : undefined}
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
          boxSizing: 'border-box',
          background: 'radial-gradient(ellipse 70% 55% at 50% 30%, rgb(240 200 140 / 0.1), transparent 70%), #0b0907',
          color: CREAM,
          fontFamily: TYPE,
          textAlign: 'center',
        }}
      >
        <style>{CSS}</style>
        <main
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 360,
            padding: '32px 20px 24px',
            borderRadius: 2,
            background: '#1b1612',
            boxShadow: '0 1px 0 rgb(255 255 255 / 0.04) inset, 0 10px 30px rgb(0 0 0 / 0.55)',
            rotate: '1deg',
          }}
        >
          <span
            aria-hidden
            style={{ position: 'absolute', top: -12, left: '50%', width: 96, height: 24, translate: '-50% 0', rotate: '2deg', background: 'rgb(207 194 165 / 0.35)' }}
          />
          <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 4 }}>
            <span className="ge-alibi">
              <Alibi size={100} mood="panic" title={null} />
            </span>
            <span className="ge-ext" style={{ color: RED_LIGHT }}>
              {/* No app styles here: sized inline. */}
              <PathIcon d={EXTINGUISHER} size={44} />
            </span>
          </div>
          <h1
            className="ge-rise"
            style={{ margin: '16px 0 8px', fontFamily: "Impact, 'Arial Narrow', sans-serif", fontWeight: 400, fontSize: 30, letterSpacing: '0.04em', textTransform: 'uppercase', animationDelay: '0.1s' }}
          >
            Something broke.
          </h1>
          <p className="ge-rise" style={{ margin: 0, color: '#a89a7c', lineHeight: 1.5, animationDelay: '0.25s' }}>
            We’ve logged it. Reload to rejoin your room.
          </p>
          <button
            className="ge-rise"
            onClick={() => window.location.reload()}
            style={{ marginTop: 20, minHeight: 44, padding: '0 24px', borderRadius: 4, border: 0, background: RED, color: CREAM, fontFamily: TYPE, fontSize: 16, fontWeight: 700, cursor: 'pointer', animationDelay: '0.4s' }}
          >
            Reload
          </button>
          {/* If reloading the room keeps breaking: a way out to the start page. */}
          <p className="ge-rise" style={{ margin: '8px 0 0', animationDelay: '0.5s' }}>
            <a
              href="/"
              className="ge-home"
              style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 12px', color: '#a89a7c', textDecoration: 'underline dotted', textUnderlineOffset: 4 }}
            >
              Back to start
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
