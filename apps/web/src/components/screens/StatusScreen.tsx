'use client';

import { Boot, Door, FileX, MagnifyingGlass, type Icon } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { Alibi, type AlibiMood } from '../Mascot';
import { MissingCaseFile } from './MissingCaseFile';

/** The ink-line badge stamped beside Alibi, by what happened. */
const ICONS = { missing: FileX, removed: Boot, full: Door, search: MagnifyingGlass } satisfies Record<string, Icon>;
export type StatusIcon = keyof typeof ICONS;

/**
 * A dead-end screen (room gone, removed, full, unknown page): Alibi bobbing in a fitting mood,
 * the explanation, and a way back.
 */
export function StatusScreen({
  icon,
  title,
  body,
  mood = 'shrug',
  href = '/',
  action,
}: {
  icon: StatusIcon;
  title: string;
  body: string;
  mood?: AlibiMood;
  href?: string;
  action: string;
}) {
  const Badge = ICONS[icon];
  return (
    <main className="desk flex min-h-dvh w-full items-center justify-center px-4 py-8">
    <div className="paper relative flex w-full max-w-sm flex-col items-center gap-3 px-5 pt-8 pb-6 text-center" style={{ rotate: '-1deg' }}>
      <span aria-hidden className="tape absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 -rotate-2" />
      <div className="relative flex items-end gap-1">
        <motion.div
          className="mb-2"
          initial={{ opacity: 0, x: 16, rotate: 10 }}
          animate={{ opacity: 1, x: 0, rotate: -8 }}
          transition={{ type: 'spring', bounce: 0.4, duration: 0.6, delay: 0.1 }}
        >
          <MissingCaseFile />
        </motion.div>
        {/* Alibi drops in with a splat, then keeps bobbing. */}
        <motion.div
          style={{ transformOrigin: '50% 100%' }}
          initial={{ y: -200, opacity: 0, scaleX: 0.8, scaleY: 1.2 }}
          animate={{ y: [-200, 0, 0, -20, 0, 0], opacity: [0, 1, 1, 1, 1, 1], scaleX: [0.8, 0.85, 1.3, 0.92, 1.08, 1], scaleY: [1.2, 1.15, 0.7, 1.1, 0.92, 1] }}
          transition={{ duration: 0.85, times: [0, 0.32, 0.45, 0.65, 0.82, 1], ease: 'easeOut' }}
        >
          <motion.div
            animate={{ y: [0, -6, 0], rotate: [-2, 2, -2] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
          >
            <Alibi size={104} mood={mood} animated title={null} />
          </motion.div>
        </motion.div>
        <motion.span
          aria-hidden
          className="absolute -right-4 -bottom-1 flex size-12 items-center justify-center rounded-full border-2 border-accent-text bg-panel text-accent-text shadow-[var(--shadow-paper)]"
          initial={{ scale: 0, rotate: -60 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 9, delay: 0.45 }}
        >
          <Badge weight="bold" className="size-7" />
        </motion.span>
      </div>
      <motion.h1
        className="font-display text-3xl tracking-wide uppercase"
        initial={{ opacity: 0, y: 30, scale: 0.6 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', bounce: 0.55, duration: 0.6, delay: 0.35, opacity: { duration: 0.15, delay: 0.35 } }}
      >
        {title}
      </motion.h1>
      <motion.p
        className="text-muted"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.45, duration: 0.55, delay: 0.48, opacity: { duration: 0.2, delay: 0.48 } }}
      >
        {body}
      </motion.p>
      {/* The way out pops in, then holds still so taps land. */}
      <motion.div
        className="mt-2"
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          opacity: { duration: 0.2, delay: 0.6 },
          scale: { type: 'spring', stiffness: 520, damping: 11, delay: 0.6 },
        }}
      >
        <Link href={href} className="btn-primary">
          {action}
        </Link>
      </motion.div>
    </div>
    </main>
  );
}
