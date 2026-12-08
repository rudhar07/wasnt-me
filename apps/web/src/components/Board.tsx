'use client';

import { activeCategories, findCard, getCase, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { nameOf } from '@/lib/events';
import { Hop } from './board/Hop';
import { LastCardGlow } from './board/LastCardGlow';
import { LeftCount } from './board/LeftCount';
import { StrikeName } from './board/StrikeName';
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
  const c = getCase(game.caseId);
  const cats = activeCategories(c, game.settings);
  const meId = game.me?.id ?? null;
  const hand = new Set(game.me?.hand ?? []);
  const faceUp = new Set([...game.faceUp, ...game.players.flatMap((p) => p.revealedHand ?? [])]);
  // Every category down to one card: the notes point at a single answer.
  const solved = game.phase !== 'GAME_OVER' && cats.length > 0 && cats.every((cat) => leftIn(cat, ruledOut) === 1);
  const hops = useSolvedHop(solved);

  // What's happening with the current theory (if any).
  const current = game.pending ?? game.lastTheory;
  let theoryStatus: string | null = null;
  if (game.pending) {
    theoryStatus =
      game.pending.disprover === meId && game.pending.lied
        ? '🤫 You pretended you can’t. Passing…'
        : game.pending.disprover === meId && game.pending.validCards?.length === 0
          ? 'You have none of those cards. Passing…'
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
    <div className="panel flex flex-col gap-4 p-3" data-testid="board">
      <div className="flex items-center justify-between">
        <h2 className="panel-title">Case board</h2>
        {Object.keys(selection).length > 0 && (
          <button className="press -my-3 -mr-2 min-h-11 min-w-11 px-2 font-mono text-xs text-muted underline-offset-2 hover:underline" onClick={() => onSelect(() => ({}))}>
            clear
          </button>
        )}
      </div>

      <SuspectMeter cats={cats} ruledOut={ruledOut} solved={solved} selection={selection} />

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

      {cats.map((cat) => {
        const left = leftIn(cat, ruledOut);
        return (
          <fieldset key={cat.id}>
            <legend className="panel-title mb-2">
              {cat.label}
              <LeftCount left={left} />
              {selection[cat.id] && <span className="ml-2 text-accent normal-case">· {findCard(c, selection[cat.id]!)?.short}</span>}
            </legend>
            <div className={`grid gap-2 ${cat.cards.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6'}`}>
              {cat.cards.map((card) => {
                const selected = selection[cat.id] === card.id;
                const out = ruledOut.has(card.id);
                const dim = out && !selected;
                const tag = hand.has(card.id) ? '🖐 yours' : faceUp.has(card.id) ? '👁 face-up' : null;
                return (
                  <button
                    key={card.id}
                    data-testid={`board-${card.id}`}
                    aria-pressed={selected}
                    aria-label={`${cat.label}: ${card.name}${tag ? ` (${tag.slice(3)})` : ''}${out ? ', ruled out in your notebook' : ''}`}
                    onClick={() => onSelect((prev) => ({ ...prev, [cat.id]: card.id }))}
                    className={`press relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-center ${
                      selected
                        ? 'border-accent bg-accent/15 ring-1 ring-accent'
                        : dim
                          ? 'border-line/50 bg-panel-2/50 hover:border-muted'
                          : 'border-line bg-panel-2 hover:border-muted'
                    }`}
                  >
                    <LastCardGlow on={left === 1 && !out && !selected} />
                    {selected && (
                      <motion.span
                        initial={{ scale: 0, rotate: -45 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 700, damping: 18 }}
                        className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-ink"
                        aria-hidden
                      >
                        ✓
                      </motion.span>
                    )}
                    {/* Ruling a card out fades and shrinks its face rather than snapping it dim. */}
                    <motion.span
                      className="flex flex-col items-center gap-1"
                      initial={false}
                      animate={{ opacity: dim ? 0.45 : 1, scale: dim ? 0.94 : 1 }}
                      // Going dim eases off; coming back springs, with a touch of overshoot, like it's glad to be back.
                      transition={dim ? { duration: 0.25, ease: 'easeOut' } : { type: 'spring', stiffness: 500, damping: 18 }}
                    >
                      <Hop count={hops} active={!out}>
                        <motion.span
                          className="inline-block text-2xl leading-none"
                          aria-hidden
                          initial={false}
                          animate={selected ? { scale: [1, 1.3, 1], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }}
                          transition={{ duration: 0.3, ease: 'easeOut' }}
                        >
                          {card.emoji}
                        </motion.span>
                      </Hop>
                      <StrikeName name={card.name} struck={out} />
                      {tag && <span className="font-mono text-[9px] text-muted">{tag}</span>}
                    </motion.span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
