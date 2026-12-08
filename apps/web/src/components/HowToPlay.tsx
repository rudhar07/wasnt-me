'use client';

import { DISPROVE_SECONDS, LEAKER_MIN_PLAYERS, LOGS_PER_GAME, MAX_WRONG_ACCUSATIONS, PIP_TURNS, POINTS } from '@wasnt-me/engine';
import { motion, type Variants } from 'motion/react';
import { useState } from 'react';
import { Modal } from './ui';

/** A "How to play" button plus the full rules. Usable anywhere: landing, lobby, in game. */
export function HowToPlayButton({ className = 'btn-ghost', label = '📖 How to play' }: { className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} aria-label="How to play" data-testid="how-to-play">
        {label}
      </button>
      <Modal open={open} title="📖 How to play" labelledBy="how-to-play-title" onClose={() => setOpen(false)}>
        <HowToPlay />
        <button className="btn-primary mt-4 w-full" onClick={() => setOpen(false)}>
          Got it
        </button>
      </Modal>
    </>
  );
}

const SECTIONS: Array<[string, string, React.ReactNode]> = [
  [
    '🎯',
    'The goal',
    <>
      Kuch toh gadbad hui hai, and everyone says “wasn’t me”. One card from each group (<b>Who</b>, <b>How</b>, <b>Where</b>…)
      is hidden. Find all the hidden cards first and you win.
    </>,
  ],
  [
    '🃏',
    'Your cards',
    <>
      All the other cards are shared out to the players. <b>If someone has a card, it is not the answer.</b> Extra cards lie
      face-up for everyone. Those are not the answer either. See your cards in 🖐 <b>Hand &amp; tips</b>.
    </>,
  ],
  [
    '📨',
    'Secret tip',
    <>At the start you get one true hint. Only you can see it. Use it, bhool mat jaana!</>,
  ],
  [
    '🔎',
    'Your turn',
    <ul className="ml-4 list-disc space-y-1">
      <li>
        <b>Guess.</b> Pick one card from each group on the board, then tap <b>Make theory</b>.
      </li>
      <li>
        The next player who has one of those cards must <b>secretly show you one</b> ({DISPROVE_SECONDS} seconds). Only you
        see it. Others only see that a card was shown.
      </li>
      <li>Nobody could show a card? Then those cards are the answer, or they are in your hand or face-up.</li>
      <li>
        Or tap <b>🖥️ Logs</b> to ask one secret yes/no question instead. You get {LOGS_PER_GAME} per game.
      </li>
      <li>
        Then <b>⏭ End turn</b>. Pakka sure? Tap <b>☝️ Accuse</b>.
      </li>
    </ul>,
  ],
  [
    '📓',
    'Notebook',
    <>
      Your own checklist. Tap a box to mark <b>✗</b> (not the answer), <b>✓</b> (has it) or <b>?</b> (shak hai). In{' '}
      <b>Rookie</b> mode the game fills in what you already know. In <b>Detective</b> mode you do it yourself. The card nobody
      has is the answer.
    </>,
  ],
  [
    '☝️',
    'Accuse',
    <>
      Pick one card from each group. Right? You win! Wrong? You go on a <b>PIP</b> and miss your next {PIP_TURNS} turns. After{' '}
      {MAX_WRONG_ACCUSATIONS} wrong tries you can’t accuse any more, but you still show cards. If everyone runs out, nobody
      wins.
    </>,
  ],
  [
    '🤫',
    `Leaker mode (${LEAKER_MIN_PLAYERS}+ players)`,
    <>
      One player is secretly the <b>Leaker</b>. Twice per game they can lie: “mere paas nahi hai” when they do have a card.
      So don’t trust every “couldn’t show”. At the end, everyone votes for who the Leaker was.
    </>,
  ],
  [
    '🏆',
    'Points',
    <>
      Solve it: <b>+{POINTS.solved}</b>. Catch the Leaker in the vote: <b>+{POINTS.rightVote}</b>. Leaker fools most players:{' '}
      <b>+{POINTS.leakerFooledTable}</b>. Points add up over rematches.
    </>,
  ],
];

// The sections slide up one after another as the dialog opens.
const list: Variants = { show: { transition: { staggerChildren: 0.025 } } };
const item: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
};

export function HowToPlay() {
  return (
    <motion.ol className="flex flex-col gap-4" variants={list} initial="hidden" animate="show">
      {SECTIONS.map(([icon, title, body]) => (
        <motion.li key={title} variants={item} className="flex gap-3">
          <span aria-hidden className="mt-0.5 text-lg">
            {icon}
          </span>
          <div className="min-w-0 text-sm leading-relaxed">
            <h3 className="font-semibold">{title}</h3>
            <div className="text-muted">{body}</div>
          </div>
        </motion.li>
      ))}
    </motion.ol>
  );
}
