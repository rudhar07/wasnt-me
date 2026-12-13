import { availableActions, createGame, DEFAULT_SETTINGS, seededRng, viewFor } from '@wasnt-me/engine';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ActionBar } from './ActionBar';

describe('ActionBar', () => {
  it('keeps its ids unique when mounted twice (laptop dock and phone bar)', () => {
    const ids = ['p1', 'p2', 'p3'];
    const s = createGame(
      { ...DEFAULT_SETTINGS, turnSeconds: 0 },
      ids.map((id) => ({ id, name: `N${id}`, avatar: { emoji: '🦊', color: '#FF5A36' } })),
      seededRng(3),
      1000,
    );
    const game = viewFor(s, s.turn.playerId);
    const props = {
      game,
      actions: availableActions(game),
      selection: {},
      send: () => true,
      onAccuse: () => {},
      onRunLogs: () => {},
      onShowDisprove: () => {},
      clockOffset: 0,
      sending: [],
    };
    const html = renderToStaticMarkup(createElement(Fragment, null, createElement(ActionBar, props), createElement(ActionBar, props)));
    const defined = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const described = [...html.matchAll(/aria-describedby="([^"]+)"/g)].map((m) => m[1]);
    // Make theory says why it's greyed out, in each copy.
    expect(described.length).toBeGreaterThanOrEqual(2);
    expect(new Set(defined).size).toBe(defined.length);
    for (const id of described) expect(defined).toContain(id);
    expect(new Set(described).size).toBe(described.length);
  });
});
