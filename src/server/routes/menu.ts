import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, reddit } from '@devvit/web/server';
import { createPost } from '../core/post';
import { castFromComment, replyToComment, retuneArena } from '../core/arena';

export const menu = new Hono();

/** One-click self-test of the comment-combat loop (moderator, per post).
 *  Stage 1 proves the game pipeline directly; stage 2 posts an UNMARKED
 *  comment containing a hex — if the CommentSubmit trigger is wired, the
 *  beast replies to it within seconds. */
menu.post('/test-comment', async (c) => {
  try {
    const postId = context.postId ?? '';
    if (!postId || !postId.startsWith('t3_')) {
      return c.json<UiResponse>({ showToast: 'no post context' }, 200);
    }
    // stage 1: direct pipeline (arena + cast + reply text)
    const direct = await castFromComment(postId, 'coven-self-test', 'fire');
    // stage 2: trigger routing — an unmarked comment the trigger should catch
    const probe = await reddit.submitComment({
      id: postId as `t3_${string}`,
      text: 'The coven tests the wards: !frost',
    });
    if (direct && probe?.id) {
      // also verify the reply path against the probe comment itself
      await replyToComment(probe.id, `⚙ pipeline check: the beast hears. (direct cast said: "${direct.slice(0, 80)}…")`);
    }
    const verdict = direct
      ? 'Pipeline OK — now watch the !frost comment: if the beast replies to it, the trigger works too.'
      : 'NO ARENA on this post — open the game here once, then re-run the test.';
    return c.json<UiResponse>({ showToast: verdict }, 200);
  } catch (error) {
    console.error('test-comment failed', error);
    return c.json<UiResponse>({ showToast: 'self-test crashed — check logs' }, 200);
  }
});

/** Re-tune the current beast to the live HP curve and heal it to full — so a
 *  tuning change takes effect on the beast you're already fighting. */
menu.post('/retune', async (c) => {
  try {
    const postId = context.postId ?? '';
    if (!postId || !postId.startsWith('t3_')) {
      return c.json<UiResponse>({ showToast: 'no post context' }, 200);
    }
    const { maxHp } = await retuneArena(postId);
    return c.json<UiResponse>({ showToast: `The beast swells with new life — ${maxHp} HP. Reopen to fight it.` }, 200);
  } catch (error) {
    console.error('retune failed', error);
    return c.json<UiResponse>({ showToast: 'retune crashed — check logs' }, 200);
  }
});

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create post',
      },
      400
    );
  }
});
