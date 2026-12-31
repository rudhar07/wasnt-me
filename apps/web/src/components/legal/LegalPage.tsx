import Link from 'next/link';
import type { DataItem, LegalSection } from '@/lib/legal';
import { LAST_UPDATED } from '@/lib/legal';
import { Alibi } from '../Mascot';
import { Rich } from '../rules/Rich';

/**
 * The Privacy and Terms pages: a typed sheet on the desk, set out like the case manual (numbered
 * clauses on ruled paper, a handwritten note above some). Static, no motion. The words live in
 * lib/legal.ts.
 */
export function LegalPage({
  form,
  title,
  intro,
  data,
  sections,
  other,
}: {
  /** The typed form line above the title, e.g. "Case file · form WM-P". */
  form: string;
  title: string;
  intro: string;
  /** What the game keeps, listed first as its own clause. */
  data?: readonly DataItem[];
  sections: readonly LegalSection[];
  /** The other legal page, linked at the bottom. */
  other: { href: string; label: string };
}) {
  const offset = data ? 1 : 0;
  return (
    <main className="flex min-h-dvh w-full justify-center px-3 py-8 sm:px-6 sm:py-12">
      <article className="paper relative w-full max-w-2xl px-4 pt-7 pb-6 sm:px-8">
        <span aria-hidden className="tape" />
        <header className="flex items-center gap-3">
          <Alibi size={44} title={null} className="shrink-0" />
          <div className="flex min-w-0 flex-col">
            <span className="font-mono text-[11px] tracking-widest text-muted uppercase">{form}</span>
            <h1 className="font-display text-3xl leading-tight tracking-wide uppercase">{title}</h1>
          </div>
        </header>
        <p className="mt-2 font-mono text-xs text-muted">Last updated {LAST_UPDATED}</p>

        <div className="ruled -mx-1 mt-4 border-l-2 border-accent/30 px-3 py-3 text-sm leading-relaxed">
          <p className="mb-5 font-ui text-[0.95rem] leading-[1.6rem]">
            <Rich text={intro} />
          </p>
          <ol className="flex flex-col gap-6">
            {data && (
              <li>
                <Heading n={1} title="What we keep" note="all of it" />
                <ol className="mt-2 flex flex-col gap-4">
                  {data.map((d, j) => (
                    <li key={d.what}>
                      <div className="flex gap-2.5">
                        <span aria-hidden className="w-7 shrink-0 font-mono text-xs leading-[1.6rem] text-ink/70">
                          1.{j + 1}
                        </span>
                        <h3 className="min-w-0 font-ui text-[0.95rem] leading-[1.6rem] font-bold text-ink">{d.what}</h3>
                      </div>
                      {/* Under the number too on a phone, so the text keeps the width; in line with the heading from sm up. */}
                      <dl className="mt-0.5 grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2 gap-y-1 font-ui text-[0.95rem] leading-[1.5rem] text-muted sm:pl-[2.375rem]">
                        <Fact label="Why">{d.why}</Fact>
                        <Fact label="Where">{d.where}</Fact>
                        <Fact label="Kept">{d.kept}</Fact>
                      </dl>
                    </li>
                  ))}
                </ol>
              </li>
            )}
            {sections.map((s, i) => (
              <li key={s.title}>
                <Heading n={i + 1 + offset} title={s.title} note={s.note} />
                <ol className="mt-1.5 flex flex-col gap-1.5">
                  {s.items.map((line, j) => (
                    <li key={j} className="flex gap-2.5 text-muted">
                      <span aria-hidden className="w-7 shrink-0 font-mono text-xs leading-[1.6rem] text-ink/70">
                        {i + 1 + offset}.{j + 1}
                      </span>
                      <span className="min-w-0 font-ui text-[0.95rem] leading-[1.6rem] [overflow-wrap:anywhere]">
                        <Rich text={line} />
                      </span>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </div>

        <nav className="mt-6 flex flex-wrap items-center gap-3" aria-label="More">
          <Link href="/" className="btn-primary px-5">
            Back to the game
          </Link>
          <Link href={other.href} className="btn-ghost px-4 text-xs">
            {other.label}
          </Link>
        </nav>
      </article>
    </main>
  );
}

function Heading({ n, title, note }: { n: number; title: string; note?: string | undefined }) {
  return (
    <>
      {note && (
        <span aria-hidden className="mb-1 block -rotate-1 font-hand text-lg leading-none text-pen">
          {note} →
        </span>
      )}
      <h2 className="font-mono text-sm tracking-wide text-ink uppercase">
        <span className="mr-2 text-accent-text">§{n}</span>
        {title}
      </h2>
    </>
  );
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <>
      <dt className="font-mono text-[11px] leading-[1.5rem] tracking-wider text-ink/70 uppercase">{label}</dt>
      <dd className="min-w-0">
        <Rich text={children} />
      </dd>
    </>
  );
}
