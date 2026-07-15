/**
 * KAIJUNK content catalog — a roster of animated kaiju (Vasilis Zikas'
 * "Pixel Art RPG Monster Sprites", OGA-BY 3.0). Players pick a beast + a tint,
 * name it, and assign a secret fatal flaw. Plus the kooky attacks & flaws.
 */

export type Kaiju = {
  id: string;
  label: string;
  /** native canvas height of the sprite frames */
  nativeH: number;
  /** animation frame counts */
  idles: number;
  hurts: number;
  deaths: number;
  attacks: number;
  /** how much of the canvas height the creature fills (for scaling) */
  fill: number;
  /** true for high-res painted art (smooth filtering + high fps) */
  smooth?: boolean;
};

/** The beast roster. 'ancient' is the painted cinematic flagship. */
export const KAIJU: Kaiju[] = [
  { id: 'ancient', label: 'The Ancient One', nativeH: 368, idles: 21, hurts: 8, deaths: 21, attacks: 17, fill: 0.85, smooth: true },
  { id: 'zombie', label: 'The Risen', nativeH: 460, idles: 1, hurts: 1, deaths: 1, attacks: 1, fill: 0.92, smooth: true },
  { id: 'dragon', label: 'Dragon', nativeH: 256, idles: 3, hurts: 2, deaths: 5, attacks: 4, fill: 0.6 },
  { id: 'demon', label: 'Demon', nativeH: 256, idles: 3, hurts: 2, deaths: 6, attacks: 4, fill: 0.6 },
  { id: 'lizard', label: 'Reptilion', nativeH: 256, idles: 3, hurts: 2, deaths: 6, attacks: 5, fill: 0.6 },
  { id: 'medusa', label: 'Gorgon', nativeH: 128, idles: 3, hurts: 2, deaths: 6, attacks: 6, fill: 0.6 },
  { id: 'small_dragon', label: 'Wyvern', nativeH: 128, idles: 3, hurts: 2, deaths: 4, attacks: 3, fill: 0.6 },
  { id: 'jinn', label: 'Jinn', nativeH: 128, idles: 3, hurts: 2, deaths: 6, attacks: 4, fill: 0.6 },
];

/** Multiply tints for beast recoloring — gives variety without new art. */
export type Tint = { id: string; label: string; num: number };

export const TINTS: Tint[] = [
  { id: 'none', label: 'Natural', num: 0xffffff },
  { id: 'crimson', label: 'Crimson', num: 0xff5a5a },
  { id: 'toxic', label: 'Toxic', num: 0x9be15d },
  { id: 'shadow', label: 'Shadow', num: 0x9a86d6 },
  { id: 'inferno', label: 'Inferno', num: 0xff9a3c },
  { id: 'frost', label: 'Frost', num: 0x8ad6ff },
  { id: 'gold', label: 'Cursed Gold', num: 0xffd76a },
];

/** Monster abilities — change how the fight plays out. */
export type Trait = { id: string; label: string; emoji: string; desc: string };

export const TRAITS: Trait[] = [
  { id: 'feral', label: 'Feral', emoji: '🐾', desc: 'No tricks — just furious.' },
  { id: 'armored', label: 'Armored', emoji: '🛡️', desc: 'Weak hits do HALF damage.' },
  { id: 'regen', label: 'Regenerator', emoji: '♻️', desc: 'Heals unless you hit its weakness.' },
  { id: 'berserk', label: 'Berserker', emoji: '😤', desc: 'Its weakness hits it EVEN harder.' },
  { id: 'colossal', label: 'Colossal', emoji: '🐲', desc: 'A massive health pool.' },
];

/** Elemental auras — cosmetic particle glow around the beast. */
export type Aura = { id: string; label: string; num: number };

export const AURAS: Aura[] = [
  { id: 'none', label: 'None', num: 0 },
  { id: 'fire', label: 'Fire', num: 0xff6a2c },
  { id: 'poison', label: 'Poison', num: 0x8bd450 },
  { id: 'ice', label: 'Ice', num: 0x8ad6ff },
  { id: 'electric', label: 'Electric', num: 0xffe14d },
  { id: 'shadow', label: 'Void', num: 0x9a4dff },
  { id: 'holy', label: 'Holy', num: 0xffe9a8 },
];

/** Combat tuning shared by client/server. */
export const ULT_DAMAGE = 45; // a strong finisher — but a perfect sigil break still hits harder
export const ULT_CHARGE_HITS = 20; // energy for the ultimate — ~3+ full chants, earned via combos, never mashing
export const COMBO_LEN = 3; // hexes in the secret warding sigil
export const REWARD_AT = 3; // sigil-breaks before the beast re-wards (new combo)

/* -------------------------- texture-frame manifest ------------------------- */
export type FrameSpec = { key: string; file: string };

/** Every sprite frame to preload, with its Phaser texture key. */
export const allKaijuFrames = (): FrameSpec[] => {
  const out: FrameSpec[] = [];
  for (const k of KAIJU) {
    for (let i = 1; i <= k.idles; i++) out.push({ key: `${k.id}_idle${i}`, file: `${k.id}/Idle${i}.png` });
    for (let i = 1; i <= k.hurts; i++) out.push({ key: `${k.id}_hurt${i}`, file: `${k.id}/Hurt${i}.png` });
    for (let i = 1; i <= k.deaths; i++) out.push({ key: `${k.id}_death${i}`, file: `${k.id}/Death${i}.png` });
    for (let i = 1; i <= k.attacks; i++) out.push({ key: `${k.id}_attack${i}`, file: `${k.id}/Attack${i}.png` });
  }
  return out;
};

/* -------------------------------- attacks --------------------------------- */
export type Attack = { id: string; emoji: string; label: string };

export const ATTACKS: Attack[] = [
  { id: 'fire', emoji: '🔥', label: 'Ember Hex' },
  { id: 'frost', emoji: '❄️', label: 'Frost Curse' },
  { id: 'storm', emoji: '⚡', label: 'Storm Bolt' },
  { id: 'venom', emoji: '☠️', label: 'Venom Brew' },
  { id: 'void', emoji: '🌑', label: 'Void Rite' },
  { id: 'blood', emoji: '🩸', label: 'Blood Hex' },
  { id: 'light', emoji: '☀️', label: 'Sun Flare' },
  { id: 'arcane', emoji: '✨', label: 'Arcane Bolt' },
];

/* --------------------------------- flaws ---------------------------------- */
export type Flaw = { id: string; label: string; weakTo: string };

export const FLAWS: Flaw[] = [
  { id: 'fire', label: 'Flammable hide — fears fire', weakTo: 'fire' },
  { id: 'frost', label: 'Cold-blooded — fears frost', weakTo: 'frost' },
  { id: 'storm', label: 'Iron-scaled — draws lightning', weakTo: 'storm' },
  { id: 'venom', label: 'Frail blood — no venom resistance', weakTo: 'venom' },
  { id: 'void', label: 'Soul-bound — fears the void', weakTo: 'void' },
  { id: 'blood', label: 'Cursed veins — bleeds freely', weakTo: 'blood' },
  { id: 'light', label: 'Night-born — sears in the light', weakTo: 'light' },
  { id: 'arcane', label: 'Unwarded — no magic resistance', weakTo: 'arcane' },
];

/* -------------------------------- lookups --------------------------------- */
export const findKaiju = (id: string): Kaiju | undefined => KAIJU.find((k) => k.id === id);
export const findTint = (id: string): Tint | undefined => TINTS.find((t) => t.id === id);
export const findTrait = (id: string): Trait | undefined => TRAITS.find((t) => t.id === id);
export const findAura = (id: string): Aura | undefined => AURAS.find((a) => a.id === id);
export const hasKaiju = (id: string): boolean => KAIJU.some((k) => k.id === id);
export const hasTint = (id: string): boolean => TINTS.some((t) => t.id === id);
export const hasTrait = (id: string): boolean => TRAITS.some((t) => t.id === id);
export const hasAura = (id: string): boolean => AURAS.some((a) => a.id === id);
export const findFlaw = (id: string): Flaw | undefined => FLAWS.find((f) => f.id === id);
export const findAttack = (id: string): Attack | undefined => ATTACKS.find((a) => a.id === id);
export const isElement = (id: string): boolean => ATTACKS.some((a) => a.id === id);
/** A valid creator-set sigil = COMBO_LEN element ids (duplicates allowed). */
export const isValidSigil = (csv: string): boolean => {
  const parts = csv.split(',');
  return parts.length === COMBO_LEN && parts.every(isElement);
};
