'use client';

import { useState } from 'react';
import { Alibi } from './Mascot';
import { RulesDetails, RulesQuick } from './rules';
import { GameInfoChips } from './tags';
import { Modal } from './ui';

/** A "How to play" button plus the full rules. Usable anywhere: landing, lobby, in game. */
export function HowToPlayButton({ className = 'btn-ghost', label = '📖 How to play' }: { className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} onClick={() => setOpen(true)} aria-label="How to play" data-testid="how-to-play">
        {label}
      </button>
      <Modal open={open} title={<RulesHeader />} labelledBy="how-to-play-title" onClose={() => setOpen(false)}>
        <HowToPlay />
        <button className="btn-primary mt-5 w-full" onClick={() => setOpen(false)}>
          Got it
        </button>
      </Modal>
    </>
  );
}

/** Alibi, a small "How to play" label and the game's name. Inline only: it sits in the h2. */
function RulesHeader() {
  return (
    <span className="flex items-center gap-3">
      <Alibi size={44} title={null} className="shrink-0" />
      <span className="flex min-w-0 flex-col">
        <span className="text-[11px] font-bold tracking-wide text-muted uppercase">How to play</span>
        <span className="text-xl leading-tight font-extrabold tracking-tight">Wasn’t Me</span>
      </span>
    </span>
  );
}

/** The dialog body: chips, the rules at a glance, then everything else folded away. */
export function HowToPlay() {
  return (
    <div className="flex flex-col gap-4">
      <GameInfoChips />
      <RulesQuick />
      <details className="group rounded-xl border-2 border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-bold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
          All the details
          <span aria-hidden className="text-xs transition-transform duration-200 group-open:rotate-180">
            ▾
          </span>
        </summary>
        <div className="border-t-2 border-line px-3 pt-4 pb-4">
          <RulesDetails layout="dialog" />
        </div>
      </details>
    </div>
  );
}
