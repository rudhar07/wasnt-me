// The rules of Wasn't Me as plain data, so the dialog, landing page and lobby all say the
// same thing. Text may use **bold** for the words that matter, and [hand], [logs], [end],
// [accuse] or [notebook] for that button's ink icon.
import {
  DISPROVE_SECONDS,
  LEAKER_LIES,
  LEAKER_MIN_PLAYERS,
  LOGS_PER_GAME,
  MAX_WRONG_ACCUSATIONS,
  PIP_TURNS,
  POINTS,
} from '@wasnt-me/engine';
import { Cards, Detective, HandPointing, type Icon } from '@phosphor-icons/react';

/** How a picture card's icon moves while it sits there. */
export type QuickAnim = 'tap' | 'wiggle' | 'bounce' | 'spin' | 'float' | 'pulse' | 'slide';

export interface QuickCard {
  /** An ink-line icon, drawn in the text colour. */
  icon: Icon;
  /** Six words at most. */
  text: string;
  anim: QuickAnim;
}

export interface Rules {
  quick: [QuickCard, QuickCard, QuickCard];
  win: string;
  goal: string;
  flow: string[];
  scoring: string[];
  leaker: { title: string; lines: string[] };
  tips: string[];
  controls: { phone: string; computer: string };
}

/**
 * The first "in short" line for a room: its own groups (no When when the host switched it off).
 * Without a room (the landing page) it names the full set.
 */
export function guessLine(groups?: readonly string[]): string {
  return groups && groups.length > 0 ? `Guess ${groups.join(', ')}` : RULES.quick[0].text;
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const RULES: Rules = {
  quick: [
    { icon: Detective, text: 'Guess Who, How, Where, When', anim: 'wiggle' },
    { icon: Cards, text: 'Others secretly show a card', anim: 'tap' },
    { icon: HandPointing, text: 'Rule cards out, then accuse', anim: 'bounce' },
  ],
  win: 'First to name every hidden card wins',
  goal:
    'Kuch toh gadbad hui hai, and everyone says “wasn’t me”. One card from each group (**Who**, **How**, **Where**…) is hidden. Find all the hidden cards first and you win.',
  flow: [
    'Every other card is dealt out. **A card someone holds is not the answer.** Spare cards lie face-up: not the answer either. Yours are in [hand] **Hand & tips**.',
    'You also get a **secret tip** (two in a 3-player game), a true hint only you see. Bhool mat jaana (don’t forget it)!',
    'On your turn, **guess**: pick one card from each group on the board, then tap **Make theory**. A theory is only a question to the table: nobody is accused and nothing is lost if it’s wrong.',
    `The next player round the table who holds one of them **secretly shows you one** (${DISPROVE_SECONDS} seconds). Others only see that a card was shown.`,
    '**Nobody could show one?** Then those cards are the answer, or in your hand, or face-up.',
    `Or, instead of a theory, tap [logs] **Logs** to ask one secret yes/no question about the answer. **It uses up your turn.** You get ${LOGS_PER_GAME} per game.`,
    `Then [end] **End turn**. Pakka sure (totally sure)? Tap [accuse] **Accuse** any time in your turn, before or after a theory, and pick one card from each group. An accusation is your final answer: right and you win, wrong and you sit out ${PIP_TURNS} turns (a **PIP**, see below).`,
  ],
  scoring: [
    '**Accuse right and you win the case!**',
    `Accuse wrong and you go on a **PIP** (a Performance Improvement Plan, office-speak for being benched): you miss your next ${PIP_TURNS} turns, but you still show cards.`,
    `**${MAX_WRONG_ACCUSATIONS} wrong** and you’re out: no more turns, but you still show cards. If everyone is out, nobody wins.`,
    `Solve it: **+${POINTS.solved}**. Catch the Leaker in the vote: **+${POINTS.rightVote}**. Leaker fools most players: **+${POINTS.leakerFooledTable}**.`,
    'Points add up over rematches.',
  ],
  leaker: {
    title: `Leaker mode (${LEAKER_MIN_PLAYERS}+ players)`,
    lines: [
      'One player is secretly the **Leaker**.',
      `${times(LEAKER_LIES).replace(/^./, (c) => c.toUpperCase())} per game they can lie: “mere paas nahi hai” (“I don’t have one”) when they do have a card. So don’t trust every “couldn’t show”.`,
      'At the end, everyone votes for who the Leaker was.',
    ],
  },
  tips: [
    'Use the [notebook] **Notebook**, your own checklist. Tap a box to cycle **✗** (not it), **✓** (has it) and **?** (shak hai: you suspect it).',
    'In **Rookie** mode the game fills in what you already know. In **Detective** mode you do it yourself.',
    'A card nobody holds and that isn’t face-up is the answer.',
  ],
  controls: {
    phone: 'Tap a card to pick it, **tap it again to unpick**. **Hold** a card for a close-up. The buttons at the bottom do the rest.',
    computer:
      'Click to pick, click again to unpick. **Right-click** a card to cross it out in your notebook (again to bring it back). Tab, Enter and Esc work too.',
  },
};
