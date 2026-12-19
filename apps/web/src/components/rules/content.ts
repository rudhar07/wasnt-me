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

/** How a picture card's icon moves while it sits there. */
export type QuickAnim = 'tap' | 'wiggle' | 'bounce' | 'spin' | 'float' | 'pulse' | 'slide';

export interface QuickCard {
  /** An ink-line icon, drawn in the text colour: one Phosphor path, regular weight (see PathIcon). */
  icon: string;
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

// Phosphor's Detective, Cards and HandPointing, regular.
const QUICK_ICONS = {
  detective: 'M248,112H220.08l-47.5-65.41a16,16,0,0,0-25.31-.72l-12.85,14.9-.2.23a7.95,7.95,0,0,1-12.44,0l-.2-.23-12.85-14.9a16,16,0,0,0-25.31.72L35.92,112H8a8,8,0,0,0,0,16H248a8,8,0,0,0,0-16ZM96.34,56l.19.23,12.85,14.89a24,24,0,0,0,37.24,0l12.85-14.89c.06-.08.1-.15.17-.23l40.66,56H55.69ZM180,144a36,36,0,0,0-35.77,32H111.77a36,36,0,1,0-1.83,16h36.12A36,36,0,1,0,180,144ZM76,200a20,20,0,1,1,20-20A20,20,0,0,1,76,200Zm104,0a20,20,0,1,1,20-20A20,20,0,0,1,180,200Z',
  cards: 'M184,72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V88A16,16,0,0,0,184,72Zm0,128H40V88H184V200ZM232,56V176a8,8,0,0,1-16,0V56H64a8,8,0,0,1,0-16H216A16,16,0,0,1,232,56Z',
  handPointing: 'M196,88a27.86,27.86,0,0,0-13.35,3.39A28,28,0,0,0,144,74.7V44a28,28,0,0,0-56,0v80l-3.82-6.13A28,28,0,0,0,35.73,146l4.67,8.23C74.81,214.89,89.05,240,136,240a88.1,88.1,0,0,0,88-88V116A28,28,0,0,0,196,88Zm12,64a72.08,72.08,0,0,1-72,72c-37.63,0-47.84-18-81.68-77.68l-4.69-8.27,0-.05A12,12,0,0,1,54,121.61a11.88,11.88,0,0,1,6-1.6,12,12,0,0,1,10.41,6,1.76,1.76,0,0,0,.14.23l18.67,30A8,8,0,0,0,104,152V44a12,12,0,0,1,24,0v68a8,8,0,0,0,16,0V100a12,12,0,0,1,24,0v20a8,8,0,0,0,16,0v-4a12,12,0,0,1,24,0Z',
};

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export const RULES: Rules = {
  quick: [
    { icon: QUICK_ICONS.detective, text: 'Guess Who, How, Where, When', anim: 'wiggle' },
    { icon: QUICK_ICONS.cards, text: 'Others secretly show a card', anim: 'tap' },
    { icon: QUICK_ICONS.handPointing, text: 'Rule cards out, then accuse', anim: 'bounce' },
  ],
  win: 'First to name every hidden card wins',
  goal:
    'Kuch toh gadbad hui hai, and everyone says “wasn’t me”. One card from each group (**Who**, **How**, **Where**…) is hidden. Find all the hidden cards first and you win.',
  flow: [
    'Every other card is dealt out. **A card someone holds is not the answer.** Yours are in [hand] **Hand & tips**. **Even deal** (on unless the host turns it off) adds a spare card to a group or two when needed, so everyone holds the same number; it can be the answer too. Off, cards left over lie face-up: not the answer either.',
    'You also get a **secret tip** (two in a 3-player game), a true hint only you see. It describes cards in riddles (“the one on a three-month stipend”), so work out which card it means. Bhool mat jaana (don’t forget it)!',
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
    'In **Guided** mode your notebook works out everything it can and says why under each card (switch it off any time). In **Rookie** mode it marks your own cards and every card shown to you. In **Detective** mode only your own cards. Tick who holds a card and its **Answer?** box is crossed for you.',
    'A card nobody holds and that isn’t face-up is the answer.',
  ],
  controls: {
    phone: 'Tap a card to pick it, **tap it again to unpick**. **Hold** a card for a close-up. The buttons at the bottom do the rest.',
    computer:
      'Click to pick, click again to unpick. **Right-click** a card to cross it out in your notebook (again to bring it back). Tab, Enter and Esc work too.',
  },
};
