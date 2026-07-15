import { Hono } from 'hono';
import { context, reddit, realtime } from '@devvit/web/server';
import {
  getSnapshot,
  doAttack,
  submitMonster,
  castVote,
  getQueue,
  getHallTop,
  getBrawlTop,
  getQueueCount,
  hasVoted,
  getProgress,
  getTrophies,
  getDeeds,
  awardDeeds,
  getRecap,
} from '../core/arena';
import type {
  InitResponse,
  AttackResponse,
  BuildRequest,
  BuildResponse,
  QueueResponse,
  VoteResponse,
  ErrorResponse,
} from '../../shared/api';

export const api = new Hono();

const requirePostId = (): string | null => context.postId ?? null;

api.get('/init', async (c) => {
  const postId = requirePostId();
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId missing from context' },
      400
    );
  }
  try {
    const username = await reddit.getCurrentUsername();
    const user = username ?? 'anonymous';
    const [snap, queueCount, hallTop, brawlTop, trophies] = await Promise.all([
      getSnapshot(postId),
      getQueueCount(postId),
      getHallTop(postId),
      getBrawlTop(postId),
      getTrophies(postId),
    ]);
    const [voted, progress, recap, deeds] = await Promise.all([
      hasVoted(postId, user),
      getProgress(postId, user),
      getRecap(postId, user, snap.day, snap.slays, snap.townFalls),
      getDeeds(user),
    ]);
    return c.json<InitResponse>({
      type: 'init',
      postId,
      username: user,
      boss: snap.boss,
      hp: snap.hp,
      maxHp: snap.maxHp,
      dayCount: snap.day,
      nibblins: snap.nibblins,
      queueCount,
      hasVoted: voted,
      hallTop,
      brawlTop,
      resonance: snap.resonance,
      deadlineMs: snap.deadlineMs,
      townFalls: snap.townFalls,
      slays: snap.slays,
      escapedName: snap.escapedName,
      progress,
      trophies,
      hunters: snap.hunters,
      grudge: snap.grudge,
      districtFalls: snap.districtFalls,
      recap,
      riddle: snap.riddle,
      deeds,
      shatters: snap.shatters,
      firstSolver: snap.firstSolver,
    });
  } catch (error) {
    console.error(`init error for ${postId}:`, error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to load the arena' },
      400
    );
  }
});

api.post('/attack', async (c) => {
  const postId = requirePostId();
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId missing' },
      400
    );
  }
  try {
    const body = await c.req.json<{ attackId?: string; progress?: number }>();
    const attackId = typeof body.attackId === 'string' ? body.attackId : '';
    const clientProgress = typeof body.progress === 'number' ? body.progress : 0;
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const r = await doAttack(postId, username, attackId, clientProgress);
    // 🔴 LIVE RAID — every witch sees every hex land, in real time
    void realtime
      .send(`kj_${postId}`, {
        t: 'cast',
        u: username,
        e: attackId,
        hp: r.hp,
        mx: r.maxHp,
        brk: r.sigilBreak,
        def: r.defeated,
      })
      .catch(() => undefined);
    return c.json<AttackResponse>({
      type: 'attack',
      hp: r.hp,
      maxHp: r.maxHp,
      damage: r.damage,
      superEffective: r.superEffective,
      crit: r.crit,
      resonance: r.resonance,
      sigilBreak: r.sigilBreak,
      reWarded: r.reWarded,
      fed: r.fed,
      ritual: r.ritual,
      hunters: r.hunters,
      defeated: r.defeated,
      boss: r.boss,
      dayCount: r.day,
      nibblins: r.nibblins,
      slainCreator: r.slainCreator,
      deadlineMs: r.deadlineMs,
      escapedName: r.escapedName,
      progress: r.progress,
      riddle: r.riddle,
      newDeeds: r.newDeeds,
      shatters: r.shatters,
      firstSolver: r.firstSolver,
    });
  } catch (error) {
    console.error(`attack error for ${postId}:`, error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Attack fizzled' },
      400
    );
  }
});

api.post('/build', async (c) => {
  const postId = requirePostId();
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId missing' },
      400
    );
  }
  try {
    const body = await c.req.json<BuildRequest>();
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const r = await submitMonster(postId, username, {
      name: body.name ?? '',
      kaiju: body.kaiju ?? '',
      tint: body.tint ?? '',
      aura: body.aura ?? 'none',
      trait: body.trait ?? 'feral',
      sigil: body.sigil ?? '',
    });
    const newDeeds = r.ok ? await awardDeeds(username, { build: true }) : [];
    return c.json<BuildResponse>({
      type: 'build',
      ok: r.ok,
      message: r.message,
      monsterId: r.monsterId,
      queueCount: r.queueCount,
      newDeeds,
    });
  } catch (error) {
    console.error(`build error for ${postId}:`, error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Build failed' },
      400
    );
  }
});

api.get('/queue', async (c) => {
  const postId = requirePostId();
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId missing' },
      400
    );
  }
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const r = await getQueue(postId, username);
    return c.json<QueueResponse>({
      type: 'queue',
      entries: r.entries,
      hasVoted: r.hasVoted,
    });
  } catch (error) {
    console.error(`queue error for ${postId}:`, error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to load queue' },
      400
    );
  }
});

api.post('/vote', async (c) => {
  const postId = requirePostId();
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId missing' },
      400
    );
  }
  try {
    const body = await c.req.json<{ monsterId?: string }>();
    const monsterId = typeof body.monsterId === 'string' ? body.monsterId : '';
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const r = await castVote(postId, username, monsterId);
    const newDeeds = r.ok ? await awardDeeds(username, { vote: true }) : [];
    return c.json<VoteResponse>({
      type: 'vote',
      ok: r.ok,
      message: r.message,
      monsterId,
      votes: r.votes,
      newDeeds,
    });
  } catch (error) {
    console.error(`vote error for ${postId}:`, error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Vote failed' },
      400
    );
  }
});

/** Brag — post your raid result back into the thread (the flywheel). */
api.post('/brag', async (c) => {
  const postId = requirePostId();
  if (!postId) return c.json({ ok: false }, 400);
  try {
    const body = await c.req.json<{ text?: string }>();
    const text = (typeof body.text === 'string' ? body.text : '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (text.length < 4) return c.json({ ok: false }, 200);
    await reddit.submitComment({ id: postId as `t3_${string}`, text });
    return c.json({ ok: true }, 200);
  } catch (error) {
    console.error(`brag failed: ${error}`);
    return c.json({ ok: false }, 200);
  }
});
