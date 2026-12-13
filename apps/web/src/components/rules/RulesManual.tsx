import { guessLine, RULES } from './content';
import { Rich } from './Rich';

/**
 * The full rules as a typed case manual: a red-stamped goal, then numbered procedure clauses
 * (1, 1.1, 1.2…) on ruled paper, with the odd handwritten note in the margin. 'page' widens the
 * margin for the notes on bigger screens; 'dialog' keeps the notes inline above each clause.
 */
export function RulesManual({
  layout = 'dialog',
  headingLevel = 3,
  groups,
}: {
  layout?: 'dialog' | 'page';
  headingLevel?: 3 | 4;
  /** The room's groups (Who, How, Where and, if it's on, When), so "In short" names only those. */
  groups?: readonly string[];
}) {
  const wide = layout === 'page';
  const clauses: Clause[] = [
    { title: 'In short', note: 'read this first', items: [guessLine(groups), ...RULES.quick.slice(1).map((q) => q.text), `**${RULES.win}.**`] },
    { title: 'How a game goes', note: 'the bit everyone skips', items: RULES.flow },
    { title: 'Scoring & winning', items: RULES.scoring },
    { title: RULES.leaker.title, note: 'trust no one', items: RULES.leaker.lines },
    { title: 'Tips', note: 'from the old hands', items: RULES.tips },
    { title: 'Controls', items: [`On a phone: ${RULES.controls.phone}`, `On a computer: ${RULES.controls.computer}`] },
  ];
  const H = `h${headingLevel}` as const;
  return (
    <div className="relative text-sm leading-relaxed">
      <p className="relative mb-5 pl-1">
        {/* THE GOAL is inked on with a rubber stamp; the sentence after it is typed. */}
        <span className="stamp mr-2 inline-block align-middle font-display text-base tracking-wider text-accent-text" style={{ rotate: '-3deg' }}>
          The goal
        </span>
        <span className="font-ui text-[0.95rem]">
          <Rich text={RULES.goal} />
        </span>
      </p>
      <ol className="flex flex-col gap-5">
        {clauses.map((c, i) => (
          <li key={c.title} className={`relative ${wide ? 'md:pl-36' : ''}`}>
            {c.note && (
              <span
                aria-hidden
                className={`block font-hand text-lg leading-none text-pen ${wide ? 'md:absolute md:top-0 md:left-0 md:w-32 md:-rotate-3 md:text-right' : '-rotate-1'} mb-1`}
              >
                {c.note} →
              </span>
            )}
            <H className="font-mono text-sm tracking-wide text-ink uppercase">
              <span className="mr-2 text-accent-text">§{i + 1}</span>
              {c.title}
            </H>
            <ol className="mt-1.5 flex flex-col gap-1.5">
              {c.items.map((line, j) => (
                <li key={j} className="flex gap-2.5 text-muted">
                  <span aria-hidden className="w-7 shrink-0 font-mono text-xs leading-[1.6rem] text-ink/70">
                    {i + 1}.{j + 1}
                  </span>
                  <span className="min-w-0 font-ui text-[0.95rem] leading-[1.6rem]">
                    <Rich text={line} />
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  );
}

interface Clause {
  title: string;
  note?: string;
  items: readonly string[];
}
