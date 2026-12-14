import { createElement } from 'react';
import {
  Backpack,
  Bank,
  Barbell,
  Bed,
  Bicycle,
  Binoculars,
  Book,
  BookOpenText,
  Books,
  Briefcase,
  Buildings,
  Camera,
  Cat,
  Chair,
  ChalkboardTeacher,
  ClipboardText,
  Coffee,
  CookingPot,
  Detective,
  Dog,
  DoorOpen,
  Eraser,
  EnvelopeSimple,
  Eyeglasses,
  Fire,
  ForkKnife,
  GitBranch,
  GraduationCap,
  Grains,
  Handshake,
  HardDrives,
  Lightbulb,
  MagicWand,
  MicrophoneStage,
  MoonStars,
  PaintBrush,
  PingPong,
  Plug,
  Presentation,
  Printer,
  Question,
  ReceiptX,
  RocketLaunch,
  Shield,
  Student,
  Sun,
  ArrowsLeftRight,
  TeaBag,
  Television,
  Terminal,
  Usb,
  Wine,
  Cookie,
  Oven,
  Flask,
  BuildingApartment,
  Egg,
  HandbagSimple,
  Headphones,
  HandsClapping,
  ChefHat,
  Horse,
  Balloon,
  Sparkle,
  HandPalm,
  Pepper,
  DeviceMobileCamera,
  Sword,
  Armchair,
  BowlFood,
  Tent,
  FlowerLotus,
  BowlSteam,
  DiscoBall,
  Car,
  Dress,
  Knife,
  SunHorizon,
  MusicNotes,
  Flame,
  HandWaving,
  FlowerTulip,
  type Icon,
} from '@phosphor-icons/react';

/**
 * One ink-line Phosphor icon per card, across every case, drawn in currentColor so it takes the
 * paper's ink. Card ids are unique within a case; the one id two cases share ("swap": a
 * notebook swap, a packet swap) is the same idea in both, so one flat map is enough.
 */
const ICONS: Record<string, Icon> = {
  // Postmortem: who
  founder: Briefcase,
  intern: Student,
  tenx: MagicWand,
  pm: ClipboardText,
  designer: PaintBrush,
  dog: Dog,
  // Postmortem: how
  rm_rf: Terminal,
  force_push: GitBranch,
  friday_deploy: RocketLaunch,
  unpaid_bill: ReceiptX,
  chai: Coffee,
  cable: Plug,
  // Postmortem: where
  pantry: Cookie,
  server_room: HardDrives,
  pingpong: PingPong,
  rooftop: Buildings,
  boardroom: Chair,
  nap_pod: Bed,
  // Postmortem: when
  standup: Sun,
  lunch: ForkKnife,
  rehearsal: MicrophoneStage,
  deploy_2am: MoonStars,

  // Stolen proof: who
  professor: ChalkboardTeacher,
  phd: Flask,
  rival: Detective,
  head: Bank,
  librarian: Books,
  undergrad: Backpack,
  // Stolen proof: how
  photo: Camera,
  usb: Usb,
  email: EnvelopeSimple,
  swap: ArrowsLeftRight,
  erase: Eraser,
  book: Book,
  // Stolen proof: where
  seminar_room: Presentation,
  coffee_corner: Coffee,
  print_room: Printer,
  stacks: Books,
  office: DoorOpen,
  observatory: Binoculars,
  // Stolen proof: when
  colloquium: MicrophoneStage,
  tea_time: TeaBag,
  dinner: Wine,
  all_nighter: MoonStars,

  // Maggi: who
  roommate: Bed,
  warden: Shield,
  gym_bro: Barbell,
  topper: Eyeglasses,
  senior: GraduationCap,
  cat: Cat,
  // Maggi: how
  kettle: CookingPot,
  raw: Grains,
  mess_stove: Fire,
  mug: Coffee,
  traded: Handshake,
  // Maggi: where
  room_204: DoorOpen,
  common_room: Television,
  mess_kitchen: Oven,
  terrace: BuildingApartment,
  library_steps: Books,
  cycle_stand: Bicycle,
  // Maggi: when
  lights_out: Lightbulb,
  midnight: MoonStars,
  exam_cram: BookOpenText,
  breakfast: Egg,
  // Shaadi Scandal: who (cousin, tiffin, kitchen_tent and varmala are the spare Even-deal cards)
  chachi: HandbagSimple,
  dj_bunty: Headphones,
  photographer: Camera,
  best_friend: HandsClapping,
  caterer: ChefHat,
  horse: Horse,
  cousin: Balloon,
  // Shaadi Scandal: how
  sparkler: Sparkle,
  shove: HandPalm,
  chutney: Pepper,
  selfie_stick: DeviceMobileCamera,
  sword: Sword,
  sat_on: Armchair,
  tiffin: BowlFood,
  // Shaadi Scandal: where
  mehendi_tent: Tent,
  mandap: FlowerLotus,
  buffet: BowlSteam,
  dance_floor: DiscoBall,
  parking: Car,
  bride_room: Dress,
  kitchen_tent: Knife,
  // Shaadi Scandal: when
  haldi: SunHorizon,
  sangeet: MusicNotes,
  pheras: Flame,
  vidaai: HandWaving,
  varmala: FlowerTulip,
};

/** Kept for ids that only exist in a newer case than this build knows. */
export const FALLBACK_ICON: Icon = Question;

/** The ink-line icon for a card id (a question mark for an unknown one). */
export function cardIcon(cardId: string): Icon {
  return ICONS[cardId] ?? FALLBACK_ICON;
}

/**
 * A card's ink-line icon as a drop-in element (decorative: aria-hidden). Colour is the
 * surrounding text colour; weight goes bold below 18px so it stays legible.
 */
export function CardIcon({ cardId, className, size = 20 }: { cardId: string; className?: string; size?: number | string }) {
  const small = typeof size === 'number' && size < 18;
  return createElement(cardIcon(cardId), { size, weight: small ? 'bold' : 'regular', className, 'aria-hidden': true });
}
