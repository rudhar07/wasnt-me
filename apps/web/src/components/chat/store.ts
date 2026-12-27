'use client';

// The room chat as this page has it: the server sends the history on joining (`reset`) and each
// new message after that. Kept outside React so the socket hook can hand lines straight in.
import { CHAT_KEEP, type ChatLine } from '@wasnt-me/server/protocol';
import { useSyncExternalStore } from 'react';

let lines: ChatLine[] = [];
/** The newest id in the history the server sent on joining: anything up to it isn't news. */
let historyUpTo = 0;
const listeners = new Set<() => void>();
const EMPTY: ChatLine[] = [];

export function receiveChat(incoming: ChatLine[], reset = false): void {
  if (reset) {
    lines = [...incoming];
    historyUpTo = incoming.reduce((most, l) => Math.max(most, l.id), 0);
  }
  else {
    const seen = new Set(lines.map((l) => l.id));
    // As many as the server keeps: a long evening's chat doesn't pile up in the page.
    lines = [...lines, ...incoming.filter((l) => !seen.has(l.id))].slice(-CHAT_KEEP);
  }
  listeners.forEach((l) => l());
}

/** A new room page starts with an empty chat (until the server sends this room's history). */
/**
 * Whether the panel is open and what's typed in it, kept here rather than in the button: the lobby
 * and the game each have their own chat button, and the switch between them (Start, back to the
 * lobby) mustn't shut the panel or lose a half-typed message.
 */
let panelOpen = false;
let draft = '';
export const chatPanelOpen = () => panelOpen;
export const setChatPanelOpen = (open: boolean) => {
  panelOpen = open;
};
export const chatDraft = () => draft;
export const setChatDraft = (text: string) => {
  draft = text;
};

export function clearChat(): void {
  lastSent = refusedText = null;
  panelOpen = false;
  draft = '';
  historyUpTo = 0;
  if (!lines.length) return;
  lines = [];
  listeners.forEach((l) => l());
}

/** The last message this page sent, and one the server turned down (too fast) to offer again. */
let lastSent: string | null = null;
let refusedText: string | null = null;
let refusals = 0;
const refusalListeners = new Set<() => void>();

export function noteChatSent(text: string): void {
  lastSent = text;
}

/** The server refused this page's latest message: keep it to put back rather than lose it. */
export function chatRefused(): void {
  if (lastSent === null) return;
  refusedText = lastSent;
  lastSent = null;
  refusals += 1;
  refusalListeners.forEach((l) => l());
}

/** The refused text to put back (once), or null. A message that went through is never in here. */
export function takeRefusedText(): string | null {
  const t = refusedText;
  refusedText = null;
  return t;
}

export function useChatRefusals(): number {
  return useSyncExternalStore(
    (l) => {
      refusalListeners.add(l);
      return () => {
        refusalListeners.delete(l);
      };
    },
    () => refusals,
    () => 0,
  );
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/**
 * The newest message id that's old news: the history sent on joining, or whatever was already here
 * when `seenAtMount` was taken. Only messages after it arrived live, while this page watched.
 */
export function chatNewsAfter(seenAtMount: number): number {
  return Math.max(historyUpTo, seenAtMount);
}

export function useChat(): ChatLine[] {
  return useSyncExternalStore(subscribe, () => lines, () => EMPTY);
}
