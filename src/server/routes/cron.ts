import { Hono } from 'hono';
import { createPost } from '../core/post';

export const cron = new Hono();

/** 🌙 The game reposts itself — a fresh arena rises every week, so the
 *  subreddit generates its own content forever. */
cron.post('/weekly-arena', async (c) => {
  try {
    const post = await createPost();
    return c.json({ status: 'success', message: `weekly arena created: ${post.id}` }, 200);
  } catch (error) {
    console.error('weekly arena failed', error);
    return c.json({ status: 'error', message: 'weekly arena failed' }, 400);
  }
});
