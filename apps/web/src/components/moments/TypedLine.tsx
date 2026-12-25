'use client';

import { useEffect, useRef, useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { playIfOn } from '@/lib/sound';
import { CLACK_EVERY, letterDelay } from '@/lib/typing';

/**
 * A line typed out on the typewriter, letter by letter, with a blinking caret, then `onDone`.
 * Visual only (aria-hidden): give screen readers the whole text some other way. The rest of the
 * line is laid out unseen from the start, so the text never reflows as it types. With Fewer
 * animations the line is just there.
 */
export function TypedLine({ text, delay = 0, onDone, className = '' }: { text: string; delay?: number; onDone?: () => void; className?: string }) {
  const fewer = useFewerAnimations();
  const [count, setCount] = useState(fewer ? text.length : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (fewer) {
      setCount(text.length);
      done.current?.();
      return;
    }
    setCount(0);
    let n = 0;
    let timer = 0;
    const step = () => {
      n += 1;
      setCount(n);
      if (n % CLACK_EVERY === 1 && text[n - 1] !== ' ') playIfOn('clack');
      if (n >= text.length) {
        done.current?.();
        return;
      }
      timer = window.setTimeout(step, letterDelay(text.length));
    };
    timer = window.setTimeout(step, delay * 1000);
    return () => window.clearTimeout(timer);
  }, [text, fewer, delay]);
  return (
    <p aria-hidden className={className}>
      {text.slice(0, count)}
      {/* The caret rides the end of what's typed and takes no room, so the line never shifts. */}
      <span className="relative inline-block h-[1em] w-0 align-[-0.15em]">
        <span className={`absolute top-0 left-px h-full w-[0.5em] bg-current ${fewer ? 'opacity-0' : 'type-caret'}`} />
      </span>
      <span className="invisible">{text.slice(count)}</span>
    </p>
  );
}
