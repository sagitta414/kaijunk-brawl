/** KAIJUNK API contract — shared between client and server. */

/** A monster as the client is allowed to see it. The fatal flaw stays secret
 *  until the community discovers it, at which point `flawLabel` is filled in. */
/** A kaiju: a beast from the roster, recolored by a tint. */
export type PublicMonster = {
  id: string;
  name: string;
  kaiju: string;
  tint: string;
  aura: string;
  trait: string;
  creator: string;
  /** Present only once the flaw has been discovered by the community. */
  flawLabel: string | null;
  /** Attack id that beats it — present only once discovered. */
  weakToAttack: string | null;
};

export type LeaderEntry = {
  name: string;
  score: number;
};

/** Personal progression: coven rank, xp, and night-streak. */
export type PlayerProgress = {
  xp: number;
  rank: string;
  streak: number;
  streakBumped: boolean;
};

/** A banished beast, mounted on the Grimoire's trophy wall. */
export type TrophyEntry = {
  name: string;
  kaiju: string;
  tint: string;
  /** who landed the killing blow ('' if anonymous) */
  slayer: string;
  /** who forged it ('' if a coven starter) */
  creator: string;
  /** how many hexes it survived */
  hits: number;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  boss: PublicMonster;
  hp: number;
  maxHp: number;
  dayCount: number;
  nibblins: number; // hexes cast so far in this arena
  queueCount: number;
  hasVoted: boolean;
  hallTop: LeaderEntry[];
  brawlTop: LeaderEntry[];
  /** the caller's progress through the secret sigil (0..COMBO_LEN-1) */
  resonance: number;
  /** ms until dawn — banish the beast before this hits 0 */
  deadlineMs: number;
  townFalls: number;
  slays: number;
  /** set when a beast escaped while everyone was away */
  escapedName: string | null;
  progress: PlayerProgress;
  /** the Grimoire's trophy wall — recently banished beasts */
  trophies: TrophyEntry[];
  /** distinct witches who have fought tonight (the candle count) */
  hunters: number;
  /** a returned beast's sworn enemy, if any */
  grudge: string | null;
  /** dawns lost per district, index-aligned with the district roster */
  districtFalls: number[];
  /** what happened while this witch was away (null on first visit / no news) */
  recap: { nights: number; slays: number; falls: number } | null;
  /** the prophecy's clue lines for tonight's sigil (order hidden) */
  riddle: string[];
  /** the Coven's Deeds this witch has already earned (achievement ids) */
  deeds: string[];
  /** sigils shattered against tonight's beast — the raid's shared momentum */
  shatters: number;
  /** who cracked tonight's ward first ('' if not yet cracked) */
  firstSolver: string;
};

export type AttackResponse = {
  type: 'attack';
  hp: number;
  maxHp: number;
  damage: number;
  superEffective: boolean;
  crit: boolean;
  /** the caster's new progress through the sigil (0..COMBO_LEN-1) */
  resonance: number;
  /** completed the secret sigil this cast — massive damage */
  sigilBreak: boolean;
  /** the beast re-warded with a fresh secret sigil */
  reWarded: boolean;
  /** the beast fed on failed hexes and healed */
  fed: boolean;
  /** the Dawn Ritual fired — first hex of the night struck 3× */
  ritual: boolean;
  /** distinct witches who have fought tonight */
  hunters: number;
  defeated: boolean;
  /** When defeated, the freshly promoted boss + reset stats. */
  boss: PublicMonster;
  dayCount: number;
  nibblins: number;
  /** Creator of the boss that was just defeated, for the victory banner. */
  slainCreator: string | null;
  deadlineMs: number;
  escapedName: string | null;
  progress: PlayerProgress;
  /** the prophecy's clue lines for the current sigil (order hidden) */
  riddle: string[];
  /** deeds unlocked by THIS hex (for the celebration) */
  newDeeds: string[];
  /** sigils shattered against tonight's beast — the raid's shared momentum */
  shatters: number;
  /** THIS cast was the first to crack tonight's ward */
  firstSolver: boolean;
};

export type BuildRequest = {
  name: string;
  kaiju: string;
  tint: string;
  aura: string;
  trait: string;
  /** creator-set secret sigil — csv of 3 element ids (the chant to crack it) */
  sigil: string;
};

export type BuildResponse = {
  type: 'build';
  ok: boolean;
  message: string;
  monsterId: string | null;
  queueCount: number;
  /** deeds unlocked by forging this beast */
  newDeeds: string[];
};

export type QueueEntry = {
  monster: PublicMonster;
  votes: number;
  minePicked: boolean; // did the current user vote for this one
};

export type QueueResponse = {
  type: 'queue';
  entries: QueueEntry[];
  hasVoted: boolean;
};

export type VoteResponse = {
  type: 'vote';
  ok: boolean;
  message: string;
  monsterId: string;
  votes: number;
  /** deeds unlocked by this vote */
  newDeeds: string[];
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
