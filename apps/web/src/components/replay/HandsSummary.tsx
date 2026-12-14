'use client';

import { findCard, getCase, type CardId, type PlayerView } from '@wasnt-me/engine';
import { CardIcon } from '@/lib/cardIcons';
import type { Replay } from '@/lib/replay';
import { AvatarBadge } from '../ui';

/**
 * Who held what, all game, in one compact row: each player's hand, the face-up cards, and the
 * sealed case file with the answer. Cards named in the step on screen get a ring, so you can see
 * where each one was hiding.
 */
export function HandsSummary({ game, replay, named }: { game: PlayerView; replay: Replay; named: ReadonlySet<CardId> }) {
  const c = getCase(game.caseId);
  const meId = game.me?.id ?? null;
  const chip = (id: CardId, answer = false) => {
    const card = findCard(c, id);
    const lit = named.has(id);
    return (
      <li
        key={id}
        title={card?.name ?? id}
        // The step's own cards stand out; the rest fade back, so you see where each was hiding.
        className={`paper-slip relative flex size-8 shrink-0 items-center justify-center transition-opacity ${answer ? 'ring-2 ring-accent' : ''} ${
          named.size && !lit ? 'opacity-40' : ''
        }`}
        data-lit={lit || undefined}
      >
        <CardIcon cardId={id} size={18} />
        <span className="sr-only">
          {card?.name ?? id}
          {lit ? ' (named in this step)' : ''}
        </span>
      </li>
    );
  };
  const group = (key: string, label: React.ReactNode, cards: CardId[] | null, opts: { answer?: boolean; sr: string }) => (
    <li key={key} className="flex shrink-0 flex-col gap-1" aria-label={opts.sr}>
      <span className={`flex max-w-[9rem] items-center gap-1 truncate font-mono text-[10px] tracking-widest uppercase ${opts.answer ? 'text-accent-text' : 'text-muted'}`}>
        {label}
      </span>
      {cards ? (
        <ul className="flex gap-1.5">{cards.map((id) => chip(id, opts.answer))}</ul>
      ) : (
        <span className="flex h-8 items-center font-mono text-[11px] text-muted">not shown</span>
      )}
    </li>
  );
  const answerCards = game.categories.flatMap((cat) => (replay.answer[cat] ? [replay.answer[cat]!] : []));
  return (
    <section aria-labelledby="replay-hands-title" className="min-w-0">
      <h3 id="replay-hands-title" className="panel-title mb-1.5">
        Who held what
      </h3>
      {/* One row that scrolls sideways on a phone; wraps on anything wider. */}
      <ul className="-mx-1 flex gap-4 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-2 [touch-action:pan-x] sm:flex-wrap sm:overflow-visible" data-testid="replay-hands">
        {group('answer', 'Case file', answerCards, { answer: true, sr: 'The case file: the answer' })}
        {replay.faceUp.length > 0 && group('table', 'Table', replay.faceUp, { sr: 'Face-up on the table' })}
        {replay.hands.map((h) => {
          const p = game.players.find((x) => x.id === h.player);
          const label = h.player === meId ? 'You' : (p?.name ?? 'Someone');
          return group(
            h.player,
            <>
              {p && <AvatarBadge avatar={p.avatar} size="sm" />}
              <span className="truncate normal-case tracking-normal font-ui text-xs text-ink">{label}</span>
            </>,
            h.cards,
            { sr: h.player === meId ? 'Your hand' : `${label}’s hand` },
          );
        })}
      </ul>
    </section>
  );
}
