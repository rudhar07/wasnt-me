'use client';

import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

/** Rolls a number from where it was to where it is now. With reduced motion it just shows the value. */
export function CountUp({ value, from = 0, delay = 0, duration = 0.35 }: { value: number; from?: number; delay?: number; duration?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : from);
  const current = useRef(shown);
  useEffect(() => {
    if (reduce) {
      current.current = value;
      setShown(value);
      return;
    }
    const controls = animate(current.current, value, {
      duration,
      delay,
      ease: 'easeOut',
      onUpdate: (v) => {
        current.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce, delay, duration]);
  return <span className="tabular-nums">{shown}</span>;
}
