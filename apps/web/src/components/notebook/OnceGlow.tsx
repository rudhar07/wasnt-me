'use client';

import { motion } from 'motion/react';
import { useState } from 'react';

/**
 * A bright double flash over its (relative) parent each time `on` flips from false to true —
 * never on first render, so reloading a narrowed-down notebook stays calm. Purely decorative:
 * no pointer events, hidden from screen readers. Fades only, so reduced motion keeps it.
 */
export function OnceGlow({ on, color = 'var(--color-ok)' }: { on: boolean; color?: string }) {
  const [was, setWas] = useState(on);
  const [pulse, setPulse] = useState(0);
  if (on !== was) {
    setWas(on);
    if (on) setPulse((p) => p + 1);
  }
  if (!pulse) return null;
  return (
    <motion.span
      key={pulse}
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ background: `color-mix(in srgb, ${color} 40%, transparent)`, boxShadow: `inset 0 0 0 2px ${color}, inset 0 0 14px ${color}` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0.25, 0.9, 0] }}
      transition={{ duration: 0.8, times: [0, 0.15, 0.35, 0.5, 1], ease: 'easeOut' }}
    />
  );
}
