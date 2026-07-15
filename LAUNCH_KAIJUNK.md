# KAIJUNK — Launch Package 🔮👹

Everything you need to ship KAIJUNK as your flagship submission. Work top to bottom.

---

## 1. The demo post — copy/paste

**Post title** (pick one):
- `KAIJUNK — crack the beast's secret sigil before dawn 🔮`
- `A monster wards itself with a hidden 3-rune chant. The whole sub must crack it before dawn.`

**Pinned intro comment** (post this yourself under the demo post, then hit "pin"):

> 👹 **KAIJUNK — the coven hunts as one.**
> The whole subreddit shares ONE beast tonight. Its health is our health; we bring it down together.
>
> 🔮 **The catch:** every beast is warded by a **secret 3-rune sigil**. Mashing hexes barely scratches it — you have to **crack the chant**. The prophecy above names the three runes… but not the order. Find the order, cast it, and **shatter the ward** for massive damage. Guess wrong and the beast *feeds on your broken chants and heals.*
>
> ⚔️ **How to play** — two ways, no download:
> • Open the game and tap runes; your summoning circle lights up when you hit the right one (hot/cold).
> • Or fight straight from this thread — **reply `!fire` `!frost` `!storm` `!venom` `!void` `!blood` `!light` `!arcane`** to cast a hex from the comments.
>
> 🧪 **Contribute:** forge your OWN beast (with your own secret sigil) in the BUILD tab and **vote** beasts into the arena. The monsters you fight are made by the coven.
>
> 🌙 A new beast rises every night. Keep a streak, collect the Coven's Deeds, and don't let it see dawn.
>
> **Comment the order once you crack it — help the coven.**

---

## 2. Launch runbook (do these in order, in the `kaijunk` folder)

> You handle the browser-login steps; the commands are safe to run.

1. **Deploy the latest build (with the new cipher tuning):**
   ```
   npx devvit upload
   ```
2. **Publish the app so judges can reach it:**
   ```
   npx devvit publish
   ```
   (Follow any browser prompt. This makes your app listing reviewable.)
3. **Create the demo post:** on your public subreddit, use the mod menu → **"New KAIJUNK arena."** It opens the post.
4. **Open the post once.** This auto-seeds the arena: flagship boss + 3 community monsters in the vote queue + it auto-posts the prophecy comment. ✅
5. **Apply the new tuning to that boss:** post menu → **"KAIJUNK: re-tune the beast (heal to new HP)."** (Only needed if the arena was created before your latest upload — safe to run anyway.)
6. **Warm it up for judges (5 min):** play one night through — crack the sigil, banish the beast. This populates the **Hall of banished beasts** + the leaderboard, so a judge landing cold sees a living community, not an empty arena.
7. **Post + pin** the intro comment from section 1.
8. **Sanity check on your phone:** wrong hex = tiny "chant broken"; correct runes light the circle; shattering the sigil = big hit; the prophecy strip reads "SIGIL — … cast in the RIGHT ORDER." If a fresh person can crack tonight's order in a minute, you're good.

**Submit to Devpost:** the app listing link (developer.reddit.com) + the demo post link.

---

## 3. Devpost writeup

**Tagline:**
> A whole subreddit hunts one monster a night — and the only way to kill it is to *crack its secret spell together.*

### Inspiration
Reddit is at its best when a thread turns into a room full of strangers solving one thing at once. We wanted a game where the **comment section is the game** — not a leaderboard bolted onto a solo toy. So we built a raid boss whose health bar is shared by the entire community, then hid the win condition behind a puzzle no single tap can brute-force: a secret spell the coven has to decode together, in the comments, before dawn.

### What it does
Every night a monster descends on the town of Emberfall. Its HP is a single pool shared by everyone on the post. But it's warded by a **secret 3-rune sigil** — an ordered chant of elemental hexes. A prophecy names the three runes; the *order* is the secret. Casting a wrong rune does almost nothing (and if the coven flails, the beast feeds on the broken chants and heals). Cast the runes in the right order and you **shatter the sigil for massive damage.** Your summoning circle lights up rune-by-rune as you get warm — a hot/cold deduction loop you can solve solo, but crack far faster as a group sharing the order in the comments.

You don't even need to open the game: **reply `!fire`, `!void`, etc. to cast a hex straight from the thread.** And the monsters themselves are **user-generated** — anyone can forge a beast (with its own secret sigil) in the Build tab and vote it into the arena. Banish tonight's horror and the next one — often a community creation — rises immediately, with a new cipher.

### How it's built
- **Devvit Web** — a Hono server + **Phaser 4.2** client rendered in the post, backed by **Redis** for the shared arena state (one HP pool, one nightly sigil, leaderboards, the Hall of banished beasts, per-witch streaks/XP/deeds).
- **Realtime** — every hex the coven casts lands on every open screen live, so a busy arena *feels* like a raid.
- **Comment-combat** — a CommentSubmit trigger parses `!hex` replies and routes them into the same damage pipeline, turning the thread itself into a control surface.
- **Phaser 4.2 Filters** — displacement, glow, slow-mo on the sigil shatter, procedural lightning, and a hand-authored monster renderer that recolors a shared kaiju roster per creature.
- **Deterministic nightly content** — the district skyline, blood-moon cycle, and each beast's sigil are seeded from the night number, so the whole subreddit faces the exact same puzzle.

### Challenges
The hardest problem was making a communal game **not feel basic**. Our first version let you chip the boss with any hex — which quietly turned it into a clicker. We rebuilt the economy so *cracking the cipher is the entire game*: a wrong hex is a wasted breath, a completed chant is a wallop, and mindless mashing actively heals the beast. Balancing that against a lone visitor who still needs a fair, solvable puzzle meant leaning on the prophecy (it narrows the answer to one of six orderings) plus rune-by-rune hot/cold feedback — so it's tractable alone and electric as a group.

### What's next
Boss modifiers that change the cipher rules (reversed chants, longer sigils on blood moons), coven-vs-coven arenas across subreddits, and seasonal legendary beasts forged from the highest-voted community creations.

### Why it fits the prizes
- **Hook:** a brand-new cipher every night, streaks, and a deadline before dawn — a reason to come back and a reason to check what the coven cracked while you slept.
- **User Contributions:** the monsters *and their secret spells* are built and voted in by players; the comment thread is where the puzzle gets solved.
- **Retention:** nightly rotation, streaks, the Dawn Ritual (your first hex each night strikes 3×), and a "what happened while you were away" recap.
- **Phaser:** filter-driven combat FX, realtime raid feedback, and a procedural monster renderer.

---

## 4. 45-second demo video script

> Screen-record on your phone. Narrate or caption.

1. **(0–6s)** Open the post. Beast looming, HP bar full, prophecy strip visible. Caption: *"The whole subreddit shares one monster."*
2. **(6–14s)** Tap a wrong rune → "-1 chant broken," a nudge flashes. Caption: *"Mashing barely scratches it…"*
3. **(14–26s)** Read the prophecy, cast the three runes in order, circle lights up rune by rune → **SIGIL SHATTERED**, big hit, slow-mo. Caption: *"…you have to crack its secret spell."*
4. **(26–34s)** Cut to a comment: reply `!void` → the beast replies. Caption: *"Fight from the comments, too."*
5. **(34–42s)** Flash the BUILD tab forging a monster + the VOTE tab. Caption: *"The beasts are made by the community."*
6. **(42–45s)** Banish the beast → new horror rises. Caption: *"A new cipher every night."*

---

*Repeat this pattern for WORDFALL and One Tower once KAIJUNK is live.*
