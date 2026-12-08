'use client';

import { useEffect, useState } from 'react';

/** Turns true `ms` after `on` does (and stays true). With `ms` of 0 it follows `on` straight away. */
export function useAfter(on: boolean, ms: number): boolean {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!on || ms <= 0 || waited) return;
    const id = window.setTimeout(() => setWaited(true), ms);
    return () => window.clearTimeout(id);
  }, [on, ms, waited]);
  return on && (ms <= 0 || waited);
}
