import { findCard, getCase, type CardId, type PlayerView } from '@wasnt-me/engine';
import { motion } from 'motion/react';
import { CluesFeed } from './CluesFeed';
import { CardFace } from './ui';

export function HandPanel({ game }: { game: PlayerView }) {
  const c = getCase(game.caseId);
  const leavers = game.players.filter((p) => p.left && p.revealedHand?.length);
  return (
    <div className="flex flex-col gap-3">
      <CluesFeed game={game} />
      <section className="panel p-3">
        <h2 className="panel-title mb-2">{game.me ? `Your hand · ${game.me.hand.length}` : 'Spectating'}</h2>
        {game.me ? (
          <CardList ids={game.me.hand} caseId={c.id} testId="my-hand" />
        ) : (
          <p className="text-sm text-muted">Spectators never see anyone’s hand. You’ll get a seat at the next rematch if one is free.</p>
        )}
      </section>

      <section className="panel p-3">
        <h2 className="panel-title mb-2">Face-up · everyone sees these</h2>
        {game.faceUp.length ? (
          <CardList ids={game.faceUp} caseId={c.id} testId="face-up" />
        ) : (
          <p className="text-sm text-muted">No face-up cards this game: the deal split evenly.</p>
        )}
        {leavers.map((p) => (
          <div key={p.id} className="mt-3">
            <h3 className="mb-1 font-mono text-[11px] text-muted">🚪 {p.name} left. Their cards:</h3>
            <CardList ids={p.revealedHand ?? []} caseId={c.id} />
          </div>
        ))}
      </section>
    </div>
  );
}

function CardList({ ids, caseId, testId }: { ids: CardId[]; caseId: string; testId?: string }) {
  const c = getCase(caseId);
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1" data-testid={testId}>
      {ids.map((id, i) => {
        const card = findCard(c, id);
        const cat = c.categories.find((k) => k.cards.some((x) => x.id === id));
        return (
          <motion.li
            key={id}
            // Dealt in one after another, each flipping up from below with a wobble. It plays
            // whenever the list comes into view, so opening the Hand tab deals them again.
            initial={{ opacity: 0, y: 34, x: -10, rotate: i % 2 ? 9 : -9, scale: 0.7 }}
            whileInView={{ opacity: 1, y: 0, x: 0, rotate: 0, scale: 1 }}
            viewport={{ amount: 0.2 }}
            transition={{ type: 'spring', stiffness: 420, damping: 11, delay: Math.min(i, 8) * 0.07, opacity: { duration: 0.15, delay: Math.min(i, 8) * 0.07 } }}
            className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-line bg-panel-2 px-3 py-1.5"
            data-card={id}
          >
            {card ? <CardFace card={card} compact /> : id}
            <span className="font-mono text-[10px] text-muted uppercase">{cat?.label}</span>
          </motion.li>
        );
      })}
    </ul>
  );
}
