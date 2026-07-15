import { redis, reddit, realtime } from '@devvit/web/server';
import { ULT_DAMAGE, ATTACKS, COMBO_LEN, REWARD_AT, isValidSigil } from '../../shared/content';

const ELEMENTS = ATTACKS.map((a) => a.id);

/** Poetic clue for each element — used to build the nightly prophecy riddle. */
const ELEMENT_CLUE: Record<string, string> = {
  fire: 'what warms the hearth',
  frost: 'the breath of winter',
  storm: "the sky's own fury",
  venom: "the serpent's kiss",
  void: 'what the dark devours',
  blood: 'the price of flesh',
  light: 'the dawn it dreads',
  arcane: 'the unspoken word',
};

/** A cryptic riddle naming the sigil's elements (shuffled — order hidden), for
 *  the community to decode in the comments before the fight. */
const riddleFor = (combo: string[]): string => {
  const shuffled = [...combo].sort(() => Math.random() - 0.5);
  const clues = shuffled.map((e) => ELEMENT_CLUE[e] ?? 'a hidden power');
  return (
    `🔮 *Prophecy* — three hexes ward the beast: **${clues.join('**, **')}**. Cast them in the right order to shatter its sigil.\n\n` +
    `💬 **Fight from here:** reply \`!fire\` \`!frost\` \`!storm\` \`!venom\` \`!void\` \`!blood\` \`!light\` or \`!arcane\` to cast a hex straight from the feed — no app needed.`
  );
};

/** The prophecy's clue lines for a sigil, ORDER HIDDEN (sorted, never in cast
 *  order) — so the game can show the riddle in-UI without leaking the answer. */
const riddleClues = (combo: string[]): string[] =>
  [...combo].sort().map((e) => ELEMENT_CLUE[e] ?? 'a hidden power');

/** Roll a secret ordered sigil of COMBO_LEN distinct elements. The summoner's
 *  chosen weakness becomes the opening rune, so their choice matters. */
const genCombo = (first?: string): string[] => {
  const out: string[] = [];
  const pool = [...ELEMENTS];
  if (first && pool.includes(first)) {
    out.push(first);
    pool.splice(pool.indexOf(first), 1);
  }
  while (out.length < COMBO_LEN && pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
  }
  return out;
};
import {
  pickStarter,
  toPublic,
  validateBuild,
  FLAGSHIP,
  STARTER_MONSTERS,
  type StoredMonster,
} from './monsters';
import type {
  PublicMonster,
  LeaderEntry,
  QueueEntry,
  BuildRequest,
} from '../../shared/api';

/* ----------------------------- tuning knobs ----------------------------- */
// The whole game is the CIPHER: a wrong hex is almost nothing, cracking the
// secret 3-rune chant is everything. Mashing can't win — deduction can.
const CHIP_DAMAGE = 1; // a broken chant — a wasted breath, barely a scratch
const RESONANCE_DAMAGE = 9; // the right rune in sequence — the "you're warm" payoff
const SIGIL_DAMAGE = 50; // shattering the full sigil — the only real damage there is
const QUEUE_LIMIT = 12; // how many candidates the vote screen shows
const HUNT_MS = 60 * 60 * 1000; // banish the beast before dawn (1 hour)
const FEED_AT = 7; // consecutive BLIND (non-advancing) hexes before the beast feeds
const FEED_HEAL = 9; // it heals more than the chips that mash cost it — mashing loses ground
const HP_PER_FIGHTER = 70; // steeper co-op: each extra hunter makes it much tougher
const HP_FLOOR = 320; // even a lone witch faces a real raid — no quick kills
const HP_HARD_CAP = 60000; // the ceiling of nightmares — the deepest beasts are titanic
const KILL_GROWTH = 1.16; // the war ESCALATES HARD: every beast the coven BANISHES makes the next ~16% deadlier
const RITUAL_MULT = 3; // the Dawn Ritual — your first hex each night strikes 3×
const WITCHING_MS = 5 * 60 * 1000; // the Witching Hour — the last 5 min before dawn
const WITCHING_MULT = 2; // …when every hex strikes twice as hard
const MOON_CYCLE = 8; // the moon waxes over 8 nights; the 8th is a BLOOD MOON
const DISTRICT_COUNT = 5; // must match the client's district roster

/** Full blood moon = night day%8 === 7 — legends stir. */
const isBloodMoon = (day: number): boolean => day % MOON_CYCLE === MOON_CYCLE - 1;

const GRACE_SLAYS = 5; // the first FIVE beasts are the coven's proving ground — no escalation yet

/** The dread COMPOUNDS with every VICTORY. The first five banishments are a fair
 *  fight; after that, each beast the coven fells makes the NEXT ~16% deadlier —
 *  losses never ramp it, only wins. Solo-beatable early; titanic in the deep. */
const killMult = (slays: number): number =>
  Math.pow(KILL_GROWTH, Math.max(0, slays - GRACE_SLAYS));

/** Fallback HP (display default when a stored value is missing). */
const maxHpForDay = (slays: number): number =>
  Math.min(HP_HARD_CAP, Math.round(HP_FLOOR * killMult(slays)));

/** Boss HP = a fighter-scaled base, escalated by how many beasts the coven has
 *  BANISHED. Fresh + first five: solo-beatable. Deep: monstrous communal raids. */
const hpForNight = (slays: number, fighters: number): number =>
  Math.min(
    HP_HARD_CAP,
    Math.round((HP_FLOOR + Math.max(1, fighters) * HP_PER_FIGHTER) * killMult(slays))
  );

/** Coven ranks — XP thresholds for personal progression. */
export const RANKS: Array<{ xp: number; title: string }> = [
  { xp: 0, title: 'Apprentice' },
  { xp: 100, title: 'Hexling' },
  { xp: 300, title: 'Witch' },
  { xp: 700, title: 'Warlock' },
  { xp: 1500, title: 'Archwitch' },
  { xp: 3000, title: 'Coven Elder' },
];

export const rankFor = (xp: number): string => {
  let title = RANKS[0]!.title;
  for (const r of RANKS) if (xp >= r.xp) title = r.title;
  return title;
};

const utcDay = (): number => Math.floor(Date.now() / 86_400_000);

/* ------------------------------- keys ----------------------------------- */
const k = {
  boss: (p: string) => `arena:${p}:bossId`,
  hp: (p: string) => `arena:${p}:hp`,
  maxHp: (p: string) => `arena:${p}:maxHp`,
  day: (p: string) => `arena:${p}:day`,
  nibblins: (p: string) => `arena:${p}:nibblins`,
  hits: (p: string) => `arena:${p}:hits`,
  flawFound: (p: string) => `arena:${p}:flawFound`,
  queue: (p: string) => `arena:${p}:queue`,
  monster: (id: string) => `monster:${id}`,
  midCounter: () => `mid:counter`,
  infamy: (p: string) => `arena:${p}:infamy`,
  brawl: (p: string) => `arena:${p}:brawl`,
  votedAny: (p: string, u: string) => `arena:${p}:voted:${u}`,
  votePair: (p: string, u: string, m: string) => `arena:${p}:v:${u}:${m}`,
  deadline: (p: string) => `arena:${p}:deadline`,
  combo: (p: string) => `arena:${p}:combo`,
  comboVer: (p: string) => `arena:${p}:comboVer`,
  breaks: (p: string) => `arena:${p}:breaks`,
  prog: (p: string, u: string) => `arena:${p}:prog:${u}`,
  feed: (p: string) => `arena:${p}:feed`,
  townFalls: (p: string) => `arena:${p}:townFalls`,
  slays: (p: string) => `arena:${p}:slays`,
  xp: (p: string, u: string) => `arena:${p}:xp:${u}`,
  streak: (p: string, u: string) => `arena:${p}:streak:${u}`,
  lastSeen: (p: string, u: string) => `arena:${p}:seen:${u}`,
  fighters: (p: string) => `arena:${p}:fighters`,
  ritual: (p: string, u: string) => `arena:${p}:ritual:${u}`,
  trophies: (p: string) => `arena:${p}:trophies`,
  hpFix: (p: string) => `arena:${p}:hpfix`,
  escaped: (p: string) => `arena:${p}:escaped`,
  grudge: (p: string) => `arena:${p}:grudge`,
  dFalls: (p: string) => `arena:${p}:dfalls`,
  visit: (p: string, u: string) => `arena:${p}:visit:${u}`,
  milestone: (p: string) => `arena:${p}:ms`, // hash: HP threshold → fired
  shatters: (p: string) => `arena:${p}:shatters`, // sigils cracked tonight (the raid's momentum)
  firstSolver: (p: string) => `arena:${p}:first`, // who cracked tonight's ward first
};

/** The Coven's Deeds — per-witch achievement progress (spans every arena). */
const kd = {
  earned: (u: string) => `kaiju:deeds:${u}`, // hash: deed id → '1'
  hex: (u: string) => `kaiju:d:hex:${u}`, // hexes cast, all told
  slay: (u: string) => `kaiju:d:slay:${u}`, // beasts banished by this witch
  sigil: (u: string) => `kaiju:d:sigil:${u}`, // sigils broken
  build: (u: string) => `kaiju:d:build:${u}`, // monsters forged
  vote: (u: string) => `kaiju:d:vote:${u}`, // beasts voted up
};

/** deed ids this witch has already earned. */
export const getDeeds = async (username: string): Promise<string[]> => {
  if (!username || username === 'anonymous') return [];
  try {
    const h = await redis.hGetAll(kd.earned(username));
    return Object.keys(h ?? {});
  } catch {
    return [];
  }
};

/** A single moment's worth of deed-triggering events. */
export type DeedCtx = {
  hex?: boolean;
  slay?: boolean;
  sigil?: boolean;
  crit?: boolean;
  ritual?: boolean;
  witching?: boolean;
  fed?: boolean;
  build?: boolean;
  vote?: boolean;
  firstSolver?: boolean;
  streak?: number;
};

/** Award any newly-earned deeds; returns the fresh ids for the celebration. */
export const awardDeeds = async (username: string, ctx: DeedCtx): Promise<string[]> => {
  if (!username || username === 'anonymous') return [];
  try {
    const have = new Set(await getDeeds(username));
    // bump the cumulative counters for whatever happened this moment
    const [hexTot, slayTot, sigilTot, buildTot, voteTot] = await Promise.all([
      ctx.hex ? redis.incrBy(kd.hex(username), 1) : redis.get(kd.hex(username)).then((v) => num(v, 0)),
      ctx.slay ? redis.incrBy(kd.slay(username), 1) : redis.get(kd.slay(username)).then((v) => num(v, 0)),
      ctx.sigil ? redis.incrBy(kd.sigil(username), 1) : redis.get(kd.sigil(username)).then((v) => num(v, 0)),
      ctx.build ? redis.incrBy(kd.build(username), 1) : redis.get(kd.build(username)).then((v) => num(v, 0)),
      ctx.vote ? redis.incrBy(kd.vote(username), 1) : redis.get(kd.vote(username)).then((v) => num(v, 0)),
    ]);
    const fresh: string[] = [];
    const give = (id: string, cond: boolean) => {
      if (cond && !have.has(id)) fresh.push(id);
    };
    give('first_hex', hexTot >= 1);
    give('hexes_50', hexTot >= 50);
    give('hexes_250', hexTot >= 250);
    give('slay_1', slayTot >= 1);
    give('slay_5', slayTot >= 5);
    give('slay_20', slayTot >= 20);
    give('sigil_1', sigilTot >= 1);
    give('sigil_10', sigilTot >= 10);
    give('crit_1', !!ctx.crit);
    give('ritual', !!ctx.ritual);
    give('witching', !!ctx.witching);
    give('fed', !!ctx.fed);
    give('builder', buildTot >= 1);
    give('voter', voteTot >= 1);
    give('first_solver', !!ctx.firstSolver);
    give('streak_3', (ctx.streak ?? 0) >= 3);
    give('streak_7', (ctx.streak ?? 0) >= 7);
    if (fresh.length > 0) {
      const rec: Record<string, string> = {};
      for (const id of fresh) rec[id] = '1';
      await redis.hSet(kd.earned(username), rec);
    }
    return fresh;
  } catch (e) {
    console.error('deed award failed', e);
    return [];
  }
};

/** What happened while this witch was away — the world moves without you. */
export type Recap = { nights: number; slays: number; falls: number };

export const getRecap = async (
  postId: string,
  username: string,
  day: number,
  slays: number,
  falls: number
): Promise<Recap | null> => {
  if (!username || username === 'anonymous') return null;
  const raw = await redis.get(k.visit(postId, username));
  await redis.set(k.visit(postId, username), JSON.stringify({ d: day, s: slays, f: falls }));
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as { d?: number; s?: number; f?: number };
    const recap = {
      nights: Math.max(0, day - (j.d ?? day)),
      slays: Math.max(0, slays - (j.s ?? slays)),
      falls: Math.max(0, falls - (j.f ?? falls)),
    };
    return recap.nights > 0 || recap.slays > 0 || recap.falls > 0 ? recap : null;
  } catch {
    return null;
  }
};

/* ------------------------- flavor: rattles & voices ---------------------- */
/** Last words of a banished beast — picked deterministically from its name. */
const RATTLES = [
  '“the docks… will drown…”',
  '“the moon… saw everything…”',
  '“my kin… are already forged…”',
  '“dawn… means nothing…”',
  '“the foundry fires… never die…”',
  '“you only… delay the night…”',
  '“the circle… will call me back…”',
  '“old town… remembers me…”',
  '“my sigil… was only the first…”',
  '“the coven… will kneel…”',
  '“emberfall… is already ash…”',
  '“the junkyard… keeps our souls…”',
];
const rattleFor = (name: string): string => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return RATTLES[Math.abs(h) % RATTLES.length]!;
};

/** Each ability gives the beast a distinct voice in the comment thread. */
type VoiceKind = 'miss' | 'hit' | 'break';
const VOICE: Record<string, Record<VoiceKind, string>> = {
  colossal: {
    miss: '*…you are very small.*',
    hit: '*…the old wound stings.*',
    break: '*…impossible. I have stood for centuries.*',
  },
  berserk: {
    miss: '**WRONG! WRONG! WRONG!**',
    hit: '**GRRAAAH — IT BURNS!**',
    break: '**NO NO NO NOOOO—**',
  },
  armored: {
    miss: '*How quaint. My plate has seen worse.*',
    hit: '*…a crack? In MY armor?*',
    break: '*My armor! You insolent worm.*',
  },
  regen: {
    miss: '*Flesh remembers. Flesh reknits.*',
    hit: '*It… is not healing. Why is it not healing?*',
    break: '*THE WOUND WILL NOT CLOSE—*',
  },
  feral: {
    miss: '*a low growl rolls through the thread.*',
    hit: '*a pained shriek echoes over Emberfall.*',
    break: '*the shriek shakes the night itself.*',
  },
};
const voiceOf = (trait: string, kind: VoiceKind): string =>
  VOICE[trait]?.[kind] ?? VOICE.feral![kind];

/** A real, named summoner — not a coven starter and not a logged-out player.
 *  Guards both @-mentions (no "u/anonymous") and infamy awards (no phantom
 *  "anonymous" entry polluting the leaderboard). */
const named = (creator: string | undefined): creator is string =>
  !!creator && creator !== 'The Coven' && creator !== 'anonymous';

/** Creator glory ping — @-mention the summoner whenever their beast rises. */
const forgedBy = (m: StoredMonster): string =>
  named(m.creator) ? `, forged by u/${m.creator}` : '';

/* ------------------------------ announcements ---------------------------- */
/** Invisible marker appended to every bot comment so the comment trigger can
 *  ignore the app's own comments (prevents an infinite self-casting loop). */
export const BOT_MARK = '⁣⁣';

/** Post a comment on the arena post so game events drive conversation.
 *  Fire-and-forget — a failed comment must never break gameplay. */
const isPostId = (id: string): id is `t3_${string}` => id.startsWith('t3_');

const announce = async (postId: string, text: string): Promise<void> => {
  try {
    if (!isPostId(postId)) return;
    await reddit.submitComment({ id: postId, text: text + BOT_MARK });
  } catch (e) {
    console.error('announce failed', e);
  }
};

/** Reply to a specific comment (the beast answering a hex cast from the feed).
 *  Reddit rate-limits bot comments, so wait out the window and retry. */
export const replyToComment = async (commentId: string, text: string): Promise<void> => {
  const id = (commentId.startsWith('t1_') ? commentId : `t1_${commentId}`) as `t1_${string}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await reddit.submitComment({ id, text: text + BOT_MARK });
      return;
    } catch (e) {
      console.error(`reply failed (attempt ${attempt}/3)`, e);
      if (attempt < 3) await new Promise((r) => setTimeout(r, 6500));
    }
  }
};

/* --------------------------- monster storage ---------------------------- */
const saveMonster = async (id: string, m: StoredMonster): Promise<void> => {
  await redis.hSet(k.monster(id), {
    name: m.name,
    kaiju: m.kaiju,
    tint: m.tint,
    aura: m.aura,
    trait: m.trait,
    flawId: m.flawId,
    sigil: m.sigil,
    creator: m.creator,
  });
};

const loadMonster = async (id: string): Promise<StoredMonster | null> => {
  const h = await redis.hGetAll(k.monster(id));
  if (!h || !h.name) return null;
  return {
    name: h.name,
    kaiju: h.kaiju ?? 'dragon',
    tint: h.tint ?? 'none',
    aura: h.aura ?? 'none',
    trait: h.trait ?? 'feral',
    flawId: h.flawId ?? 'fire',
    sigil: h.sigil ?? '',
    creator: h.creator ?? 'The Coven',
  };
};

const nextMonsterId = async (): Promise<string> => {
  const n = await redis.incrBy(k.midCounter(), 1);
  return `m${n}`;
};

/* ------------------------------ boss setup ------------------------------ */
/** Promote the top-voted queued monster to boss. Falls back to a built-in
 *  starter if the queue is empty. Retires the promoted monster from the queue
 *  by setting its score to -1 (filtered out of the vote list). */
/** Once in a blood moon, a legendary horror awakens — the stuff of folklore. */
const LEGENDARY: StoredMonster = {
  name: 'THE UNNAMED',
  kaiju: 'ancient',
  tint: 'shadow',
  aura: 'void',
  trait: 'colossal',
  flawId: 'void',
  sigil: 'void,blood,arcane',
  creator: 'The Coven',
};

const promoteBoss = async (
  postId: string,
  day: number
): Promise<{ id: string; monster: StoredMonster }> => {
  // 🌑 legendary spawn — rare, but 3× as likely under a full BLOOD MOON
  if (Math.random() < (isBloodMoon(day) ? 0.03 : 0.01)) {
    const id = await nextMonsterId();
    await saveMonster(id, LEGENDARY);
    await setBoss(postId, id, 4, LEGENDARY.trait, LEGENDARY.sigil); // +4 = extra-strong legendary
    void announce(
      postId,
      `🌑 **A LEGENDARY HORROR AWAKENS.** THE UNNAMED — seen once in a blood moon — rises over Emberfall. Rally the entire coven.`
    );
    return { id, monster: LEGENDARY };
  }
  // 🩸 lineage — an escaped horror returns, scarred and stronger, under a new ward
  const fled = await redis.zRange(k.escaped(postId), 0, 0, { by: 'rank' });
  const revenant = fled[0];
  if (revenant && Math.random() < 0.35) {
    // escaped records carry {id, foe}: the beast's greatest enemy last visit
    let oldId = revenant.member;
    let foe = '';
    try {
      const j = JSON.parse(revenant.member) as { id?: string; foe?: string };
      if (typeof j.id === 'string') oldId = j.id;
      if (typeof j.foe === 'string') foe = j.foe;
    } catch {
      /* legacy plain-id record */
    }
    const old = await loadMonster(oldId);
    if (old) {
      await redis.zRem(k.escaped(postId), [revenant.member]);
      const id = await nextMonsterId();
      await saveMonster(id, old);
      await setBoss(postId, id, 2, old.trait, ''); // +2 = a returning beast comes back stronger
      if (foe) await redis.set(k.grudge(postId), foe); // it did not forget
      const grudgeBit = foe ? `\n\nIt hunts one soul above all others: **u/${foe}**. It did not forget.` : '';
      void announce(
        postId,
        `🩸 **${old.name} HAS RETURNED.** The horror that escaped at dawn is back — scarred, furious, and warded by a NEW sigil.${grudgeBit}`
      );
      return { id, monster: old };
    }
  }
  const top = await redis.zRange(k.queue(postId), 0, 0, {
    by: 'score',
    reverse: true,
  });
  const candidate = top[0];
  if (candidate && candidate.score >= 0) {
    const stored = await loadMonster(candidate.member);
    if (stored) {
      await redis.zAdd(k.queue(postId), { member: candidate.member, score: -1 });
      await setBoss(postId, candidate.member, 0, stored.trait, stored.sigil);
      return { id: candidate.member, monster: stored };
    }
  }
  // fallback: a fresh starter beast
  const starter = pickStarter();
  const id = await nextMonsterId();
  await saveMonster(id, starter);
  await setBoss(postId, id, 0, starter.trait, starter.sigil);
  return { id, monster: starter };
};

/** Colossal beasts carry more health. */
const traitHpMult = (trait: string): number => (trait === 'colossal' ? 1.4 : 1);

const setBoss = async (
  postId: string,
  monsterId: string,
  bonus: number, // extra difficulty on top of the coven's win-count (0 for normal beasts)
  trait = 'feral',
  sigil = ''
): Promise<void> => {
  // scale tonight's beast to last night's turnout AND how many beasts the coven
  // has already banished — the war compounds. Then reset the roll call.
  const fighterMap = await redis.hGetAll(k.fighters(postId));
  const fighters = Object.keys(fighterMap ?? {}).length;
  await redis.del(k.fighters(postId));
  await redis.del(k.grudge(postId)); // grudges die with each new night (returns re-set it)
  const slays = num(await redis.get(k.slays(postId)), 0);
  const maxHp = Math.min(HP_HARD_CAP, Math.round(hpForNight(slays + bonus, fighters) * traitHpMult(trait)));
  // use the creator's secret sigil if valid, else roll a random one
  const combo = isValidSigil(sigil) ? sigil : genCombo().join(',');
  await Promise.all([
    redis.set(k.boss(postId), monsterId),
    redis.set(k.hp(postId), String(maxHp)),
    redis.set(k.maxHp(postId), String(maxHp)),
    redis.set(k.flawFound(postId), '0'),
    redis.set(k.hits(postId), '0'),
    redis.set(k.deadline(postId), String(Date.now() + HUNT_MS)),
    redis.set(k.combo(postId), combo),
    redis.incrBy(k.comboVer(postId), 1),
    redis.set(k.breaks(postId), '0'),
    redis.set(k.feed(postId), '0'),
    // a fresh beast = a fresh raid: clear milestones, momentum, and the crown
    redis.del(k.milestone(postId)),
    redis.set(k.shatters(postId), '0'),
    redis.del(k.firstSolver(postId)),
  ]);
};

/* ------------------------- the raid, made visible ------------------------ */

/** Register a sigil shatter tonight. The FIRST cracker of the night is crowned
 *  and announced to the thread — cracking-and-sharing becomes a race worth winning. */
const registerShatter = async (
  postId: string,
  username: string,
  bossName: string
): Promise<{ shatters: number; isFirst: boolean }> => {
  const shatters = await redis.incrBy(k.shatters(postId), 1);
  let isFirst = false;
  if (shatters === 1 && named(username)) {
    isFirst = true;
    await redis.set(k.firstSolver(postId), username);
    void announce(
      postId,
      `⭐ **u/${username} was FIRST to crack tonight's ward on ${bossName}!** The order is known — spread it, coven, and shatter the sigil again and again before dawn. 🔮`
    );
  }
  return { shatters, isFirst };
};

/** As the shared HP crosses 75/50/25%, the beast taunts the THREAD — so even a
 *  lurker scrolling the demo post watches a live raid unfold. Fires once each. */
const MS_TAUNT: Record<string, string> = {
  '75': 'staggers — a quarter of its ichor spilled',
  '50': 'reels at half its strength — the coven scents blood',
  '25': 'shrieks, a single sliver from banishment',
};
const maybeMilestone = async (
  postId: string,
  bossName: string,
  trait: string,
  hp: number,
  maxHp: number
): Promise<void> => {
  if (hp <= 0 || maxHp <= 0) return;
  const fired = (await redis.hGetAll(k.milestone(postId))) ?? {};
  const toMark: Record<string, string> = {};
  let deepest: string | null = null;
  for (const t of ['75', '50', '25']) {
    if (hp <= maxHp * (Number(t) / 100) && fired[t] === undefined) {
      toMark[t] = '1';
      deepest = t; // if a big hit crosses several at once, announce the deepest only
    }
  }
  if (deepest) {
    await redis.hSet(k.milestone(postId), toMark);
    void announce(
      postId,
      `🩸 **${bossName} ${MS_TAUNT[deepest]}** — **${hp}/${maxHp}** HP. ${voiceOf(trait, 'hit')}\n\nJoin the hunt: reply \`!fire\` \`!void\` \`!storm\` … to cast a hex from here, or open the arena.`
    );
  }
};

/* ------------------------- dawn deadline (escape) ------------------------ */
/** If the hunt deadline has passed, the beast ESCAPES: the town falls, the
 *  beast's creator earns big infamy, and a fresh (stronger) beast rises.
 *  Resolved lazily on any interaction — no cron needed. Returns the escaped
 *  beast's name, or null if the hunt is still on. */
const resolveEscape = async (postId: string): Promise<string | null> => {
  const dl = num(await redis.get(k.deadline(postId)), 0);
  if (!dl || Date.now() < dl) return null;
  const bossId = (await redis.get(k.boss(postId))) ?? '';
  const stored = bossId ? await loadMonster(bossId) : null;
  if (stored && named(stored.creator)) {
    // surviving until dawn = maximum infamy for its summoner
    await redis.zIncrBy(k.infamy(postId), stored.creator, 100);
  }
  await redis.incrBy(k.townFalls(postId), 1);
  const dayBurned = num(await redis.get(k.day(postId)), 0);
  // 🗺 scar the district that burned tonight — the map remembers forever
  await redis.hIncrBy(k.dFalls(postId), String(dayBurned % DISTRICT_COUNT), 1);
  const day = dayBurned + 1;
  await redis.set(k.day(postId), String(day));
  const next = await promoteBoss(postId, day);
  // 🩸 lineage — the escaped horror is remembered AFTER tonight's boss is
  // chosen (so it can only return on a later night), along with its grudge:
  // the witch who hurt it most
  if (bossId && stored) {
    const foeRow = await redis.zRange(k.brawl(postId), 0, 0, { by: 'score', reverse: true });
    const foe = foeRow[0]?.member ?? '';
    await redis.zAdd(k.escaped(postId), { member: JSON.stringify({ id: bossId, foe }), score: Date.now() });
  }
  const name = stored?.name ?? 'The beast';
  const summoner =
    stored && named(stored.creator) ? ` Its summoner u/${stored.creator} claims 100 infamy.` : '';
  const nextCombo = (await redis.get(k.combo(postId)))?.split(',') ?? [];
  void announce(
    postId,
    `🌆 **Dawn broke — Emberfall burned.** ${name} escaped into the night.${summoner}\n\nA new horror rises: **${next.monster.name}**${forgedBy(next.monster)}.\n\n${riddleFor(nextCombo)}`
  );
  return name;
};

/* ----------------------- personal progression (xp) ----------------------- */
export type Progress = { xp: number; rank: string; streak: number; streakBumped: boolean };

const grantXp = async (postId: string, username: string, amount: number): Promise<Progress> => {
  if (!username || username === 'anonymous') {
    return { xp: 0, rank: rankFor(0), streak: 0, streakBumped: false };
  }
  const xp = await redis.incrBy(k.xp(postId, username), amount);
  // daily streak: first action of each UTC day extends (or resets) the chain
  const today = utcDay();
  const last = num(await redis.get(k.lastSeen(postId, username)), 0);
  let streak = num(await redis.get(k.streak(postId, username)), 0);
  let streakBumped = false;
  if (last !== today) {
    streak = last === today - 1 ? streak + 1 : 1;
    await Promise.all([
      redis.set(k.streak(postId, username), String(streak)),
      redis.set(k.lastSeen(postId, username), String(today)),
    ]);
    streakBumped = true;
  }
  return { xp, rank: rankFor(xp), streak, streakBumped };
};

export const getProgress = async (postId: string, username: string): Promise<Progress> => {
  if (!username || username === 'anonymous') {
    return { xp: 0, rank: rankFor(0), streak: 0, streakBumped: false };
  }
  const xp = num(await redis.get(k.xp(postId, username)), 0);
  const today = utcDay();
  const last = num(await redis.get(k.lastSeen(postId, username)), 0);
  let streak = num(await redis.get(k.streak(postId, username)), 0);
  if (last < today - 1) streak = 0; // chain broken while away
  return { xp, rank: rankFor(xp), streak, streakBumped: false };
};

/** Ensure an arena exists (used by /init). Idempotent. A brand-new arena always
 *  opens with the flagship terror so the first impression is a real creature. */
export const ensureArena = async (postId: string): Promise<void> => {
  const bossId = await redis.get(k.boss(postId));
  if (!bossId) {
    const id = await nextMonsterId();
    await saveMonster(id, FLAGSHIP);
    await setBoss(postId, id, 0, FLAGSHIP.trait, FLAGSHIP.sigil);
    // seed the summoning circle — a judge (or first visitor) never finds it empty
    const seeds = STARTER_MONSTERS.slice(1, 4);
    for (const s of seeds) {
      const sid = await nextMonsterId();
      await saveMonster(sid, s);
      await redis.zAdd(k.queue(postId), { member: sid, score: 0 });
    }
    const combo = (await redis.get(k.combo(postId)))?.split(',') ?? [];
    void announce(
      postId,
      `The first horror descends on Emberfall. The coven must banish it before dawn.\n\n${riddleFor(combo)}`
    );
  }
};

/* ------------------------------ read state ------------------------------ */
const num = (v: string | undefined, fallback: number): number => {
  if (v === undefined) return fallback;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
};

export type ArenaSnapshot = {
  boss: PublicMonster;
  hp: number;
  maxHp: number;
  day: number;
  nibblins: number;
  /** the caller's current progress through the secret sigil (0..COMBO_LEN-1) */
  resonance: number;
  /** ms until dawn (0 = deadline passed / unknown) */
  deadlineMs: number;
  townFalls: number;
  slays: number;
  /** set when a beast escaped just now (resolved lazily on this load) */
  escapedName: string | null;
  /** how many distinct witches have fought tonight */
  hunters: number;
  /** the returned beast's sworn enemy, if any */
  grudge: string | null;
  /** dawns lost per district (index-aligned with the client's roster) */
  districtFalls: number[];
  /** the prophecy's clue lines for tonight's sigil (order hidden) */
  riddle: string[];
  /** sigils shattered tonight — the raid's shared momentum */
  shatters: number;
  /** who cracked tonight's ward first ('' if not yet cracked) */
  firstSolver: string;
};

export const getSnapshot = async (postId: string): Promise<ArenaSnapshot> => {
  await ensureArena(postId);
  const escapedName = await resolveEscape(postId);
  const [bossId, hpS, maxHpS, dayS, nibS, dlS, tfS, slS, fighterMap, grudgeS, dFallsMap, comboS, shattersS, firstS] = await Promise.all([
    redis.get(k.boss(postId)),
    redis.get(k.hp(postId)),
    redis.get(k.maxHp(postId)),
    redis.get(k.day(postId)),
    redis.get(k.nibblins(postId)),
    redis.get(k.deadline(postId)),
    redis.get(k.townFalls(postId)),
    redis.get(k.slays(postId)),
    redis.hGetAll(k.fighters(postId)),
    redis.get(k.grudge(postId)),
    redis.hGetAll(k.dFalls(postId)),
    redis.get(k.combo(postId)),
    redis.get(k.shatters(postId)),
    redis.get(k.firstSolver(postId)),
  ]);
  const districtFalls = Array.from({ length: DISTRICT_COUNT }, (_, i) =>
    num(dFallsMap?.[String(i)], 0)
  );
  const day = num(dayS, 0);
  const stored =
    (bossId ? await loadMonster(bossId) : null) ?? pickStarter();
  const hp = num(hpS, maxHpForDay(num(slS, 0)));
  const maxHp = num(maxHpS, maxHpForDay(num(slS, 0)));
  return {
    boss: toPublic(bossId ?? 'starter', stored, false), // never reveal the weakness
    hp,
    maxHp,
    day,
    nibblins: num(nibS, 0),
    resonance: 0, // the client tracks its own sigil progress
    deadlineMs: Math.max(0, num(dlS, 0) - Date.now()),
    townFalls: num(tfS, 0),
    slays: num(slS, 0),
    escapedName,
    hunters: Object.keys(fighterMap ?? {}).length,
    grudge: grudgeS ?? null,
    districtFalls,
    riddle: comboS ? riddleClues(comboS.split(',')) : [],
    shatters: num(shattersS, 0),
    firstSolver: firstS ?? '',
  };
};

/* -------------------------------- combat -------------------------------- */
export type AttackResult = {
  hp: number;
  maxHp: number;
  damage: number;
  superEffective: boolean;
  crit: boolean;
  resonance: number;
  sigilBreak: boolean;
  reWarded: boolean;
  fed: boolean;
  /** the Dawn Ritual fired — this was the caster's first hex of the night (3×) */
  ritual: boolean;
  /** how many distinct witches have fought tonight */
  hunters: number;
  defeated: boolean;
  boss: PublicMonster;
  day: number;
  nibblins: number;
  slainCreator: string | null;
  deadlineMs: number;
  escapedName: string | null;
  progress: Progress;
  /** the prophecy's clue lines for the current sigil (order hidden) */
  riddle: string[];
  /** deeds unlocked by THIS hex (for the celebration) */
  newDeeds: string[];
  /** sigils shattered tonight — the raid's shared momentum */
  shatters: number;
  /** THIS cast was the first to crack tonight's ward */
  firstSolver: boolean;
};

export const doAttack = async (
  postId: string,
  username: string,
  attackId: string,
  clientProgress = 0
): Promise<AttackResult> => {
  await ensureArena(postId);
  const escapedName = await resolveEscape(postId);
  const bossId = (await redis.get(k.boss(postId))) ?? '';
  const stored = (await loadMonster(bossId)) ?? pickStarter();
  // the secret warding sigil — an ordered element combo, never revealed.
  // Heal older arenas that predate the combo system by persisting one now.
  const comboStr = (await redis.get(k.combo(postId))) ?? '';
  let combo: string[];
  if (comboStr) {
    combo = comboStr.split(',');
  } else {
    combo = genCombo(stored.flawId);
    await redis.set(k.combo(postId), combo.join(','));
  }
  const isUlt = attackId === 'ultimate';
  const isPlayer = !!username && username !== 'anonymous';

  // roll call — tonight's turnout sets tomorrow's boss HP (and the candle count)
  if (isPlayer) await redis.hSet(k.fighters(postId), { [username]: '1' });
  const hunters = Object.keys((await redis.hGetAll(k.fighters(postId))) ?? {}).length;

  // 🌙 the Witching Hour — the last 5 minutes before dawn, all hexes strike 2×
  const deadlineAt = num(await redis.get(k.deadline(postId)), 0);
  const witching = deadlineAt > Date.now() && deadlineAt - Date.now() < WITCHING_MS;

  // 🕯 the Dawn Ritual — the caster's first hex of each night strikes 3×
  let ritual = false;
  if (isPlayer) {
    const today = utcDay();
    const lastRitual = num(await redis.get(k.ritual(postId, username)), -1);
    if (lastRitual !== today) {
      ritual = true;
      await redis.set(k.ritual(postId, username), String(today));
    }
  }

  // the caster's progress is tracked CLIENT-side and sent with each cast, so it
  // works for logged-in and anonymous players alike. Server validates it.
  let progress = Math.max(0, Math.min(combo.length - 1, Math.floor(clientProgress)));
  let advanced = false;
  let sigilBreak = false;
  if (!isUlt) {
    if (attackId === combo[progress]) {
      progress += 1;
      advanced = true;
    } else {
      progress = attackId === combo[0] ? 1 : 0;
      advanced = progress === 1;
    }
    if (progress >= combo.length) {
      sigilBreak = true;
      progress = 0;
    }
  }
  const resonance = progress; // 0..COMBO_LEN-1 — lit runes on the caster's tracker

  const crit = Math.random() < 0.12;
  let base = isUlt ? ULT_DAMAGE : sigilBreak ? SIGIL_DAMAGE : advanced ? RESONANCE_DAMAGE : CHIP_DAMAGE;
  if (stored.trait === 'armored' && !sigilBreak && !isUlt) base *= 0.5;
  if (stored.trait === 'berserk' && sigilBreak) base *= 1.5;
  if (ritual) base *= RITUAL_MULT;
  if (witching) base *= WITCHING_MULT;
  if (crit) base *= 2;
  const damage = Math.max(1, Math.round(base));

  // shared, community-wide HP pool
  const rawHp = await redis.incrBy(k.hp(postId), -damage);
  let hp = Math.max(0, rawHp);
  await redis.incrBy(k.hits(postId), 1);

  // Regenerator heals off hexes that don't advance the sigil
  if (stored.trait === 'regen' && !advanced && !sigilBreak && !isUlt && hp > 0) {
    const d0 = num(await redis.get(k.day(postId)), 0);
    const mx0 = num(await redis.get(k.maxHp(postId)), maxHpForDay(d0));
    const healed = Math.min(mx0, hp + 3);
    if (healed !== hp) {
      await redis.set(k.hp(postId), String(healed));
      hp = healed;
    }
  }

  // the beast FEEDS on failed hexes — breaking the chant makes it stronger
  let fed = false;
  if (advanced || sigilBreak) {
    await redis.set(k.feed(postId), '0');
  } else if (!isUlt && hp > 0) {
    const feed = await redis.incrBy(k.feed(postId), 1);
    if (feed >= FEED_AT) {
      await redis.set(k.feed(postId), '0');
      const d1 = num(await redis.get(k.day(postId)), 0);
      const mx1 = num(await redis.get(k.maxHp(postId)), maxHpForDay(d1));
      const healed = Math.min(mx1, hp + FEED_HEAL);
      if (healed !== hp) {
        await redis.set(k.hp(postId), String(healed));
        hp = healed;
      }
      fed = true;
    }
  }

  // after enough sigils are shattered, the beast RE-WARDS with a new combo
  let reWarded = false;
  if (sigilBreak && hp > 0) {
    const breaks = await redis.incrBy(k.breaks(postId), 1);
    if (breaks >= REWARD_AT) {
      await Promise.all([
        redis.set(k.combo(postId), genCombo().join(',')),
        redis.incrBy(k.comboVer(postId), 1),
        redis.set(k.breaks(postId), '0'),
      ]);
      reWarded = true;
    }
  }

  const nibblins = await redis.incrBy(k.nibblins(postId), 1);
  if (isPlayer) await redis.zIncrBy(k.brawl(postId), username, damage);

  const day = num(await redis.get(k.day(postId)), 0);
  const maxHp = num(await redis.get(k.maxHp(postId)), maxHpForDay(day));

  // personal progression: xp = damage dealt (+bonus below on a slay)
  let xpProg = await grantXp(postId, username, damage);

  if (hp > 0) {
    // the sigil may have re-warded — read the current one for the prophecy
    const curComboRaw = reWarded ? await redis.get(k.combo(postId)) : combo.join(',');
    const curCombo = curComboRaw ? curComboRaw.split(',') : combo;
    // a shattered ward feeds the raid's momentum + can crown tonight's first solver
    const shatter = sigilBreak
      ? await registerShatter(postId, username, stored.name)
      : { shatters: num(await redis.get(k.shatters(postId)), 0), isFirst: false };
    // the beast taunts the thread as it crosses each HP milestone
    void maybeMilestone(postId, stored.name, stored.trait, hp, maxHp);
    const newDeeds = await awardDeeds(username, {
      hex: true,
      sigil: sigilBreak,
      crit,
      ritual,
      witching,
      fed,
      firstSolver: shatter.isFirst,
      streak: xpProg.streak,
    });
    return {
      hp,
      maxHp,
      damage,
      superEffective: sigilBreak,
      crit,
      resonance,
      sigilBreak,
      reWarded,
      fed,
      ritual,
      hunters,
      defeated: false,
      boss: toPublic(bossId, stored, false),
      day,
      nibblins,
      slainCreator: null,
      deadlineMs: Math.max(0, num(await redis.get(k.deadline(postId)), 0) - Date.now()),
      escapedName,
      progress: xpProg,
      riddle: riddleClues(curCombo),
      newDeeds,
      shatters: shatter.shatters,
      firstSolver: shatter.isFirst,
    };
  }

  // --- boss defeated! ---
  const hitsSurvived = num(await redis.get(k.hits(postId)), 0);
  // the beast's creator earns infamy = how long it survived
  if (named(stored.creator)) {
    await redis.zIncrBy(k.infamy(postId), stored.creator, hitsSurvived);
  }
  await redis.incrBy(k.slays(postId), 1);
  await mountTrophy(postId, stored, username, hitsSurvived);
  xpProg = await grantXp(postId, username, 25); // slayer bonus
  const newDay = day + 1;
  await redis.set(k.day(postId), String(newDay));
  const promoted = await promoteBoss(postId, newDay);
  const finalBlow = username && username !== 'anonymous' ? ` Final blow: u/${username}.` : '';
  const summonedBy = named(stored.creator)
    ? ` It was forged by u/${stored.creator} (+${hitsSurvived} infamy).`
    : '';
  const bComboRaw = await redis.get(k.combo(postId));
  const bCombo = bComboRaw ? bComboRaw.split(',') : [];
  void announce(
    postId,
    `💀 **${stored.name} has been BANISHED** after ${hitsSurvived} hexes from the coven!${finalBlow}${summonedBy}\n\nIts last words: ${rattleFor(stored.name)}\n\nFrom the Junkyard of Souls rises: **${promoted.monster.name}**${forgedBy(promoted.monster)} 😱\n\n${riddleFor(bCombo)}`
  );
  const newMax = num(await redis.get(k.maxHp(postId)), maxHpForDay(newDay));

  const newDeeds = await awardDeeds(username, {
    hex: true,
    slay: true,
    sigil: sigilBreak,
    crit,
    ritual,
    witching,
    streak: xpProg.streak,
  });

  return {
    hp: newMax,
    maxHp: newMax,
    damage,
    superEffective: sigilBreak,
    crit,
    resonance: 0,
    sigilBreak,
    reWarded: false,
    fed: false,
    ritual,
    hunters: 0, // new night — the roll call restarts
    defeated: true,
    boss: toPublic(promoted.id, promoted.monster, false),
    day: newDay,
    nibblins,
    slainCreator: stored.creator,
    deadlineMs: Math.max(0, num(await redis.get(k.deadline(postId)), 0) - Date.now()),
    escapedName,
    progress: xpProg,
    riddle: riddleClues(bCombo),
    newDeeds,
    shatters: 0, // a new beast rises — its raid begins fresh
    firstSolver: false,
  };
};

/** Re-tune the current arena to the live HP curve (moderator reset). Recomputes
 *  maxHp from tonight's turnout and the boss's trait, then heals to full. */
export const retuneArena = async (postId: string): Promise<{ maxHp: number }> => {
  await ensureArena(postId);
  const slays = num(await redis.get(k.slays(postId)), 0);
  const fighters = Object.keys((await redis.hGetAll(k.fighters(postId))) ?? {}).length;
  const bossId = (await redis.get(k.boss(postId))) ?? '';
  const stored = (await loadMonster(bossId)) ?? pickStarter();
  const maxHp = Math.min(HP_HARD_CAP, Math.round(hpForNight(slays, fighters) * traitHpMult(stored.trait)));
  await Promise.all([
    redis.set(k.maxHp(postId), String(maxHp)),
    redis.set(k.hp(postId), String(maxHp)),
    redis.set(k.hpFix(postId), '1'),
  ]);
  return { maxHp };
};

/* ------------------------------ trophy wall ------------------------------ */
export type Trophy = {
  name: string;
  kaiju: string;
  tint: string;
  slayer: string;
  creator: string;
  hits: number;
};

/** Mount a banished beast's head in the Grimoire. */
const mountTrophy = async (
  postId: string,
  stored: StoredMonster,
  slayer: string,
  hits: number
): Promise<void> => {
  try {
    await redis.zAdd(k.trophies(postId), {
      member: JSON.stringify({
        n: stored.name,
        k: stored.kaiju,
        t: stored.tint,
        s: slayer && slayer !== 'anonymous' ? slayer : '',
        c: named(stored.creator) ? stored.creator : '',
        h: hits,
      }),
      score: Date.now(),
    });
  } catch (e) {
    console.error('trophy mount failed', e);
  }
};

export const getTrophies = async (postId: string, n = 8): Promise<Trophy[]> => {
  const rows = await redis.zRange(k.trophies(postId), 0, n - 1, { by: 'score', reverse: true });
  const out: Trophy[] = [];
  for (const r of rows) {
    try {
      const j = JSON.parse(r.member) as Record<string, unknown>;
      out.push({
        name: typeof j.n === 'string' ? j.n : '?',
        kaiju: typeof j.k === 'string' ? j.k : 'dragon',
        tint: typeof j.t === 'string' ? j.t : 'none',
        slayer: typeof j.s === 'string' ? j.s : '',
        creator: typeof j.c === 'string' ? j.c : '',
        hits: typeof j.h === 'number' ? j.h : 0,
      });
    } catch {
      // skip malformed trophies
    }
  }
  return out;
};

/* ----------------------- comment-cast (the moonshot) --------------------- */
/** A hex cast from a Reddit comment (`!fire` etc.). Mirrors doAttack but with
 *  server-tracked per-commenter progress. Returns the beast's reply text. */
export const castFromComment = async (
  postId: string,
  author: string,
  element: string
): Promise<string> => {
  // only cast on posts that are already live KAIJUNK arenas
  const bossId = await redis.get(k.boss(postId));
  if (!bossId) return '';
  await resolveEscape(postId);
  const stored = (await loadMonster(bossId)) ?? pickStarter();
  const comboStr = (await redis.get(k.combo(postId))) ?? '';
  const combo = comboStr ? comboStr.split(',') : genCombo();
  const curVer = num(await redis.get(k.comboVer(postId)), 0);

  const isPlayer = !!author && author !== 'anonymous';
  if (isPlayer) await redis.hSet(k.fighters(postId), { [author]: '1' });

  // 🕯 Dawn Ritual works from the comments too
  let ritual = false;
  if (isPlayer) {
    const today = utcDay();
    const lastRitual = num(await redis.get(k.ritual(postId, author)), -1);
    if (lastRitual !== today) {
      ritual = true;
      await redis.set(k.ritual(postId, author), String(today));
    }
  }

  // the commenter's versioned progress through the sigil
  let progress = 0;
  const raw = await redis.get(k.prog(postId, author));
  if (raw) {
    const parts = raw.split(':');
    if (num(parts[0] ?? '', -1) === curVer) progress = num(parts[1] ?? '', 0);
  }
  const before = progress;
  if (element === combo[progress]) progress += 1;
  else progress = element === combo[0] ? 1 : 0;
  let sigilBreak = false;
  if (progress >= combo.length) {
    sigilBreak = true;
    progress = 0;
  }
  const advanced = !sigilBreak && progress > before;
  await redis.set(k.prog(postId, author), `${curVer}:${progress}`);

  // 🌙 Witching Hour applies to comment casts too
  const deadlineAt = num(await redis.get(k.deadline(postId)), 0);
  const witching = deadlineAt > Date.now() && deadlineAt - Date.now() < WITCHING_MS;

  let base = sigilBreak ? SIGIL_DAMAGE : advanced ? RESONANCE_DAMAGE : CHIP_DAMAGE;
  if (stored.trait === 'armored' && !sigilBreak) base *= 0.5;
  if (stored.trait === 'berserk' && sigilBreak) base *= 1.5;
  if (ritual) base *= RITUAL_MULT;
  if (witching) base *= WITCHING_MULT;
  const damage = Math.max(1, Math.round(base));

  const rawHp = await redis.incrBy(k.hp(postId), -damage);
  let hp = Math.max(0, rawHp);
  await redis.incrBy(k.hits(postId), 1);
  await redis.incrBy(k.nibblins(postId), 1);
  const maxHp = num(await redis.get(k.maxHp(postId)), maxHpForDay(0));

  // FEEDS on a broken chant
  let fed = false;
  if (advanced || sigilBreak) {
    await redis.set(k.feed(postId), '0');
  } else if (hp > 0) {
    const feed = await redis.incrBy(k.feed(postId), 1);
    if (feed >= FEED_AT) {
      await redis.set(k.feed(postId), '0');
      hp = Math.min(maxHp, hp + FEED_HEAL);
      await redis.set(k.hp(postId), String(hp));
      fed = true;
    }
  }

  if (isPlayer) await redis.zIncrBy(k.brawl(postId), author, damage);
  if (isPlayer) await grantXp(postId, author, damage);

  // 🔴 LIVE RAID — a hex cast from the comments lands on every open screen
  void realtime
    .send(`kj_${postId}`, {
      t: 'cast',
      u: author,
      e: element,
      hp,
      mx: maxHp,
      brk: sigilBreak,
      def: hp <= 0,
      feed: true,
    })
    .catch(() => undefined);

  // re-ward after enough shatters
  if (sigilBreak && hp > 0) {
    const breaks = await redis.incrBy(k.breaks(postId), 1);
    if (breaks >= REWARD_AT) {
      await redis.set(k.combo(postId), genCombo().join(','));
      await redis.incrBy(k.comboVer(postId), 1);
      await redis.set(k.breaks(postId), '0');
    }
  }

  // the raid, made visible from the comments too — momentum, the first-solver
  // crown, and HP-milestone taunts all fire from a hex cast in the thread
  if (hp > 0) {
    if (sigilBreak) {
      const shatter = await registerShatter(postId, author, stored.name);
      if (shatter.isFirst && isPlayer) await awardDeeds(author, { firstSolver: true });
    }
    void maybeMilestone(postId, stored.name, stored.trait, hp, maxHp);
  }

  if (hp <= 0) {
    const hits = num(await redis.get(k.hits(postId)), 0);
    if (named(stored.creator)) {
      await redis.zIncrBy(k.infamy(postId), stored.creator, hits);
    }
    await redis.incrBy(k.slays(postId), 1);
    await mountTrophy(postId, stored, author, hits);
    if (isPlayer) await grantXp(postId, author, 25);
    const newDay = num(await redis.get(k.day(postId)), 0) + 1;
    await redis.set(k.day(postId), String(newDay));
    const promoted = await promoteBoss(postId, newDay);
    const nc = (await redis.get(k.combo(postId)))?.split(',') ?? [];
    void announce(
      postId,
      `💀 **${stored.name} has been BANISHED from the comments** — the killing blow struck by u/${author}!\n\nIts last words: ${rattleFor(stored.name)}\n\nA new horror rises: **${promoted.monster.name}**${forgedBy(promoted.monster)}.\n\n${riddleFor(nc)}`
    );
    return `💥💀 **SIGIL SHATTERED — ${stored.name} is BANISHED!** The final blow was yours, u/${author}. A new horror already stirs… reply to its prophecy above to hunt again.`;
  }
  // 🕯 first hex of the night — the ritual bonus deserves a callout
  const rit = ritual ? `🕯 *The coven stirs — your first hex tonight struck ${RITUAL_MULT}×!* ` : '';
  // 🌙 witching-hour callout
  const wtc = witching ? `🌙 *Witching Hour — it struck twice as hard!* ` : '';
  // 🩸 grudge — a returned beast never forgets its greatest enemy
  const grudgeName = (await redis.get(k.grudge(postId))) ?? '';
  const grr = grudgeName && grudgeName === author ? `🩸 ***You.** I remember* ***you***, u/${author}.*\n\n` : '';
  if (sigilBreak) {
    return `${grr}${rit}${wtc}💥 **SIGIL SHATTERED!** Your chant lands true — ${stored.name} takes **${damage}** and reels at **${hp}/${maxHp}** HP. ${voiceOf(stored.trait, 'break')} The ward reforms…`;
  }
  if (advanced) {
    return `${grr}${rit}${wtc}🔮 **Resonance!** The **${element}** rune ignites (**${progress}/${combo.length}**). ${voiceOf(stored.trait, 'hit')} Keep the chant going — ${stored.name}: **${hp}/${maxHp}** HP.`;
  }
  if (fed) {
    return `${grr}${rit}${wtc}🩸 The chant breaks — **${stored.name} feeds on the failure** and heals. ${voiceOf(stored.trait, 'miss')} Start the sigil again. (**${hp}/${maxHp}** HP)`;
  }
  return `${grr}${rit}${wtc}❌ The **${element}** hex fizzles — wrong rune, the chant resets. ${voiceOf(stored.trait, 'miss')} (${stored.name}: **${hp}/${maxHp}** HP)`;
};

/* -------------------------------- build --------------------------------- */
export const submitMonster = async (
  postId: string,
  username: string,
  build: BuildRequest
): Promise<{ ok: boolean; message: string; monsterId: string | null; queueCount: number }> => {
  const err = validateBuild(build);
  if (err) {
    const count = await queueCount(postId);
    return { ok: false, message: err, monsterId: null, queueCount: count };
  }
  const id = await nextMonsterId();
  await saveMonster(id, {
    name: build.name.trim(),
    kaiju: build.kaiju,
    tint: build.tint,
    aura: build.aura,
    trait: build.trait,
    flawId: build.sigil.split(',')[0] ?? 'fire',
    sigil: build.sigil,
    creator: username || 'anonymous',
  });
  await redis.zAdd(k.queue(postId), { member: id, score: 0 });
  const count = await queueCount(postId);
  const who = username && username !== 'anonymous' ? `u/${username}` : 'A nameless summoner';
  void announce(
    postId,
    `😈 ${who} has forged **${build.name.trim()}** in the Summoning Circle. Vote in the app to unleash it upon Emberfall…`
  );
  return {
    ok: true,
    message: `${build.name.trim()} has been unleashed into the queue!`,
    monsterId: id,
    queueCount: count,
  };
};

const queueCount = async (postId: string): Promise<number> => {
  const all = await redis.zRange(k.queue(postId), 0, -1, { by: 'rank' });
  return all.filter((e) => e.score >= 0).length;
};

/* --------------------------------- vote --------------------------------- */
export const castVote = async (
  postId: string,
  username: string,
  monsterId: string
): Promise<{ ok: boolean; message: string; votes: number }> => {
  const already = await redis.get(k.votePair(postId, username, monsterId));
  if (already === '1') {
    const score = (await redis.zScore(k.queue(postId), monsterId)) ?? 0;
    return { ok: false, message: 'You already backed this beast!', votes: score };
  }
  await redis.set(k.votePair(postId, username, monsterId), '1');
  await redis.set(k.votedAny(postId, username), '1');
  const votes = await redis.zIncrBy(k.queue(postId), monsterId, 1);
  return { ok: true, message: 'Vote counted! 🗳️', votes };
};

export const getQueue = async (
  postId: string,
  username: string
): Promise<{ entries: QueueEntry[]; hasVoted: boolean }> => {
  const rows = await redis.zRange(k.queue(postId), 0, QUEUE_LIMIT - 1, {
    by: 'score',
    reverse: true,
  });
  const entries: QueueEntry[] = [];
  for (const row of rows) {
    if (row.score < 0) continue;
    const stored = await loadMonster(row.member);
    if (!stored) continue;
    const mine = await redis.get(k.votePair(postId, username, row.member));
    entries.push({
      monster: toPublic(row.member, stored, false),
      votes: row.score,
      minePicked: mine === '1',
    });
  }
  const hasVoted = (await redis.get(k.votedAny(postId, username))) === '1';
  return { entries, hasVoted };
};

/* ----------------------------- leaderboards ----------------------------- */
const topOf = async (key: string, n: number): Promise<LeaderEntry[]> => {
  const rows = await redis.zRange(key, 0, n - 1, {
    by: 'score',
    reverse: true,
  });
  return rows
    .filter((r) => r.score > 0)
    .map((r) => ({ name: r.member, score: r.score }));
};

export const getHallTop = (postId: string, n = 5): Promise<LeaderEntry[]> =>
  topOf(k.infamy(postId), n);

export const getBrawlTop = (postId: string, n = 5): Promise<LeaderEntry[]> =>
  topOf(k.brawl(postId), n);

export const hasVoted = async (
  postId: string,
  username: string
): Promise<boolean> => (await redis.get(k.votedAny(postId, username))) === '1';

export const getQueueCount = queueCount;
