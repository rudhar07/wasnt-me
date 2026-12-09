import { StepDot } from '../tags';
import { RULES } from './content';
import { Rich } from './Rich';

/** The full written rules: the goal, then how a game goes. */
export function RulesDetails() {
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <Goal />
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-base font-extrabold text-ink">{title}</h3>
      {children}
    </section>
  );
}
