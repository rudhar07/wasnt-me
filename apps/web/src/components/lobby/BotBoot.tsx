'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

const BOOT_MS = 900;

/** Ids that weren't there when the lobby opened, so only bots added now play the boot-up. */
export function useArrivals(ids: ReadonlyArray<string>): (id: string) => boolean {
  const [initial] = useState(() => new Set(ids));
  return (id) => !initial.has(id);
}

/** Renders its children with `booting` true for the first moments after a fresh bot mounts. */
export function Boot({ boot, children }: { boot: boolean; children: (booting: boolean) => React.ReactNode }) {
  return children(useBooting(boot));
}

function useBooting(boot: boolean): boolean {
  const reduce = useReducedMotion();
  const [booting, setBooting] = useState(boot && !reduce);
  useEffect(() => {
    if (!booting) return;
    const t = window.setTimeout(() => setBooting(false), BOOT_MS);
    return () => window.clearTimeout(t);
  }, [booting]);
  return booting;
}

/** A green scanline sweeping down the row, like an old terminal powering on. */
export function BootScan() {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-lg"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: BOOT_MS / 1000, ease: 'easeIn' }}
      style={{ background: 'repeating-linear-gradient(0deg, color-mix(in srgb, var(--color-ok) 10%, transparent) 0 1px, transparent 1px 3px)' }}
    >
      <motion.span
        className="absolute inset-x-0 h-1.5 bg-ok/80 shadow-[0_0_16px_3px_var(--color-ok)]"
        initial={{ top: '0%' }}
        animate={{ top: '100%' }}
        transition={{ duration: BOOT_MS / 1000, ease: 'linear' }}
      />
    </motion.span>
  );
}

/**
 * The bot's avatar glitches on like a robot powering up: it flickers, jitters sideways, shears
 * like a bad signal and pops up oversized before snapping to its real size.
 */
export function BootFlicker({ booting, children }: { booting: boolean; children: React.ReactNode }) {
  return (
    <motion.span
      className="inline-flex shrink-0"
      initial={booting ? { opacity: 0, scale: 0 } : false}
      animate={
        booting
          ? {
              opacity: [0, 1, 0.15, 1, 0.3, 1, 1],
              scale: [0, 1.55, 0.7, 1.35, 0.85, 1.12, 1],
              x: [0, -5, 6, -4, 3, -1, 0],
              skewX: [0, 24, -18, 12, -6, 0, 0],
            }
          : { opacity: 1, scale: 1, x: 0, skewX: 0 }
      }
      transition={{ duration: BOOT_MS / 1000, times: [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], ease: 'easeOut' }}
    >
      {children}
    </motion.span>
  );
}

/** "booting…" on screen until it's up, then the bot's level. The real label stays in the text throughout. */
export function BotLabel({ booting, title, children }: { booting: boolean; title: string; children: React.ReactNode }) {
  return (
    <span className="relative font-mono text-[10px] text-muted" title={title}>
      {/* Once it's up, the level springs in with an overshoot, like a status light clicking on. */}
      <motion.span
        className="inline-block origin-left"
        initial={false}
        animate={{ opacity: booting ? 0 : 1, y: booting ? 6 : 0, scale: booting ? 0.5 : 1 }}
        transition={booting ? { duration: 0.1 } : { type: 'spring', stiffness: 600, damping: 12 }}
      >
        {children}
      </motion.span>
      {booting && (
        <span aria-hidden className="absolute inset-0 whitespace-nowrap text-ok">
          ▮ booting
          <motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 0.4, repeat: Infinity }}>
            …
          </motion.span>
        </span>
      )}
    </span>
  );
}

/** A soft green wash that fades off a person's row as they walk in, so new arrivals catch the eye. */
export function JoinGlow() {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-lg bg-ok/20 ring-1 ring-ok/60"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.6, delay: 0.15, ease: 'easeOut' }}
    />
  );
}
