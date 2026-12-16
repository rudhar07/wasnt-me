/**
 * Playing the board from the keyboard: what a key does, worked out with no DOM and no React.
 * 1-9 picks (or un-picks) a card in the current row, Up and Down change the row, Backspace takes
 * back the latest pick and Enter makes the theory. Nothing here can accuse.
 */

export interface KeyRow {
  id: string;
  cards: readonly string[];
}

export type Picks = Readonly<Record<string, string>>;

export interface BoardState {
  rows: readonly KeyRow[];
  picks: Picks;
  /** Rows with a pick, the latest pick last. */
  order: readonly string[];
  /** The current row, or null for "the first one still to pick". */
  row: string | null;
}

export type KeyMove =
  | { type: 'pick' | 'unpick'; row: string; card: string }
  | { type: 'row'; row: string }
  | { type: 'theory' };

/** The first row after `from` (wrapping round, or from the top) with nothing picked. */
export function nextOpen(rows: readonly KeyRow[], picks: Picks, from: string | null): string | null {
  const at = rows.findIndex((r) => r.id === from);
  for (let i = 1; i <= rows.length; i++) {
    const row = rows[(at + i) % rows.length]!;
    if (row.id !== from && !picks[row.id]) return row.id;
  }
  return null;
}

/** The row the number keys act on now. */
export function currentRow({ rows, picks, row }: Pick<BoardState, 'rows' | 'picks' | 'row'>): string | null {
  if (row !== null && rows.some((r) => r.id === row)) return row;
  return nextOpen(rows, picks, null) ?? rows.at(-1)?.id ?? null;
}

/** What `key` does, or null if it isn't a shortcut (or has nothing to act on). */
export function moveFor(key: string, s: BoardState): KeyMove | null {
  const at = s.rows.findIndex((r) => r.id === currentRow(s));
  const row = s.rows[at];
  if (!row) return null;
  if (/^[1-9]$/.test(key)) {
    const card = row.cards[Number(key) - 1];
    return card ? { type: s.picks[row.id] === card ? 'unpick' : 'pick', row: row.id, card } : null;
  }
  switch (key) {
    case 'ArrowUp':
    case 'ArrowDown': {
      const to = Math.min(s.rows.length - 1, Math.max(0, at + (key === 'ArrowUp' ? -1 : 1)));
      return { type: 'row', row: s.rows[to]!.id };
    }
    case 'Backspace': {
      const last = s.order.findLast((id) => s.picks[id]);
      return last ? { type: 'unpick', row: last, card: s.picks[last]! } : null;
    }
    case 'Enter':
      return s.rows.every((r) => s.picks[r.id]) ? { type: 'theory' } : null;
    default:
      return null;
  }
}

/** The picks once `move` is made. */
export function picksAfter(picks: Picks, move: KeyMove): Record<string, string> {
  const next = { ...picks };
  if (move.type === 'pick') next[move.row] = move.card;
  else if (move.type === 'unpick' && next[move.row] === move.card) delete next[move.row];
  return next;
}

/**
 * Follows the picks as they change, by key or by mouse alike: the order they were made in, and
 * the current row. One pick moves it on to the next row still to pick (staying put when that was
 * the last), one un-pick goes to the row it came off, and a clean sweep starts again from the top.
 */
export function follow(s: BoardState, next: Picks): Pick<BoardState, 'order' | 'row'> {
  const changed = s.rows.map((r) => r.id).filter((id) => s.picks[id] !== next[id]);
  if (!changed.length) return { order: s.order, row: s.row };
  const order = [...s.order.filter((id) => next[id] && !changed.includes(id)), ...changed.filter((id) => next[id])];
  const [only, ...more] = changed;
  if (more.length) return { order, row: null };
  return { order, row: next[only!] ? (nextOpen(s.rows, next, only!) ?? only!) : only! };
}

/** The little of the focused element that decides whether a key is its own. */
export interface FocusInfo {
  /** Lower case: 'button', 'input'... ('body' when nothing has focus). */
  tag: string;
  role: string | null;
  editable: boolean;
  /** A cell of the notebook's grid (it has its own arrows, letters and Backspace). */
  notebookCell: boolean;
  /** A focusable box that scrolls. */
  scrolls: boolean;
}

const TYPES = new Set(['input', 'textarea', 'select']);
const TYPE_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'listbox', 'spinbutton']);
const ARROW_ROLES = new Set(['slider', 'separator', 'scrollbar', 'radio', 'radiogroup', 'tab', 'tablist', 'option', 'tree', 'treeitem', 'grid', 'gridcell', 'toolbar']);
const PRESS_TAGS = new Set(['button', 'a', 'summary']);
const PRESS_ROLES = new Set(['button', 'link', 'switch', 'checkbox', 'radio', 'tab', 'option', 'menuitem']);

/** Somewhere to type or choose: every key is its own. */
export function isField(f: FocusInfo): boolean {
  return f.editable || TYPES.has(f.tag) || TYPE_ROLES.has(f.role ?? '');
}

/** Whether the focused element uses this key itself, so it's not ours to take. */
export function ownsKey(f: FocusInfo, key: string): boolean {
  if (isField(f)) return true;
  if (key === 'Enter') return PRESS_TAGS.has(f.tag) || PRESS_ROLES.has(f.role ?? '');
  if (key === 'ArrowUp' || key === 'ArrowDown') return f.notebookCell || f.scrolls || ARROW_ROLES.has(f.role ?? '');
  if (key === 'Backspace') return f.notebookCell;
  return false;
}
