'use client';

import { activeCategories, findCard, getCase, selectionText, type PlayerView, type Selection } from '@wasnt-me/engine';
import { useEffect, useState } from 'react';
import { nameOf } from '@/lib/events';
import { CardFace, Modal, useCountdown } from './ui';

export function DisproveModal({
  open,
  game,
  clockOffset,
  onPick,
  onHide,
}: {
  open: boolean;
  game: PlayerView;
  clockOffset: number;
  onPick: (card: string) => void;
  onHide: () => void;
}) {
  const p = game.pending;
  const secs = useCountdown(open && p ? p.deadline : null, clockOffset);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => setSent(null), [p?.theorist, game.turn.number]);
  if (!open || !p || !game.me) return null;
  const c = getCase(game.caseId);
  const valid = new Set(p.validCards ?? []);
  const theorist = nameOf(game, p.theorist);

  return (
    <Modal open title="🃏 Disprove this" labelledBy="disprove-title" onClose={onHide}>
      <div data-testid="disprove-modal" className="flex flex-col gap-3">
        <p className="rounded-lg border border-line bg-panel-2 p-3 text-sm">
          <span className="text-muted">{theorist}’s theory:</span>{' '}
          <span className="font-semibold">{selectionText(c, game.categories, p.theory)}</span>
        </p>
        {p.auto ? (
          <p className="text-sm text-warn">Only one of your cards matches, so it’ll be shown automatically.</p>
        ) : (
          <p className="text-sm text-muted">Pick one card to show {theorist}. Everyone else only sees that you showed a card.</p>
        )}
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {game.me.hand.map((id) => {
            const card = findCard(c, id)!;
            const ok = valid.has(id);
            return (
              <li key={id}>
                <button
                  data-testid={`disprove-${id}`}
                  disabled={!ok || !!sent}
                  onClick={() => {
                    setSent(id);
                    onPick(id);
                  }}
                  className={`flex min-h-14 w-full items-center justify-between gap-2 rounded-lg border px-3 text-left ${
                    ok ? 'border-accent bg-accent/10 hover:bg-accent/20' : 'border-line bg-panel-2 opacity-40'
                  } ${sent === id ? 'ring-2 ring-accent' : ''}`}
                >
                  <CardFace card={card} compact />
                  <span className="shrink-0 font-mono text-[10px] text-muted">{ok ? (sent === id ? 'sending…' : 'show') : 'not named'}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-center font-mono text-xs text-muted" aria-live="polite">
          {p.auto
            ? `Showing in ${secs ?? 0}s…`
            : `⏰ ${secs ?? 0}s left. If time runs out, a random matching card is shown.`}
        </p>
      </div>
    </Modal>
  );
}

export function ShownModal({ open, game, onClose }: { open: boolean; game: PlayerView; onClose: () => void }) {
  const lt = game.lastTheory;
  if (!open || !lt) return null;
  const c = getCase(game.caseId);
  const card = lt.card ? findCard(c, lt.card) : undefined;
  return (
    <Modal open title={lt.disprover ? `🃏 ${nameOf(game, lt.disprover)} showed you` : '🤐 Nobody could disprove it'} labelledBy="shown-title" onClose={onClose}>
      <div className="flex flex-col gap-4" data-testid="shown-modal">
        {card ? (
          <div className="flex animate-flip-in items-center justify-center gap-3 rounded-xl border-2 border-accent bg-accent/10 p-6">
            <span className="text-5xl" aria-hidden>
              {card.emoji}
            </span>
            <span className="text-xl font-bold" data-testid="shown-card">
              {card.name}
            </span>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Nobody else holds any of {selectionText(c, game.categories, lt.theory)}. Either it’s the answer, or the cards are in your own hand or face-up.
          </p>
        )}
        {card && game.settings.notebookMode === 'rookie' && <p className="text-xs text-muted">Marked in your notebook.</p>}
        {card && game.settings.notebookMode === 'detective' && <p className="text-xs text-muted">Detective mode: write it down in your notebook!</p>}
        <button className="btn-primary" onClick={onClose} autoFocus>
          Got it
        </button>
      </div>
    </Modal>
  );
}

export function AccuseModal({
  open,
  game,
  initial,
  accusationsLeft,
  onClose,
  onConfirm,
}: {
  open: boolean;
  game: PlayerView;
  initial: Selection;
  accusationsLeft: number;
  onClose: () => void;
  onConfirm: (s: Selection) => void;
}) {
  const [sel, setSel] = useState<Selection>(initial);
  const [step, setStep] = useState<'pick' | 'confirm'>('pick');
  useEffect(() => {
    if (open) {
      setSel(initial);
      setStep('pick');
    }
    // Only reset when the modal opens.
  }, [open]);
  if (!open) return null;
  const c = getCase(game.caseId);
  const cats = activeCategories(c, game.settings);
  const complete = cats.every((cat) => sel[cat.id]);

  return (
    <Modal open title={step === 'pick' ? '☝️ Accuse' : '⚠️ This is final.'} labelledBy="accuse-title" onClose={onClose}>
      <div data-testid="accuse-modal">
        {step === 'pick' ? (
          <div className="flex flex-col gap-4">
            {cats.map((cat) => (
              <fieldset key={cat.id}>
                <legend className="panel-title mb-1.5">{cat.label}</legend>
                <div className="grid grid-cols-3 gap-1.5">
                  {cat.cards.map((card) => {
                    const on = sel[cat.id] === card.id;
                    return (
                      <button
                        key={card.id}
                        data-testid={`accuse-${card.id}`}
                        aria-pressed={on}
                        onClick={() => setSel({ ...sel, [cat.id]: card.id })}
                        className={`flex min-h-11 items-center gap-1 rounded-md border px-2 py-1 text-left text-[11px] leading-tight ${
                          on ? 'border-accent bg-accent/15' : 'border-line bg-panel-2'
                        }`}
                      >
                        <span aria-hidden>{card.emoji}</span>
                        <span className="min-w-0">{card.short}</span>
                        {on && <span aria-hidden className="ml-auto text-accent">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            <button className="btn-danger" disabled={!complete} onClick={() => setStep('confirm')}>
              Next
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <p className="rounded-lg border-2 border-bad/60 bg-bad/10 p-4 text-center text-lg font-bold">
              {selectionText(c, game.categories, sel)}
            </p>
            <ul className="flex flex-col gap-1 text-sm text-muted">
              <li>✅ Right: you win the case.</li>
              <li>❌ Wrong: everyone sees your accusation and you’re put on a PIP. Skip 2 turns.</li>
              <li>
                🔒 You have <span className="font-bold text-ink">{accusationsLeft}</span> accusation{accusationsLeft === 1 ? '' : 's'} left
                {accusationsLeft === 1 ? '. After this one you can only disprove.' : '.'}
              </li>
            </ul>
            <div className="flex gap-2">
              <button className="btn-ghost flex-1" onClick={() => setStep('pick')}>
                Back
              </button>
              <button className="btn-primary flex-1" data-testid="confirm-accuse" onClick={() => onConfirm(sel)}>
                Accuse
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
