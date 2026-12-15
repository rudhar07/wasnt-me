import type { PlayerView } from '@wasnt-me/engine';
import { useState } from 'react';
import { boardShift, boardStage } from './anchors';
import { AccusationStill } from './AccusationMoment';
import { CardBack, MiniCard } from './MiniCard';
import { nobodyLine } from './NobodyMoment';
import type { Moment } from './moments';

/** How long the still version stays up, for people who asked for reduced motion. */
export function staticLength(m: Moment): number {
  if (m.kind === 'theory') return 900;
  if (m.kind === 'shown') return 600;
  if (m.kind === 'nobody') return 1300;
  // A wrong accusation's still card holds long enough to read what it costs.
  return m.final ? 700 : 1800;
}

/** The same moment without movement: it fades in, holds briefly and fades out. */
export function StaticMoment({ game, moment }: { game: PlayerView; moment: Moment }) {
  // A theory and a shown card sit over the middle of the case board, like their moving versions,
  // so they never cover the notebook beside it.
  const [at] = useState(() => boardStage().centre);
  const [shift] = useState(boardShift);
  const onBoard = { transform: `translate(${at.x}px, ${at.y}px)` };
  if (moment.kind === 'shown') return <div style={onBoard}><CardBack /></div>;
  const cards = (
    <div className="flex gap-2">
      {moment.cards.map((id) => (
        <MiniCard key={id} caseId={game.caseId} extras={game.extras} id={id} />
      ))}
    </div>
  );
  if (moment.kind === 'nobody') {
    return (
      <div className="flex flex-col items-center gap-4" style={shift}>
        <div className="relative">
          {cards}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="stamp -rotate-12 whitespace-nowrap border-accent text-accent-text">NOBODY HAD ONE</div>
          </div>
        </div>
        <p className="w-72 text-center"><span className="inline-block -rotate-1 bg-panel px-3 py-1 font-mono text-sm leading-snug text-ink shadow-[0_3px_8px_rgb(0_0_0/0.35)]">{nobodyLine(game, moment.player)}</span></p>
      </div>
    );
  }
  if (moment.kind === 'theory') {
    return <div style={onBoard} className="case-folder flex h-40 w-[19rem] items-end justify-center px-3 pb-4 sm:h-44 sm:w-[22rem]">{cards}</div>;
  }
  return <AccusationStill game={game} player={moment.player} cards={moment.cards} outcome={moment.outcome} turns={moment.turns} />;
}
