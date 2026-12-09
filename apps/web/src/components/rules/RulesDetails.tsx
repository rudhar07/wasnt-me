import { StepDot } from '../tags';
import { RULES } from './content';
import { Rich } from './Rich';

/** The full written rules: goal, how a game goes, scoring, Leaker mode, tips and controls. */
export function RulesDetails() {
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <Goal />
      <Flow />
      <Section title="Scoring & winning">
        <Bullets items={RULES.scoring} />
      </Section>
      <Section title={`🤫 ${RULES.leaker.title}`}>
        <Bullets items={RULES.leaker.lines} />
      </Section>
      <Section title="Tips">
        <Bullets items={RULES.tips} />
      </Section>
      <Controls />
    </div>
  );
}

function Goal() {
  return (
    <div className="rounded-xl border-2 border-accent/40 bg-accent/10 px-4 py-3">
      <span className="mb-0.5 block text-xs font-extrabold tracking-wide text-accent uppercase">🎯 Goal</span>
      <p className="font-semibold">
        <Rich text={RULES.goal} />
      </p>
    </div>
  );
}

function Flow() {
  return (
    <Section title="How a game goes">
      <ol className="space-y-2.5">
        {RULES.flow.map((line, i) => (
          <li key={i} className="flex gap-2.5 text-muted">
            <StepDot n={i + 1} className="mt-px" />
            <span className="min-w-0">
              <Rich text={line} />
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Controls() {
  const rows = [
    ['📱', 'On a phone', RULES.controls.phone],
    ['💻', 'On a computer', RULES.controls.computer],
  ] as const;
  return (
    <Section title="Controls">
      <ul className="space-y-2">
        {rows.map(([icon, label, line]) => (
          <li key={label} className="flex gap-2.5 text-muted">
            <span aria-hidden className="shrink-0">
              {icon}
            </span>
            <span className="min-w-0">
              <span className="sr-only">{label}: </span>
              <Rich text={line} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((line, i) => (
        <li key={i} className="flex gap-2.5 text-muted">
          <span aria-hidden className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-accent" />
          <span className="min-w-0">
            <Rich text={line} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-base font-extrabold text-ink">{title}</h3>
      {children}
    </section>
  );
}
