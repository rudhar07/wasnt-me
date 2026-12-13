'use client';

import { activeCategories, findCard, getCase, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import { Cards, ClipboardText } from '@phosphor-icons/react';
import { useRef } from 'react';
import { nameOf } from '@/lib/events';
import { useFewerAnimations } from '@/lib/motionPref';
import { askingOrder, outcomeText, theoriesIn } from '@/lib/theories';
import { CategoryRow } from './board/CategoryRow';
import { Pin } from './evidence/EvidenceArt';
import { ReadyPill } from './board/ReadyPill';
import { leftIn, SuspectMeter } from './board/SuspectMeter';
import { bringClear } from './board/clearView';
import { useCardCap } from './board/useCardCap';
import { useSolvedHop } from './board/useSolvedHop';

export function Board({
  game,
  selection,
  onSelect,
  ruledOut,
  onCrossOut,
}: {
  game: PlayerView;
  selection: Selection;
  /** Takes an updater so quick taps in a row each build on the latest pick. */
  onSelect: (update: (prev: Selection) => Selection) => void;
  ruledOut: Set<string>;
  /** Right-click on a card: cross it out in the notebook, or bring it back. */
  onCrossOut?: (card: string) => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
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
  useCardCap(frameRef, rowsRef);
  const fewer = useFewerAnimations();
  /** Brings the first row after row `i` (else before it) with nothing picked into the clear part of the screen. */
  const showNextRow = (i: number) => {
    const order = [...cats.keys()].slice(i + 1).concat([...cats.keys()].slice(0, i));
    const next = order.find((j) => !selection[cats[j]!.id]);
    if (next === undefined) return;
    // After the pick has rendered (and the card has started its jump).
    requestAnimationFrame(() => {
      const row = rowsRef.current?.children[next];
      if (row instanceof HTMLElement) bringClear(row, { smooth: !fewer });
    });
  };
  // Case closed: the real answer gets stamped on the board.
  const answer = game.phase === 'GAME_OVER' ? game.answer : null;

  // What's happening with the current theory (if any).
  const current = game.pending ?? game.lastTheory;
  let theoryStatus: string | null = null;
  if (game.pending) {
    theoryStatus =
      game.pending.disprover === meId && game.pending.lied
        ? 'You pretended you can’t. Passing…'
        : game.pending.disprover === meId && game.pending.validCards?.length === 0
          ? 'You have none of those cards. Passing…'
          : game.pending.disprover === meId
            ? 'Your move: show a card…'
            : `Waiting for ${nameOf(game, game.pending.disprover, meId)} to show a card…`;
  } else if (game.lastTheory) {
    const lt = game.lastTheory;
    if (!lt.disprover) theoryStatus = 'Nobody could disprove it.';
    else if (lt.card) {
      const card = findCard(c, lt.card);
      theoryStatus =
        lt.theorist === meId
          ? `${nameOf(game, lt.disprover)} showed you ${card?.name}.`
          : `You showed ${nameOf(game, lt.theorist)} ${card?.name}.`;
    } else theoryStatus = `${nameOf(game, lt.disprover, meId)} showed ${nameOf(game, lt.theorist, meId)} a card.`;
  }

  return (
    // A cork board in a wooden frame; everything on it is pinned paper.
    <div ref={frameRef} className="cork-frame rounded-md p-2 short:p-1.5 lg:flex lg:grow lg:flex-col" data-testid="board">
    <div className="@container/cork cork flex flex-col gap-4 rounded-sm p-3 short:gap-2.5 short:px-2.5 short:py-2 lg:grow lg:[@media(max-height:900px)]:gap-2.5 lg:[@media(max-height:900px)]:px-2.5 lg:[@media(max-height:900px)]:py-2">
      {/* A wide board pins the theory on the table beside the case report, not under it: the
          cards keep that much more height. */}
      <div className="flex flex-col gap-4 short:gap-2.5 lg:[@media(max-height:900px)]:gap-2.5 @[60rem]/cork:flex-row @[60rem]/cork:items-center">
      {/* The case report pinned at the top: title, ready stamp and the meter.
          A sideways phone puts the title row beside the meter (and drops the title): one slim line.
          A laptop 900px tall or less slims the meter to one line too (and drops the title, so the
          bar keeps its length), leaving the cards the room. */}
      <div className="relative flex -rotate-[0.4deg] flex-col gap-4 bg-panel px-3 pt-3 pb-2 shadow-[0_2px_5px_rgb(0_0_0/0.3)] short:flex-row short:items-center short:gap-3 short:py-1.5 lg:flex-row lg:items-center lg:gap-6 lg:py-2 lg:[@media(max-height:900px)]:py-1.5 @[60rem]/cork:min-w-0 @[60rem]/cork:flex-[3]">
        <Pin />
        <div className="flex items-center justify-between short:order-last short:shrink-0">
          <div className="flex min-w-0 items-center gap-2">
            <h2 ref={titleRef} tabIndex={-1} className="panel-title outline-none short:sr-only lg:[@media(max-height:900px)]:sr-only">
              Case board
            </h2>
            <ReadyPill on={ready && game.phase !== 'GAME_OVER'} />
          </div>
          {Object.keys(selection).length > 0 && (
            <button className="press -my-3 -mr-2 min-h-11 min-w-11 px-2 font-mono text-xs text-muted underline decoration-accent decoration-wavy underline-offset-4 hover:text-accent-text" onClick={() => {
                onSelect(() => ({}));
                // The button goes away once nothing's picked: keep focus on the board, not the page.
                titleRef.current?.focus();
              }}
            >
              clear
            </button>
          )}
        </div>

        <div className="min-w-0 short:flex-1 lg:flex-1">
          <SuspectMeter cats={cats} ruledOut={ruledOut} solved={solved} selection={selection} lockedOut={!!game.players.find((p) => p.id === game.me?.id)?.lockedOut} />
        </div>
      </div>

      {current && theoryStatus && game.phase !== 'GAME_OVER' && (
        // The theory on the table: an index card pinned to the board.
        <div className="index-card ruled relative mx-1 rotate-[0.6deg] bg-panel px-3 pt-3.5 pb-2.5 text-sm shadow-[0_3px_8px_rgb(0_0_0/0.3)] @[60rem]/cork:min-w-0 @[60rem]/cork:flex-[2]" data-testid="current-theory">
          <Pin red />
          <div className="font-mono text-xs tracking-wide text-muted uppercase">
            {nameOf(game, current.theorist, meId)}
            {current.theorist === meId ? 'r' : "'s"} theory
          </div>
          <div className="font-hand mt-0.5 text-xl leading-tight text-ink">{selectionText(c, game.categories, current.theory)}</div>
          <div className="mt-1 text-muted">{theoryStatus}</div>
          <AskingChain game={game} />
        </div>
      )}
      </div>

      {/* On a laptop or bigger useCardCap picks the layout giving the biggest cards that still let
          the whole board fit the column's height (categories one under another or two side by
          side, six cards to a line or three) and marks it here: data-fit, --across, --four and
          --card-cap. The rows then sit in the middle of any cork left over. Unmarked (phones,
          tablets), each row sizes itself to its width. */}
      <div
        ref={rowsRef}
        // A card reached with Tab on the first or last row can land under the pinned turn note,
        // tabs or action bar: once the browser has scrolled it "into view", nudge it clear of them.
        onFocus={(e) => {
          const card = e.target;
          if (!(card instanceof HTMLElement) || !card.matches('[data-testid^="board-"]:focus-visible')) return;
          requestAnimationFrame(() => bringClear(card));
        }}
        className="flex flex-col gap-4 short:gap-2.5 lg:[@media(max-height:900px)]:gap-2.5 data-fit:grow data-[fit=1]:justify-center-safe data-[fit=2]:grid data-[fit=2]:grid-cols-2 data-[fit=3]:grid data-[fit=3]:grid-cols-3 data-[fit=3]:[&>:nth-child(3n+1):last-child]:col-span-full data-[fit=3]:[&>:nth-child(3n+1):last-child]:justify-self-center data-[fit=3]:[&>:nth-child(3n+1):last-child]:w-[min(100%,calc(var(--line)*var(--card-cap)+(var(--line)-1)*0.5rem))] data-[fit]:not-data-[fit=1]:items-start data-[fit]:not-data-[fit=1]:gap-x-6 data-[fit]:not-data-[fit=1]:[align-content:safe_center] [&[data-fit]_.board-grid]:grid-cols-[repeat(var(--across),minmax(0,var(--card-cap)))] [&[data-fit]_.board-grid.board-grid-4]:grid-cols-[repeat(var(--four),minmax(0,var(--card-cap)))] [&[data-fit]_.board-grid>*]:col-start-auto [&[data-fit]_.board-grid]:gap-x-2"
      >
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
          answer={answer?.[cat.id]}
          hops={hops}
          wave={wave}
          onCrossOut={onCrossOut}
          // A second tap on the picked card takes the pick back off the row.
          onPick={(card, tapped) => {
            // Watching, not seated: there's no theory to build, so a tap picks nothing.
            if (!meId) return;
            onSelect((prev) => {
              if (prev[cat.id] !== card) return { ...prev, [cat.id]: card };
              const { [cat.id]: _, ...rest } = prev;
              return rest;
            });
            // A fresh pick by tap: the next row still to pick comes into view if it's off screen
            // (under the action bar, or below the fold), so the theory builds without hunting.
            // Not from the keyboard: the cards there are reached with Tab, and focus scrolls itself.
            if (tapped && selection[cat.id] !== card) showNextRow(i);
          }}
        />
      ))}
      </div>

      <MyTheories game={game} />
    </div>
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
    <ol className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1 font-mono text-xs" aria-label="Who gets asked, in order" data-testid="asking-chain">
      <li className="text-muted">Asking:</li>
      {order.map((id, i) => {
        const name = nameOf(game, id, meId);
        const passed = rec.passed.includes(id);
        const state = passed ? 'passed' : id === asking ? 'asking' : id === showed ? 'showed' : cut >= 0 && i > cut ? 'skipped' : 'waiting';
        return (
          <li key={id} className="flex items-center gap-1" data-state={state}>
            {/* Red string from one name to the next. */}
            {i > 0 && <span aria-hidden className={`mx-0.5 block h-0.5 w-4 bg-accent/80 ${i % 2 ? 'rotate-[-6deg]' : 'rotate-[5deg]'}`} />}
            <span
              className={`font-hand text-base leading-none ${
                state === 'passed'
                  ? 'text-muted line-through decoration-accent decoration-2'
                  : state === 'asking'
                    ? 'font-bold text-ink'
                    : state === 'showed'
                      ? 'font-bold text-accent-text'
                      : 'text-muted'
              }`}
            >
              {name}
            </span>
            {state === 'passed' && <span role="img" className="text-muted" aria-label="passed">✓</span>}
            {state === 'asking' && <span role="img" className="animate-pulse text-ink" aria-label="being asked">…</span>}
            {state === 'showed' && <span role="img" aria-label="showed a card" className="text-accent-text"><Cards aria-hidden size={16} weight="bold" /></span>}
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
    // A manila folder pinned to the board, holding a little stack of index cards.
    <details
      className="folder group relative mt-1 rounded-sm rounded-tl-none text-sm shadow-[0_3px_8px_rgb(0_0_0/0.3)]"
      data-testid="my-theories"
    >
      {/* The folder's tab. */}
      <span
        aria-hidden
        className="folder-tab absolute -top-3 left-0 block h-3 w-28 rounded-t-sm"
        style={{ background: 'var(--color-manila-dark-2)' }}
      />
      <summary className="press flex min-h-11 cursor-pointer list-none items-center justify-between px-3 font-mono text-xs tracking-wide text-ink uppercase">
        <span>
          <ClipboardText aria-hidden size={16} weight="bold" className="mr-1 inline-block align-[-3px]" />My theories <span className="font-hand text-base text-ink normal-case">({mine.length})</span>
        </span>
        <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <ol className="flex flex-col gap-2.5 px-2.5 pt-1 pb-3">
        {mine.map((t, i) => (
          <li
            key={t.seq}
            data-testid="my-theory"
            className={`index-card bg-panel px-2.5 py-2 shadow-[0_1px_3px_rgb(0_0_0/0.25)] ${i % 2 ? 'rotate-[0.7deg]' : '-rotate-[0.5deg]'}`}
          >
            <div className="flex items-baseline gap-2">
              <span className="shrink-0 font-mono text-xs text-muted">Turn {t.turn}</span>
              <span className="font-hand text-lg leading-tight text-ink">{selectionText(c, game.categories, t.theory)}</span>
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
