// Alibi: the Wasn't Me mascot. A round little suspect in a detective's fedora,
// hands up in a "wasn't me!" shrug, eyes darting sideways, one eyebrow raised,
// a nervous sweat drop giving the game away.

export function Alibi({ size = 96, className = '', title = 'Alibi, the Wasn’t Me mascot' }: { size?: number; className?: string; title?: string | null }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
    >
      <AlibiShapes />
    </svg>
  );
}

/** The drawing itself (also used by the Open Graph image and the favicon). */
export function AlibiShapes({ shadow = true }: { shadow?: boolean }) {
  return (
    <>
      {shadow && <ellipse cx="60" cy="111" rx="28" ry="4.5" fill="#000" opacity=".35" />}
      {/* arms up: "wasn't me!" */}
      <path d="M31 76 Q16 70 13 52" stroke="#E84A28" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M89 76 Q104 70 107 52" stroke="#E84A28" strokeWidth="9" strokeLinecap="round" fill="none" />
      <circle cx="13" cy="47" r="7.5" fill="#FF7A5C" />
      <circle cx="107" cy="47" r="7.5" fill="#FF7A5C" />
      {/* body */}
      <path d="M60 30 C87 30 95 55 95 80 C95 100 82 108 60 108 C38 108 25 100 25 80 C25 55 33 30 60 30Z" fill="#FF5A36" />
      <ellipse cx="60" cy="98" rx="17" ry="6" fill="#FF8A6E" opacity=".4" />
      {/* shifty eyes */}
      <ellipse cx="48" cy="62" rx="9.5" ry="10.5" fill="#fff" />
      <ellipse cx="72" cy="62" rx="9.5" ry="10.5" fill="#fff" />
      <circle cx="52.5" cy="63" r="4.8" fill="#0a0e13" />
      <circle cx="76.5" cy="63" r="4.8" fill="#0a0e13" />
      <circle cx="54" cy="61.4" r="1.4" fill="#fff" />
      <circle cx="78" cy="61.4" r="1.4" fill="#fff" />
      {/* one worried brow, one raised */}
      <path d="M39 50 L55 52" stroke="#0a0e13" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M65 49 L81 44" stroke="#0a0e13" strokeWidth="3.6" strokeLinecap="round" />
      {/* nervous mouth + sweat drop */}
      <path d="M51 83 Q55.5 79.5 60 83 T69 82" stroke="#0a0e13" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <path d="M96 40 Q101 49 96 53 Q91 49 96 40Z" fill="#38BDF8" />
      {/* fedora */}
      <ellipse cx="60" cy="37" rx="37" ry="7.5" fill="#3a4b5e" stroke="#5a6f86" strokeWidth="1.5" />
      <path d="M37 37 C37 19 44 11 60 11 C76 11 83 19 83 37 Z" fill="#4a5d72" stroke="#6b8199" strokeWidth="1.5" />
      <path d="M51 13 Q60 21 69 13" stroke="#3a4b5e" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="37.5" y="28" width="45" height="7" fill="#0a0e13" />
      <rect x="70" y="28" width="5" height="7" fill="#FF5A36" />
    </>
  );
}
