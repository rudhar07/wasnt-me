// In-world chat clues: true statements about the answer, dealt privately at setup.
import { activeCategories, findCard } from './case';
import { shuffle } from './rng';
import type { AttributeDef, Case, CardId, CardRef, Category, CategoryId, Clue, ClueLogic, ClueType, GameState, Rng, Selection, TipLevel, TraitRef } from './types';

export const CLUE_TYPES: readonly ClueType[] = ['ATTRIBUTE', 'DOUBLE_NO', 'PAIR_NOT', 'IF_THEN', 'ONE_OF', 'TIME_ORDER', 'EITHER'];
/**
 * A clue should rule out between 8% and 25% of the answers its player can't already rule out: a
 * nudge, not a shortcut. (When nothing fits, the closest clue that still keeps the guards is dealt.)
 */
export const CLUE_BAND = { min: 0.08, max: 0.25 } as const;
/**
 * Tips you have to work out (two rows tied together, or a time to place) are dealt first. The
 * direct cross-offs (a trait, two cards struck, a shortlist) come up only now and then, or when
 * nothing else fits.
 */
export const WORK_IT_OUT_TYPES: readonly ClueType[] = ['IF_THEN', 'PAIR_NOT', 'EITHER', 'TIME_ORDER'];
/** Roughly how often a direct cross-off type is tried first. */
export const DIRECT_TIP_SHARE = 0.1;
/**
 * Per tip level: the share of answers a tip should rule out, and how often a direct cross-off is
 * tried first. Hard is the original deal; easy leads with direct tips and lets them do more.
 */
export const TIP_LEVEL_RULES: Record<TipLevel, { band: { min: number; max: number }; directShare: number; plain: boolean }> = {
  easy: { band: { min: 0.15, max: 0.4 }, directShare: 1, plain: true },
  medium: { band: CLUE_BAND, directShare: 0.4, plain: true },
  hard: { band: CLUE_BAND, directShare: DIRECT_TIP_SHARE, plain: false },
};
/** Longest "it was one of these" shortlist. */
const ONE_OF_MAX = 4;

export function cluesPerPlayer(playerCount: number): number {
  return playerCount === 3 ? 2 : 1;
}

function cardHas(c: Case, cardId: CardId | undefined, t: TraitRef): boolean {
  const card = cardId ? findCard(c, cardId) : undefined;
  return !!card && card.attrs[t.attr] === t.value;
}

function orderIn(c: Case, category: CategoryId, cardId: CardId | undefined): number {
  return c.categories.find((k) => k.id === category)?.cards.findIndex((k) => k.id === cardId) ?? -1;
}

/** Pure truth test of a clue against a possible answer. */
export function holds(clue: ClueLogic, answer: Selection, c: Case): boolean {
  switch (clue.type) {
    case 'ATTRIBUTE':
      return cardHas(c, answer[clue.category], clue);
    case 'DOUBLE_NO': {
      const id = answer[clue.category];
      return id !== clue.cards[0] && id !== clue.cards[1];
    }
    case 'PAIR_NOT':
      return !(answer[clue.a.category] === clue.a.card && answer[clue.b.category] === clue.b.card);
    case 'IF_THEN':
      return answer[clue.a.category] !== clue.a.card || answer[clue.b.category] === clue.b.card;
    case 'ONE_OF': {
      const id = answer[clue.category];
      return id !== undefined && clue.cards.includes(id);
    }
    case 'TIME_ORDER': {
      const at = orderIn(c, clue.category, answer[clue.category]);
      const pivot = orderIn(c, clue.category, clue.card);
      return at >= 0 && pivot >= 0 && (clue.before ? at < pivot : at > pivot);
    }
    case 'EITHER':
      return cardHas(c, answer[clue.a.category], clue.a) || cardHas(c, answer[clue.b.category], clue.b);
  }
}

/** The categories a clue talks about. A one-category clue can prove cards out on its own. */
export function clueCategories(clue: ClueLogic): CategoryId[] {
  switch (clue.type) {
    case 'ATTRIBUTE':
    case 'DOUBLE_NO':
    case 'ONE_OF':
    case 'TIME_ORDER':
      return [clue.category];
    default:
      return [clue.a.category, clue.b.category];
  }
}

/** Every combination of one card per category. */
export function allAnswers(c: Case, categories: readonly CategoryId[]): Selection[] {
  let out: Selection[] = [{}];
  for (const catId of categories) {
    const cat = c.categories.find((k) => k.id === catId);
    if (!cat) continue;
    const next: Selection[] = [];
    for (const partial of out) for (const card of cat.cards) next.push({ ...partial, [catId]: card.id });
    out = next;
  }
  return out;
}

/** Share of `pool` that the clue rules out (0–1). */
export function ruledOutShare(clue: ClueLogic, pool: readonly Selection[], c: Case): number {
  if (pool.length === 0) return 0;
  let out = 0;
  for (const s of pool) if (!holds(clue, s, c)) out++;
  return out / pool.length;
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

/** How a tip names a card: by its riddle in a dealt tip (`riddle`), else by its plain `ref`. */
function nameOf(c: Case, id: CardId, riddle: boolean): string {
  const card = findCard(c, id);
  if (!card) return '…';
  return riddle && card.riddle ? card.riddle : card.ref;
}

function form(c: Case, ref: CardRef, which: 'is' | 'isNot', riddle = false): string {
  const cat = c.categories.find((k) => k.id === ref.category);
  const card = findCard(c, ref.card);
  if (!cat || !card) return '…';
  if (riddle && card.riddle) {
    // A riddle is a noun phrase, so it needs a form built round {ref} ("the scene was …").
    const plain = cat.clueForms[which];
    const f = cat.clueForms.riddle?.[which] ?? (plain.includes('{phrase}') ? (which === 'is' ? 'it was {ref}' : "it wasn't {ref}") : plain);
    return f.replace('{ref}', card.riddle);
  }
  return cat.clueForms[which].replace('{ref}', card.ref).replace('{phrase}', card.phrase);
}

function attrDef(c: Case, t: { category: CategoryId; attr: string }): AttributeDef | undefined {
  return c.categories.find((k) => k.id === t.category)?.attributes.find((a) => a.id === t.attr);
}

/** "the culprit had prod access" (falls back to the first sentence of the trait's tip copy). */
export function traitFact(c: Case, t: TraitRef): string {
  const a = attrDef(c, t);
  if (!a) return '…';
  if (a.fact) return t.value ? a.fact.yes : a.fact.no;
  return (t.value ? a.clue.yes : a.clue.no).split(/\.(\s|$)/)[0]!;
}

/** "the Founder, the PM or the Office Dog" */
function orList(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}

/** One of several wordings; `v` = 0 always gives the first (the plain one). */
function pickOf<T>(xs: readonly T[], v: number, shift = 0): T {
  return xs[Math.floor(v / 2 ** shift) % xs.length]!;
}

/**
 * The tip itself, without the sender's voice. Wording `v` (0 = plain). `joined` = it carries on
 * the sender's opener mid-sentence ("Off the record, ", "Badge log says "), so only the wordings
 * listed in `plain` fit: no lead-in of their own ("for the record, ", "not sure which, but ")
 * and no question ("it was the PM? Then…").
 */
function clueBody(c: Case, clue: ClueLogic, v: number, joined = false, riddle = false): string {
  const cardForm = (ref: CardRef, which: 'is' | 'isNot') => form(c, ref, which, riddle);
  const pick = (xs: readonly string[], v: number, plain: readonly number[]) => pickOf(joined ? plain.map((i) => xs[i]!) : xs, v);
  switch (clue.type) {
    case 'ATTRIBUTE': {
      const a = attrDef(c, clue);
      if (!a) return '…';
      const t = clue.value ? a.clue.yes : a.clue.no;
      return pick([t, `one thing's certain: ${t}`, `for the record, ${t}`, `word on the floor: ${t}`], v, [0]);
    }
    case 'DOUBLE_NO': {
      const x = cardForm({ category: clue.category, card: clue.cards[0] }, 'isNot');
      const y = cardForm({ category: clue.category, card: clue.cards[1] }, 'isNot');
      return pick(
        [`${x}, and ${y}.`, `cross two off your list: ${x}, and ${y}.`, `${x}. And before you ask, ${y} either.`, `two things I can rule out: ${x}, and ${y}.`],
        v,
        [0, 2],
      );
    }
    case 'PAIR_NOT': {
      const a = cardForm(clue.a, 'is');
      const b = cardForm(clue.b, 'isNot');
      return pick([`if ${a}, ${b}.`, `${a}? Then ${b}. Simple.`, `one combo you can bin: if ${a}, ${b}.`, `if ${a}, then ${b}, trust me.`], v, [0, 3]);
    }
    case 'IF_THEN': {
      const a = cardForm(clue.a, 'is');
      const b = cardForm(clue.b, 'is');
      return pick([`if ${a}, ${b}.`, `${a}? Then ${b}, no doubt.`, `one thing leads to another: if ${a}, ${b}.`, `if ${a}, then ${b}. Pakka.`], v, [0, 3]);
    }
    case 'ONE_OF': {
      const cat = c.categories.find((k) => k.id === clue.category);
      const refs = clue.cards.map((id) => nameOf(c, id, riddle));
      const f = (cat?.clueForms.oneOf ?? 'it was {list}').replace('{list}', orList(refs));
      return pick([`${f}.`, `narrowed it down for you: ${f}.`, `${f}. One of those, pakka.`, `not sure which, but ${f}.`], v, [0, 2]);
    }
    case 'TIME_ORDER': {
      const r = nameOf(c, clue.card, riddle);
      return clue.before
        ? pick([`it happened before ${r}.`, `it was all over before ${r}.`, `by ${r}, it had already happened.`, `whatever went down, it went down before ${r}.`], v, [0, 1, 2])
        : pick([`it happened after ${r}.`, `${r} had come and gone by the time it happened.`, `it went down some time after ${r}.`, `it was after ${r}. Don't ask me how I know.`], v, [0, 1, 2, 3]);
    }
    case 'EITHER': {
      const a = traitFact(c, clue.a);
      const b = traitFact(c, clue.b);
      return pick(
        [`either ${a}, or ${b}. Maybe both.`, `one of these is true, maybe both: ${a}, or ${b}.`, `can't say which, but ${a}, or ${b}. Could be both.`, `a witness swears ${a}, or ${b}, or both.`],
        v,
        [0],
      );
    }
  }
}

/**
 * "if it was the Intern, it wasn't on the Rooftop." (without the sender's handle). A dealt tip
 * (with `v`) is worded one of several ways, in its sender's voice; plain logic reads the plain way.
 */
export function clueText(c: Case, clue: ClueLogic | Clue): string {
  const v = 'v' in clue && typeof clue.v === 'number' ? clue.v : null;
  // A dealt tip names cards by their riddles ("the one on a three-month stipend"): working out
  // which card it means is part of the puzzle. Plain logic names them outright.
  const riddle = v !== null && !('plain' in clue && clue.plain);
  const voice = v !== null && 'sender' in clue ? c.senderVoices?.[clue.sender] : undefined;
  if (!voice) return clueBody(c, clue, v ?? 0, false, riddle);
  const open = voice.open.length ? pickOf(voice.open, v!, 8) : '';
  // An opener that's a sentence of its own ("Psst. ") starts the tip as a new sentence; a tag
  // ("[auto] ") stands apart; anything else ("Off the record, ") runs on into the tip.
  const body = clueBody(c, clue, v!, open !== '' && !/[.!?\]]\s*$/.test(open), riddle);
  const start = /[.!?]\s*$/.test(open) ? body.charAt(0).toUpperCase() + body.slice(1) : body;
  return `${open}${start}${voice.close.length ? pickOf(voice.close, v!, 16) : ''}`;
}

/** Card ids a clue mentions (for leak checks). */
export function clueCards(clue: ClueLogic): CardId[] {
  switch (clue.type) {
    case 'ATTRIBUTE':
    case 'EITHER':
      return [];
    case 'DOUBLE_NO':
    case 'ONE_OF':
      return [...clue.cards];
    case 'TIME_ORDER':
      return [clue.card];
    case 'PAIR_NOT':
    case 'IF_THEN':
      return [clue.a.card, clue.b.card];
  }
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

/** All TRUE clues of one type that only mention cards outside `exclude`. */
export function candidateClues(
  c: Case,
  cats: readonly Category[],
  answer: Selection,
  exclude: ReadonlySet<CardId>,
  type: ClueType,
): ClueLogic[] {
  const out: ClueLogic[] = [];
  const usable = (cat: Category) => cat.cards.filter((k) => !exclude.has(k.id));
  switch (type) {
    case 'ATTRIBUTE':
      for (const cat of cats) {
        const card = findCard(c, answer[cat.id]!);
        if (!card) continue;
        for (const a of cat.attributes) out.push({ type, category: cat.id, attr: a.id, value: card.attrs[a.id] === true });
      }
      break;
    case 'DOUBLE_NO':
      for (const cat of cats) {
        const cards = usable(cat).filter((k) => k.id !== answer[cat.id]);
        for (let i = 0; i < cards.length; i++)
          for (let j = i + 1; j < cards.length; j++) out.push({ type, category: cat.id, cards: [cards[i]!.id, cards[j]!.id] });
      }
      break;
    case 'PAIR_NOT':
    case 'IF_THEN':
      for (const x of cats)
        for (const y of cats) {
          if (x.id === y.id) continue;
          // PAIR_NOT is symmetric: only emit each category pair once, in case order.
          if (type === 'PAIR_NOT' && cats.indexOf(x) > cats.indexOf(y)) continue;
          for (const a of usable(x))
            for (const b of usable(y)) {
              const clue: ClueLogic = { type, a: { category: x.id, card: a.id }, b: { category: y.id, card: b.id } };
              if (holds(clue, answer, c)) out.push(clue);
            }
        }
      break;
    case 'ONE_OF':
      for (const cat of cats) {
        const ans = answer[cat.id];
        const others = usable(cat).filter((k) => k.id !== ans);
        // Shortlists of 2..ONE_OF_MAX cards with the answer among them, always leaving a card out.
        for (const pickOthers of subsets(others.map((k) => k.id), 1, Math.min(ONE_OF_MAX - 1, others.length - 1))) {
          const set = new Set([ans, ...pickOthers]);
          // Listed in case order, so the answer's place in the list gives nothing away.
          out.push({ type, category: cat.id, cards: cat.cards.filter((k) => set.has(k.id)).map((k) => k.id) });
        }
      }
      break;
    case 'TIME_ORDER':
      for (const cat of cats) {
        if (!cat.ordered) continue;
        const at = cat.cards.findIndex((k) => k.id === answer[cat.id]);
        cat.cards.forEach((pivot, i) => {
          if (i === at || exclude.has(pivot.id)) return;
          out.push({ type, category: cat.id, card: pivot.id, before: at < i });
        });
      }
      break;
    case 'EITHER':
      for (let i = 0; i < cats.length; i++)
        for (let j = i + 1; j < cats.length; j++) {
          const x = cats[i]!;
          const y = cats[j]!;
          const ax = findCard(c, answer[x.id]!);
          const ay = findCard(c, answer[y.id]!);
          if (!ax || !ay) continue;
          for (const p of x.attributes)
            for (const q of y.attributes)
              for (const vp of [true, false])
                for (const vq of [true, false]) {
                  const clue: ClueLogic = { type, a: { category: x.id, attr: p.id, value: vp }, b: { category: y.id, attr: q.id, value: vq } };
                  if (holds(clue, answer, c)) out.push(clue);
                }
        }
      break;
  }
  return out;
}

/** Every subset of `xs` with between `min` and `max` items. */
function subsets<T>(xs: readonly T[], min: number, max: number): T[][] {
  const out: T[][] = [];
  const walk = (from: number, acc: T[]) => {
    if (acc.length >= min) out.push([...acc]);
    if (acc.length === max) return;
    for (let i = from; i < xs.length; i++) walk(i + 1, [...acc, xs[i]!]);
  };
  walk(0, []);
  return out;
}

/** How many different cards each category still has across `answers`. */
function spread(answers: readonly Selection[], categories: readonly CategoryId[]): Map<CategoryId, number> {
  return new Map(categories.map((cat) => [cat, new Set(answers.map((s) => s[cat])).size]));
}

interface TallyRow {
  /** Just the grouped categories' cards. */
  sel: Selection;
  count: number;
}
type Tally = TallyRow[];

/** `answers` grouped by their cards in `on` (cached in `cache`). */
function tallyOf(cache: Map<string, Tally>, answers: readonly Selection[], on: readonly CategoryId[]): Tally {
  const key = on.join('|');
  let t = cache.get(key);
  if (!t) {
    const rows = new Map<string, TallyRow>();
    for (const s of answers) {
      const k = on.map((cat) => s[cat]).join('|');
      const row = rows.get(k);
      if (row) row.count++;
      else rows.set(k, { sel: Object.fromEntries(on.map((cat) => [cat, s[cat]!])), count: 1 });
    }
    t = [...rows.values()];
    cache.set(key, t);
  }
  return t;
}

/** A steady wording pick for a dealt tip (doesn't touch the game's rng, so deals stay the same). */
function wordingFor(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Deal clues to every player (mutates `state.players[].clues`).
 * For each player: candidates use cards they don't hold (and that aren't face-up), each clue is true,
 * rules out 8–25% of the answers that player can't already rule out (or as near as it gets), and
 * the player's clues together never narrow it down to a single answer or give a whole category
 * away. Tips to work out come first (see WORK_IT_OUT_TYPES), players get different clue types where
 * possible, and each tip gets one of several wordings in its sender's voice.
 */
export function dealClues(state: GameState, c: Case, rng: Rng): void {
  const cats = activeCategories(c, state.settings);
  const everything = allAnswers(c, state.categories);
  const perPlayer = cluesPerPlayer(state.players.length);
  const rules = TIP_LEVEL_RULES[state.settings.tipLevel ?? 'hard'];
  const band = rules.band;
  const typeUse = new Map<ClueType, number>(CLUE_TYPES.map((t) => [t, 0]));
  const senders = shuffle([...c.clueSenders], rng);
  let senderIdx = 0;

  for (const p of state.players) {
    const exclude = new Set<CardId>([...p.hand, ...state.faceUp]);
    const pool = everything.filter((s) => Object.values(s).every((id) => !exclude.has(id)));
    let remaining = pool;
    const usedTypes = new Set<ClueType>();
    p.clues = [];

    for (let k = 0; k < perPlayer; k++) {
      // Work-it-out types first (now and then a direct one leads); within each group the
      // least-used types across the table first, random tie-break.
      const byUse = (types: readonly ClueType[]) =>
        shuffle(
          types.filter((t) => !usedTypes.has(t)),
          rng,
        ).sort((a, b) => typeUse.get(a)! - typeUse.get(b)!);
      const workItOut = byUse(CLUE_TYPES.filter((t) => WORK_IT_OUT_TYPES.includes(t)));
      const direct = byUse(CLUE_TYPES.filter((t) => !WORK_IT_OUT_TYPES.includes(t)));
      const order = rng.int(1000) < rules.directShare * 1000 ? [...direct, ...workItOut] : [...workItOut, ...direct];

      const before = spread(remaining, state.categories);
      // A clue only reads its own categories, so it's judged on answers grouped by those cards.
      const poolTally = new Map<string, Tally>();
      const leftTally = new Map<string, Tally>();
      let chosen: ClueLogic | null = null;
      let fallback: { clue: ClueLogic; distance: number } | null = null;
      for (const type of order) {
        const good: ClueLogic[] = [];
        for (const clue of candidateClues(c, cats, state.answer, exclude, type)) {
          const on = clueCategories(clue);
          let out = 0;
          for (const g of tallyOf(poolTally, pool, on)) if (!holds(clue, g.sel, c)) out += g.count;
          const share = out / pool.length;
          let left = 0;
          const alive = on.map(() => new Set<CardId>());
          for (const g of remaining === pool ? tallyOf(poolTally, pool, on) : tallyOf(leftTally, remaining, on)) {
            if (!holds(clue, g.sel, c)) continue;
            left += g.count;
            on.forEach((cat, i) => alive[i]!.add(g.sel[cat]!));
          }
          if (left < 2 || left === remaining.length) continue; // never pins it down; must add something
          // Never gives a whole category away: wherever two or more cards were still open, two stay open.
          if (on.some((cat, i) => before.get(cat)! >= 2 && alive[i]!.size < 2)) continue;
          // (Only after an earlier tip can it squeeze a category it doesn't mention.)
          if (remaining !== pool) {
            const after = spread(remaining.filter((s) => holds(clue, s, c)), state.categories);
            if (state.categories.some((cat) => before.get(cat)! >= 2 && after.get(cat)! < 2)) continue;
          }
          if (share >= band.min && share <= band.max) good.push(clue);
          else {
            const distance = share < band.min ? band.min - share : share - band.max;
            if (!fallback || distance < fallback.distance) fallback = { clue, distance };
          }
        }
        if (good.length) {
          chosen = good[rng.int(good.length)]!;
          break;
        }
      }
      const picked = chosen ?? fallback?.clue ?? null;
      if (!picked) continue;
      usedTypes.add(picked.type);
      typeUse.set(picked.type, typeUse.get(picked.type)! + 1);
      const sender = senders[senderIdx++ % senders.length] ?? '@ops-bot';
      p.clues.push({
        ...picked,
        sender,
        v: wordingFor(`${state.id}|${p.id}|${k}|${JSON.stringify(picked)}`),
        ...(rules.plain ? { plain: true } : {}),
      } as Clue);
      remaining = remaining.filter((s) => holds(picked, s, c));
    }
  }
}
