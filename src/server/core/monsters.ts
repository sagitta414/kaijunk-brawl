import { hasKaiju, hasTint, hasAura, hasTrait, findFlaw, isValidSigil } from '../../shared/content';
import type { PublicMonster, BuildRequest } from '../../shared/api';

/** Light profanity guard for player-named beasts (leetspeak-normalized). */
const BANNED = [
  'fuck', 'shit', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'fag', 'retard',
  'rape', 'nazi', 'whore', 'slut', 'dick', 'cock', 'pussy', 'asshole', 'bastard',
];
const isClean = (name: string): boolean => {
  const norm = name
    .toLowerCase()
    .replace(/[0@]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5\$/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z]/g, '');
  return !BANNED.some((w) => norm.includes(w));
};

/** Fields persisted per monster in a Redis hash (all strings). */
export type StoredMonster = {
  name: string;
  kaiju: string;
  tint: string;
  aura: string;
  trait: string;
  flawId: string;
  /** creator-set secret sigil (csv of element ids) — the chant to crack it */
  sigil: string;
  creator: string;
};

/** Built-in beasts so there's always something to fight. Index 0 is the
 *  flagship terror shown to brand-new arenas. */
export const STARTER_MONSTERS: StoredMonster[] = [
  { name: 'Vharkul, the Ancient One', kaiju: 'ancient', tint: 'none', aura: 'fire', trait: 'colossal', flawId: 'fire', sigil: 'fire,void,storm', creator: 'The Coven' },
  { name: 'GNARLmaw the Devourer', kaiju: 'dragon', tint: 'shadow', aura: 'shadow', trait: 'colossal', flawId: 'storm', sigil: 'storm,fire,frost', creator: 'The Coven' },
  { name: 'Baal the Unspeakable', kaiju: 'demon', tint: 'crimson', aura: 'fire', trait: 'berserk', flawId: 'frost', sigil: 'frost,blood,venom', creator: 'The Coven' },
  { name: 'The Rotting Reptilion', kaiju: 'lizard', tint: 'toxic', aura: 'poison', trait: 'regen', flawId: 'storm', sigil: 'storm,venom,light', creator: 'The Coven' },
  { name: 'Queen Vipergaze', kaiju: 'medusa', tint: 'none', aura: 'poison', trait: 'armored', flawId: 'void', sigil: 'void,arcane,venom', creator: 'The Coven' },
  { name: 'Frostwing the Cruel', kaiju: 'small_dragon', tint: 'frost', aura: 'ice', trait: 'feral', flawId: 'fire', sigil: 'fire,frost,storm', creator: 'The Coven' },
  { name: 'The Golden Djinn', kaiju: 'jinn', tint: 'gold', aura: 'holy', trait: 'armored', flawId: 'venom', sigil: 'venom,light,arcane', creator: 'The Coven' },
];

/** The flagship terror — the first beast a new arena ever faces. */
export const FLAGSHIP: StoredMonster = STARTER_MONSTERS[0]!;

export const pickStarter = (): StoredMonster => {
  const idx = Math.floor(Math.random() * STARTER_MONSTERS.length);
  return STARTER_MONSTERS[idx] ?? STARTER_MONSTERS[0]!;
};

/** Validate a player-submitted build; returns an error string or null if OK. */
export const validateBuild = (b: BuildRequest): string | null => {
  const name = (b.name ?? '').trim();
  if (name.length < 2) return 'Give your beast a name (2+ characters).';
  if (name.length > 24) return 'Name too long (max 24 characters).';
  if (!isClean(name)) return 'That name was rejected by the coven. Try another.';
  if (!hasKaiju(b.kaiju)) return 'Pick a beast.';
  if (!hasTint(b.tint)) return 'Pick a color.';
  if (!hasAura(b.aura)) return 'Pick an aura.';
  if (!hasTrait(b.trait)) return 'Pick an ability.';
  if (!isValidSigil(b.sigil ?? '')) return 'Set the secret sigil (3 hexes).';
  return null;
};

/** Convert a stored monster into the public shape. The sigil stays secret. */
export const toPublic = (id: string, m: StoredMonster, revealFlaw: boolean): PublicMonster => {
  const flaw = findFlaw(m.flawId);
  return {
    id,
    name: m.name,
    kaiju: m.kaiju,
    tint: m.tint,
    aura: m.aura,
    trait: m.trait,
    creator: m.creator,
    flawLabel: revealFlaw && flaw ? flaw.label : null,
    weakToAttack: revealFlaw && flaw ? flaw.weakTo : null,
  };
};
