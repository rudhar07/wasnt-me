'use client';

import { Fingerprint } from '@phosphor-icons/react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from '../Mascot';
import { LoadingDots, splitEllipsis } from './LoadingDots';

// Specks of powder falling off the brush: horizontal drift and start delay.
const MOTES = [
  { left: '38%', top: '30%', dx: '-8px', delay: '0s' },
  { left: '55%', top: '42%', dx: '6px', delay: '0.35s' },
  { left: '46%', top: '58%', dx: '-4px', delay: '0.7s' },
  { left: '62%', top: '24%', dx: '10px', delay: '1.05s' },
  { left: '30%', top: '50%', dx: '4px', delay: '0.5s' },
];

/**
 * A wait (loading, connecting, joining a room) as a case file being worked on: a fingerprint
 * card under the lamp, a brush dusting the print up from the bottom while powder falls, and
 * DUSTING FOR PRINTS typed above what's actually happening. With fewer animations the print is
 * simply there and nothing moves.
 */
export function CaseLoader({ text = 'Loading…', children }: { text?: string; children?: React.ReactNode }) {
  const fewer = useFewerAnimations();
  const { base, dots } = splitEllipsis(text);
  return (
    <main className="desk-wood flex min-h-dvh w-full items-center justify-center px-4 py-8 [--spot-y:46%]">
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-5 text-center">
        {/* The print card, with Alibi peering over its corner with the magnifier. */}
        <div className="relative">
          <Alibi size={72} mood="smug" title={null} className="absolute -top-12 -right-8 z-0 rotate-12" />
          <div
            className="index-card relative z-10 flex w-52 flex-col items-center px-4 pt-2 pb-4"
            style={{ rotate: '-2deg' }}
          >
            <p aria-hidden className="flex h-[1.9rem] w-full items-center justify-between font-mono text-[11px] tracking-widest uppercase">
              <span>Exhibit A</span>
              <span>Right thumb</span>
            </p>
            <div aria-hidden className="relative mt-2 size-32">
              {/* Faint where the powder hasn't been yet, dark where it has. */}
              <Fingerprint weight="light" className="absolute inset-0 size-full opacity-15" />
              <Fingerprint weight="light" className={`absolute inset-0 size-full ${fewer ? '' : 'dust-reveal'}`} />
              {!fewer && (
                <>
                  {MOTES.map((m, i) => (
                    <span
                      key={i}
                      className="dust-mote absolute size-1 rounded-full bg-paper-ink/60"
                      style={{ left: m.left, top: m.top, animationDelay: m.delay, ['--dx' as string]: m.dx }}
                    />
                  ))}
                  {/* The brush: a handle and a fan of bristles, sweeping up the print. */}
                  <svg viewBox="0 0 40 80" className="dust-brush absolute top-0 left-1/3 h-20 w-10 origin-bottom">
                    <rect x="17" y="0" width="6" height="44" rx="3" fill="#5a3a1e" />
                    <rect x="15" y="42" width="10" height="8" rx="1.5" fill="#8d8a84" />
                    <path d="M15 50 L8 78 L32 78 L25 50 Z" fill="#2a2520" />
                  </svg>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-center gap-1">
          <p className="flex items-end font-display text-2xl tracking-wider text-ink uppercase sm:text-3xl">Dusting for prints
            {fewer ? '…' : <LoadingDots className="ml-0.5" />}
          </p>
          <p className="font-mono text-sm tracking-wide text-muted">
            {base}
            {dots && '…'}
          </p>
        </div>
        {children}
      </div>
    </main>
  );
}
