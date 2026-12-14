import { activeCategories, categoryOfCard, evenDealExtras, MAX_PLAYERS, MIN_PLAYERS, spareCards, type Case, type Settings } from '@wasnt-me/engine';

/** "Who", "Who or How", "Who, How or Where" */
function list(items: readonly string[], last: 'or' | 'and'): string {
  return items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} ${last} ${items.at(-1)}`;
}

/**
 * The lobby's one-line note under Even deal, for the players here now: what it adds, or that
 * nothing is needed, or (switched off) how many cards would go face-up instead.
 */
export function evenDealNote(c: Case, settings: Pick<Settings, 'includeOptional' | 'evenDeal'>, players: number): string {
  if (players < MIN_PLAYERS || players > MAX_PLAYERS) return 'Adds spare cards when the table needs them, so every hand is the same size.';
  const cats = activeCategories(c, settings);
  const deck = cats.reduce((n, cat) => n + cat.cards.length - 1, 0);
  const k = evenDealExtras(c, settings, players);
  const left = deck % players;
  if (!settings.evenDeal) {
    if (!left) return `${players} players: the cards already share out evenly.`;
    return `Off: ${left} card${left > 1 ? 's' : ''} left face-up for everyone with ${players} players.`;
  }
  if (k === 0) return `No spare cards needed for ${players} players.`;
  const spareCats = new Set(spareCards(c).map((s) => categoryOfCard(c, s.id)));
  const from = cats.filter((cat) => spareCats.has(cat.id)).map((cat) => cat.label);
  const hand = (deck + k) / players;
  const which = k === from.length ? `a spare ${list(from, 'and')}` : k === 1 ? `1 spare card (${list(from, 'or')}, at random)` : `${k} spare cards (from ${list(from, 'and')}, at random)`;
  return `${players} players: adds ${which} so everyone holds ${hand}.`;
}
