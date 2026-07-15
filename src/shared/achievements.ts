/** KAIJUNK — The Coven's Deeds. Earn your place in the grimoire. */
export type Achievement = { id: string; name: string; desc: string };

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_hex', name: 'First Hex', desc: 'Cast your very first hex at the beast.' },
  { id: 'hexes_50', name: 'Hexweaver', desc: 'Cast 50 hexes, all told.' },
  { id: 'hexes_250', name: 'Coven Elder', desc: 'Cast 250 hexes across every night.' },
  { id: 'slay_1', name: 'First Blood', desc: 'Land the killing hex that banishes a beast.' },
  { id: 'slay_5', name: 'Beast-Bane', desc: 'Deal the final blow to 5 beasts.' },
  { id: 'slay_20', name: 'The Dawnbringer', desc: 'Banish 20 beasts with your own hand.' },
  { id: 'sigil_1', name: 'Sigil-Breaker', desc: 'Complete the secret warding sigil — the full chant.' },
  { id: 'sigil_10', name: 'Runescarred', desc: 'Shatter 10 sigils. The runes know your voice.' },
  { id: 'crit_1', name: 'Wild Magic', desc: 'Land a critical hex — twice the ruin.' },
  { id: 'ritual', name: 'Dawn Ritualist', desc: 'Trigger the Dawn Ritual — your first hex of the night strikes thrice.' },
  { id: 'witching', name: 'Witching Hour', desc: 'Cast in the last five minutes before dawn, when hexes strike double.' },
  { id: 'fed', name: 'It Grows Stronger', desc: 'Break the chant and feed the beast. Oops. It healed.' },
  { id: 'builder', name: 'Beast-Forger', desc: 'Forge a monster of your own for the summoning queue.' },
  { id: 'voter', name: 'Kingmaker', desc: 'Vote a beast up from the queue toward the arena.' },
  { id: 'first_solver', name: 'First to Read the Stars', desc: "Be the FIRST of the coven to crack a beast's secret sigil tonight." },
  { id: 'streak_3', name: "Three Nights' Vigil", desc: 'Return three nights running.' },
  { id: 'streak_7', name: 'Sworn to the Coven', desc: 'Keep a seven-night streak. The dark remembers the faithful.' },
];
