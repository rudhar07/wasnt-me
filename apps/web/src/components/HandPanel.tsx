import { categoryOfCard, findCard, gameCase, getCase, type CardId, type PlayerView } from '@wasnt-me/engine';
import { motion, stagger, type Variants } from 'motion/react';
import { useState } from 'react';
import { useCaseOpening } from '@/lib/caseOpening';
import { useFewerAnimations } from '@/lib/motionPref';
import { Ink } from '@/components/icons/Ink';
import { CluesFeed } from './CluesFeed';
import { artFor, EvidenceArt, tiltFor } from './evidence/EvidenceArt';

export function HandPanel({ game }: { game: PlayerView }) {
  const c = gameCase(game);
  const leavers = game.players.filter((p) => p.left && p.revealedHand?.length);
  return (
    <div className="flex flex-col gap-3">
      {/* The hand leads: it's what you play from every turn. The tips read on below it. */}
      <section className="panel p-3">
        <h2 className="panel-title mb-2">{game.me ? `Your hand · ${game.me.hand.length}` : 'Spectating'}</h2>
        {game.me ? (
          <DealtHand key={game.gameId} gameId={game.gameId} ids={game.me.hand} caseId={c.id} />
        ) : (
          <p className="text-sm text-muted">Spectators never see anyone’s hand. You’ll get a seat at the next rematch if one is free.</p>
        )}
      </section>

      <CluesFeed game={game} />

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
  // While the case-opens countdown covers the table the cards wait face-down off the desk, and are
  // dealt once it lifts (a fresh list, so the in-view deal starts then rather than under the cover).
  const opening = useCaseOpening(gameId);
  if (!deal || fewer) return <CardList ids={ids} caseId={caseId} testId="my-hand" />;
  const mid = (ids.length - 1) / 2;
  if (opening)
    return (
      <CardList
        key="wait"
        ids={ids}
        caseId={caseId}
        testId="my-hand"
        list={{ variants: HAND, initial: 'hidden', animate: 'hidden' }}
        item={(i) => ({ variants: DEALT_CARD, custom: (i - mid) * 6 })}
      />
    );
  return (
    <CardList
      key="deal"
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

/**
 * Cards laid out as small prints of the board's own cards (same paper, picture and typed label),
 * three across in the side column, each taped down at its own slight tilt. A card a pointer rests
 * on straightens and lifts off the desk. They're only to look at, so nothing here takes focus.
 */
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
  const fewer = useFewerAnimations();
  return (
    <motion.ul {...list} className="grid grid-cols-3 gap-x-2.5 gap-y-3 pt-1.5 sm:grid-cols-5 lg:grid-cols-3" data-testid={testId}>
      {ids.map((id, i) => {
        const card = findCard(c, id);
        const cat = c.categories.find((k) => k.id === categoryOfCard(c, id));
        return (
          <motion.li key={id} {...item?.(i)} className="min-w-0" data-card={id}>
            {card ? (
              <>
                <span className="sr-only">
                  {card.name}
                  {cat ? `, ${cat.label}` : ''}
                </span>
                <span
                  aria-hidden
                  className={`block rotate-(--tilt) hover:-translate-y-2 hover:rotate-0 hover:drop-shadow-[0_10px_10px_rgb(0_0_0/0.45)] ${fewer ? '' : 'transition-[translate,rotate,filter] duration-200 ease-out'}`}
                  style={{ '--tilt': `${tiltFor(id, 2.5)}deg` } as React.CSSProperties}
                >
                  <EvidenceArt
                    card={card}
                    kind={artFor(cat?.id)}
                    size="mini"
                    fixing="tape"
                    // The board's sizing: a long word ("Observatory") types smaller rather than break.
                    caption={
                      <span className="block text-[length:clamp(9px,calc((100cqi_-_4px)/max(0.1,var(--word,0)*0.6)),12px)] uppercase">{card.short}</span>
                    }
                  />
                </span>
              </>
            ) : (
              id
            )}
          </motion.li>
        );
      })}
    </motion.ul>
  );
}
