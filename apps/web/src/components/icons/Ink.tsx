// One monochrome ink-line icon set (Phosphor) for the UI chrome, in place of colourful emoji.
// Icons inherit the text colour, so they print in whatever ink the surface uses (light on the dark desk,
// dark on paper). Pick icons by a short key so data (log lines, clue senders) can name an icon as a string.
//
// The shapes live once in the shared sprite (public/icons.svg, Phosphor's own, MIT): regular and bold
// for every icon, fill for the few that sparkle in confetti and seals. Carrying them in this file put
// the whole set into every chunk that drew an icon (four copies, ~18KB gzipped each).
// To add an icon, map a key to its Phosphor name here, then run `node src/components/icons/sprite.gen.mjs`.
import { SPRITE } from './sprite';

/** Key -> Phosphor's name for the shape. */
const ICONS = {
  alarm: 'Timer',
  away: 'WifiSlash',
  bell: 'BellRinging',
  boot: 'UserMinus',
  brain: 'Brain',
  briefcase: 'Briefcase',
  broom: 'Broom',
  bug: 'Bug',
  card: 'Cards',
  chart: 'ChartBar',
  chat: 'ChatCircle',
  check: 'CheckCircle',
  closed: 'FlagCheckered',
  coffee: 'Coffee',
  cold: 'Snowflake',
  crown: 'Crown',
  detective: 'Detective',
  dice: 'DiceFive',
  door: 'DoorOpen',
  emptyRoom: 'UserMinus',
  envelope: 'Envelope',
  film: 'FilmStrip',
  files: 'Folders',
  fire: 'Fire',
  gavel: 'Gavel',
  hourglass: 'Hourglass',
  idea: 'Lightbulb',
  info: 'Info',
  key: 'Key',
  lie: 'MaskHappy',
  lightning: 'Lightning',
  lock: 'Lock',
  logs: 'Desktop',
  megaphone: 'Megaphone',
  nobody: 'SpeakerSimpleX',
  noDisprove: 'Prohibit',
  pip: 'Paperclip',
  point: 'HandPointing',
  question: 'Question',
  rain: 'CloudRain',
  rematch: 'ArrowsClockwise',
  robot: 'Robot',
  scales: 'Scales',
  search: 'MagnifyingGlass',
  secret: 'EyeSlash',
  shield: 'Shield',
  siren: 'Siren',
  solved: 'SealCheck',
  sparkle: 'Sparkle',
  star: 'Star',
  target: 'Target',
  trophy: 'Trophy',
  users: 'Users',
  vote: 'ListChecks',
  warning: 'Warning',
  wave: 'HandWaving',
  wrong: 'XCircle',
} as const;

/** The only icons drawn filled; the rest draw bold if asked for one. */
const FILLED: ReadonlySet<string> = new Set(['crown', 'sparkle', 'star', 'trophy']);

export type InkName = keyof typeof ICONS;
export type InkWeight = 'regular' | 'bold' | 'fill';

/**
 * A decorative ink icon. Sized to the text by default (1.15em) and nudged onto the text baseline.
 * Bold below 18px so thin strokes don't vanish at text size; regular when drawn big.
 * Only crown, sparkle, star and trophy have a fill; the rest draw bold if asked for one.
 * Pass `label` only when the icon carries meaning that isn't in the text next to it.
 */
export function Ink({
  name,
  size = '1.15em',
  weight,
  className = '',
  label,
}: {
  name: InkName;
  size?: number | string;
  weight?: InkWeight;
  className?: string;
  label?: string;
}) {
  const w = weight ?? (typeof size === 'number' && size >= 18 ? 'regular' : 'bold');
  const suffix = w === 'regular' ? 'r' : w === 'fill' && FILLED.has(name) ? 'f' : 'b';
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      fill="currentColor"
      viewBox="0 0 256 256"
      className={`inline-block shrink-0 align-[-0.18em] ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {/* xlink:href, not href: a dialog's focus trap looks for [href] to find what Tab can reach. */}
      <use xlinkHref={`${SPRITE}#${ICONS[name]}-${suffix}`} />
    </svg>
  );
}
