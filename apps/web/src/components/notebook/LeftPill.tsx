'use client';

import { RollingNumber } from './RollingNumber';

/** "N left" pill on a category heading: how many of its cards could still be the answer. */
export function LeftPill({ left }: { left: number }) {
  return (
    <span className="ml-2 inline-flex items-center rounded-full border border-line bg-panel px-1.5 py-px align-middle font-mono text-[9px] tracking-normal normal-case tabular-nums text-muted">
      <RollingNumber value={left} />
      &nbsp;left
    </span>
  );
}
