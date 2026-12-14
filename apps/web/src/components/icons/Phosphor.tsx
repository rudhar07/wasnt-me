// Phosphor's icons (MIT) as tiny components that draw from the shared sprite (public/icons.svg)
// instead of carrying their shapes in the page's JavaScript. Same props as @phosphor-icons/react
// (size, weight, color, mirrored, alt, and any svg attribute), so a file only changes its import.
// Importing @phosphor-icons/react itself ships all six weights of every icon in every chunk that
// uses it. The game screen draws these (cards, tabs, top bar, action bar), switching weight as
// they shrink or get picked; the first screens use screens/PathIcon's single copied path instead.
//
// Every icon here has regular and bold in the sprite; one that's drawn in another weight names
// it below (and TypeScript won't let a page ask for a weight the sprite doesn't have).
// To add an icon: add a line here, then run `node src/components/icons/sprite.gen.mjs`.

import type { SVGProps } from 'react';
import { SPRITE } from './sprite';

export type IconWeight = 'regular' | 'bold' | 'fill' | 'light';

export type IconProps<W extends IconWeight = 'regular' | 'bold'> = Omit<SVGProps<SVGSVGElement>, 'ref'> & {
  size?: number | string;
  weight?: W;
  color?: string;
  mirrored?: boolean;
  alt?: string;
};

export type Icon = (props: IconProps) => React.JSX.Element;

const SUFFIX: Record<IconWeight, string> = { regular: 'r', bold: 'b', fill: 'f', light: 'l' };

/** Phosphor's name for the shape, and which extra weights the sprite carries for it. */
function icon<W extends IconWeight = 'regular' | 'bold'>(name: string, _extra?: readonly W[]) {
  function PhosphorIcon({
    size = '1em',
    weight = 'regular' as W,
    color = 'currentColor',
    mirrored = false,
    alt,
    children,
    ...rest
  }: IconProps<W | 'regular' | 'bold'>) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        fill={color}
        viewBox="0 0 256 256"
        transform={mirrored ? 'scale(-1, 1)' : undefined}
        {...rest}
      >
        {alt ? <title>{alt}</title> : null}
        {children}
        {/* xlink:href, not href: a dialog's focus trap looks for [href] to find what Tab can reach. */}
        <use xlinkHref={`${SPRITE}#${name}-${SUFFIX[weight]}`} />
      </svg>
    );
  }
  PhosphorIcon.displayName = name;
  return PhosphorIcon;
}

export const Alarm = /* @__PURE__ */ icon('Alarm');
export const ArrowCounterClockwise = /* @__PURE__ */ icon('ArrowCounterClockwise');
export const ArrowsLeftRight = /* @__PURE__ */ icon('ArrowsLeftRight');
export const Backpack = /* @__PURE__ */ icon('Backpack');
export const Bank = /* @__PURE__ */ icon('Bank');
export const Barbell = /* @__PURE__ */ icon('Barbell');
export const Bed = /* @__PURE__ */ icon('Bed');
export const Bicycle = /* @__PURE__ */ icon('Bicycle');
export const Binoculars = /* @__PURE__ */ icon('Binoculars');
export const Book = /* @__PURE__ */ icon('Book');
export const BookOpenText = /* @__PURE__ */ icon('BookOpenText');
export const Books = /* @__PURE__ */ icon('Books');
export const Briefcase = /* @__PURE__ */ icon('Briefcase');
export const BuildingApartment = /* @__PURE__ */ icon('BuildingApartment');
export const Buildings = /* @__PURE__ */ icon('Buildings');
export const Camera = /* @__PURE__ */ icon('Camera');
export const Cards = /* @__PURE__ */ icon('Cards');
export const CaretDown = /* @__PURE__ */ icon('CaretDown');
export const CaretUp = /* @__PURE__ */ icon('CaretUp');
export const Cat = /* @__PURE__ */ icon('Cat');
export const Chair = /* @__PURE__ */ icon('Chair');
export const ChalkboardTeacher = /* @__PURE__ */ icon('ChalkboardTeacher');
export const ChatCircleDots = /* @__PURE__ */ icon('ChatCircleDots');
export const Check = /* @__PURE__ */ icon('Check');
export const ClipboardText = /* @__PURE__ */ icon('ClipboardText');
export const Coffee = /* @__PURE__ */ icon('Coffee');
export const Cookie = /* @__PURE__ */ icon('Cookie');
export const CookingPot = /* @__PURE__ */ icon('CookingPot');
export const Detective = /* @__PURE__ */ icon('Detective');
export const Dog = /* @__PURE__ */ icon('Dog');
export const DoorOpen = /* @__PURE__ */ icon('DoorOpen');
export const Egg = /* @__PURE__ */ icon('Egg');
export const EnvelopeSimple = /* @__PURE__ */ icon('EnvelopeSimple');
export const Eraser = /* @__PURE__ */ icon('Eraser');
export const Eye = /* @__PURE__ */ icon('Eye');
export const Eyeglasses = /* @__PURE__ */ icon('Eyeglasses');
export const Fire = /* @__PURE__ */ icon('Fire');
export const FlagCheckered = /* @__PURE__ */ icon('FlagCheckered');
export const Flask = /* @__PURE__ */ icon('Flask');
export const ForkKnife = /* @__PURE__ */ icon('ForkKnife');
export const GitBranch = /* @__PURE__ */ icon('GitBranch');
export const GraduationCap = /* @__PURE__ */ icon('GraduationCap');
export const Grains = /* @__PURE__ */ icon('Grains');
export const HandPalm = /* @__PURE__ */ icon('HandPalm');
export const HandPointing = /* @__PURE__ */ icon('HandPointing');
export const Handshake = /* @__PURE__ */ icon('Handshake');
export const HardDrives = /* @__PURE__ */ icon('HardDrives');
export const Infinity = /* @__PURE__ */ icon('Infinity');
export const Lightbulb = /* @__PURE__ */ icon('Lightbulb');
export const Lock = /* @__PURE__ */ icon('Lock');
export const MagicWand = /* @__PURE__ */ icon('MagicWand');
export const MagnifyingGlass = /* @__PURE__ */ icon('MagnifyingGlass');
export const MicrophoneStage = /* @__PURE__ */ icon('MicrophoneStage');
export const MoonStars = /* @__PURE__ */ icon('MoonStars');
export const Notebook = /* @__PURE__ */ icon('Notebook');
export const Oven = /* @__PURE__ */ icon('Oven');
export const PaintBrush = /* @__PURE__ */ icon('PaintBrush');
export const Paperclip = /* @__PURE__ */ icon('Paperclip');
export const PingPong = /* @__PURE__ */ icon('PingPong');
export const Plug = /* @__PURE__ */ icon('Plug');
export const Presentation = /* @__PURE__ */ icon('Presentation');
export const Printer = /* @__PURE__ */ icon('Printer');
export const PushPin = /* @__PURE__ */ icon('PushPin');
export const Question = /* @__PURE__ */ icon('Question');
export const ReceiptX = /* @__PURE__ */ icon('ReceiptX');
export const RocketLaunch = /* @__PURE__ */ icon('RocketLaunch');
export const Scroll = /* @__PURE__ */ icon('Scroll');
export const Shield = /* @__PURE__ */ icon('Shield');
export const SkipForward = /* @__PURE__ */ icon('SkipForward');
export const SpeakerHigh = /* @__PURE__ */ icon('SpeakerHigh');
export const SpeakerSlash = /* @__PURE__ */ icon('SpeakerSlash');
export const Stop = /* @__PURE__ */ icon('Stop', ['fill']);
export const Student = /* @__PURE__ */ icon('Student');
export const Sun = /* @__PURE__ */ icon('Sun');
export const Target = /* @__PURE__ */ icon('Target');
export const TeaBag = /* @__PURE__ */ icon('TeaBag');
export const Television = /* @__PURE__ */ icon('Television');
export const Terminal = /* @__PURE__ */ icon('Terminal');
export const TerminalWindow = /* @__PURE__ */ icon('TerminalWindow');
export const Timer = /* @__PURE__ */ icon('Timer');
export const Usb = /* @__PURE__ */ icon('Usb');
export const Wine = /* @__PURE__ */ icon('Wine');
