'use client';

import { useFewerAnimations } from '@/lib/motionPref';
import { Alibi } from '../Mascot';
import { LoadingDots, splitEllipsis } from './LoadingDots';
import { PathIcon } from './PathIcon';

// Specks of powder falling off the brush: horizontal drift and start delay.
const MOTES = [
  { left: '38%', top: '30%', dx: '-8px', delay: '0s' },
  { left: '55%', top: '42%', dx: '6px', delay: '0.35s' },
  { left: '46%', top: '58%', dx: '-4px', delay: '0.7s' },
  { left: '62%', top: '24%', dx: '10px', delay: '1.05s' },
  { left: '30%', top: '50%', dx: '4px', delay: '0.5s' },
];

/** Phosphor's Fingerprint, light. */
const FINGERPRINT = 'M70,128a132.68,132.68,0,0,1-14,59.58,6,6,0,0,1-5.38,3.33,6,6,0,0,1-5.36-8.67A120.74,120.74,0,0,0,58,128,69.72,69.72,0,0,1,84.25,73.36a6,6,0,0,1,7.51,9.37A57.73,57.73,0,0,0,70,128Zm58-6a6,6,0,0,0-6,6,186.07,186.07,0,0,1-23.23,90.07,6,6,0,0,0,10.5,5.82A198.14,198.14,0,0,0,134,128,6,6,0,0,0,128,122Zm0-32a38,38,0,0,0-38,38,6,6,0,0,0,12,0,26,26,0,0,1,52,0,216.06,216.06,0,0,1-20.71,92.85A6,6,0,1,0,144.16,226,227.94,227.94,0,0,0,166,128,38,38,0,0,0,128,90Zm0-64A102.11,102.11,0,0,0,26,128a90,90,0,0,1-5.12,30,6,6,0,1,0,11.31,4A101.83,101.83,0,0,0,38,128a90,90,0,0,1,180,0,284.7,284.7,0,0,1-5.33,54.84,6,6,0,0,0,4.72,7.05,6.8,6.8,0,0,0,1.17.11,6,6,0,0,0,5.88-4.84A295.92,295.92,0,0,0,230,128,102.12,102.12,0,0,0,128,26ZM94,154.13a6,6,0,0,0-7.07,4.69,152.82,152.82,0,0,1-17.44,46,6,6,0,0,0,10.4,6,164.77,164.77,0,0,0,18.8-49.65A6,6,0,0,0,94,154.13ZM128,58a70.76,70.76,0,0,0-8.75.54,6,6,0,1,0,1.49,11.91A58,58,0,0,1,186,128a252.27,252.27,0,0,1-1.94,31.26,6,6,0,0,0,5.21,6.69,6.59,6.59,0,0,0,.75,0,6,6,0,0,0,5.95-5.26A266.46,266.46,0,0,0,198,128,70.08,70.08,0,0,0,128,58ZM185.44,186.2a6,6,0,0,0-7.31,4.31c-1.47,5.74-3.18,11.49-5.06,17.09a6,6,0,0,0,11.38,3.82c2-5.88,3.75-11.9,5.3-17.92A6,6,0,0,0,185.44,186.2Z';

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
              <PathIcon d={FINGERPRINT} className="absolute inset-0 size-full opacity-15" />
              <PathIcon d={FINGERPRINT} className={`absolute inset-0 size-full ${fewer ? '' : 'dust-reveal'}`} />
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
