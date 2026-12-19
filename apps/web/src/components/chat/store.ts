'use client';

// The room chat as this page has it: the server sends the history on joining (`reset`) and each
// new message after that. Kept outside React so the socket hook can hand lines straight in.
import { CHAT_KEEP, type ChatLine } from '@wasnt-me/server/protocol';
import { useSyncExternalStore } from 'react';

let lines: ChatLine[] = [];
const listeners = new Set<() => void>();
const EMPTY: ChatLine[] = [];

export function receiveChat(incoming: ChatLine[], reset = false): void {
  if (reset) lines = [...incoming];
  else {
    const seen = new Set(lines.map((l) => l.id));
    // As many as the server keeps: a long evening's chat doesn't pile up in the page.
    lines = [...lines, ...incoming.filter((l) => !seen.has(l.id))].slice(-CHAT_KEEP);
  }
  listeners.forEach((l) => l());
}

/** A new room page starts with an empty chat (until the server sends this room's history). */
export function clearChat(): void {
  if (!lines.length) return;
  lines = [];
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useChat(): ChatLine[] {
  return useSyncExternalStore(subscribe, () => lines, () => EMPTY);
}
