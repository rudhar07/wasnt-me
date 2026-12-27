import { describe, expect, it } from 'vitest';
import { ANSWER_COL, caseProgress, cellKey, inkedBy, newlyNarrowed, type Marks } from './notebook';

const cats = [
  { id: 'who', cards: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  { id: 'what', cards: [{ id: 'd' }, { id: 'e' }] },
];
const out = (...cards: string[]): Marks => Object.fromEntries(cards.map((k) => [cellKey(k, ANSWER_COL), 'x']));

describe('caseProgress', () => {
  it('starts at nothing out of all but one card per category', () => {
    expect(caseProgress(cats, {}, {})).toEqual({ crossed: 0, total: 3, narrowed: [], solved: false });
  });

  it('counts crosses from the player and from the game, the player winning a clash', () => {
    const p = caseProgress(cats, { ...out('a'), [cellKey('d', ANSWER_COL)]: 'maybe' }, out('b', 'd'));
    expect(p.crossed).toBe(2);
    expect(p.narrowed).toEqual(['who']);
  });

  it('caps each category, so ruling a whole row out does not make up for another', () => {
    const p = caseProgress(cats, out('a', 'b', 'c'), {});
    expect(p.crossed).toBe(2);
    expect(p.narrowed).toEqual([]);
    expect(p.solved).toBe(false);
  });

  it('only counts crosses in the Answer? column', () => {
    expect(caseProgress(cats, { [cellKey('a', 'p1')]: 'x' }, {}).crossed).toBe(0);
  });

  it('is full once every category is down to one', () => {
    expect(caseProgress(cats, out('a', 'b', 'd'), {})).toEqual({ crossed: 3, total: 3, narrowed: ['who', 'what'], solved: true });
  });
});

describe('newlyNarrowed', () => {
  it('stays quiet on the first look', () => {
    expect(newlyNarrowed(null, ['who'])).toEqual([]);
  });
  it('names only categories that just came down to one', () => {
    expect(newlyNarrowed(['who'], ['who', 'what'])).toEqual(['what']);
    expect(newlyNarrowed(['who', 'what'], ['what'])).toEqual([]);
  });
});

describe('inkedBy', () => {
  it('names the tapped cell and the Answer? box it crossed out', () => {
    const after = { [cellKey('a', 'p2')]: 'check', [cellKey('a', ANSWER_COL)]: 'x' } as Marks;
    expect(inkedBy({}, after, {}, 'a', 'p2')).toEqual({ [cellKey('a', 'p2')]: 'check', [cellKey('a', ANSWER_COL)]: 'x' });
  });
  it('leaves out a cell whose mark on screen did not change', () => {
    const auto = out('a');
    expect(inkedBy({}, { [cellKey('a', 'p2')]: 'maybe', ...out('a') }, auto, 'a', 'p2')).toEqual({ [cellKey('a', 'p2')]: 'maybe' });
  });
  it('reports a cell cleared back to blank', () => {
    expect(inkedBy(out('a'), {}, {}, 'a', ANSWER_COL)).toEqual({ [cellKey('a', ANSWER_COL)]: '' });
  });
});
