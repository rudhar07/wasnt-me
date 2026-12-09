import { StepDot } from '../tags';
import { RULES } from './content';
import { Rich } from './Rich';

/**
 * The full written rules: goal, how a game goes, scoring, Leaker mode, tips and controls.
 * 'dialog' is one column; 'page' splits into two columns on wider screens, with the steps
 * and controls on the right.
 */
export function RulesDetails({ layout = 'dialog' }: { layout?: 'dialog' | 'page' }) {
  const scoring = (
    <Section title="Scoring & winning">
      <Bullets items={RULES.scoring} />
    </Section>
  );
  const leaker = (
    <Section title={`🤫 ${RULES.leaker.title}`}>
      <Bullets items={RULES.leaker.lines} />
    </Section>
  );
  const tips = (
    <Section title="Tips">
      <Bullets items={RULES.tips} />
    </Section>
  );
  if (layout === 'page') {
    return (
      <div className="grid gap-x-10 gap-y-6 text-sm leading-relaxed md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <Goal />
          {scoring}
          {leaker}
          {tips}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Flow />
          <Controls />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <Goal />
      <Flow />
      {scoring}
      {leaker}
      {tips}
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
