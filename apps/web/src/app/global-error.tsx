'use client';

import { FireExtinguisher } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { Alibi } from '@/components/Mascot';
import { reportError } from '@/lib/report';

// Plain CSS (the app stylesheet may not have loaded) for Alibi's panic wobble and the copy
// easing in. All of it switches off when the phone asks for reduced motion.
const CSS = `
@keyframes ge-wobble { 0%, 60%, 100% { transform: rotate(0) } 10% { transform: rotate(-10deg) } 20% { transform: rotate(9deg) } 30% { transform: rotate(-7deg) } 40% { transform: rotate(5deg) } 50% { transform: rotate(-2deg) } }
@keyframes ge-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
@keyframes ge-spray { 0%, 100% { transform: rotate(-8deg) scale(1) } 50% { transform: rotate(6deg) scale(1.08) } }
.ge-alibi { display: inline-block; animation: ge-wobble 2.1s ease-in-out infinite; transform-origin: 50% 85% }
.ge-ext { display: inline-block; animation: ge-spray 0.9s ease-in-out infinite }
.ge-rise { animation: ge-rise 0.4s ease-out both }
@media (prefers-reduced-motion: reduce) { .ge-alibi, .ge-ext, .ge-rise { animation: none } }
`;

// Last-resort boundary (the root layout itself failed), so no app styles: keep it plain. The
// colours are the desk theme's (globals.css) written out: desk, ink, muted, red type, accent.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => reportError('react-root', error, error.digest), [error]);
  return (
    <html lang="en">
      <body style={{ background: '#0b0907', color: '#ece3d0', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '20vh 16px' }}>
        <style>{CSS}</style>
        <div aria-hidden style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 4 }}>
          <span className="ge-alibi">
            <Alibi size={100} mood="panic" title={null} />
          </span>
          <span className="ge-ext" style={{ color: '#e07a64' }}>
            <FireExtinguisher size={44} weight="bold" />
          </span>
        </div>
        <h1 className="ge-rise" style={{ animationDelay: '0.1s' }}>
          Something broke.
        </h1>
        <p className="ge-rise" style={{ color: '#a89a7c', animationDelay: '0.25s' }}>
          We’ve logged it. Reload to rejoin your room.
        </p>
        <button
          className="ge-rise"
          onClick={() => window.location.reload()}
          style={{ marginTop: 16, minHeight: 44, padding: '0 20px', borderRadius: 8, border: 0, background: '#a3322a', color: '#f3ebdd', fontWeight: 700, animationDelay: '0.4s' }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}
