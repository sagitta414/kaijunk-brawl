# KAIJUNK — Submission Package (Devpost deadline: July 15, 2026)

Everything below is ready to copy-paste. Items marked **[YOU]** need a human click.

---

## 1. Devpost Writeup

### Title
**KAIJUNK — the raid boss that lives in Reddit's comments**

### Tagline / Elevator pitch
Every night a player-forged monster rises over the city of Emberfall, warded by a
secret 3-rune sigil that another player designed. The community cracks the chant
together — from inside the game, or by literally replying `!fire` in the comments,
where the beast talks back.

### Inspiration
Reddit's superpower isn't graphics — it's *threads full of strangers arguing about
a shared problem*. We wanted a game where the comment section IS the battlefield:
a raid boss whose weakness is a secret, so the comments naturally fill with
theories, spoilers, and coordination. Then we went one further: you can cast your
hexes *as comments*, and the monster replies to you, in character.

### What it does
- **Nightly raid boss.** Each night a beast rises over Emberfall, warded by a
  secret ordered chant of 3 elemental runes. Cast hexes to find the sequence:
  a correct rune ignites in its summoning circle (resonance), the full chant
  SHATTERS the sigil for massive damage, and wrong guesses *feed* the beast.
- **THE HOOK — players design the boss.** In the Forge, you build a monster
  (body, color, aura, ability) **and set its secret sigil yourself**. The
  community votes which horror rises next. Every boss fight is one player's
  puzzle inflicted on everyone else.
- **Comment combat.** Reply `!fire`, `!frost`, `!void`… under the post and the
  beast answers in character — resonance, fizzles, feeding, and kill credit all
  work without ever opening the app. Each boss has a distinct comment voice
  based on its ability (a Berserk beast SCREAMS, a Colossal one barely notices you).
- **A living world.** Five procedurally generated districts burn night by night
  (a scarred map remembers every dawn lost). The moon visibly waxes over 8 nights;
  full blood moons triple legendary spawns. Escaped beasts return later —
  *with a grudge against the specific player who hurt them most.*
- **Retention loops, in fiction.** The Dawn Ritual (first hex each night = 3×),
  night streaks, coven ranks, a live "7 witches hunt tonight" candle count,
  the Witching Hour (final 5 minutes = 2× damage comeback window), a Trophy
  Wall of banished beasts with kill credit, and boss HP that scales to last
  night's actual turnout — so the game stays beatable for 2 players and
  challenging for 50. A scheduled job posts a fresh arena weekly: the subreddit
  generates its own content forever.

### How we built it
Devvit Web: Hono server + Redis for all shared state (boss HP is one shared pool
the whole community chips), Phaser 4 client at a fixed 800×1280 portrait design
resolution. The comment combat is a `CommentSubmit` trigger that parses hex
commands, applies the same server-authoritative combat rules as the app, and
replies via the Reddit API (with an invisible marker to prevent the bot casting
on its own replies). All art is CC0/OGA-BY (credited in-app); everything else —
the blood moon, the five district skylines, the summoning circle, the lightning —
is generated in code at runtime.

### The Phaser flex
Procedural everything: midpoint-displacement **lightning bolts** with forked
branches and triple-pass glow (ambient storms, storm-hex strikes, golden sigil-
shatter cracks), five seeded **district skyline generators** (cathedral quarter,
foundry, docks, old town, arcanum spires — same night = same skyline for everyone),
a canvas-painted **moon with real phases**, a rotating pseudo-3D **summoning
circle** whose element glyphs pass behind the boss, pointer **parallax** across
sky/city/fog layers, film grain + vignette grading, and a cinematic
letterboxed **title card** where each beast rises as a silhouette against the
blood moon before lightning reveals it.

### Challenges
- Making sigil progress feel fair across app AND comments (client-tracked in the
  app for anonymous players, server-tracked per-commenter, both validated server-side).
- Preventing the comment bot from replying to itself (invisible zero-width marker).
- Boss HP balance for communities of unknown size → participation-scaled HP.

### Accomplishments
A raid boss that lives in a Reddit thread, whose weakness was designed by another
player, that talks back in character, holds grudges, and dies with last words.

### What's next
Eclipse event nights, sigil scrying (spend your ultimate to interrogate the
chant), shareable witch cards, and cross-subreddit beast invasions.

### Prize categories to select
- **Best Experience That Will Keep People Coming Back** (Dawn Ritual, streaks,
  Witching Hour, moon cycle, lineage grudges, participation-scaled HP, weekly
  auto-arenas)
- **Best User-Generated Content / Contributions** (player-forged bosses with
  player-set secret sigils, community voting, infamy leaderboard, trophy wall
  kill credit, comment combat)
- **Best Use of Phaser** (procedural lightning, seeded district generators,
  moon phases, summoning circle, cinematic title cards — all runtime-generated)

---

## 2. App Listing (developers.reddit.com)

**App name:** KAIJUNK

**Short description (one-liner):**
Co-op nightly boss fights where players forge the monsters, set their secret
weaknesses, and the whole subreddit cracks the chant — even from the comments
with `!fire`.

**Full description:**
Every night a beast rises over Emberfall. It is warded by a SECRET SIGIL — three
elemental runes that must be cast in the right order. Cast hexes to find them:
correct runes ignite its summoning circle, the full chant shatters its ward for
massive damage, and wrong guesses feed it.

The twist: the monsters are forged by players. Design a horror in the Forge,
set its secret chant yourself, and rally votes to unleash it on everyone else.
Slay bosses for rank and glory; let one survive until dawn and its summoner
earns infamy while a district of the city burns — forever, on the map.

You don't even need to open the app: reply `!fire`, `!frost`, `!void` (and more)
under the post and the beast will answer you in character.

First hex each night strikes 3×. The last five minutes before dawn, everything
strikes 2×. The moon waxes toward blood moons. Escaped beasts come back holding
grudges. Light a candle — the coven hunts tonight.

**[YOU]** Also needed on the listing: app icon (I can generate one — ask me),
category selection, and clicking Publish → review.

---

## 3. Public demo post (pin this in the subreddit)

**Title:** KAIJUNK — every night a beast rises over Emberfall. Crack its sigil before dawn.

**First pinned comment (post it yourself under the arena):**
> New to the hunt? Three things:
> 1. Tap **JOIN THE HUNT** and cast hexes. When a rune ignites in the circle, that hex is part of the secret chant — find all 3 in order.
> 2. Too lazy to open the app? Just reply **!fire** (or !frost, !storm, !venom, !void, !blood, !light, !arcane) right here. The beast will answer.
> 3. Forge your own monster in the BUILD tab and set its secret sigil. If the coven votes for it, everyone fights YOUR puzzle.
>
> First hex each night strikes 3×. Dawn is a deadline. Good luck.

---

## 4. 60-second demo video — shot list

| # | Seconds | Shot |
|---|---------|------|
| 1 | 0–6 | The splash card in the feed: blood moon, live HP bar, ticking DAWN countdown. Cursor hovers JOIN THE HUNT. |
| 2 | 6–14 | Tap in → cinematic title card: letterbox bars, beast silhouette against the moon, lightning reveal, name slam. |
| 3 | 14–24 | Cast 2–3 hexes: a fizzle, then a rune IGNITES (resonance), then SIGIL SHATTERED with golden lightning cracks. |
| 4 | 24–32 | Kill the boss → DAWN BREAKS OVER EMBERFALL sun sequence → next night, DIFFERENT district skyline. |
| 5 | 32–42 | Switch to the comments: type `!fire`, show the beast replying in character with damage + HP. (Your money shot.) |
| 6 | 42–52 | The Forge: cycle a beast (spark bursts), set the secret sigil, MENACE fills, UNLEASH IT. Quick cut to the vote screen + scarred city map. |
| 7 | 52–60 | The Grimoire: trophy wall with mounted heads and "slain by u/…", then end card: **KAIJUNK — the beast lives in the comments.** |

Record at phone aspect ratio if possible (judges see it in feed). OBS or even a
phone screen-record is fine. No voiceover needed — captions per shot work.

---

## 5b. Subreddit dressing (paste into r/kaijunk_brawl_dev settings)

**Community description (500 chars max):**
> Every night a beast rises over Emberfall, warded by a secret sigil another
> player designed. Crack the chant together, banish it before dawn — or watch a
> district burn forever. Forge your own horror, set its secret, and unleash it
> on the coven. You can even fight from the comments: reply !fire and the beast
> answers. Light a candle. The hunt begins at nightfall.

**Welcome message / sidebar widget:**
> 🕯 New witch? Open the pinned arena post and tap JOIN THE HUNT — or just
> reply `!fire` under it and see what answers. First hex each night strikes 3×.

**Community appearance:** upload `icon_256.png` as the community icon so the
subreddit, the app listing, and the game share one face.

---

## 5c. App icon
Generated from the actual game art: `icon.png` (1024×1024) and `icon_256.png`
at the project root — beast silhouette against the blood moon over the burning
skyline. Use 1024 for the Devvit listing, 256 for the subreddit icon.

---

## 5. Final checklist

- [ ] **[YOU]** Make r/kaijunk_brawl_dev **public** (confirm — friends must comment without joining)
- [ ] **[YOU]** Test `!fire` in the comments on the arena post
- [ ] **[YOU]** Phone check: one full night played on your actual phone
- [ ] **[YOU]** 3–5 friends: forge, vote, comment-cast (populates leaderboards, trophies, thread)
- [ ] App icon → ask me to generate one
- [ ] **[YOU]** `npx devvit publish` / listing submission (I'll run the commands, you approve)
- [ ] **[YOU]** Record the 60s video per shot list
- [ ] **[YOU]** Devpost: create project, paste Section 1, upload video + 4–6 screenshots (splash, title card, sigil shatter, comment combat, forge, trophy wall), select the 3 prize categories, submit
- [ ] Screenshot tip: catch the Witching Hour (red pulsing sky) and a blood-moon night if you can — most dramatic frames in the game
