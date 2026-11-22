import { describe, expect, it } from 'vitest';
import { availableActions, SYSTEM, viewFor } from '../src/index';
import { act, riggedFour } from './helpers';

describe('availableActions', () => {
  it('follows the turn and phase', () => {
    let s = riggedFour();
    expect(availableActions(viewFor(s, 'p1'))).toMatchObject({ makeTheory: true, accuse: true, endTurn: false, disprove: false, accusationsLeft: 3 });
    expect(availableActions(viewFor(s, 'p2'))).toMatchObject({ makeTheory: false, accuse: false, endTurn: false, disprove: false });
    expect(availableActions(viewFor(s, null))).toMatchObject({ makeTheory: false, accuse: false, accusationsLeft: 0 });

    s = act(s, 'p1', { type: 'makeTheory', theory: { who: 'pm', how: 'unpaid_bill', where: 'server_room' } });
    expect(availableActions(viewFor(s, 'p1'))).toMatchObject({ makeTheory: false, accuse: false, endTurn: false });
    expect(availableActions(viewFor(s, 'p3'))).toMatchObject({ disprove: true });

    s = act(s, 'p3', { type: 'disprove', card: 'pm' });
    expect(availableActions(viewFor(s, 'p1'))).toMatchObject({ accuse: true, endTurn: true, makeTheory: false });

    s = act(s, 'p1', { type: 'accuse', accusation: { who: 'pm', how: 'chai', where: 'pantry' } });
    expect(availableActions(viewFor(s, 'p1'))).toMatchObject({ accuse: false, accusationsLeft: 2 });
    s = act(s, SYSTEM, { type: 'playerLeft', playerId: 'p2' });
    expect(availableActions(viewFor(s, 'p2'))).toMatchObject({ makeTheory: false, accuse: false });
  });
});
