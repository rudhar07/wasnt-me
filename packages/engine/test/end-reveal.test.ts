import { describe, expect, it } from 'vitest';
import { LEAKER_LIES, SYSTEM, viewFor, type GameState } from '../src/index';
import { act, riggedFour, skipPasses } from './helpers';

// The "How it was solved" replay needs every hand and every secret log field once the case is
// closed. These tests pin down that none of it comes out a moment earlier.

const ANSWER = { who: 'intern', how: 'force_push', where: 'server_room' };
const VIEWERS = ['p1', 'p2', 'p3', 'p4', null];

/** p1 theorises (p2 passes, p3 shows pm), then p2 runs the logs; p3's turn next. */
function played(s: GameState): GameState {
  s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
  if (s.phase === 'AWAITING_DISPROVE') s = skipPasses(act(s, 'p3', { type: 'disprove', card: 'pm' }));
  s = act(s, 'p1', { type: 'endTurn' });
  s = act(s, 'p2', { type: 'runLogs', category: 'who', attr: 'senior' });
  return s;
}

function ended(s: GameState): GameState {
  while (s.turn.playerId !== 'p4') s = act(s, SYSTEM, { type: 'skipTurn' });
  return act(s, 'p4', { type: 'accuse', accusation: ANSWER }, 10_000);
}

describe('end-of-game reveal for the case replay', () => {
  it('keeps other hands, shown cards and log questions hidden during play', () => {
    const s = played(riggedFour());
    expect(s.phase).not.toBe('GAME_OVER');
    for (const viewer of VIEWERS) {
      const v = viewFor(s, viewer);
      for (const p of v.players) expect(p.finalHand ?? null).toBeNull();
      const shown = v.log.find((l) => l.event.type === 'disproved')!.event;
      const logs = v.log.find((l) => l.event.type === 'ranLogs')!.event;
      if (viewer === 'p1' || viewer === 'p3') expect(shown).toMatchObject({ card: 'pm' });
      else expect('card' in shown).toBe(false);
      if (viewer === 'p2') expect(logs).toMatchObject({ category: 'who', attr: 'senior' });
      else expect(logs).toEqual({ type: 'ranLogs', player: 'p2' });
    }
  });

  it('shows every hand, every shown card and every log question to everyone once the game is over', () => {
    const s = ended(played(riggedFour()));
    expect(s.phase).toBe('GAME_OVER');
    for (const viewer of [...VIEWERS, 'spectator-x']) {
      const v = viewFor(s, viewer);
      expect(v.players.map((p) => p.finalHand)).toEqual(s.players.map((p) => p.hand));
      // revealedHand still means "left the game": the board and notebook treat it as face-up.
      expect(v.players.every((p) => p.revealedHand === null)).toBe(true);
      expect(v.log.find((l) => l.event.type === 'disproved')!.event).toMatchObject({ by: 'p3', to: 'p1', card: 'pm' });
      expect(v.log.find((l) => l.event.type === 'ranLogs')!.event).toMatchObject({ category: 'who', attr: 'senior' });
      expect(JSON.stringify(v).includes('"secret"')).toBe(false);
    }
  });

  it('a leaver’s hand is public as soon as they leave, but nobody else’s', () => {
    const s = act(played(riggedFour()), SYSTEM, { type: 'playerLeft', playerId: 'p2' });
    const v = viewFor(s, 'p1');
    expect(v.players.map((p) => p.finalHand ?? null)).toEqual([null, ['tenx', 'friday_deploy', 'pingpong'], null, null]);
  });

  it('Leaker mode: nothing comes out while the vote is open, everything (lies too) once it closes', () => {
    let s = riggedFour({ leakerMode: true });
    s.leaker = 'p3';
    s.leaksLeft = LEAKER_LIES;
    s = skipPasses(act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'force_push', where: 'server_room' } }));
    s = skipPasses(act(s, 'p3', { type: 'lie' }));
    s = act(s, 'p1', { type: 'endTurn' });
    s = ended(s);
    expect(s.vote?.open).toBe(true);
    for (const viewer of VIEWERS) {
      const v = viewFor(s, viewer);
      for (const p of v.players) expect(p.finalHand ?? null).toBeNull();
      if (viewer !== 'p3') expect(JSON.stringify(v.log).includes('"lie"')).toBe(false);
    }
    for (const voter of ['p1', 'p2', 'p3', 'p4']) s = act(s, voter, { type: 'vote', playerId: voter === 'p3' ? 'p1' : 'p3' }, 11_000);
    expect(s.vote?.open).toBe(false);
    for (const viewer of VIEWERS) {
      const v = viewFor(s, viewer);
      expect(v.players.map((p) => p.finalHand)).toEqual(s.players.map((p) => p.hand));
      expect(v.log.some((l) => l.event.type === 'couldNotDisprove' && l.event.player === 'p3' && l.event.lie)).toBe(true);
    }
  });
});
