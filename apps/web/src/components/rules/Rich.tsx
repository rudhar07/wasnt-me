import { Hand, HandPointing, Monitor, Notebook, SkipForward, type Icon } from '@phosphor-icons/react';
import { Fragment } from 'react';

// The game's buttons named in the rules carry their icon, drawn as ink-line icons in the text
// colour. The text names one as [hand], [logs] and so on.
const ICONS: Record<string, Icon> = {
  hand: Hand,
  logs: Monitor,
  end: SkipForward,
  accuse: HandPointing,
  notebook: Notebook,
};
const ICON_RE = new RegExp(`\\[(${Object.keys(ICONS).join('|')})\\]`, 'g');

function WithIcons({ text }: { text: string }) {
  const parts = text.split(ICON_RE);
  return (
    <>
      {parts.map((part, i) => {
        const I = i % 2 === 1 ? ICONS[part] : undefined;
        return I ? (
          <I key={i} aria-hidden weight="bold" className="mb-0.5 inline-block size-[1.05em] align-middle" />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

/** Rules text with **bold** bits picked out in full white. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <b key={i} className="font-bold text-ink">
            <WithIcons text={part} />
          </b>
        ) : (
          <WithIcons key={i} text={part} />
        ),
      )}
    </>
  );
}
