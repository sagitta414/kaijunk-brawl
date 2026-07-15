# KAIJUNK

**The raid boss that lives in Reddit's comments.**

Every night a player-forged monster rises over the city of Emberfall, warded by a
secret 3-rune sigil that *another player designed*. The community cracks the
chant together — from inside the game, or by literally replying `!fire` in the
comments, where the beast talks back in character.

Built for Reddit's **Games with a Hook** hackathon (Devvit Web + Phaser 4).

## How it plays

- **Crack the sigil.** Cast elemental hexes at tonight's beast. A correct rune
  ignites in its summoning circle (*resonance*); land all three in order to
  **shatter** its ward for massive damage. Wrong guesses *feed* it.
- **Forge the next horror.** Design a beast — body, color, aura, ability, and
  its **secret chant** — then rally votes. Every boss is one player's puzzle
  inflicted on everyone else.
- **Fight from the feed.** Reply `!fire`, `!frost`, `!storm`, `!venom`,
  `!void`, `!blood`, `!light`, or `!arcane` under the post. The beast replies
  with damage, resonance, and kill credit — no app needed.
- **Live in the world.** Five procedural districts burn night by night. The
  moon waxes toward blood moons (3× legendary spawns). Escaped beasts return
  holding grudges against the player who hurt them most. Banished ones get
  their heads mounted in the Grimoire, with last words.

## Retention, in fiction

Dawn Ritual (first hex each night = 3×) · Witching Hour (last 5 minutes = 2×) ·
night streaks and coven ranks · live "witches hunting tonight" count · boss HP
scaled to last night's actual turnout · weekly self-posting arenas.

## Tech

- **Platform:** Devvit Web — Hono server, Redis state, Reddit triggers
  (`CommentSubmit` powers comment combat), scheduler (weekly arenas)
- **Client:** Phaser 4 (800×1280 portrait, FIT-scaled)
- **Procedural:** midpoint-displacement lightning, five seeded district skyline
  generators, canvas-painted moon with real phases, pseudo-3D summoning circle,
  parallax layers, film-grain/vignette grade — all generated at runtime
- **State:** one shared HP pool per arena; sigil progress validated server-side
  for both app casts and comment casts

## Develop

```bash
npm install
npm run type-check   # tsc
npx eslint src       # lint
npm run build        # vite build (client + server)
npx devvit playtest <subreddit>
```

## Credits

- “Pixel Art RPG Monsters” — OGA-BY 3.0, and “Dragon — Fully Animated” by
  Cethiel — CC0 (OpenGameArt)
- Interface SFX — Kenney (CC0)
- “Loopable Dungeon Ambience” by JaggedStone — CC0 (OpenGameArt)
- Fonts: Metamorphous, New Rocker (OFL) · RPG Awesome icon font (OFL)

Everything else — code, backgrounds, moon, lightning, districts, UI — is
generated in code.
