// One monochrome ink-line icon set (Phosphor) for the UI chrome, in place of colourful emoji.
// Icons inherit the text colour, so they print in whatever ink the surface uses (light on the dark desk,
// dark on paper). Pick icons by a short key so data (log lines, clue senders) can name an icon as a string.
import {
  ArrowsClockwise,
  BellRinging,
  Brain,
  Broom,
  Briefcase,
  Bug,
  Cards,
  ChartBar,
  ChatCircle,
  CheckCircle,
  CloudRain,
  Coffee,
  Crown,
  Desktop,
  Detective,
  DiceFive,
  DoorOpen,
  Envelope,
  EyeSlash,
  FilmStrip,
  Fire,
  FlagCheckered,
  Folders,
  Gavel,
  HandPointing,
  HandWaving,
  Hourglass,
  Key,
  Info,
  Lightbulb,
  Lightning,
  ListChecks,
  Lock,
  MagnifyingGlass,
  MaskHappy,
  Paperclip,
  Prohibit,
  Question,
  Robot,
  Scales,
  SealCheck,
  Shield,
  Siren,
  Snowflake,
  Sparkle,
  SpeakerSimpleX,
  Star,
  Target,
  Timer,
  Trophy,
  UserMinus,
  Users,
  Warning,
  WifiSlash,
  XCircle,
} from '@phosphor-icons/react/ssr';
import type { Icon, IconWeight } from '@phosphor-icons/react';

const ICONS = {
  alarm: Timer,
  away: WifiSlash,
  bell: BellRinging,
  boot: UserMinus,
  brain: Brain,
  briefcase: Briefcase,
  broom: Broom,
  bug: Bug,
  card: Cards,
  chart: ChartBar,
  chat: ChatCircle,
  check: CheckCircle,
  closed: FlagCheckered,
  coffee: Coffee,
  cold: Snowflake,
  crown: Crown,
  detective: Detective,
  dice: DiceFive,
  door: DoorOpen,
  emptyRoom: UserMinus,
  envelope: Envelope,
  film: FilmStrip,
  files: Folders,
  fire: Fire,
  gavel: Gavel,
  hourglass: Hourglass,
  idea: Lightbulb,
  info: Info,
  key: Key,
  lie: MaskHappy,
  lightning: Lightning,
  lock: Lock,
  logs: Desktop,
  nobody: SpeakerSimpleX,
  noDisprove: Prohibit,
  pip: Paperclip,
  point: HandPointing,
  question: Question,
  rain: CloudRain,
  rematch: ArrowsClockwise,
  robot: Robot,
  scales: Scales,
  search: MagnifyingGlass,
  secret: EyeSlash,
  shield: Shield,
  siren: Siren,
  solved: SealCheck,
  sparkle: Sparkle,
  star: Star,
  target: Target,
  trophy: Trophy,
  users: Users,
  vote: ListChecks,
  warning: Warning,
  wave: HandWaving,
  wrong: XCircle,
} satisfies Record<string, Icon>;

export type InkName = keyof typeof ICONS;

/**
 * A decorative ink icon. Sized to the text by default (1.15em) and nudged onto the text baseline.
 * Bold below 18px so thin strokes don't vanish at text size; regular when drawn big.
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
  weight?: IconWeight;
  className?: string;
  label?: string;
}) {
  const C = ICONS[name];
  const w = weight ?? (typeof size === 'number' && size >= 18 ? 'regular' : 'bold');
  return (
    <C
      size={size}
      weight={w}
      className={`inline-block shrink-0 align-[-0.18em] ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  );
}
