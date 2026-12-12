'use client';

import { activeCategories, findCard, getCase, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import { useRef } from 'react';
import { nameOf } from '@/lib/events';
import { askingOrder, outcomeText, theoriesIn } from '@/lib/theories';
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
          <AskingChain game={game} />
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

      <MyTheories game={game} />
    </div>
  );
}

/**
 * Who gets asked about the theory on the table, in order, ticked off as each one passes:
 * "Asking: Sam ✓ → Priya … → Leo". Public: only who passed and who is up, never a card.
 */
function AskingChain({ game }: { game: PlayerView }) {
  const meId = game.me?.id ?? null;
  const current = game.pending ?? game.lastTheory;
  const rec = theoriesIn(game).at(-1);
  if (!current || !rec || rec.player !== current.theorist) return null;
  const order = askingOrder(game, rec.player, rec.passed);
  if (!order.length) return null;
  const asking = game.pending?.disprover ?? null;
  const showed = game.pending ? null : (game.lastTheory?.disprover ?? null);
  // Once someone shows a card, nobody after them is asked.
  const cut = showed ? order.indexOf(showed) : -1;
  return (
    <ol className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-0.5 font-mono text-xs" aria-label="Who gets asked, in order" data-testid="asking-chain">
      <li className="text-muted">Asking:</li>
      {order.map((id, i) => {
        const name = nameOf(game, id, meId);
        const passed = rec.passed.includes(id);
        const state = passed ? 'passed' : id === asking ? 'asking' : id === showed ? 'showed' : cut >= 0 && i > cut ? 'skipped' : 'waiting';
        return (
          <li key={id} className="flex items-center gap-1" data-state={state}>
            {i > 0 && <span aria-hidden className="text-muted">→</span>}
            <span
              className={
                state === 'passed'
                  ? 'text-muted line-through decoration-1'
                  : state === 'asking'
                    ? 'font-bold text-ink'
                    : state === 'showed'
                      ? 'font-bold text-accent'
                      : 'text-muted opacity-60'
              }
            >
              {name}
            </span>
            {state === 'passed' && <span className="text-muted" aria-label="passed">✓</span>}
            {state === 'asking' && <span className="animate-pulse text-ink" aria-label="being asked">…</span>}
            {state === 'showed' && <span aria-label="showed a card">🃏</span>}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Every theory I've made this game and how it went, newest first, so nobody has to dig
 * through the incident log for them. Folded away until opened.
 */
function MyTheories({ game }: { game: PlayerView }) {
  const meId = game.me?.id ?? null;
  if (!meId) return null;
  const mine = theoriesIn(game)
    .filter((t) => t.player === meId)
    .reverse();
  if (!mine.length) return null;
  const c = getCase(game.caseId);
  return (
    <details className="group rounded-lg border border-line bg-panel-2 text-sm" data-testid="my-theories">
      <summary className="press flex min-h-11 cursor-pointer list-none items-center justify-between px-3 font-mono text-xs text-muted">
        <span>
          📋 My theories <span className="text-ink">({mine.length})</span>
        </span>
        <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <ol className="flex flex-col gap-2 border-t border-line px-3 py-2">
        {mine.map((t) => (
          <li key={t.seq} data-testid="my-theory">
            <div className="flex items-baseline gap-2">
              <span className="shrink-0 font-mono text-xs text-muted">Turn {t.turn}</span>
              <span className="font-semibold">{selectionText(c, game.categories, t.theory)}</span>
            </div>
            <div className="text-muted">
              {outcomeText(game, t)}
              {t.passed.length > 0 && (
                <span className="text-xs"> · passed: {t.passed.map((id) => nameOf(game, id, meId)).join(', ')}</span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
