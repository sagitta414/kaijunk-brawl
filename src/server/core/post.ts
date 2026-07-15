import { reddit } from '@devvit/web/server';

/** Feed titles — dark, evocative, on-theme. One is picked at random per post. */
const TITLES = [
  'KAIJUNK — every night a beast rises over Emberfall. Crack its sigil before dawn.',
  'KAIJUNK — a horror stalks the city. Reply !fire to fight it from the comments.',
  'KAIJUNK — summon beasts, break the secret chant, defend Emberfall together.',
  'KAIJUNK — the coven vs. the horde. Forge a beast, or banish one before dawn.',
];

export const createPost = async () => {
  const title = TITLES[Math.floor(Math.random() * TITLES.length)] ?? TITLES[0]!;
  return await reddit.submitCustomPost({ title });
};
