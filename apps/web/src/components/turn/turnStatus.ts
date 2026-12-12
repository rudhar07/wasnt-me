import { DISPROVE_SECONDS, VOTE_SECONDS, type PlayerView } from '@wasnt-me/engine';
import { nameOf } from '@/lib/events';

export type TurnStatus = {
  /** The one line that says what is happening (or, on my turn, what to do now). */
  status: string;
  /** Whose move the table is waiting on (the disprover during a disprove), if anyone's. */
  holderId: string | null;
  /** Whether that move is mine: my turn, or a card I have to show (not a pass I can only wait out). */
  mine: boolean;
  /** Whether it is my turn proper (theory / accuse / end turn), not a disprove. */
  myTurn: boolean;
  /** Someone else has the clock: the line ends in waiting dots. */
  waiting: boolean;
  deadline: number | null;
  /** The full length of the current clock, in seconds. */
  total: number;
};

/**
 * Whose turn it is and what the player should do now, from the phase alone. Shared by the top
 * bar's clock and the pinned turn note, so they never disagree.
 */
export function turnStatus(game: PlayerView): TurnStatus {
  const meId = game.me?.id ?? null;
  const active = game.players.find((p) => p.id === game.turn.playerId);
  const meP = meId ? game.players.find((p) => p.id === meId) : undefined;
  const myTurn = !!meId && game.turn.playerId === meId && game.phase !== 'GAME_OVER' && game.phase !== 'AWAITING_DISPROVE';
  const canAccuse = !!meP && !meP.lockedOut && meP.pipTurns === 0;
  const name = active?.name ?? '…';

  let deadline: number | null = null;
  let total = 0;
  let status = '';
  let holderId: string | null = game.phase === 'GAME_OVER' ? null : game.turn.playerId;
  let mine = myTurn;
  let waiting = false;
  switch (game.phase) {
    case 'TURN':
      deadline = game.turn.deadline;
      total = game.settings.turnSeconds;
      status = myTurn
        ? canAccuse
          ? 'Pick one card per row, then file a theory — or accuse'
          : 'Pick one card per row, then file a theory'
        : `${name} is thinking…`;
      waiting = !myTurn;
      break;
    case 'AWAITING_DISPROVE': {
      const p = game.pending!;
      deadline = p.deadline;
      total = DISPROVE_SECONDS;
      holderId = p.disprover;
      const asked = p.disprover === meId;
      // validCards is only set for me; empty means a Leaker-mode pass (I hold none of them).
      // Either way there's nothing for me to do: the clock just runs out.
      mine = asked && !p.lied && p.validCards?.length !== 0;
      if (asked && p.lied) status = 'You pretended you can’t. Passing…';
      else if (asked && p.validCards?.length === 0) status = 'You have none of those cards. Passing…';
      else if (asked) status = `Show ${nameOf(game, p.theorist)} a card`;
      else if (p.theorist === meId) status = `Your theory is out — waiting for ${nameOf(game, p.disprover)}…`;
      else status = `${nameOf(game, p.disprover)} is picking a card for ${nameOf(game, p.theorist)}…`;
      waiting = !asked;
      break;
    }
    case 'POST_THEORY':
      deadline = game.turn.deadline;
      total = game.settings.turnSeconds;
      status = myTurn ? (canAccuse ? 'End your turn — or accuse' : 'Read what you learned, then end your turn') : `${name} is deciding…`;
      waiting = !myTurn;
      break;
    case 'GAME_OVER':
      if (game.vote?.open) {
        deadline = game.vote.deadline;
        total = VOTE_SECONDS;
        status = 'Vote: who was the Leaker?';
      } else status = 'Case closed';
      break;
  }
  return { status, holderId, mine, myTurn, waiting, deadline, total };
}
