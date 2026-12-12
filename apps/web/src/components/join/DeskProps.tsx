/**
 * Bits and pieces lying on the desk. Decoration only: hidden from screen readers and never
 * in the way of a tap.
 */

/** A steel paper clip, drawn as one bent wire. */
export function PaperClip({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 64" className={`pointer-events-none ${className}`} fill="none">
      <path
        d="M8 18 V48 a5 5 0 0 0 10 0 V12 a8 8 0 0 0 -16 0 V50 a10 10 0 0 0 20 0 V22"
        stroke="#8D8A84"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The ring a mug left behind: a broken brown circle, darker at the rim. */
export function CoffeeRing({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none block rounded-full ${className}`}
      style={{
        background:
          'radial-gradient(circle, transparent 58%, rgb(122 78 34 / 0.22) 62%, rgb(122 78 34 / 0.08) 66%, transparent 70%)',
        maskImage: 'conic-gradient(#000 0 70%, transparent 74% 80%, #000 86%)',
      }}
    />
  );
}

/** The string tying a tag on, looping off to somewhere outside the picture. */
export function TagString({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 60 40" className={`pointer-events-none ${className}`} fill="none">
      <path d="M58 36 C40 34 30 6 8 14 C2 16 2 22 8 22" stroke="#B9A58A" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
