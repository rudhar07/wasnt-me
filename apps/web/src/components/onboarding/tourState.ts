import { useSyncExternalStore } from 'react';

/** Whether the first-game tour is on screen, so the floating Alibi can step aside while his twin coaches. */
let open = false;
const listeners = new Set<() => void>();

export function setTourOpen(next: boolean) {
  if (open === next) return;
  open = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useTourOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}
