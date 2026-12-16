import { describe, expect, it } from 'vitest';
import { currentRow, follow, moveFor, nextOpen, ownsKey, picksAfter, type BoardState, type FocusInfo, type Picks } from './keys';

const rows = [
  { id: 'who', cards: ['a1', 'a2', 'a3'] },
  { id: 'how', cards: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7'] },
  { id: 'where', cards: ['c1', 'c2', 'c3'] },
  { id: 'when', cards: ['d1', 'd2'] },
];
const start = (picks: Picks = {}, n = 4): BoardState => ({ rows: rows.slice(0, n), picks, order: Object.keys(picks), row: null });

/** Presses keys one after another, as the board would; stops counting at a theory. */
function press(s: BoardState, ...keys: string[]): BoardState & { theories: number } {
  let theories = 0;
  for (const key of keys) {
    const move = moveFor(key, s);
    if (!move) continue;
    if (move.type === 'theory') theories++;
    else if (move.type === 'row') s = { ...s, row: move.row };
    else {
      const picks = picksAfter(s.picks, move);
      s = { ...s, ...follow(s, picks), picks };
    }
  }
  return { ...s, theories };
}

describe('board keys', () => {
  it('picks the nth card and moves on, row by row, then Enter makes the theory', () => {
    const s = press(start(), '2', '7', '1', '2', 'Enter');
    expect(s.picks).toEqual({ who: 'a2', how: 'b7', where: 'c1', when: 'd2' });
    expect(s.theories).toBe(1);
    expect(currentRow(s)).toBe('when');
  });
  it('works the same with three rows', () => {
    expect(press(start({}, 3), '1', '1', '1', 'Enter')).toMatchObject({ picks: { who: 'a1', how: 'b1', where: 'c1' }, theories: 1 });
  });
  it('skips rows already picked, wrapping round to one left behind', () => {
    const s = press(start({ how: 'b1' }), '1');
    expect(currentRow(s)).toBe('where');
    expect(currentRow(press(start(), 'ArrowDown', '1', '1', '1'))).toBe('who');
  });
  it('un-picks with the same number, staying on that row', () => {
    const s = press(start(), '2', 'ArrowUp', '2');
    expect(s.picks).toEqual({});
    expect(currentRow(s)).toBe('who');
  });
  it('swaps a pick for another in its row', () => {
    expect(press(start(), '2', 'ArrowUp', '3').picks).toEqual({ who: 'a3' });
  });
  it('ignores a number past the end of the row, zero, and other keys', () => {
    for (const key of ['4', '9', '0', 'a', ' ', 'Tab', 'Escape', '12']) expect(moveFor(key, start())).toBeNull();
  });
  it('stops at the top and bottom rows', () => {
    expect(moveFor('ArrowUp', start())).toEqual({ type: 'row', row: 'who' });
    expect(currentRow(press(start(), ...Array<string>(9).fill('ArrowDown')))).toBe('when');
  });
  it('Backspace takes back picks latest first, whatever their rows', () => {
    const s = press(start(), 'ArrowDown', 'ArrowDown', '1', '1', '1');
    expect(s.order).toEqual(['where', 'when', 'who']);
    const one = press(s, 'Backspace');
    expect(one.picks).toEqual({ where: 'c1', when: 'd1' });
    expect(currentRow(one)).toBe('who');
    expect(press(one, 'Backspace', 'Backspace', 'Backspace').picks).toEqual({});
  });
  it('counts a swapped card as the latest pick', () => {
    expect(press(start(), '1', '1', 'ArrowUp', 'ArrowUp', '2', 'Backspace').picks).toEqual({ how: 'b1' });
  });
  it('Enter does nothing until every row is picked', () => {
    expect(moveFor('Enter', start({ who: 'a1', how: 'b1', where: 'c1' }))).toBeNull();
    expect(press(start(), '1', '1', '1', '1', 'Backspace', 'Enter').theories).toBe(0);
  });
  it('has nothing to do on an empty board', () => {
    expect(moveFor('1', { rows: [], picks: {}, order: [], row: null })).toBeNull();
    expect(nextOpen([], {}, null)).toBeNull();
  });
  it('starts again from the top when the picks are cleared', () => {
    const s = press(start(), '1', '1', '1');
    const cleared = { ...s, ...follow(s, {}), picks: {} };
    expect(cleared.order).toEqual([]);
    expect(currentRow(cleared)).toBe('who');
  });
});

describe('ownsKey', () => {
  const el = (over: Partial<FocusInfo>): FocusInfo => ({ tag: 'body', role: null, editable: false, notebookCell: false, scrolls: false, ...over });
  const keys = ['1', 'ArrowUp', 'ArrowDown', 'Backspace', 'Enter'];
  const owned = (f: FocusInfo) => keys.filter((k) => ownsKey(f, k));
  it('leaves every key to a field being typed in', () => {
    for (const f of [el({ tag: 'input' }), el({ tag: 'textarea' }), el({ tag: 'select' }), el({ editable: true }), el({ role: 'combobox' })]) expect(owned(f)).toEqual(keys);
  });
  it('leaves Enter to a focused button, link or summary', () => {
    for (const tag of ['button', 'a', 'summary']) expect(owned(el({ tag }))).toEqual(['Enter']);
  });
  it('leaves the notebook its arrows and Backspace', () => {
    expect(owned(el({ tag: 'button', notebookCell: true }))).toEqual(['ArrowUp', 'ArrowDown', 'Backspace', 'Enter']);
  });
  it('leaves arrows to what scrolls or slides', () => {
    for (const f of [el({ tag: 'div', scrolls: true }), el({ tag: 'div', role: 'separator' })]) expect(owned(f)).toEqual(['ArrowUp', 'ArrowDown']);
  });
  it('takes them all when nothing has focus', () => {
    expect(owned(el({}))).toEqual([]);
  });
});
