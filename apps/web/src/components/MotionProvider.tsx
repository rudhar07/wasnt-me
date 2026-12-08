'use client';

import { MotionConfig } from 'motion/react';

/** App-wide motion settings. "user" turns movement off when the phone asks for reduced motion. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
