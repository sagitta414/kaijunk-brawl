# 🚀 KAIJUNK — Ship It (2-day checklist)

Everything to get from "built" to "submitted," in order. Copy-paste blocks are
marked. Deadline: **July 15**. You do the browser-login bits; the commands are safe.

---

## ☐ STEP 1 — Deploy everything (10 min)

Run these in the `kaijunk` folder, one at a time:

```
npm run build
npx devvit upload
npx devvit publish
```

- `upload` pushes your latest code (the cipher, HP escalation, splash, all of it).
- `publish` makes the app reviewable/installable beyond your test sub. **Do this
  first — it can take a little while to go through review, so start the clock early.**
- If a browser window asks you to log in or confirm, that's expected.

---

## ☐ STEP 2 — Create the demo post (2 min)

1. Go to your public subreddit.
2. Mod tools / the "..." menu → **"New KAIJUNK arena."** It opens the post.
3. **Open the post once.** This auto-seeds the arena: a boss, 3 community monsters
   in the vote queue, and it auto-posts the prophecy comment. ✅
4. Post menu → **"KAIJUNK: re-tune the beast (heal to new HP)."** This applies your
   new HP/difficulty tuning to the beast that's already up.

---

## ☐ STEP 3 — Playtest on your phone (15 min) — THE important one

Open the post on your phone and confirm:

- [ ] A **wrong hex** does almost nothing ("-1 chant broken").
- [ ] Casting the runes in order **lights them up** and a full spell **shatters the
      sigil** for a big hit.
- [ ] The **prophecy strip** reads "SIGIL — … cast in the RIGHT ORDER."
- [ ] Text is readable on your screen (this is where small-font issues show up).
- [ ] Reply `!fire` (or any element) **in the comments** → the beast replies within
      a few seconds.
- [ ] As HP drops past 75/50/25%, the beast **taunts the thread** (a new comment).
- [ ] The **splash** (the card in the feed) looks good — beast, runes, title, HP bar.

**If anything feels off, tell me the specifics and I'll fix it before you submit.**

---

## ☐ STEP 4 — Warm it up + pin the intro (5 min)

1. Play one full night: crack the sigil, banish the beast. This populates the **Hall
   of banished beasts** and the leaderboard, so a judge landing cold sees a living
   community, not an empty arena.
2. Post this as a top-level comment, then **pin it**:

> 👹 **KAIJUNK — the coven hunts as one.**
> The whole subreddit shares ONE beast tonight. Its health is our health.
>
> 🔮 **The catch:** every beast is sealed by a **secret 3-rune spell**. Mashing barely scratches it — you have to **crack the chant**. The prophecy above names the three runes… but not the order. Find the order, cast it, and **shatter the ward** for massive damage. Guess wrong and the beast *feeds on broken chants and heals.*
>
> ⚔️ **Two ways to play, no download:**
> • Open the game and tap runes — your circle lights up when you hit the right one (hot/cold).
> • Or fight from this thread — **reply `!fire` `!frost` `!storm` `!venom` `!void` `!blood` `!light` `!arcane`**.
>
> 🧪 **Contribute:** forge your OWN beast (with its own secret spell) in BUILD and **vote** beasts into the arena.
>
> 🌙 A new beast rises every night. **Comment the order once you crack it — help the coven.**

---

## ☐ STEP 5 — Screenshots (10 min)

Screen-record a fight on your phone, then save these 5 frames (first one = your
gallery thumbnail if you don't use the key art):

1. Beast looming + full HP bar + prophecy strip (**hero shot**)
2. A **SIGIL SHATTERED** moment with the FX firing
3. The **comment thread** showing a `!fire` reply + the beast's reply (most Reddit-y)
4. The **Build** screen (forging a monster — proves user contributions)
5. The **momentum meter / first-solver banner** (the community layer)

---

## ☐ STEP 6 — Fill out Devpost (15 min) — all answers below

**Project name:**
```
KAIJUNK
```

**Tagline / elevator pitch (166 chars):**
```
One subreddit, one monster, one shared health bar—sealed by a secret spell. Mashing does nothing. Crack the cipher together in the comments and banish it before dawn.
```

**Built With (add each as a tag):**
```
devvit, reddit, typescript, phaser, redis, hono, vite, node.js, web-audio-api, html, css
```

**Story:** paste the whole contents of `DEVPOST_KAIJUNK.md` (it's already formatted
in Markdown — Inspiration / What it does / How we built it / Challenges /
Accomplishments / What we learned / What's next).

**Image gallery:** upload your **key art** (splash) as the first/thumbnail image,
then the 5 gameplay screenshots from Step 5.

**Links:**
- **App listing:** your app's page on `developer.reddit.com` (Devpost calls this the
  app link).
- **Demo post:** the URL of the arena post from Step 2 (this is what judges play).

---

## ☐ STEP 7 (optional, high-value) — 45-sec demo video

Screen-record on your phone, narrate or caption these beats:

1. (0–6s) Open post. Beast + full HP + prophecy. *"The whole subreddit shares one monster."*
2. (6–14s) Wrong rune → "-1 chant broken." *"Mashing barely scratches it…"*
3. (14–26s) Cast the 3 runes in order → **SIGIL SHATTERED**, big hit. *"…you crack its secret spell."*
4. (26–34s) Comment `!void` → beast replies. *"Fight from the comments, too."*
5. (34–42s) Flash the BUILD + VOTE tabs. *"The beasts are made by the community."*
6. (42–45s) Banish it → new beast rises. *"A new cipher every night."*

Upload to YouTube (unlisted is fine) and paste the link into Devpost's video field.

---

## ☐ STEP 8 — Submit + final check (5 min)

- [ ] Devpost story, tagline, built-with, images, links all filled.
- [ ] Open the **demo post URL in an incognito window** (logged out) to confirm a
      stranger can load and play it.
- [ ] Hit **Submit** on Devpost.
- [ ] (Optional) Fill out Reddit's developer-satisfaction survey — there's a Best
      Feedback prize for it.

---

## Reminders
- Nothing we built this session is live until **Step 1**.
- **Rotate the exposed ElevenLabs API key** if you haven't — treat it as compromised.
- If you have time after KAIJUNK is fully submitted, WORDFALL and One Tower are
  built and could each follow this same checklist.
