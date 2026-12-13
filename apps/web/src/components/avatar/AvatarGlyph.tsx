import {
  Acorn,
  Alien,
  Bird,
  Bug,
  Butterfly,
  Cactus,
  Cat,
  Dog,
  Feather,
  Fish,
  Footprints,
  Ghost,
  Horse,
  PawPrint,
  Rabbit,
  Robot,
  Shrimp,
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';

/**
 * Player avatars are drawn in the same ink-line set as the rest of the desk. The emoji is only
 * the avatar's id (it is what the server stores and checks), so changing a drawing here never
 * touches a saved profile or another player's tab.
 */
const GLYPHS: Record<string, [Icon, string]> = {
  '🦊': [Dog, 'Hound'],
  '🐼': [Cat, 'Cat'],
  '🐸': [Bug, 'Beetle'],
  '🦉': [Bird, 'Bird'],
  '🐙': [Shrimp, 'Shrimp'],
  '🦄': [Horse, 'Horse'],
  '🐯': [PawPrint, 'Paw print'],
  '🐨': [Rabbit, 'Rabbit'],
  '🐧': [Feather, 'Feather'],
  '🦁': [Acorn, 'Acorn'],
  '🐵': [Ghost, 'Ghost'],
  '🐲': [Alien, 'Alien'],
  '🦖': [Footprints, 'Footprints'],
  '🐳': [Fish, 'Fish'],
  '🦩': [Butterfly, 'Moth'],
  '🌵': [Cactus, 'Cactus'],
  '🤖': [Robot, 'Robot'],
};

/** The bright avatar colours, toned down to sit with the desk's inks (the ids stay as stored). */
const TINTS: Record<string, [string, string]> = {
  '#FF5A36': ['#C9694F', 'Brick'],
  '#FFB020': ['#C99A4A', 'Ochre'],
  '#3DDC97': ['#6FA58A', 'Sage'],
  '#38BDF8': ['#6E9CB4', 'Slate blue'],
  '#A78BFA': ['#9A88B8', 'Lilac'],
  '#F472B6': ['#B97A95', 'Rose'],
  '#FACC15': ['#C2AE5C', 'Mustard'],
  '#94A3B8': ['#9AA0A8', 'Grey'],
};

export function avatarTint(color: string): string {
  return TINTS[color.toUpperCase()]?.[0] ?? color;
}

/** What the picker calls a backdrop colour, so a screen reader hears more than "Colour 3". */
export function avatarColorName(color: string): string {
  return TINTS[color.toUpperCase()]?.[1] ?? 'Colour';
}

export function avatarLabel(emoji: string): string {
  return GLYPHS[emoji]?.[1] ?? 'Detective';
}

export function AvatarGlyph({ emoji, className, weight = 'bold' }: { emoji: string; className?: string; weight?: 'bold' | 'regular' | 'duotone' }) {
  const G = GLYPHS[emoji]?.[0] ?? PawPrint;
  return <G aria-hidden weight={weight} className={className} />;
}
