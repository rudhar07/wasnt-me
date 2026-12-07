'use client';

import type { AvailableActions, PlayerView, Selection } from '@wasnt-me/engine';
import type { ClientMessage } from '@wasnt-me/server/protocol';
import { nameOf } from '@/lib/events';
import { Alibi } from './Mascot';
import { useCountdown } from './ui';

export function ActionBar({
  game,
  actions,
  selection,
  send,
  onAccuse,
  onRunLogs,
  onShowDisprove,
  clockOffset,
}: {
  game: PlayerView;
  actions: AvailableActions;
  selection: Selection;
  send: (m: ClientMessage) => void;
  onAccuse: () => void;
  onRunLogs: () => void;
  onShowDisprove: () => void;
  clockOffset: number;
}) {
  const me = game.me;
  const meP = me ? game.players.find((p) => p.id === me.id) : undefined;
  const complete = game.categories.every((cat) => selection[cat]);
  const picked = game.categories.filter((cat) => selection[cat]).length;
  const secs = useCountdown(actions.disprove ? (game.pending?.deadline ?? null) : null, clockOffset);

  if (game.phase === 'GAME_OVER') {
    return <Note>🏁 Case closed. Check the incident report.</Note>;
  }
  if (!me) {
    return <Note>👀 Spectating · {nameOf(game, game.turn.playerId)}’s turn. You get a seat at the next rematch if one is free.</Note>;
  }
  if (meP?.left) return <Note>🚪 You left this game. Your cards are face-up.</Note>;

  if (actions.disprove) {
    return (
      <button className="btn-primary w-full animate-pulse-ring" onClick={onShowDisprove}>
        🃏 Show {nameOf(game, game.pending!.theorist)} a card {secs !== null && `· ${secs}s`}
      </button>
    );
  }

  if (actions.makeTheory || actions.endTurn || actions.accuse) {
    return (
      <div className="flex flex-col gap-2" data-testid="action-bar">
        {actions.makeTheory && !complete && (
          <p className="text-center font-mono text-xs text-muted">
            Pick one card per row on the board ({picked}/{game.categories.length})
          </p>
        )}
        <div className="flex gap-2">
          {actions.makeTheory && (
            <button
              className="btn-primary flex-1 px-3"
              disabled={!complete}
              onClick={() => send({ type: 'makeTheory', theory: pick(selection, game.categories) })}
            >
              🔎 Make theory
            </button>
          )}
          {actions.makeTheory && (
            <button
              className="btn-ghost px-3"
              disabled={!actions.runLogs}
              onClick={onRunLogs}
              aria-label={`Run the logs (${actions.logsLeft} left)`}
              title="Ask one yes/no question about the answer. Uses your turn."
            >
              🖥️ Logs <span className="font-mono text-xs text-muted">{actions.logsLeft}</span>
            </button>
          )}
          {actions.endTurn && (
            <button className="btn-ghost flex-1" onClick={() => send({ type: 'endTurn' })}>
              ⏭ End turn
            </button>
          )}
          <button className="btn-danger px-3" disabled={!actions.accuse} onClick={onAccuse} title={`${actions.accusationsLeft} accusations left`}>
            ☝️ Accuse
          </button>
        </div>
      </div>
    );
  }

  // Not my turn.
  let line = `Waiting for ${nameOf(game, game.turn.playerId)}…`;
  if (game.phase === 'AWAITING_DISPROVE' && game.pending) {
    line =
      game.pending.disprover === me.id
        ? game.pending.lied
          ? '🤫 You pretended you can’t. It goes public in a moment…'
          : '🙅 You have none of those cards. Passing in a moment…'
        : game.pending.theorist === me.id
          ? `Waiting for ${nameOf(game, game.pending.disprover)} to show you a card…`
          : `${nameOf(game, game.pending.disprover)} is showing ${nameOf(game, game.pending.theorist)} a card…`;
  }
  return (
    <Note>
      {line}
      {meP && meP.pipTurns > 0 && (
        <span className="mt-1 flex items-center justify-center gap-2 text-bad">
          <Alibi size={32} mood="caught" title={null} />
          📎 You’re on a PIP: {meP.pipTurns} turn{meP.pipTurns > 1 ? 's' : ''} to sit out.
        </span>
      )}
      {meP?.lockedOut && <span className="block text-bad">🔒 You’re out of accusations, but you still disprove.</span>}
    </Note>
  );
}

function pick(sel: Selection, cats: string[]): Selection {
  return Object.fromEntries(cats.map((c) => [c, sel[c]!]));
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p tabIndex={-1} className="py-2 text-center font-mono text-xs leading-relaxed text-muted outline-none" data-testid="action-note">
      {children}
    </p>
  );
}
