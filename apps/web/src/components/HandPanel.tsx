import { categoryOfCard, findCard, gameCase, getCase, type CardId, type PlayerView } from '@wasnt-me/engine';
import { motion, stagger, type Variants } from 'motion/react';
import { useState } from 'react';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';
import { CluesFeed } from './CluesFeed';
import { artFor, CardThumb } from './evidence/EvidenceArt';

export function HandPanel({ game }: { game: PlayerView }) {
  const c = gameCase(game);
  const leavers = game.players.filter((p) => p.left && p.revealedHand?.length);
  return (
    <div className="flex flex-col gap-3">
      <CluesFeed game={game} />
      <section className="panel p-3">
        <h2 className="panel-title mb-2">{game.me ? `Your hand · ${game.me.hand.length}` : 'Spectating'}</h2>
        {game.me ? (
          <DealtHand key={game.gameId} gameId={game.gameId} ids={game.me.hand} caseId={c.id} />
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
            <h3 className="mb-1 font-mono text-[11px] text-muted"><Ink name="door" size={12} className="mr-1" />{p.name} left. Their cards:</h3>
            <CardList ids={p.revealedHand ?? []} caseId={c.id} />
          </div>
        ))}
      </section>
    </div>
  );
}

// The deal plays once per game: not again on a tab switch, a re-render or a reload.
// sessionStorage covers reloads; the Set covers browsers where it throws.
const dealtGames = new Set<string>();
const dealtKey = (gameId: string) => `dealt:${gameId}`;

function alreadyDealt(gameId: string): boolean {
  if (dealtGames.has(gameId)) return true;
  try {
    return window.sessionStorage.getItem(dealtKey(gameId)) === '1';
  } catch {
    return false;
  }
}

function markDealt(gameId: string): void {
  dealtGames.add(gameId);
  try {
    window.sessionStorage.setItem(dealtKey(gameId), '1');
  } catch {
    // The in-memory Set still holds it for this page.
  }
}

const HAND: Variants = { hidden: {}, show: { transition: { delayChildren: stagger(0.07) } } };

/** Each card drops in from above, fanned out around the middle of the hand, and springs flat on landing. */
const DEALT_CARD: Variants = {
  hidden: (fan: number) => ({ y: -220, rotate: fan, opacity: 0 }),
  show: {
    y: 0,
    rotate: 0,
    opacity: 1,
    transition: { type: 'spring', stiffness: 420, damping: 24, opacity: { duration: 0.12 } },
  },
};

/**
 * Your hand. At the start of a game the cards are dealt in; the phone keeps this tab hidden
 * until it is opened, so the deal waits until the list is actually on screen.
 */
function DealtHand({ gameId, ids, caseId }: { gameId: string; ids: CardId[]; caseId: string }) {
  const fewer = useFewerAnimations();
  // Decided once when the hand mounts; a new game remounts it (keyed on gameId).
  const [deal] = useState(() => typeof window !== 'undefined' && !alreadyDealt(gameId));
  if (!deal || fewer) return <CardList ids={ids} caseId={caseId} testId="my-hand" />;
  const mid = (ids.length - 1) / 2;
  return (
    <CardList
      ids={ids}
      caseId={caseId}
      testId="my-hand"
      list={{
        variants: HAND,
        initial: 'hidden',
        whileInView: 'show',
        viewport: { once: true, amount: 0.2 },
        onViewportEnter: () => markDealt(gameId),
      }}
      item={(i) => ({ variants: DEALT_CARD, custom: (i - mid) * 6 })}
    />
  );
}

type ListMotion = React.ComponentProps<typeof motion.ul>;
type ItemMotion = React.ComponentProps<typeof motion.li>;

function CardList({
  ids,
  caseId,
  testId,
  list,
  item,
}: {
  ids: CardId[];
  caseId: string;
  testId?: string;
  list?: ListMotion;
  item?: (i: number) => ItemMotion;
}) {
  const c = getCase(caseId);
  return (
    <motion.ul {...list} className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1" data-testid={testId}>
      {ids.map((id, i) => {
        const card = findCard(c, id);
        const cat = c.categories.find((k) => k.id === categoryOfCard(c, id));
        return (
          <motion.li
            key={id}
            {...item?.(i)}
            className={`paper-slip flex min-h-11 items-center justify-between gap-2 rounded-sm bg-paper text-paper-ink px-3 py-1.5 shadow-[0_2px_5px_rgba(0,0,0,0.18)] ${i % 3 === 0 ? '-rotate-1' : i % 3 === 1 ? 'rotate-[0.6deg]' : ''}`}
            data-card={id}
          >
            {card ? (
              <span className="flex min-w-0 items-center gap-2.5">
                <CardThumb card={card} kind={artFor(cat?.id)} />
                <span className="min-w-0 font-ui text-sm leading-tight font-medium">{card.name}</span>
              </span>
            ) : (
              id
            )}
            <span className="font-mono text-[10px] text-muted uppercase">{cat?.label}</span>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}
