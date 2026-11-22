'use client';

import { findCard, getCase, revealSentence, type PlayerView } from '@wasnt-me/engine';
import type { ClientMessage, RoomView } from '@wasnt-me/server/protocol';
import { hindsightLine, nameOf } from '@/lib/events';
import { Scoreboard } from './Scoreboard';

const FLIP_MS = 700;

export function Reveal({
  code,
  game,
  room,
  send,
  onClose,
}: {
  code: string;
  game: PlayerView;
  room: RoomView;
  send: (m: ClientMessage) => void;
  onClose: () => void;
}) {
  const c = getCase(game.caseId);
  const answer = game.answer ?? {};
  const result = game.result;
  const meId = game.me?.id ?? null;
  const host = room.members.find((m) => m.isHost);
  const headline =
    result?.reason === 'solved'
      ? c.reveal.headline
      : result?.reason === 'cold'
        ? 'The case went cold.'
        : 'Not enough people left to investigate.';
  const winnerLine =
    result?.reason === 'solved'
      ? result.winner === meId
        ? '🏆 You cracked the case.'
        : `🏆 ${nameOf(game, result.winner)} cracked the case.`
      : result?.reason === 'cold'
        ? '🧊 Everyone ran out of accusations. Nobody wins this one.'
        : '🏚️ The game ended early.';
  const reportDelay = game.categories.length * FLIP_MS + 200;
  const wrong = game.log.flatMap((l) => (l.event.type === 'accused' && !l.event.correct ? [l.event] : []));

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-bg/97 backdrop-blur" role="dialog" aria-modal="true" aria-labelledby="reveal-title" data-testid="reveal">
      {result?.reason === 'solved' && <Confetti />}
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-accent uppercase">
              Incident report · {code}-{room.gamesPlayed}
            </p>
            <h1 id="reveal-title" className="mt-1 text-2xl leading-tight font-black sm:text-3xl">
              {headline}
            </h1>
            <p className="mt-2 text-muted" data-testid="winner-line">
              {winnerLine}
            </p>
          </div>
          <button className="btn-ghost shrink-0 px-3 text-xs" onClick={onClose}>
            View board
          </button>
        </div>

        <div className={`grid gap-3 ${game.categories.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
          {game.categories.map((catId, i) => {
            const card = answer[catId] ? findCard(c, answer[catId]!) : undefined;
            const label = c.categories.find((k) => k.id === catId)?.label;
            return (
              <div
                key={catId}
                className="flex animate-flip-in flex-col items-center gap-2 rounded-xl border-2 border-accent bg-panel p-4 text-center"
                style={{ animationDelay: `${i * FLIP_MS}ms` }}
                data-testid={`reveal-${catId}`}
              >
                <span className="font-mono text-[10px] tracking-widest text-muted uppercase">{label}</span>
                <span className="text-4xl" aria-hidden>
                  {card?.emoji}
                </span>
                <span className="text-sm font-bold">{card?.name}</span>
              </div>
            );
          })}
        </div>

        <section className="panel animate-fade-up p-4 font-mono text-sm" style={{ animationDelay: `${reportDelay}ms` }}>
          <p className="text-[11px] tracking-widest text-muted uppercase">Postmortem · status: resolved</p>
          <p className="mt-2 leading-relaxed" data-testid="root-cause">
            <span className="font-bold text-accent">Root cause:</span> {revealSentence(c, answer)}
          </p>
          {wrong.length > 0 && (
            <div className="mt-3 text-xs text-muted">
              <p className="font-bold">Contributing factors (wrong accusations):</p>
              <ul className="mt-1 list-inside list-disc">
                {wrong.slice(-5).map((w, i) => (
                  <li key={i}>
                    {nameOf(game, w.player, meId)}: {game.categories.map((k) => findCard(c, w.accusation[k]!)?.short).join(' · ')}
                  </li>
                ))}
              </ul>
              {wrong.length > 5 && <p className="mt-1">…and {wrong.length - 5} more.</p>}
            </div>
          )}
          <p className="mt-3 text-xs text-muted">Action items: buy the office dog a chew toy. Never deploy on a Friday.</p>
        </section>

        <section className="panel animate-fade-up p-4" style={{ animationDelay: `${reportDelay + 150}ms` }} data-testid="hindsight">
          <h2 className="panel-title mb-3">Hindsight · when could you have known?</h2>
          {room.hindsight ? (
            <ul className="flex flex-col gap-2 text-sm">
              {room.hindsight.map((h) => {
                const line = hindsightLine(game, h);
                return (
                  <li key={h.player} className="flex gap-2">
                    <span aria-hidden>{line.icon}</span>
                    <span>{line.text}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="animate-pulse font-mono text-xs text-muted">Replaying everyone’s notes…</p>
          )}
        </section>

        <div className="animate-fade-up" style={{ animationDelay: `${reportDelay + 200}ms` }}>
          <Scoreboard room={room} />
        </div>

        <div className="animate-fade-up pb-4" style={{ animationDelay: `${reportDelay + 300}ms` }}>
          {room.you?.isHost ? (
            <button className="btn-primary w-full text-base" onClick={() => send({ type: 'rematch' })} data-testid="rematch">
              🔁 Rematch
            </button>
          ) : (
            <p className="text-center font-mono text-sm text-muted">Waiting for {host?.name ?? 'the host'} to start a rematch…</p>
          )}
        </div>
      </div>
    </div>
  );
}

const CONFETTI = ['🎉', '🧯', '🃏', '🔎', '✨', '🎊', '☕', '💾'];

function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[51] overflow-hidden">
      {Array.from({ length: 28 }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 animate-fall text-2xl"
          style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.18 + FLIP_MS * 0.004}s` }}
        >
          {CONFETTI[i % CONFETTI.length]}
        </span>
      ))}
    </div>
  );
}
