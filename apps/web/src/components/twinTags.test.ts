import { describe, expect, it } from 'vitest';
import { twinTags } from './PlayersStrip';

const robot = { emoji: 'robot', glyph: 'robot' };
const p = (id: string, name: string, avatar: { emoji: string; glyph?: string } = robot) => ({ id, name, avatar });

/** Every look-alike gets a tag, and no two tags are the same. */
function expectApart(tags: Record<string, string>, ids: string[]) {
  const got = ids.map((id) => tags[id]);
  for (const t of got) expect(t).toBeTruthy();
  expect(new Set(got).size).toBe(ids.length);
}

describe('twinTags', () => {
  it('tags only players whose drawing someone else has too', () => {
    const tags = twinTags([p('a', 'Asha', { emoji: 'cat' }), p('b', 'Bot Ravi'), p('c', 'Bot Meera')]);
    expect(tags.a).toBeUndefined();
    expect(tags).toEqual({ b: 'BOTR', c: 'BOTM' });
  });

  it('uses one letter when one letter tells them apart', () => {
    expect(twinTags([p('a', 'Kabir'), p('b', 'Zoya')])).toEqual({ a: 'K', b: 'Z' });
  });

  it('keeps adding letters past three: Priya and Priyanka are not both PRI', () => {
    const tags = twinTags([p('a', 'Priya'), p('b', 'Priyanka')]);
    expect(tags).toEqual({ a: 'PRIYA', b: 'PRIYN' });
  });

  it('keeps long tags to five letters and still apart', () => {
    const tags = twinTags([p('a', 'Alexander'), p('b', 'Alexandra'), p('c', 'Alex')]);
    for (const t of Object.values(tags)) expect(t.length).toBeLessThanOrEqual(5);
    expectApart(tags, ['a', 'b', 'c']);
    expect(tags.c).toBe('ALEX');
  });

  it('numbers players with the very same name', () => {
    const tags = twinTags([p('a', 'Arjun'), p('b', 'arjun '), p('c', 'Arjun 2')]);
    expectApart(tags, ['a', 'b', 'c']);
    expect(tags.c).toBe('ARJU2');
    expect([tags.a, tags.b]).toEqual(['ARJ1', 'ARJ2']);
  });

  it('keeps separate look-alike groups separate', () => {
    const cat = { emoji: 'cat' };
    const tags = twinTags([p('a', 'Priya'), p('b', 'Pooja'), p('c', 'Priyanka', cat), p('d', 'Neha', cat)]);
    expect(tags).toEqual({ a: 'PR', b: 'PO', c: 'P', d: 'N' });
  });

  it('never cuts an emoji in a name in half', () => {
    const tags = twinTags([p('a', 'Ana🦊'), p('b', 'Ana🐼'), p('c', 'Rahul🦊🦊x'), p('d', 'Rahul🦊🦊y')]);
    expect(tags).toEqual({ a: 'ANA🦊', b: 'ANA🐼', c: 'RAHUX', d: 'RAHUY' });
  });
});
