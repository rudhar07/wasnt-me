'use client';

import { activeCategories, findCard, getCase, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import { useRef } from 'react';
import { nameOf } from '@/lib/events';
import { CategoryRow } from './board/CategoryRow';
import { ReadyPill } from './board/ReadyPill';
import { leftIn, SuspectMeter } from './board/SuspectMeter';
import { useSolvedHop } from './board/useSolvedHop';

export function Board({
  game,
  selection,
  onSelect,
  ruledOut,
}: {
  game: PlayerView;
  selection: Selection;
  /** Takes an updater so quick taps in a row each build on the latest pick. */
  onSelect: (update: (prev: Selection) => Selection) => void;
  ruledOut: Set<string>;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const c = getCase(game.caseId);
  const cats = activeCategories(c, game.settings);
  const meId = game.me?.id ?? null;
  const hand = new Set(game.me?.hand ?? []);
  const faceUp = new Set([...game.faceUp, ...game.players.flatMap((p) => p.revealedHand ?? [])]);
  // Every category down to one card: the notes point at a single answer.
  const solved = game.phase !== 'GAME_OVER' && cats.length > 0 && cats.every((cat) => leftIn(cat, ruledOut) === 1);
  const hops = useSolvedHop(solved);
  // A card picked in every category: the theory is ready to make.
  const ready = cats.length > 0 && cats.every((cat) => !!selection[cat.id]);
  const wave = useSolvedHop(ready);

  // What's happening with the current theory (if any).
  const current = game.pending ?? game.lastTheory;
  let theoryStatus: string | null = null;
  if (game.pending) {
    theoryStatus =
      game.pending.disprover === meId && game.pending.lied
        ? '🤫 You pretended you can’t. Passing…'
        : game.pending.disprover === meId && game.pending.validCards?.length === 0
          ? 'You have none of those cards. Passing…'
          : game.pending.disprover === meId
            ? 'Your move: show a card…'
            : `Waiting for ${nameOf(game, game.pending.disprover, meId)} to show a card…`;
  } else if (game.lastTheory) {
    const lt = game.lastTheory;
    if (!lt.disprover) theoryStatus = '🤐 Nobody could disprove it.';
    else if (lt.card) {
      const card = findCard(c, lt.card);
      theoryStatus =
        lt.theorist === meId
          ? `🃏 ${nameOf(game, lt.disprover)} showed you ${card?.emoji} ${card?.name}.`
          : `🃏 You showed ${nameOf(game, lt.theorist)} ${card?.emoji} ${card?.name}.`;
    } else theoryStatus = `🃏 ${nameOf(game, lt.disprover, meId)} showed ${nameOf(game, lt.theorist, meId)} a card.`;
  }

  return (
    <div className="panel flex flex-col gap-4 p-3 short:gap-2.5 short:px-2.5 short:py-2" data-testid="board">
      {/* A sideways phone puts the title row beside the meter (and drops the title): one slim line. */}
      <div className="flex flex-col gap-4 short:flex-row short:items-center short:gap-3">
        <div className="flex items-center justify-between short:order-last short:shrink-0">
          <div className="flex min-w-0 items-center gap-2">
            <h2 ref={titleRef} tabIndex={-1} className="panel-title outline-none short:sr-only">
              Case board
            </h2>
            <ReadyPill on={ready && game.phase !== 'GAME_OVER'} />
          </div>
          {Object.keys(selection).length > 0 && (
            <button className="press -my-3 -mr-2 min-h-11 min-w-11 px-2 font-mono text-xs text-muted underline-offset-2 hover:underline" onClick={() => {
                onSelect(() => ({}));
                // The button goes away once nothing's picked: keep focus on the board, not the page.
                titleRef.current?.focus();
              }}
            >
              clear
            </button>
          )}
        </div>

        <div className="min-w-0 short:flex-1">
          <SuspectMeter cats={cats} ruledOut={ruledOut} solved={solved} selection={selection} lockedOut={!!game.players.find((p) => p.id === game.me?.id)?.lockedOut} />
        </div>
      </div>

      {current && theoryStatus && game.phase !== 'GAME_OVER' && (
        <div className="rounded-lg border border-line bg-panel-2 p-3 text-sm" data-testid="current-theory">
          <div className="font-mono text-xs text-muted">
            {nameOf(game, current.theorist, meId)}
            {current.theorist === meId ? 'r' : "'s"} theory
          </div>
          <div className="mt-0.5 font-semibold">{selectionText(c, game.categories, current.theory)}</div>
          <div className="mt-1 text-muted">{theoryStatus}</div>
        </div>
      )}

      {cats.map((cat, i) => (
        <CategoryRow
          // Keyed on the game too, so a new game deals its cards in afresh.
          key={`${game.gameId}:${cat.id}`}
          index={i}
          cat={cat}
          picked={selection[cat.id]}
          ruledOut={ruledOut}
          hand={hand}
          faceUp={faceUp}
          hops={hops}
          wave={wave}
          onPick={(card) => onSelect((prev) => ({ ...prev, [cat.id]: card }))}
        />
      ))}
    </div>
  );
}
