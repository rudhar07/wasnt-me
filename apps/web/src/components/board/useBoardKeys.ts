'use client';

import type { Category, Selection } from '@wasnt-me/engine';
import { type RefObject, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { prefersFewerAnimations } from '@/lib/motionPref';
import { refuse } from '@/lib/refuse';
import { readStorage } from '@/lib/storage';
import { bringClear } from './clearView';
import { currentRow, follow, isField, moveFor, ownsKey, picksAfter, type BoardState, type KeyMove } from './keys';

/** '0' turns the shortcuts off; anything else (or nothing) is on. The settings panel writes it. */
const KEYS_KEY = 'wm:keys';
const keysOn = () => readStorage(KEYS_KEY) !== '0';

function subscribeKeys(onChange: () => void): () => void {
  // This tab's switch says so with an event of the same name; another tab's comes through storage.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEYS_KEY || e.key === null) onChange();
  };
  window.addEventListener(KEYS_KEY, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(KEYS_KEY, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

const MOUSE = '(hover: hover) and (pointer: fine)';
function subscribeMouse(onChange: () => void): () => void {
  const q = window.matchMedia(MOUSE);
  q.addEventListener('change', onChange);
  return () => q.removeEventListener('change', onChange);
}

/** A dialog, menu, tour, the reactions slip or the pinned hand is open: the keys are its own. */
function somethingOpen(): boolean {
  const open = document.querySelectorAll<HTMLElement>(
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog[open], [aria-haspopup][aria-expanded="true"], header [aria-expanded="true"], [data-owns-keys][aria-expanded="true"]',
  );
  return Array.from(open).some((el) => el.getClientRects().length > 0 && !el.closest('[inert], [aria-hidden="true"]'));
}

function focusInfo(el: Element | null) {
  const box = el instanceof HTMLElement && el !== document.body ? el : null;
  return {
    tag: box?.tagName.toLowerCase() ?? 'body',
    role: box?.getAttribute('role') ?? null,
    editable: !!box?.isContentEditable,
    notebookCell: !!box?.dataset.cell,
    scrolls: !!box && box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY),
  };
}

/** The shortcuts besides 1-9. */
const OTHER_KEYS = new Set(['ArrowUp', 'ArrowDown', 'Backspace', 'Enter']);
/** Keys that move focus on purpose. */
const WALK = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * Keyboard play on the board (see keys.ts for what each key does). Live only while it's my turn to
 * pick (`active`) with the board on screen, and never over a dialog, menu or field, or a key the
 * focused element uses itself. Focus is never moved. Returns the row to point out (null until a
 * shortcut is first used, and without a mouse or trackpad) and a line for screen readers about
 * what the last key did.
 */
export function useBoardKeys({
  cats,
  selection,
  onSelect,
  active,
  onTheory,
  rowsRef,
}: {
  cats: readonly Category[];
  selection: Selection;
  onSelect: (update: (prev: Selection) => Selection) => void;
  active: boolean;
  onTheory: () => void;
  /** The rows' container: one child per category, in order. */
  rowsRef: RefObject<HTMLElement | null>;
}): { row: string | null; said: string } {
  const on = useSyncExternalStore(subscribeKeys, keysOn, () => true);
  const mouse = useSyncExternalStore(subscribeMouse, () => window.matchMedia(MOUSE).matches, () => false);
  const [row, setRow] = useState<string | null>(null);
  const [used, setUsed] = useState(false);
  const [said, setSaid] = useState('');

  const rows = cats.map((cat) => ({ id: cat.id, cards: cat.cards.map((card) => card.id) }));
  const state = useRef<BoardState>({ rows, picks: selection, order: rows.map((r) => r.id).filter((id) => selection[id]), row: null });
  const now = useRef({ cats, onSelect, onTheory });
  // Before paint, so a quick second key already sees what the first one did.
  useLayoutEffect(() => {
    now.current = { cats, onSelect, onTheory };
    const s = { ...state.current, rows };
    const next = follow(s, selection);
    state.current = { ...s, ...next, picks: selection };
    // Only once it shows: a phone player's tap needn't draw the board a second time.
    if (used && mouse) setRow(next.row);
  });
  // Each turn starts from the first row still to pick.
  useLayoutEffect(() => {
    if (active) return;
    state.current = { ...state.current, row: null };
    setRow(null);
    setSaid('');
  }, [active]);

  // A focused button keeps its own keys. Except one the player isn't really at: after each step the
  // game parks focus on the action bar (on Logs, with Make theory still greyed out), and a click
  // leaves it on a card or a notebook cell. Once picks have been typed since, Enter and the rest are
  // meant for the board, not for opening Logs or changing that cell's mark. So: did the player walk
  // to the focused element with the keyboard, and has a shortcut been used since it got there?
  const focused = useRef({ walkedTo: true, usedSince: false });
  useEffect(() => {
    let walkedAt = -Infinity;
    const onWalk = (e: KeyboardEvent) => {
      if (WALK.has(e.key)) walkedAt = performance.now();
    };
    const onFocusIn = () => {
      focused.current = { walkedTo: performance.now() - walkedAt < 100, usedSince: false };
    };
    // A card picked with the mouse is a pick like a typed one: Enter then makes the theory (or says
    // what's missing), where the clicked card kept it and took that last pick back off. Only a real
    // mouse: a screen reader's press is the player being at that card.
    const onClick = (e: MouseEvent) => {
      const card = e.target instanceof Element ? e.target.closest('[data-testid^="board-"]') : null;
      if (card && card === document.activeElement && e.detail > 0 && (e as PointerEvent).pointerType === 'mouse') focused.current = { walkedTo: false, usedSince: true };
    };
    window.addEventListener('keydown', onWalk, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('keydown', onWalk, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  useEffect(() => {
    if (!active || !on) return;
    /** Focus sits on something (a button, the My theories fold) the player isn't at: see `focused` above. */
    const parked = () => {
      const el = document.activeElement;
      return el instanceof HTMLElement && el !== document.body && !isField(focusInfo(el)) && !focused.current.walkedTo && focused.current.usedSince;
    };
    const ours = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return false;
      // Digits may need Shift (a French keyboard); the rest with Shift are for selecting text.
      if (!/^[1-9]$/.test(e.key) && (e.shiftKey || !OTHER_KEYS.has(e.key))) return false;
      return !!rowsRef.current?.getClientRects().length && !somethingOpen();
    };
    const onKeyFirst = (e: KeyboardEvent) => {
      if (!parked() || !ours(e)) return;
      // Before the parked button (or the notebook cell last clicked) hears it.
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) press(e.key);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !ours(e) || ownsKey(focusInfo(document.activeElement), e.key)) return;
      if (press(e.key)) e.preventDefault();
    };
    const press = (key: string): boolean => {
      const move = moveFor(key, state.current);
      if (!move) {
        // A row too soon: say so, for a screen reader (the turn note shows the count).
        if (key === 'Enter' && focused.current.usedSince) {
          setSaid('Pick one card per row first.');
          // The greyed-out Make theory on screen shakes "no", as if it had been tapped.
          const bar = Array.from(document.querySelectorAll('[data-testid="action-bar"] [data-make-theory][data-off]'));
          refuse(bar.find((el) => el.getClientRects().length > 0) ?? null);
        }
        return false;
      }
      const el = document.activeElement;
      focused.current.usedSince = true;
      // Its focus ring would point at the wrong thing: the current row is where the keys act.
      if (parked() && el instanceof HTMLElement) {
        el.dataset.parked = '';
        el.addEventListener('blur', () => delete el.dataset.parked, { once: true });
      }
      setUsed(true);
      if (move.type === 'theory') {
        holdEnter();
        now.current.onTheory();
        return true;
      }
      const s = state.current;
      if (move.type === 'row') state.current = { ...s, row: move.row };
      else now.current.onSelect((prev) => picksAfter(prev, move) as Selection);
      const after = move.type === 'row' ? s.picks : picksAfter(s.picks, move);
      const to = move.type === 'row' ? move.row : currentRow({ ...s, ...follow(s, after), picks: after });
      setRow(to);
      setSaid(spoken(now.current.cats, move, after, to));
      const i = s.rows.findIndex((r) => r.id === to);
      requestAnimationFrame(() => {
        const rowEl = rowsRef.current?.children[i];
        if (rowEl instanceof HTMLElement) bringClear(rowEl, { smooth: !prefersFewerAnimations() });
      });
      return true;
    };
    window.addEventListener('keydown', onKeyFirst, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKeyFirst, true);
      window.removeEventListener('keydown', onKey);
      document.querySelectorAll<HTMLElement>('[data-parked]').forEach((el) => delete el.dataset.parked);
    };
  }, [active, on, rowsRef]);

  return { row: active && on && used && mouse ? currentRow({ rows, picks: selection, row }) : null, said: active && on ? said : '' };
}

/**
 * Enter made the theory and may still be held down: its repeats would press whatever gets focus
 * next (End turn, or Got it on the card just shown). Swallow them until it's let go.
 */
function holdEnter() {
  const eat = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.repeat) {
      e.preventDefault();
      e.stopPropagation();
    } else stop();
  };
  const stop = () => {
    window.removeEventListener('keydown', eat, true);
    window.removeEventListener('keyup', stop, true);
    window.removeEventListener('blur', stop);
  };
  window.addEventListener('keydown', eat, true);
  window.addEventListener('keyup', stop, true);
  window.addEventListener('blur', stop);
}

/** What a key just did, for a screen reader: the board's own buttons only speak when focused. */
function spoken(cats: readonly Category[], move: KeyMove, picks: Record<string, string>, to: string | null): string {
  if (move.type === 'theory') return '';
  const label = (id: string | null) => cats.find((cat) => cat.id === id)?.label ?? '';
  const name = (row: string, card?: string) => cats.find((cat) => cat.id === row)?.cards.find((k) => k.id === card)?.short ?? '';
  if (move.type === 'row') return `${label(move.row)}: ${name(move.row, picks[move.row]) || 'nothing'} picked.`;
  if (move.type === 'unpick') return `${name(move.row, move.card)} un-picked. ${label(move.row)} row.`;
  const rest = cats.every((cat) => picks[cat.id]) ? 'Every row is picked. Enter makes the theory.' : `Next, ${label(to)}.`;
  return `${label(move.row)}: ${name(move.row, move.card)} picked. ${rest}`;
}
