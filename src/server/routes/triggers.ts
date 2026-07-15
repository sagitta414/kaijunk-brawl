import { Hono } from 'hono';
import type { OnAppInstallRequest, OnCommentSubmitRequest, TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';
import { isElement } from '../../shared/content';
import { castFromComment, replyToComment, BOT_MARK } from '../core/arena';

export const triggers = new Hono();

/** map friendly aliases → canonical element ids for comment casting */
const ALIAS: Record<string, string> = {
  fire: 'fire', flame: 'fire', burn: 'fire',
  frost: 'frost', ice: 'frost', freeze: 'frost',
  storm: 'storm', lightning: 'storm', thunder: 'storm', bolt: 'storm',
  venom: 'venom', poison: 'venom', toxic: 'venom',
  void: 'void', dark: 'void', shadow: 'void',
  blood: 'blood', bleed: 'blood',
  light: 'light', sun: 'light', holy: 'light',
  arcane: 'arcane', magic: 'arcane', mystic: 'arcane',
};

/** Pull the first `!hex` command from a comment body → canonical element id. */
const parseHex = (body: string): string | null => {
  const m = body.toLowerCase().match(/!([a-z]+)/);
  if (!m) return null;
  const word = m[1] ?? '';
  const el = ALIAS[word] ?? word;
  return isElement(el) ? el : null;
};

// 🩸 THE MOONSHOT — the beast lives in the comment section. Reply `!fire` etc.
triggers.post('/on-comment', async (c) => {
  try {
    const input = await c.req.json<OnCommentSubmitRequest>();
    const comment = input.comment;
    const body = comment?.body ?? '';
    const postId = comment?.postId ?? '';
    const author = comment?.author ?? 'anonymous';
    console.log(`on-comment: post=${postId} author=${author} body=${JSON.stringify(body.slice(0, 60))}`);

    // ignore our own bot comments (prevents an infinite self-casting loop)
    if (!body || body.includes(BOT_MARK)) {
      console.log('on-comment: skip bot/empty');
      return c.json<TriggerResponse>({ status: 'success', message: 'skip: bot/empty' }, 200);
    }
    const element = parseHex(body);
    if (!element || !postId) {
      console.log(`on-comment: skip no-hex (parsed=${element ?? 'null'})`);
      return c.json<TriggerResponse>({ status: 'success', message: 'skip: no hex' }, 200);
    }

    const reply = await castFromComment(postId, author, element);
    console.log(`on-comment: cast ${element} -> reply ${reply ? `len=${reply.length}` : 'EMPTY (no arena?)'}`);
    if (reply && comment?.id) await replyToComment(comment.id, reply);
    return c.json<TriggerResponse>({ status: 'success', message: reply ? 'hex cast' : 'skip: no arena' }, 200);
  } catch (error) {
    console.error(`on-comment error: ${error}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'comment cast failed' }, 400);
  }
});

triggers.post('/on-app-install', async (c) => {
  try {
    const post = await createPost();
    const input = await c.req.json<OnAppInstallRequest>();

    return c.json<TriggerResponse>(
      {
        status: 'success',
        message: `Post created in subreddit ${context.subredditName} with id ${post.id} (trigger: ${input.type})`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: 'Failed to create post',
      },
      400
    );
  }
});
