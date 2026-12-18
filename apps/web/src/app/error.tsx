'use client';

import { motion } from 'motion/react';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Alibi } from '@/components/Mascot';
import { reportError } from '@/lib/report';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError('react', error, error.digest), [error]);
  // Already on the start page, Reload is the way back; anywhere else, a way out of a stuck room.
  const path = usePathname();
  const away = path !== '/';
  // Only a room has a seat and a hand to keep: on the start page or the dashboard there's none.
  // Either case: a lowercase room link puts its capitals in the address bar itself, behind Next's back.
  const inRoom = /^\/[a-z]{4}$/i.test(path ?? '');
  return (
    <main className="desk flex min-h-dvh w-full items-center justify-center px-4 py-8">
    <div className="paper relative flex w-full max-w-sm flex-col items-center gap-4 px-5 pt-8 pb-6 text-center" style={{ rotate: '1deg' }}>
      <span aria-hidden className="tape absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2" />
      {/* Alibi panics: a nervous wobble in bursts, with a little jitter in between. */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, rotate: [0, -10, 9, -7, 5, -2, 0], x: [0, -3, 3, -2, 2, 0, 0] }}
        transition={{
          scale: { type: 'spring', bounce: 0.5, duration: 0.5 },
          opacity: { duration: 0.2 },
          rotate: { duration: 0.7, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' },
          x: { duration: 0.7, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' },
        }}
      >
        <Alibi size={110} mood="panic" animated title={null} />
      </motion.div>
      <motion.h1
        className="font-display text-3xl tracking-wide uppercase"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1, ease: 'easeOut' }}
      >
        Something broke. Wasn’t us.{' '}
        {/* The confession lands a beat later, sheepishly. */}
        <motion.span
          className="inline-block font-hand text-2xl normal-case tracking-normal text-accent-text"
          initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
          animate={{ opacity: 1, scale: 1, rotate: -3 }}
          transition={{ type: 'spring', bounce: 0.55, duration: 0.5, delay: 0.9 }}
        >
          (It was us.)
        </motion.span>
      </motion.h1>
      <motion.p
        className="text-muted"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.25, ease: 'easeOut' }}
      >
        {inRoom ? 'We’ve logged it. Your seat and hand are safe on the server: try again and you’ll rejoin.' : 'We’ve logged it. Try again, or reload the page.'}
      </motion.p>
      <motion.div
        className="flex gap-2"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.4, duration: 0.45, delay: 0.4 }}
      >
        <button className="btn-primary" onClick={() => reset()}>
          Try again
        </button>
        <button className="btn-ghost" onClick={() => window.location.reload()}>
          Reload
        </button>
      </motion.div>
      {away && (
        // A full page load, not a client-side hop, so whatever broke is left behind.
        <motion.a
          href="/"
          className="inline-flex min-h-11 items-center px-3 text-sm text-muted underline decoration-dotted underline-offset-4 hover:text-ink"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.55 }}
        >
          Back to start
        </motion.a>
      )}
    </div>
    </main>
  );
}
