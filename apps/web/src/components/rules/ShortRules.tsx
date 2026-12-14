import { PathIcon } from '../screens/PathIcon';

/** Phosphor's ArrowRight, bold. */
const ARROW = 'M224.49,136.49l-72,72a12,12,0,0,1-17-17L187,140H40a12,12,0,0,1,0-24H187L135.51,64.48a12,12,0,0,1,17-17l72,72A12,12,0,0,1,224.49,136.49Z';
import { guessLine, RULES } from './content';

/**
 * The rules card family: a ruled index card with a typed title sitting on its red rule and a
 * handwritten note at the right. Quick rules is the full card; the Full manual button on the
 * landing page is the same card, compact, with a red edge (the `tab` variant).
 */
export const RULES_CARD = 'index-card relative';
export const RULES_CARD_TAB = 'border-l-8 border-accent';

export function RulesCardTitle({
  as: Tag = 'span',
  id,
  title,
  note,
}: {
  as?: 'h2' | 'span';
  id?: string;
  title: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <Tag id={id} className="flex h-[1.9rem] w-full items-center justify-between gap-2 font-mono text-xs tracking-wider whitespace-nowrap uppercase min-[400px]:text-sm min-[400px]:tracking-widest">
      <span className="flex min-w-0 items-center gap-1.5">{title}</span>
      {note && (
        <span aria-hidden className="hidden font-hand text-lg tracking-normal normal-case text-pen min-[360px]:inline">
          {note}
        </span>
      )}
    </Tag>
  );
}

/**
 * The rules in three typed lines on an index card: guess, someone shows a card, rule out and
 * accuse. `footer` goes under them (the landing page puts the full-manual button there).
 */
export function ShortRules({
  footer,
  className = '',
  style,
  groups,
}: {
  footer?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** The room's groups, so the first line names only those (the landing page leaves it out). */
  groups?: readonly string[];
}) {
  return (
    <section aria-labelledby="in-short" className={`${RULES_CARD} px-4 pt-2 pb-4 sm:px-5 ${className}`} style={style}>
      <span aria-hidden className="tape -top-3 left-1/2 h-6 w-20" />
      {/* Sits on the red rule at the top of the card. */}
      <RulesCardTitle as="h2" id="in-short" title="Quick rules" note="30 sec read" />
      <ol className="mt-2 flex flex-col">
        {RULES.quick.map(({ icon, text: plain }, i) => {
          const text = i === 0 ? guessLine(groups) : plain;
          return (
            <li key={text} className="flex min-h-[1.5rem] items-center gap-2 py-1.5 font-ui text-[0.95rem] leading-snug font-bold min-[400px]:gap-3 min-[400px]:text-base">
              <span aria-hidden className="w-4 shrink-0 font-mono text-sm font-normal text-accent-text">
                {i + 1}.
              </span>
              <PathIcon d={icon} className="size-5 shrink-0 min-[400px]:size-6" />
              <span className="min-w-0">{text}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-1 flex items-center gap-2 font-hand text-xl leading-tight text-pen">
        <PathIcon d={ARROW} className="size-4 shrink-0" />
        {RULES.win}.
      </p>
      {footer && <div className="mt-3">{footer}</div>}
    </section>
  );
}
