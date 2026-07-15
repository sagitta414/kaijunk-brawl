import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { ATTACKS, findAttack, findTrait, findTint, ULT_CHARGE_HITS, COMBO_LEN } from '../../shared/content';
import type { InitResponse, AttackResponse, PublicMonster } from '../../shared/api';
import { ACHIEVEMENTS, type Achievement } from '../../shared/achievements';
import {
  C,
  DESIGN_W,
  DESIGN_H,
  FONT,
  FONT_DISPLAY,
  RA_FONT,
  HEX_GLYPH,
  hexStr,
  chunkyText,
  paintBackground,
  buildNav,
  flashBanner,
  floatText,
  panel,
  button,
} from '../ui';
import { connectRealtime, disconnectRealtime } from '@devvit/web/client';
import { renderKaiju, type MonsterView } from '../monster';
import { playSfx, startMusic } from '../sfx';
import { playElementSound } from '../elemSfx';

/** A hex landing somewhere in the world, mirrored to every open screen. */
type LiveCast = {
  t: string;
  u: string;
  e: string;
  hp: number;
  mx: number;
  brk: boolean;
  def: boolean;
  feed?: boolean;
};

const BOSS_Y = 524;
const BOSS_SIZE = 330;
const BAR_W = 660;
const BAR_H = 42;
const BAR_Y = 776;
const ULT_Y = 866;
// the summoning circle — an elliptical arcane ring at the beast's feet
const SIGIL_CY = 664;
const SIGIL_RX = 252;
const SIGIL_RY = 58;

const ATTACK_ACCENT: Record<string, number> = {
  fire: C.dangerNum,
  frost: C.skyNum,
  storm: C.yellowNum,
  venom: C.limeNum,
  void: C.grapeNum,
  blood: C.pinkNum,
  light: 0xffd76a,
  arcane: C.indigoNum,
};

/** Per-element tint for the brief impact screen-flash. */
const ELEM_FLASH: Record<string, number> = {
  fire: 0xff5a1c,
  frost: 0xbfe6ff,
  storm: 0xbcd0ff,
  venom: 0x7ba84f,
  void: 0x3a1050,
  blood: 0x8a1020,
  light: 0xffe9a8,
  arcane: 0x9a5cd6,
};

type AttackBtn = {
  container: Phaser.GameObjects.Container;
  draw: (highlight: boolean) => void;
  accent: number;
};

type Pt = { x: number; y: number };

/** Districts of Emberfall — the beast strikes a different one each night. */
type DistrictKind = 'spires' | 'foundry' | 'docks' | 'oldtown' | 'towers';
const DISTRICTS: ReadonlyArray<{ name: string; kind: DistrictKind }> = [
  { name: 'the Cathedral Quarter', kind: 'spires' },
  { name: 'the Foundry', kind: 'foundry' },
  { name: 'the Drowned Docks', kind: 'docks' },
  { name: 'Old Town', kind: 'oldtown' },
  { name: 'the Arcanum Spires', kind: 'towers' },
];

// shown once per page load
let tutorialShown = false;

export class Brawl extends Scene {
  private boss: PublicMonster | null = null;
  private view: MonsterView | null = null;
  private hp = 100;
  private maxHp = 100;
  private busy = false;
  private revealing = false;
  private resonance = 0;
  private riddle: string[] = [];
  private prophecyText: Phaser.GameObjects.Text | undefined = undefined;
  private runes: Phaser.GameObjects.Arc[] = [];
  private runeRings: Phaser.GameObjects.Arc[] = [];
  private runeHints: Phaser.GameObjects.Text[] = [];
  private enraged = false;
  private rageOverlay: Phaser.GameObjects.Rectangle | undefined = undefined;

  private barValue = 100;
  private barG!: Phaser.GameObjects.Graphics;
  private barGhostG!: Phaser.GameObjects.Graphics;
  private barText!: Phaser.GameObjects.Text;
  private dayText!: Phaser.GameObjects.Text;
  private narrator!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private combo = 0;
  private comboEvent?: Phaser.Time.TimerEvent;
  private attackBtns: Record<string, AttackBtn> = {};
  private energy = 0;
  private ultReady = false;
  private ultG!: Phaser.GameObjects.Graphics;
  private ultLabel!: Phaser.GameObjects.Text;
  private dawnText!: Phaser.GameObjects.Text;
  private progressText!: Phaser.GameObjects.Text;
  private deadlineAt = 0;
  private lastRank = '';
  private champion = '';
  private username = '';
  private tutorialOpen = false;
  private tutStep = 0;
  private tutHint: Phaser.GameObjects.Container | undefined = undefined;
  private hunters = 0;
  private grudge = '';
  // The Coven's Deeds (achievements)
  private deeds = new Set<string>();
  private deedBtnText: Phaser.GameObjects.Text | undefined = undefined;
  private deedToastY = 0;
  // the raid, made visible: sigils shattered tonight (shared momentum)
  private shatters = 0;
  private momentumText: Phaser.GameObjects.Text | undefined = undefined;
  private witchingOn = false;
  private witchOverlay: Phaser.GameObjects.Rectangle | undefined = undefined;
  /** the runes I've confirmed so far this chant (client mirror of server logic) */
  private castChant: string[] = [];
  /** the full chant I cracked — remembered in the sockets until it re-wards */
  private knownChant: string[] = [];

  // parallax layers — sky drifts least, fog (nearest) drifts most
  private skyLayer: Phaser.GameObjects.Container | undefined = undefined;
  private cityLayer: Phaser.GameObjects.Container | undefined = undefined;
  private fogLayer: Phaser.GameObjects.Container | undefined = undefined;
  private parX = 0;
  private builtDay = -1;
  private districtName = '';

  // summoning circle
  private circleG!: Phaser.GameObjects.Graphics;
  private circleBase = 0;
  private orbitGlyphs: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('Brawl');
  }

  init() {
    this.boss = null;
    this.view = null;
    this.busy = false;
    this.revealing = false;
    this.resonance = 0;
    this.riddle = [];
    this.prophecyText = undefined;
    this.runes = [];
    this.runeRings = [];
    this.runeHints = [];
    this.enraged = false;
    this.rageOverlay = undefined;
    this.combo = 0;
    this.energy = 0;
    this.ultReady = false;
    this.attackBtns = {};
    this.skyLayer = undefined;
    this.cityLayer = undefined;
    this.fogLayer = undefined;
    this.parX = 0;
    this.builtDay = -1;
    this.districtName = '';
    this.circleBase = 0;
    this.orbitGlyphs = [];
    this.tutorialOpen = false;
    this.tutStep = 0;
    this.tutHint = undefined;
    this.hunters = 0;
    this.grudge = '';
    this.witchingOn = false;
    this.witchOverlay = undefined;
    this.castChant = [];
    this.knownChant = [];
  }

  create() {
    startMusic(); // the night ambience — starts on the first user gesture
    paintBackground(this);
    this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x000000, 0.34).setDepth(-8);
    this.buildCity(0); // placeholder district until /init tells us the night
    buildNav(this, 'Brawl');
    this.buildStaticUi();
    // distant storms — REAL procedural lightning splits the sky
    this.time.addEvent({
      delay: 9000,
      loop: true,
      callback: () => {
        if (Math.random() < 0.45) this.skyLightning();
      },
    });
    void this.loadArena();
    if (!tutorialShown) {
      tutorialShown = true;
      this.showTutorial();
    }
  }

  override update() {
    // pointer parallax — the world leans away from your hand, giving depth
    const p = this.input.activePointer;
    const t = Phaser.Math.Clamp(p.worldX / DESIGN_W - 0.5, -0.5, 0.5);
    this.parX = Phaser.Math.Linear(this.parX, t, 0.045);
    this.skyLayer?.setX(this.parX * -10);
    this.cityLayer?.setX(this.parX * -22);
    this.fogLayer?.setX(this.parX * -38);
  }

  /** Interactive tutorial — a short intro, then a GUIDED first cast. The
   *  player learns resonance by doing it, not by reading a wall of text. */
  private showTutorial() {
    this.tutorialOpen = true;
    const cx = DESIGN_W / 2;
    const overlay = this.add.container(0, 0).setDepth(3000);
    const bg = this.add.rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x05040c, 0.9).setInteractive();
    const card = panel(this, cx, 560, 660, 400, C.panelNum, 28, C.grapeNum, 0.98);
    const title = chunkyText(this, cx, 424, 'THE HUNT', 42, '#ffd76a').setFontFamily(FONT_DISPLAY);
    title.setShadow(0, 3, 'rgba(120,40,10,0.85)', 12, false, true);
    const body = this.add
      .text(
        cx,
        556,
        [
          'Each night a beast rises over Emberfall,',
          'warded by a SECRET SIGIL —',
          'three runes that must be cast in order.',
          '',
          'Crack the chant. Banish it before dawn.',
        ].join('\n'),
        { fontFamily: FONT, fontSize: '22px', color: C.white, align: 'center', lineSpacing: 6 }
      )
      .setOrigin(0.5);
    body.setShadow(0, 2, 'rgba(0,0,0,0.5)', 4, false, true);
    const btn = button(this, cx, 692, 360, 82, 'BEGIN THE HUNT', C.pinkNum, () => {
      this.tutorialOpen = false;
      overlay.destroy();
      this.tutStepCast();
    }, 26, C.white);
    overlay.add([bg, card, title, body, btn.container]);
  }

  /** Step 2: point at the rune buttons and wait for the first real cast. */
  private tutStepCast() {
    this.tutStep = 1;
    const hint = this.add.container(0, 0).setDepth(2900);
    const pill = panel(this, DESIGN_W / 2, 912, 540, 38, 0x1a1226, 19, 0xffd76a, 0.96);
    const txt = chunkyText(this, DESIGN_W / 2, 912, 'Cast your first hex — tap any rune below', 19, '#ffd76a');
    hint.add([pill, txt]);
    this.tweens.add({ targets: hint, alpha: 0.55, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tutHint = hint;
  }

  /** Step 3: explain what their first cast actually did. */
  private tutStepResult(hit: boolean) {
    const cx = DESIGN_W / 2;
    const overlay = this.add.container(0, 0).setDepth(3000);
    const bg = this.add.rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x05040c, 0.55).setInteractive();
    const card = panel(this, cx, 300, 680, 330, C.panelNum, 24, hit ? C.limeNum : C.grapeNum, 0.98);
    const title = chunkyText(this, cx, 186, hit ? 'A RUNE IGNITED!' : 'IT FIZZLED', 32, hit ? C.lime : '#ffd76a').setFontFamily(FONT_DISPLAY);
    const lines = hit
      ? [
          'Look at the summoning circle — a rune lit up.',
          'That hex IS part of the secret chant!',
          '',
          'Now find rune 2. Wrong hexes reset',
          'your runes — and FEED the beast.',
        ]
      : [
          'That rune isn’t the opening of the chant.',
          'Keep casting — when a rune IGNITES in the',
          'summoning circle, you’ve found the start.',
          '',
          'Careful: wrong hexes FEED the beast.',
        ];
    const body = this.add
      .text(cx, 300, lines.join('\n'), { fontFamily: FONT, fontSize: '20px', color: C.white, align: 'center', lineSpacing: 5 })
      .setOrigin(0.5);
    body.setShadow(0, 2, 'rgba(0,0,0,0.5)', 4, false, true);
    const tip = chunkyText(this, cx, 398, 'You can even cast from the comments — reply  !fire', 18, C.dim);
    const btn = button(this, cx, 508, 300, 76, 'HUNT ON', C.pinkNum, () => overlay.destroy(), 25, C.white);
    overlay.add([bg, card, title, body, tip, btn.container]);
  }

  /** Emberfall by district — each night the beast strikes a different part
   *  of the city. The skyline is generated deterministically from the night
   *  number, so the whole coven sees the same district. */
  private buildCity(day: number) {
    if (this.builtDay === day) return;
    this.builtDay = day;
    // tear down last night's district (and every looping tween on it)
    const nuke = (c: Phaser.GameObjects.Container | undefined) => {
      if (!c) return;
      c.each((child: Phaser.GameObjects.GameObject) => this.tweens.killTweensOf(child));
      c.destroy();
    };
    nuke(this.skyLayer);
    nuke(this.cityLayer);
    nuke(this.fogLayer);

    const district = DISTRICTS[((day % DISTRICTS.length) + DISTRICTS.length) % DISTRICTS.length]!;
    const kind = district.kind;
    this.districtName = district.name;

    // seeded RNG (mulberry32) — the same night always renders the same skyline
    let seed = (day * 7919 + 13) | 0;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const BASE = 672; // ground line — the beast's feet stand here
    // negative depths: always beneath the HUD, in front of the base gradient
    const sky = this.add.container(0, 0).setDepth(-7);
    const city = this.add.container(0, 0).setDepth(-6);
    const fog = this.add.container(0, 0).setDepth(-5);
    this.skyLayer = sky;
    this.cityLayer = city;
    this.fogLayer = fog;

    // ——— stars ———
    for (let i = 0; i < 42; i++) {
      const star = this.add.circle(rnd() * DESIGN_W, 90 + rnd() * 330, 0.8 + rnd() * 1.1, 0xdfe6ff, 0.25 + rnd() * 0.55);
      sky.add(star);
      if (i % 3 === 0) {
        this.tweens.add({ targets: star, alpha: 0.1, duration: 900 + rnd() * 1600, yoyo: true, repeat: -1, delay: rnd() * 2000, ease: 'Sine.easeInOut' });
      }
    }

    // ——— THE BLOOD MOON ———
    const moonX = DESIGN_W / 2;
    const moonY = 368;
    const R = 118;
    // the moon waxes over 8 nights — every 8th night it is FULL and blood-red
    const illum = ((day % 8) + 1) / 8;
    sky.add(
      this.add
        .image(moonX, moonY, 'softglow')
        .setDisplaySize(R * 3.6, R * 3.6)
        .setTint(0xb1402e)
        .setAlpha(0.25 + illum * 0.35)
    );
    const moon = this.add.image(moonX, moonY, 'moon').setDisplaySize(R * 2, R * 2).setAlpha(0.95);
    sky.add(moon);
    this.tweens.add({ targets: moon, alpha: { from: 0.95, to: 0.86 }, duration: 4200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (illum < 1) {
      // phase shadow — a dark disc slides off the moon as the cycle waxes
      sky.add(this.add.circle(moonX - illum * 2.3 * R, moonY, R * 1.03, 0x0d0a1a, 0.92));
    }
    const beam = this.add.graphics();
    beam.fillGradientStyle(0xe6bd92, 0xe6bd92, 0xe6bd92, 0xe6bd92, 0.06, 0.06, 0, 0);
    beam.fillRect(moonX - 110, moonY, 220, BASE - moonY + 20);
    sky.add(beam);
    for (let i = 0; i < 3; i++) {
      const cy = moonY - 55 + i * 56 + rnd() * 20;
      const cw = 220 + rnd() * 130;
      const cloud = this.add.ellipse(-cw, cy, cw, 24 + rnd() * 18, 0x120a20, 0.5);
      sky.add(cloud);
      this.tweens.add({ targets: cloud, x: DESIGN_W + cw, duration: 26000 + rnd() * 18000, delay: rnd() * 12000, repeat: -1, ease: 'Linear' });
    }

    // ——— horizon glow, tinted by district ———
    const horizon = kind === 'foundry' ? 0xc22a10 : kind === 'towers' ? 0x5a2a8c : kind === 'docks' ? 0x3a2c48 : 0x9c2412;
    sky.add(this.add.image(DESIGN_W / 2, BASE + 10, 'softglow').setDisplaySize(980, 560).setTint(horizon).setAlpha(0.8));
    sky.add(this.add.image(DESIGN_W / 2, BASE + 30, 'softglow').setDisplaySize(620, 340).setTint(kind === 'towers' ? 0x8a5cf5 : 0xff5a1c).setAlpha(0.35));

    // ——— distant hazy skyline, kept below the moon ———
    const far = this.add.graphics();
    sky.add(far);
    far.fillStyle(0x171030, 0.85);
    let fx = -10;
    while (fx < DESIGN_W + 10) {
      const fw = 22 + rnd() * 28;
      const fh = 70 + rnd() * 80;
      far.fillRect(fx, BASE - 26 - fh, fw, fh + 26);
      fx += fw + 6 + rnd() * 22;
    }

    // ——— the district skyline ———
    const g = this.add.graphics();
    city.add(g);
    const WINS: Record<DistrictKind, { w: number; h: number; color: number; chance: number; sx: number; sy: number }> = {
      spires: { w: 5, h: 12, color: 0xffb04c, chance: 0.22, sx: 16, sy: 24 },
      foundry: { w: 13, h: 5, color: 0xff5a24, chance: 0.5, sx: 22, sy: 26 },
      docks: { w: 6, h: 7, color: 0xbfd4e8, chance: 0.13, sx: 18, sy: 22 },
      oldtown: { w: 6, h: 8, color: 0xffc06a, chance: 0.4, sx: 15, sy: 19 },
      towers: { w: 5, h: 13, color: 0xa87cff, chance: 0.2, sx: 15, sy: 26 },
    };
    const win = WINS[kind];
    const BODY: Record<DistrictKind, [number, number]> = {
      spires: [0x0c0918, 0x140d24],
      foundry: [0x140808, 0x1c0e0a],
      docks: [0x0a0e16, 0x101624],
      oldtown: [0x120c1e, 0x0c0814],
      towers: [0x0e0a20, 0x160f2e],
    };
    const [colA, colB] = BODY[kind];

    let bx = -20;
    while (bx < DESIGN_W + 20) {
      let bw: number;
      let bh: number;
      if (kind === 'spires') { bw = 40 + rnd() * 34; bh = 110 + rnd() * 200; }
      else if (kind === 'foundry') { bw = 70 + rnd() * 60; bh = 60 + rnd() * 90; }
      else if (kind === 'docks') { bw = 80 + rnd() * 70; bh = 50 + rnd() * 70; }
      else if (kind === 'oldtown') { bw = 30 + rnd() * 20; bh = 55 + rnd() * 80; }
      else { bw = 26 + rnd() * 18; bh = 150 + rnd() * 170; }
      const top = BASE - bh;
      g.fillStyle(rnd() < 0.5 ? colA : colB, 1);
      g.fillRect(bx, top, bw, bh);

      // district rooftops
      if (kind === 'spires' && rnd() < 0.6) {
        g.fillTriangle(bx + bw / 2, top - 30 - rnd() * 40, bx + 2, top + 1, bx + bw - 2, top + 1);
      } else if (kind === 'oldtown' || kind === 'docks') {
        g.fillTriangle(bx + bw / 2, top - 12 - rnd() * 16, bx - 2, top + 1, bx + bw + 2, top + 1);
      } else if (kind === 'foundry' && rnd() < 0.7) {
        const chW = 10 + rnd() * 8;
        const chX = bx + 8 + rnd() * Math.max(4, bw - 24);
        const chH = 40 + rnd() * 50;
        g.fillRect(chX, top - chH, chW, chH);
        const smoke = this.add.circle(chX + chW / 2, top - chH, 10 + rnd() * 8, 0x2b2536, 0.5);
        city.add(smoke);
        this.tweens.add({ targets: smoke, y: top - chH - 180 - rnd() * 120, scale: 2.4, alpha: 0, duration: 3800 + rnd() * 2400, repeat: -1, ease: 'Sine.easeOut' });
      } else if (kind === 'towers') {
        // a glowing arcane beacon crowns each tower
        const oc = rnd() < 0.5 ? 0xa855f7 : 0x38bdf8;
        city.add(this.add.image(bx + bw / 2, top - 8, 'softglow').setDisplaySize(46, 46).setTint(oc).setAlpha(0.7));
        const orb = this.add.circle(bx + bw / 2, top - 8, 4, oc, 0.95);
        city.add(orb);
        this.tweens.add({ targets: orb, alpha: 0.4, duration: 800 + rnd() * 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      // war damage — a chipped corner
      if (rnd() < 0.3) {
        g.fillStyle(0x0b0e1a, 1);
        g.fillTriangle(bx, top, bx + bw * 0.5, top, bx, top + bh * 0.3);
      }
      // windows aligned to each building
      for (let wy = top + 14; wy < BASE - 10; wy += win.sy) {
        for (let wx = bx + 8; wx < bx + bw - 8; wx += win.sx) {
          if (rnd() < win.chance) {
            const lit = rnd() < 0.7;
            city.add(this.add.rectangle(wx, wy, win.w, win.h, lit ? win.color : 0x241c30, lit ? 0.95 : 0.8));
          }
        }
      }
      bx += bw + (kind === 'oldtown' ? 2 : 4) + rnd() * 8;
    }

    // ——— the district's landmark ———
    const lg = this.add.graphics();
    city.add(lg);
    lg.fillStyle(0x0d0918, 1);
    if (kind === 'spires') {
      // the great cathedral — nave, twin spires, a burning rose window
      const cx0 = 140 + rnd() * 380;
      const cwid = 130;
      const ch = 200;
      lg.fillRect(cx0, BASE - ch, cwid, ch);
      lg.fillTriangle(cx0 + cwid / 2, BASE - ch - 54, cx0 + 8, BASE - ch + 1, cx0 + cwid - 8, BASE - ch + 1);
      lg.fillRect(cx0 - 18, BASE - ch - 40, 26, ch + 40);
      lg.fillRect(cx0 + cwid - 8, BASE - ch - 40, 26, ch + 40);
      lg.fillTriangle(cx0 - 5, BASE - ch - 92, cx0 - 18, BASE - ch - 39, cx0 + 8, BASE - ch - 39);
      lg.fillTriangle(cx0 + cwid + 5, BASE - ch - 92, cx0 + cwid - 8, BASE - ch - 39, cx0 + cwid + 18, BASE - ch - 39);
      const rose = this.add.circle(cx0 + cwid / 2, BASE - ch + 44, 17, 0xff9a3c, 0.85);
      city.add(rose);
      this.tweens.add({ targets: rose, alpha: 0.5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (kind === 'docks') {
      // harbor cranes looming over the warehouses
      for (let i = 0; i < 2; i++) {
        const cx0 = 120 + rnd() * 520;
        const mastH = 170 + rnd() * 60;
        const jib = 90 + rnd() * 50;
        const dir = rnd() < 0.5 ? 1 : -1;
        lg.lineStyle(6, 0x0a0e18, 1);
        lg.lineBetween(cx0, BASE, cx0, BASE - mastH);
        lg.lineBetween(cx0, BASE - mastH, cx0 + jib * dir, BASE - mastH + 14);
        lg.lineStyle(2, 0x0a0e18, 1);
        lg.lineBetween(cx0, BASE - mastH - 16, cx0 + jib * dir, BASE - mastH + 14);
        lg.lineBetween(cx0 + jib * dir, BASE - mastH + 14, cx0 + jib * dir, BASE - mastH + 60);
      }
    } else if (kind === 'oldtown') {
      // the clocktower, its face still lit
      const cx0 = 150 + rnd() * 480;
      lg.fillRect(cx0, BASE - 250, 42, 250);
      lg.fillTriangle(cx0 + 21, BASE - 292, cx0 - 4, BASE - 249, cx0 + 46, BASE - 249);
      const face = this.add.circle(cx0 + 21, BASE - 222, 13, 0xffd76a, 0.9);
      city.add(face);
      const hands = this.add.graphics();
      hands.lineStyle(2, 0x241c30, 1);
      hands.lineBetween(cx0 + 21, BASE - 222, cx0 + 21, BASE - 231);
      hands.lineBetween(cx0 + 21, BASE - 222, cx0 + 27, BASE - 220);
      city.add(hands);
    }

    // thin rubble ground line (kept shallow so it never dims the HUD below)
    city.add(this.add.rectangle(DESIGN_W / 2, BASE + 30, DESIGN_W, 60, 0x080511, 0.85));

    // fires flickering along the skyline
    const fireCount = kind === 'foundry' ? 9 : kind === 'docks' ? 3 : 6;
    for (let i = 0; i < fireCount; i++) {
      const fireX = 40 + rnd() * (DESIGN_W - 80);
      const flame = this.add.circle(fireX, BASE - 8, 10 + rnd() * 10, 0xff7a1c, 0.55);
      city.add(flame);
      this.tweens.add({ targets: flame, scaleY: 1.5, scaleX: 0.7, alpha: 0.25, duration: 300 + rnd() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // embers drifting up
    for (let i = 0; i < 14; i++) {
      const ex = rnd() * DESIGN_W;
      const ey = BASE + rnd() * 60;
      const em = this.add.circle(ex, ey, 1.5 + rnd() * 2.5, 0xffb04c, 0.8);
      city.add(em);
      this.tweens.add({ targets: em, y: ey - 400 - rnd() * 300, x: ex + (rnd() * 90 - 45), alpha: 0, duration: 3000 + rnd() * 2400, repeat: -1, ease: 'Sine.easeIn' });
    }

    // ——— low fog banks (the Docks drown in it) ———
    const fogCount = kind === 'docks' ? 4 : 3;
    const fogAlpha = kind === 'docks' ? 0.16 : 0.1;
    for (let i = 0; i < fogCount; i++) {
      const fy = 596 + i * 30;
      const fw = 460 + rnd() * 220;
      const bank = this.add.ellipse(rnd() * DESIGN_W, fy, fw, 74, 0x241a3a, fogAlpha);
      fog.add(bank);
      this.tweens.add({ targets: bank, x: `+=${120 + rnd() * 120}`, duration: 9000 + rnd() * 6000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  // ————————— PROCEDURAL LIGHTNING (midpoint-displacement bolts) —————————

  /** Recursive midpoint displacement — a naturally jagged bolt path. */
  private boltPoints(x1: number, y1: number, x2: number, y2: number, displace: number): Pt[] {
    let pts: Pt[] = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    let d = displace;
    while (d > 5) {
      const next: Pt[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        next.push(a, {
          x: (a.x + b.x) / 2 + (Math.random() - 0.5) * d,
          y: (a.y + b.y) / 2 + (Math.random() - 0.5) * d,
        });
      }
      next.push(pts[pts.length - 1]!);
      pts = next;
      d /= 2;
    }
    return pts;
  }

  /** Paint a bolt with a triple-pass glow (wide haze → color → white core). */
  private drawBolt(points: Pt[], color: number, depth = 1490) {
    const g = this.add.graphics().setDepth(depth);
    const pass = (w: number, c: number, a: number) => {
      g.lineStyle(w, c, a);
      g.beginPath();
      const first = points[0];
      if (!first) return;
      g.moveTo(first.x, first.y);
      for (const p of points) g.lineTo(p.x, p.y);
      g.strokePath();
    };
    pass(11, color, 0.16);
    pass(5, color, 0.42);
    pass(2, 0xffffff, 0.95);
    this.tweens.add({
      targets: g,
      alpha: { from: 1, to: 0 },
      duration: 85,
      yoyo: true,
      repeat: 2,
      onComplete: () => g.destroy(),
    });
  }

  /** Ambient storm — a bolt rips from the clouds down into the skyline. */
  private skyLightning() {
    const x1 = 80 + Math.random() * (DESIGN_W - 160);
    const pts = this.boltPoints(x1, 30, x1 + (Math.random() * 220 - 110), 430 + Math.random() * 170, 95);
    this.drawBolt(pts, 0xbcd0ff, 4);
    // a forked branch
    const mid = pts[Math.floor(pts.length / 2)];
    if (mid) this.drawBolt(this.boltPoints(mid.x, mid.y, mid.x + (Math.random() * 180 - 90), mid.y + 130, 55), 0xbcd0ff, 4);
    const f = this.add.rectangle(DESIGN_W / 2, 300, DESIGN_W, 620, 0xbcd0ff, 0).setDepth(4);
    this.tweens.add({ targets: f, alpha: 0.2, duration: 60, yoyo: true, repeat: 1, onComplete: () => f.destroy() });
  }

  /** A bolt called down onto the beast itself (storm casts, reveals, ults). */
  private strikeBeast(color = 0xbcd0ff) {
    const x = DESIGN_W / 2 + (Math.random() * 140 - 70);
    const pts = this.boltPoints(x, 0, DESIGN_W / 2, BOSS_Y - 50, 110);
    this.drawBolt(pts, color, 1490);
    const mid = pts[Math.floor(pts.length / 2)];
    if (mid) this.drawBolt(this.boltPoints(mid.x, mid.y, mid.x + (Math.random() * 160 - 80), mid.y + 120, 60), color, 1490);
    this.cameras.main.flash(120, 180, 190, 255);
  }

  /** The sigil SHATTERS — golden cracks of lightning burst out of the beast. */
  private shatterCracks() {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.6;
      const len = 180 + Math.random() * 130;
      this.drawBolt(
        this.boltPoints(DESIGN_W / 2, BOSS_Y, DESIGN_W / 2 + Math.cos(a) * len, BOSS_Y + Math.sin(a) * len, 70),
        0xf2e28a,
        1495
      );
    }
  }

  // ————————————————— STATIC HUD —————————————————

  private buildStaticUi() {
    // stat chips: night counter + dawn countdown
    panel(this, 185, 124, 250, 48, C.panelDarkNum, 24, C.whiteNum, 0.7);
    this.dayText = chunkyText(this, 185, 124, 'NIGHT —', 22, C.yellow);
    panel(this, 615, 124, 300, 48, C.panelDarkNum, 24, C.dangerNum, 0.75);
    this.dawnText = chunkyText(this, 615, 124, 'DAWN —:—', 22, C.white);

    // personal progression line
    this.progressText = chunkyText(this, DESIGN_W / 2, 164, '', 19, C.dim);

    // 🔮 THE PROPHECY — the riddle, visible in-game. Names tonight's three
    // warding hexes (order hidden); tap for the full omen.
    this.buildProphecy();

    // dawn countdown tick
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickDawn() });

    // narrator — one concise line (beast name + ability)
    this.narrator = this.add
      .text(DESIGN_W / 2, 200, 'Summoning tonight’s beast…', {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: C.white,
        align: 'center',
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5);
    this.narrator.setShadow(0, 2, 'rgba(0,0,0,0.6)', 6, false, true);

    // combo (hidden until built up)
    this.comboText = chunkyText(this, DESIGN_W / 2, 262, '', 46, C.yellow).setAlpha(0).setDepth(8);

    // HP bar (no label — it's self-evident)
    const track = this.add.graphics();
    track.fillStyle(C.inkNum, 0.55);
    track.fillRoundedRect(DESIGN_W / 2 - BAR_W / 2 - 4, BAR_Y - BAR_H / 2 - 4, BAR_W + 8, BAR_H + 8, (BAR_H + 8) / 2);
    this.barGhostG = this.add.graphics();
    this.barG = this.add.graphics();
    // notches over the bar — the fight reads in fifths
    const tickG = this.add.graphics().setDepth(4);
    tickG.lineStyle(2, C.inkNum, 0.35);
    for (let i = 1; i < 5; i++) {
      const tx = DESIGN_W / 2 - BAR_W / 2 + (BAR_W / 5) * i;
      tickG.lineBetween(tx, BAR_Y - BAR_H / 2 + 7, tx, BAR_Y + BAR_H / 2 - 7);
    }
    this.barText = chunkyText(this, DESIGN_W / 2, BAR_Y, '—', 24, C.white);
    this.barText.setDepth(5);

    this.buildSigilCircle();
    this.buildUltimate();
    this.buildAttackButtons();
    this.buildDeedButton();
    this.buildMomentum();
    this.buildBragButton();
  }

  /* ---------------------- the raid, made visible ------------------------- */

  /** A glowing pill under the HP bar: how many wards the coven has shattered
   *  tonight — shared momentum everyone can feel building. */
  private buildMomentum() {
    const cx = DESIGN_W / 2;
    const y = 814;
    panel(this, cx, y, 452, 34, C.panelDarkNum, 17, C.yellowNum, 0.72);
    this.momentumText = chunkyText(this, cx, y, '', 17, C.yellow).setDepth(6);
    this.updateMomentum(false);
  }

  private updateMomentum(bump: boolean) {
    if (!this.momentumText) return;
    const t =
      this.shatters <= 0
        ? '🔓 the ward is uncracked — be the first'
        : `🔓 ${this.shatters} ward${this.shatters === 1 ? '' : 's'} shattered tonight`;
    this.momentumText.setText(t).setColor(this.shatters > 0 ? C.yellow : C.dim);
    if (bump) {
      this.momentumText.setScale(1);
      this.tweens.add({ targets: this.momentumText, scale: 1.22, duration: 130, yoyo: true, ease: 'Back.easeOut' });
    }
  }

  /** ⭐ You were the FIRST to crack tonight's ward — a coven-wide moment. */
  private celebrateFirstSolver() {
    playSfx('sfx_shatter', 0.7);
    this.megaFlash();
    this.cameras.main.flash(360, 255, 214, 120);
    flashBanner(this, '⭐ FIRST TO READ THE STARS ⭐', '#ffd76a');
    this.time.delayedCall(360, () => flashBanner(this, 'You cracked the ward first — tell the coven the order!', C.yellow));
    this.emojiBurst(DESIGN_W / 2, BOSS_Y, ['⭐', '🔮', '✨', '🌟'], 20);
  }

  /** 📣 A styled brag button (bottom-right, mirroring mute) — rally the thread. */
  private buildBragButton() {
    const x = DESIGN_W - 40;
    const y = 1214;
    const bg = this.add.circle(x, y, 21, C.panelDarkNum, 0.85).setStrokeStyle(1.5, C.yellowNum, 0.4).setDepth(2950);
    const icon = this.add.text(x, y, '📣', { fontFamily: FONT, fontSize: '20px' }).setOrigin(0.5).setDepth(2951);
    bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      this.tweens.add({ targets: icon, scale: 0.85, duration: 70, yoyo: true });
      void this.postBrag();
    });
  }

  private async postBrag() {
    if (!this.username || this.username === 'anonymous' || !this.boss) {
      flashBanner(this, 'log in to rally the coven', C.dim);
      return;
    }
    const beast = this.boss.name;
    const text =
      this.shatters > 0
        ? `⚔️ u/${this.username} is hunting **${beast}** — ${this.shatters} ward${this.shatters === 1 ? '' : 's'} cracked and counting. Reply \`!fire\` \`!void\` … to help banish it before dawn. 🔮`
        : `⚔️ u/${this.username} is hunting **${beast}** — its secret sigil is still uncracked. Read the prophecy and reply \`!fire\` \`!void\` … to join the coven before dawn. 🔮`;
    flashBanner(this, 'rallying the coven…', C.yellow);
    try {
      const res = await fetch('/api/brag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const ok = res.ok && ((await res.json()) as { ok?: boolean }).ok;
      flashBanner(this, ok ? 'posted to the thread ✓ — the coven gathers' : 'the thread stayed silent', ok ? C.lime : C.danger);
    } catch {
      flashBanner(this, 'the thread stayed silent', C.danger);
    }
  }

  /* --------------------------- The Coven's Deeds -------------------------- */

  private buildDeedButton() {
    const x = 395;
    const y = 124;
    panel(this, x, y, 120, 44, C.panelDarkNum, 22, C.yellowNum, 0.78);
    this.deedBtnText = chunkyText(this, x, y, '❦ 0/16', 18, C.yellow).setDepth(6);
    const zone = this.add.zone(x, y, 126, 48).setInteractive({ useHandCursor: true }).setDepth(7);
    zone.on('pointerdown', () => this.showDeeds());
    this.updateDeedBtn();
  }

  private updateDeedBtn() {
    if (!this.deedBtnText) return;
    this.deedBtnText.setText(`❦ ${this.deeds.size}/${ACHIEVEMENTS.length}`);
  }

  /** The Coven's Deeds — every rite, earned or waiting. Play to collect them. */
  private showDeeds() {
    const cx = DESIGN_W / 2;
    const o = this.add.container(0, 0).setDepth(1960);
    o.add(this.add.rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x05030a, 0.93).setInteractive());
    o.add(panel(this, cx, DESIGN_H / 2, 744, 1160, C.panelNum, 26, C.yellowNum, 0.96));
    o.add(chunkyText(this, cx, 118, "❦ THE COVEN'S DEEDS", 34, C.yellow).setFontFamily(FONT_DISPLAY));
    o.add(chunkyText(this, cx, 160, `${this.deeds.size} of ${ACHIEVEMENTS.length} rites earned`, 18, C.dim));
    ACHIEVEMENTS.forEach((a, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = cx - 180 + col * 360;
      const y = 210 + row * 106;
      const has = this.deeds.has(a.id);
      o.add(panel(this, x, y, 344, 94, has ? 0x241a2e : 0x0d0a14, 16, has ? C.yellowNum : C.whiteNum, has ? 0.96 : 0.5));
      o.add(this.add.text(x - 152, y - 24, has ? a.name : '??? — unearned', { fontFamily: FONT_DISPLAY, fontSize: '19px', fontStyle: 'bold', color: has ? C.yellow : '#5a5060' }).setOrigin(0, 0.5));
      o.add(this.add.text(x - 152, y + 15, has ? a.desc : 'a rite yet to be performed', { fontFamily: FONT, fontSize: '14px', color: has ? C.white : '#4a4250', wordWrap: { width: 300 }, lineSpacing: -1 }).setOrigin(0, 0.5));
      o.add(this.add.text(x + 154, y - 26, has ? '✓' : '·', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: has ? C.lime : '#4a4250' }).setOrigin(1, 0.5));
    });
    o.add(chunkyText(this, cx, DESIGN_H - 96, 'every deed is shared across all of Emberfall — fight on', 16, C.dim));
    o.add(chunkyText(this, cx, DESIGN_H - 66, 'tap anywhere to close', 15, C.dim));
    o.setInteractive(new Phaser.Geom.Rectangle(0, 0, DESIGN_W, DESIGN_H), Phaser.Geom.Rectangle.Contains);
    o.once('pointerdown', () => o.destroy());
  }

  private handleNewDeeds(ids: string[]) {
    const fresh = ids.filter((id) => !this.deeds.has(id));
    ids.forEach((id) => this.deeds.add(id));
    this.updateDeedBtn();
    fresh.forEach((id, k) => {
      const a = ACHIEVEMENTS.find((t) => t.id === id);
      if (a) this.time.delayedCall(k * 900, () => this.deedToast(a));
    });
  }

  private deedToast(a: Achievement) {
    playSfx('sfx_reso', 0.5);
    this.time.delayedCall(150, () => playSfx('sfx_shatter', 0.35));
    const y = 320 + this.deedToastY;
    this.deedToastY += 98;
    this.time.delayedCall(3600, () => {
      this.deedToastY = Math.max(0, this.deedToastY - 98);
    });
    const c = this.add.container(DESIGN_W + 380, y).setDepth(2000);
    const g = this.add.graphics();
    g.fillStyle(0x160f22, 0.98);
    g.fillRoundedRect(-182, -42, 364, 84, 18);
    g.lineStyle(3, C.yellowNum, 0.9);
    g.strokeRoundedRect(-182, -42, 364, 84, 18);
    c.add(g);
    c.add(this.add.text(-158, -16, '❦ DEED EARNED', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: C.yellow }).setOrigin(0, 0.5));
    c.add(this.add.text(-158, 14, a.name, { fontFamily: FONT_DISPLAY, fontSize: '22px', fontStyle: 'bold', color: C.white }).setOrigin(0, 0.5));
    this.tweens.add({ targets: c, x: DESIGN_W - 210, duration: 540, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, x: DESIGN_W + 400, duration: 500, delay: 3050, ease: 'Cubic.easeIn', onComplete: () => c.destroy() });
  }

  /** 🔮 The persistent prophecy strip — the riddle, always visible in-game. */
  private buildProphecy() {
    const y = 230;
    panel(this, DESIGN_W / 2, y, 700, 42, 0x160f26, 21, 0xb98cf0, 0.9);
    this.prophecyText = this.add
      .text(DESIGN_W / 2, y, '', {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#d9c2ff',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)
      .setDepth(6);
    const zone = this.add.zone(DESIGN_W / 2, y, 700, 46).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => this.showProphecyOverlay());
    this.renderProphecy();
  }

  /** Update the strip from the current sigil's clues (order hidden). */
  private renderProphecy() {
    if (!this.prophecyText) return;
    if (this.riddle.length === 0) {
      this.prophecyText.setText('🔮 the prophecy has not yet been spoken');
      return;
    }
    this.prophecyText.setText(`🔮 SIGIL — ${this.riddle.join(' · ')} — cast in the RIGHT ORDER to shatter it · tap`);
  }

  /** The full omen — the riddle plus how to break the sigil. */
  private showProphecyOverlay() {
    if (this.riddle.length === 0) return;
    const cx = DESIGN_W / 2;
    const o = this.add.container(0, 0).setDepth(70);
    const dim = this.add
      .rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x05040c, 0.84)
      .setInteractive();
    o.add(dim);
    o.add(panel(this, cx, DESIGN_H / 2, 660, 470, 0x160f26, 26, 0xb98cf0, 0.98));
    o.add(chunkyText(this, cx, DESIGN_H / 2 - 190, 'THE PROPHECY', 34, '#d9c2ff'));
    o.add(
      chunkyText(this, cx, DESIGN_H / 2 - 148, 'Three hexes ward the beast — decode them,', 18, C.dim)
    );
    o.add(chunkyText(this, cx, DESIGN_H / 2 - 124, 'then cast them in the RIGHT ORDER.', 18, C.dim));
    this.riddle.forEach((clue, i) => {
      const y = DESIGN_H / 2 - 70 + i * 62;
      o.add(panel(this, cx, y, 520, 50, 0x0d0a18, 16, 0xb98cf0, 0.5));
      o.add(this.add.text(cx - 232, y, '✦', { fontFamily: FONT, fontSize: '24px', color: '#b98cf0' }).setOrigin(0.5));
      o.add(
        this.add
          .text(cx - 196, y, clue, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: C.white })
          .setOrigin(0, 0.5)
      );
    });
    o.add(chunkyText(this, cx, DESIGN_H / 2 + 150, 'the order is the secret — find it in the fight', 19, C.yellow));
    o.add(chunkyText(this, cx, DESIGN_H / 2 + 196, 'tap anywhere to close', 18, C.dim));
    dim.on('pointerdown', () => o.destroy());
  }

  /** The SUMMONING CIRCLE — a rotating arcane ellipse at the beast's feet.
   *  All 8 element glyphs orbit it in perspective (passing behind the beast);
   *  the 3 secret sigil runes are sockets carved into its front arc. */
  private buildSigilCircle() {
    this.circleG = this.add.graphics().setDepth(5);
    this.drawCircle(0);

    // orbiting element glyphs — pseudo-3D: nearer = bigger, brighter, in front
    this.orbitGlyphs = ATTACKS.map((a) =>
      this.add
        .text(0, 0, HEX_GLYPH[a.id] ?? '?', { fontFamily: RA_FONT, fontSize: '23px', color: '#cbaaff' })
        .setOrigin(0.5)
    );
    this.tweens.addCounter({
      from: 0,
      to: Math.PI * 2,
      duration: 26000,
      repeat: -1,
      onUpdate: (tw) => this.layoutOrbit(tw.getValue() ?? 0),
    });
    this.layoutOrbit(0);

    // the three rune sockets on the front arc
    this.runes = [];
    this.runeRings = [];
    const angles = [(55 * Math.PI) / 180, Math.PI / 2, (125 * Math.PI) / 180];
    for (let i = 0; i < COMBO_LEN; i++) {
      const a = angles[i] ?? Math.PI / 2;
      const rx = DESIGN_W / 2 + Math.cos(a) * SIGIL_RX;
      const ry = SIGIL_CY + Math.sin(a) * SIGIL_RY;
      this.add.image(rx, ry, 'softglow').setDisplaySize(88, 88).setTint(C.grapeNum).setAlpha(0.4).setDepth(6);
      const ring = this.add.circle(rx, ry, 20, C.inkNum, 0.78).setStrokeStyle(3, C.grapeNum, 0.8).setDepth(7);
      const lit = this.add.circle(rx, ry, 17, C.grapeNum, 0).setDepth(7);
      // an unknown rune waiting to be discovered
      const hint = this.add
        .text(rx, ry, '?', { fontFamily: FONT_DISPLAY, fontSize: '19px', color: '#9a86c8' })
        .setOrigin(0.5)
        .setDepth(8);
      this.runeHints.push(hint);
      this.runeRings.push(ring);
      this.runes.push(lit);
    }
  }

  private layoutOrbit(base: number) {
    const n = this.orbitGlyphs.length || 1;
    this.orbitGlyphs.forEach((g, i) => {
      const a = base + (i / n) * Math.PI * 2;
      const s = Math.sin(a); // 1 = nearest point of the ellipse
      const near = (s + 1) / 2;
      g.setPosition(DESIGN_W / 2 + Math.cos(a) * SIGIL_RX, SIGIL_CY + s * SIGIL_RY);
      g.setScale(0.7 + 0.45 * near);
      g.setAlpha(0.3 + 0.5 * near);
      g.setDepth(s > 0 ? 7 : 5); // in front of the beast on the near arc, behind on the far arc
    });
  }

  /** Redraw the circle; brightness = base glow (sigil progress) + pulse. */
  private drawCircle(extra: number) {
    const g = this.circleG;
    if (!g) return;
    const glow = Math.min(1, this.circleBase + extra);
    g.clear();
    g.fillStyle(C.grapeNum, 0.05 + glow * 0.09);
    g.fillEllipse(DESIGN_W / 2, SIGIL_CY, SIGIL_RX * 2, SIGIL_RY * 2);
    g.lineStyle(2.5, C.grapeNum, 0.45 + glow * 0.55);
    g.strokeEllipse(DESIGN_W / 2, SIGIL_CY, SIGIL_RX * 2, SIGIL_RY * 2);
    g.lineStyle(1.5, C.grapeNum, 0.28 + glow * 0.4);
    g.strokeEllipse(DESIGN_W / 2, SIGIL_CY, SIGIL_RX * 2 * 0.78, SIGIL_RY * 2 * 0.78);
    // radial tick marks — the circle reads as an arcane instrument
    g.lineStyle(1.5, C.grapeNum, 0.22 + glow * 0.3);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      g.lineBetween(
        DESIGN_W / 2 + ca * SIGIL_RX * 0.985,
        SIGIL_CY + sa * SIGIL_RY * 0.985,
        DESIGN_W / 2 + ca * SIGIL_RX * 1.05,
        SIGIL_CY + sa * SIGIL_RY * 1.05
      );
    }
  }

  private pulseCircle() {
    this.tweens.addCounter({
      from: 0.85,
      to: 0,
      duration: 480,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => this.drawCircle(tw.getValue() ?? 0),
    });
  }

  /** Light the caller's runes up to their current progress through the sigil. */
  private setSigil(progress: number, pop = false) {
    this.runes.forEach((r, i) => {
      // clear any in-flight tween so scales/fills never drift or stack
      this.tweens.killTweensOf(r);
      r.setScale(1);
      const on = i < progress;
      r.setFillStyle(C.grapeNum, on ? 1 : 0);
      // socket hint: the cracked chant is remembered; unknowns show '?'
      const hint = this.runeHints[i];
      if (hint) {
        const known = this.knownChant[i];
        if (known) {
          hint
            .setFontFamily(RA_FONT)
            .setFontSize(20)
            .setText(HEX_GLYPH[known] ?? '?')
            .setColor(hexStr(ATTACK_ACCENT[known] ?? C.grapeNum));
          hint.setAlpha(on ? 0 : 1);
        } else {
          hint.setFontFamily(FONT_DISPLAY).setFontSize(19).setText('?').setColor('#9a86c8');
          hint.setAlpha(on ? 0 : 0.85);
        }
      }
      if (on && pop && i === progress - 1) {
        r.setScale(1.5);
        this.tweens.add({ targets: r, scale: 1, duration: 240, ease: 'Back.easeOut' });
      }
    });
    this.resonance = progress;
    this.circleBase = (progress / COMBO_LEN) * 0.5;
    if (pop) this.pulseCircle();
    else this.drawCircle(0);
  }

  /** Flash the runes red — a wrong hex broke the chant (no movement = no drift). */
  private flashResist() {
    this.runeRings.forEach((ring) => ring.setStrokeStyle(3, C.dangerNum, 1));
    this.time.delayedCall(220, () => {
      this.runeRings.forEach((ring) => ring.setStrokeStyle(3, C.grapeNum, 0.8));
    });
  }

  private buildUltimate() {
    const cx = DESIGN_W / 2;
    this.ultG = this.add.graphics();
    this.ultLabel = chunkyText(this, cx, ULT_Y, '', 21, C.white);
    this.ultLabel.setDepth(5);
    const hit = this.add.rectangle(cx, ULT_Y, 660, 50, 0xffffff, 0).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => {
      if (this.ultReady && !this.busy) {
        this.tweens.add({ targets: this.ultLabel, scale: 0.9, duration: 60, yoyo: true });
        void this.onAttack('ultimate', cx, ULT_Y);
      }
    });
    this.drawUlt();
  }

  private drawUlt() {
    const w = 660;
    const h = 50;
    const cx = DESIGN_W / 2;
    const g = this.ultG;
    if (!g) return;
    g.clear();
    g.fillStyle(C.inkNum, 0.6);
    g.fillRoundedRect(cx - w / 2, ULT_Y - h / 2, w, h, h / 2);
    g.lineStyle(1.5, C.grapeNum, 0.35);
    g.strokeRoundedRect(cx - w / 2, ULT_Y - h / 2, w, h, h / 2);
    const ratio = Math.min(1, this.energy / ULT_CHARGE_HITS);
    // no fill at zero energy — a min-width pill reads as a stray blob
    if (this.energy > 0 || this.ultReady) {
      const col = this.ultReady ? C.yellowNum : C.grapeNum;
      g.fillStyle(col, this.ultReady ? 1 : 0.85);
      g.fillRoundedRect(cx - w / 2 + 3, ULT_Y - h / 2 + 3, Math.max(h - 6, (w - 6) * ratio), h - 6, (h - 6) / 2);
    }
    if (this.ultReady) {
      g.lineStyle(3, C.yellowNum, 1);
      g.strokeRoundedRect(cx - w / 2, ULT_Y - h / 2, w, h, h / 2);
    }
    this.ultLabel
      ?.setText(this.ultReady ? '⚡ UNLEASH ULTIMATE ⚡' : `ULTIMATE  ${this.energy}/${ULT_CHARGE_HITS}`)
      .setColor(this.ultReady ? C.ink : this.energy > 0 ? C.white : C.dim);
  }

  private tickDawn() {
    if (!this.dawnText || !this.deadlineAt) return;
    const ms = Math.max(0, this.deadlineAt - Date.now());
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    this.dawnText.setText(ms > 0 ? `DAWN ${m}:${String(s).padStart(2, '0')}` : 'DAWN BREAKS…');
    const urgent = ms > 0 && ms < 5 * 60000;
    this.dawnText.setColor(urgent ? C.danger : C.white);
    if (ms === 0) {
      // dawn passed — next tap resolves the escape server-side
      this.dawnText.setColor(C.danger);
    }
    // 🌙 THE WITCHING HOUR — the last 5 minutes: 2× damage, blood in the sky
    if (urgent && !this.witchingOn) {
      this.witchingOn = true;
      flashBanner(this, 'THE WITCHING HOUR — every hex strikes 2×!', C.danger);
      playSfx('sfx_spawn', 0.4);
      const ov = this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x8a1020, 0).setDepth(2);
      this.witchOverlay = ov;
      this.tweens.add({ targets: ov, alpha: 0.14, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: this.dawnText, scale: 1.12, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (!urgent && this.witchingOn) {
      // a new night began — stand down
      this.witchingOn = false;
      if (this.witchOverlay) {
        this.tweens.killTweensOf(this.witchOverlay);
        this.witchOverlay.destroy();
        this.witchOverlay = undefined;
      }
      this.tweens.killTweensOf(this.dawnText);
      this.dawnText.setScale(1);
    }
  }

  private applyProgress(p: { xp: number; rank: string; streak: number; streakBumped: boolean }) {
    const streakBit = p.streak > 1 ? ` · ${p.streak}-night streak` : '';
    const champBit = this.champion ? `   ·   ★ u/${this.champion}` : '';
    // the candle count — you are not hunting alone
    const huntBit =
      this.hunters > 1 ? `   ·   ${this.hunters} witches hunt tonight` : this.hunters === 1 ? '   ·   you hunt alone' : '';
    this.progressText.setText(`${p.rank}${streakBit}${champBit}${huntBit}`);
    if (p.streakBumped && p.streak > 1) {
      flashBanner(this, `🔥 ${p.streak}-NIGHT STREAK!`, C.yellow);
    }
    if (this.lastRank && p.rank !== this.lastRank) {
      flashBanner(this, `🎖 RANK UP — ${p.rank.toUpperCase()}!`, C.lime);
      this.emojiBurst(DESIGN_W / 2, 400, ['🎖', '✨', '⭐'], 10);
    }
    this.lastRank = p.rank;
  }

  /** Charge the ultimate. Correct combo work charges it; mashing does not.
   *  gain: sigil shatter = big, resonance = small, wrong = none. */
  private updateEnergy(gain: number, isUlt: boolean) {
    if (isUlt) {
      this.energy = 0;
      this.ultReady = false;
    } else if (gain > 0) {
      this.energy = Math.min(ULT_CHARGE_HITS, this.energy + gain);
      if (this.energy >= ULT_CHARGE_HITS && !this.ultReady) {
        this.ultReady = true;
        flashBanner(this, '⚡ ULTIMATE READY!', C.yellow);
      }
    }
    this.drawUlt();
  }

  /** Obsidian rune tiles — dark volcanic glass with an ember underglow. */
  private buildAttackButtons() {
    const cols = 4;
    const bw = 172;
    const bh = 104;
    const gap = (720 - cols * bw) / (cols - 1);
    const row1Y = 984;
    const row2Y = 1104;

    ATTACKS.forEach((atk, i) => {
      const col = i % cols;
      const row = i < cols ? 0 : 1;
      const x = 40 + bw / 2 + col * (bw + gap);
      const y = row === 0 ? row1Y : row2Y;
      const accent = ATTACK_ACCENT[atk.id] ?? C.indigoNum;
      const container = this.add.container(x, y);
      const g = this.add.graphics();
      const r = 18;
      const draw = (highlight: boolean) => {
        g.clear();
        g.fillStyle(C.inkNum, 0.5);
        g.fillRoundedRect(-bw / 2, -bh / 2 + 4, bw, bh, r);
        g.fillStyle(highlight ? accent : 0x0d0a18, highlight ? 1 : 0.94);
        g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, r);
        // molten ember seam along the base
        g.fillStyle(accent, highlight ? 0.55 : 0.25);
        g.fillRoundedRect(-bw / 2 + 5, bh / 2 - 12, bw - 10, 7, 3.5);
        g.lineStyle(2, accent, highlight ? 1 : 0.55);
        g.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, r);
      };
      draw(false);
      const glyphGlow = this.add.circle(0, -18, 27, accent, 0.14);
      const glyph = HEX_GLYPH[atk.id] ?? atk.emoji;
      const em = this.add
        .text(0, -18, glyph, { fontFamily: RA_FONT, fontSize: '44px', color: hexStr(accent) })
        .setOrigin(0.5);
      const lbl = this.add
        .text(0, 34, atk.label, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: C.white })
        .setOrigin(0.5);
      const hit = this.add.rectangle(0, 0, bw, bh, 0xffffff, 0).setInteractive({ useHandCursor: true });
      container.add([g, glyphGlow, em, lbl, hit]);
      hit.on('pointerover', () => this.tweens.add({ targets: container, scale: 1.05, duration: 80 }));
      hit.on('pointerout', () => this.tweens.add({ targets: container, scale: 1, duration: 80 }));
      hit.on('pointerdown', () => {
        this.tweens.add({ targets: container, scale: 0.93, duration: 60, yoyo: true });
        void this.onAttack(atk.id, x, y);
      });
      this.attackBtns[atk.id] = { container, draw, accent };
    });
  }

  private async loadArena() {
    try {
      const res = await fetch('/api/init');
      if (!res.ok) throw new Error(`init ${res.status}`);
      const data = (await res.json()) as InitResponse;
      this.hp = data.hp;
      this.maxHp = data.maxHp;
      this.barValue = data.hp;
      this.deadlineAt = Date.now() + data.deadlineMs;
      this.champion = data.brawlTop[0]?.name ?? '';
      this.username = data.username ?? '';
      this.hunters = data.hunters ?? 0;
      this.grudge = data.grudge ?? '';
      this.deeds = new Set(data.deeds ?? []);
      this.updateDeedBtn();
      this.shatters = data.shatters ?? 0;
      this.updateMomentum(false);
      this.connectLive(data.postId);
      this.buildCity(data.dayCount);
      this.setBoss(data.boss, data.dayCount, data.nibblins, data.resonance, true);
      this.riddle = data.riddle ?? [];
      this.renderProphecy();
      this.applyScars(data.townFalls);
      this.tickDawn();
      this.applyProgress(data.progress);
      if (data.escapedName) {
        flashBanner(this, `🌆 EMBERFALL BURNED AT DAWN — ${data.escapedName} escaped!`, C.danger);
      }
      // 🌕 a full blood moon — the whole coven can see the omen
      if (data.dayCount % 8 === 7) {
        this.time.delayedCall(2600, () => flashBanner(this, 'A BLOOD MOON RISES — legends stir tonight…', C.danger));
      }
      // 📜 the world moved while you were away
      if (data.recap) {
        const bits: string[] = [];
        if (data.recap.slays > 0) bits.push(`${data.recap.slays} beast${data.recap.slays === 1 ? '' : 's'} fell`);
        if (data.recap.falls > 0) bits.push(`${data.recap.falls} dawn${data.recap.falls === 1 ? '' : 's'} lost`);
        if (bits.length === 0 && data.recap.nights > 0) bits.push(`${data.recap.nights} night${data.recap.nights === 1 ? '' : 's'} passed`);
        if (bits.length > 0) {
          this.time.delayedCall(3400, () => flashBanner(this, `While you were gone: ${bits.join(' · ')}`, C.dim));
        }
      }
    } catch (e) {
      console.error('loadArena failed', e);
      this.narrator.setText('The night is silent… (failed to load). Tap FIGHT again.');
    }
  }

  private setBoss(boss: PublicMonster, day: number, nibblins: number, resonance = 0, cinematic = false) {
    this.boss = boss;
    this.castChant = [];
    this.knownChant = []; // a new beast means a new secret
    if (this.view) this.view.container.destroy();
    this.enraged = false;
    if (this.rageOverlay) {
      this.rageOverlay.destroy();
      this.rageOverlay = undefined;
    }
    this.view = renderKaiju(
      this,
      DESIGN_W / 2,
      BOSS_Y,
      { kaiju: boss.kaiju, tint: boss.tint, aura: boss.aura },
      BOSS_SIZE,
      true
    );
    this.view.container.setDepth(6); // stand IN FRONT of the city
    const hexes = nibblins >= 1000 ? `${(nibblins / 1000).toFixed(1)}k` : `${nibblins}`;
    this.dayText.setText(`NIGHT ${day + 1} · ${hexes}`);
    this.narrator.setText(this.narratorLine(boss));
    this.drawBar(this.hp);
    this.setSigil(resonance);
    if (cinematic && !this.tutorialOpen) this.revealBoss(boss, day);
    else this.revealing = false;
  }

  private liveChannel = '';

  /** 🔴 THE LIVE RAID — every other witch's hex lands on your screen the
   *  moment it happens: HP moves, sigils shatter, killing blows announce. */
  private connectLive(postId: string) {
    try {
      this.liveChannel = `kj_${postId}`;
      const chan = this.liveChannel;
      connectRealtime<LiveCast>({
        channel: chan,
        onMessage: (msg) => {
          if (!this.scene.isActive() || !msg || msg.t !== 'cast') return;
          if (msg.u === this.username) return; // my own casts already animate
          if (msg.def) {
            flashBanner(this, `u/${msg.u} lands the KILLING BLOW!`, C.yellow);
            this.slowMo(0.35, 400);
            this.megaFlash();
            // resync everything — a new beast has risen
            this.time.delayedCall(900, () => void this.loadArena());
            return;
          }
          // live HP sync + a visible echo of their cast
          this.hp = msg.hp;
          this.maxHp = msg.mx;
          this.updateBar();
          this.checkRage();
          const who = msg.u === 'anonymous' ? 'a nameless witch' : `u/${msg.u}`;
          if (msg.brk) {
            this.shatterCracks();
            floatText(this, DESIGN_W / 2, BOSS_Y - 90, `${who} SHATTERS the sigil!`, C.yellow, 30);
          } else {
            const accent = ATTACK_ACCENT[msg.e] ?? C.grapeNum;
            this.fxSpray(DESIGN_W / 2 + (Math.random() * 160 - 80), BOSS_Y + (Math.random() * 80 - 40), accent, 8, {
              speed: { min: 60, max: 200 },
              lifespan: 360,
            });
            floatText(
              this,
              DESIGN_W / 2 + (Math.random() * 200 - 100),
              BOSS_Y - 70,
              msg.feed ? `${who} casts from the comments` : `${who} · ${msg.e}`,
              C.dim,
              20
            );
          }
        },
      });
      this.events.once('shutdown', () => {
        try {
          disconnectRealtime(chan);
        } catch {
          /* already gone */
        }
      });
    } catch (e) {
      console.error('live raid connect failed', e);
    }
  }

  /** Cinematic entrance: the beast rises as a pitch-black silhouette against
   *  the blood moon, lightning reveals it, and its name slams onto the screen. */
  private revealBoss(boss: PublicMonster, day: number) {
    const sprite = this.view?.sprite;
    if (!sprite) return;
    this.revealing = true;
    sprite.setTint(0x07040f);
    sprite.setTintMode(Phaser.TintModes.FILL);
    const where = this.districtName ? ` · IT STRIKES ${this.districtName.toUpperCase()}` : '';
    this.titleCard(boss.name, `NIGHT ${day + 1}${where} — CRACK ITS SIGIL`);
    this.time.delayedCall(760, () => {
      this.strikeBeast(0xd6c6ff);
      this.megaFlash();
      sprite.setTintMode(Phaser.TintModes.MULTIPLY);
      const tintNum = findTint(boss.tint)?.num ?? 0xffffff;
      if (tintNum !== 0xffffff) sprite.setTint(tintNum);
      else sprite.clearTint();
      this.pulseCircle();
      this.revealing = false;
    });
  }

  /** Letterboxed title card — the beast's name arrives like a film title. */
  private titleCard(name: string, sub: string) {
    const cx = DESIGN_W / 2;
    const cy = 560;
    const top = this.add.rectangle(cx, -80, DESIGN_W, 160, 0x030208, 0.92).setDepth(2600);
    const bot = this.add.rectangle(cx, DESIGN_H + 80, DESIGN_W, 160, 0x030208, 0.92).setDepth(2600);
    this.tweens.add({ targets: top, y: 80, duration: 260, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: bot, y: DESIGN_H - 80, duration: 260, ease: 'Cubic.easeOut' });
    const t = this.add
      .text(cx, cy, name.toUpperCase(), {
        fontFamily: FONT_DISPLAY,
        fontSize: '56px',
        color: '#f3ead9',
        align: 'center',
        wordWrap: { width: 740 },
      })
      .setOrigin(0.5)
      .setScale(2.1)
      .setAlpha(0)
      .setDepth(2601);
    t.setShadow(0, 4, 'rgba(120,20,30,0.9)', 18, false, true);
    const s = this.add
      .text(cx, cy + 62, sub, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: C.dim, align: 'center' })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(2601);
    const ruleT = this.add.rectangle(cx, cy - 56, 4, 2, 0x8a5cf5, 0.85).setDepth(2601);
    const ruleB = this.add.rectangle(cx, cy + 38, 4, 2, 0x8a5cf5, 0.85).setDepth(2601);
    this.tweens.add({ targets: [ruleT, ruleB], width: 360, duration: 420, ease: 'Cubic.easeOut' });
    this.tweens.add({
      targets: t,
      scale: 1,
      alpha: 1,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => this.cameras.main.shake(140, 0.008),
    });
    this.tweens.add({ targets: s, alpha: 1, delay: 280, duration: 240 });
    playSfx('sfx_spawn', 0.45);
    this.time.delayedCall(1550, () => {
      this.tweens.add({
        targets: [t, s, ruleT, ruleB],
        alpha: 0,
        duration: 360,
        onComplete: () => {
          t.destroy();
          s.destroy();
          ruleT.destroy();
          ruleB.destroy();
        },
      });
      this.tweens.add({ targets: top, y: -80, duration: 380, ease: 'Cubic.easeIn', onComplete: () => top.destroy() });
      this.tweens.add({ targets: bot, y: DESIGN_H + 80, duration: 380, ease: 'Cubic.easeIn', onComplete: () => bot.destroy() });
    });
  }

  private narratorLine(boss: PublicMonster): string {
    const tr = findTrait(boss.trait);
    const ability = tr && tr.id !== 'feral' ? `  ·  ${tr.label.toUpperCase()}` : '';
    return `${boss.name.toUpperCase()}${ability}`;
  }

  private drawBar(v: number) {
    const ratio = Math.max(0, Math.min(1, v / this.maxHp));
    const color = ratio > 0.5 ? C.limeNum : ratio > 0.25 ? C.yellowNum : C.dangerNum;
    this.barG.clear();
    if (ratio > 0) {
      const wdt = Math.max(BAR_H, BAR_W * ratio);
      this.barG.fillStyle(color, 1);
      this.barG.fillRoundedRect(DESIGN_W / 2 - BAR_W / 2, BAR_Y - BAR_H / 2, wdt, BAR_H, BAR_H / 2);
      this.barG.fillStyle(0xffffff, 0.22);
      this.barG.fillRoundedRect(DESIGN_W / 2 - BAR_W / 2 + 4, BAR_Y - BAR_H / 2 + 3, wdt - 8, BAR_H * 0.38, BAR_H / 2);
    }
    this.barText.setText(`${Math.max(0, Math.round(v))} / ${this.maxHp}`);
  }

  /** The white "chip" ghost — the just-lost HP, trailing behind the drop. */
  private drawGhost(from: number, to: number) {
    this.barGhostG.clear();
    const rFrom = Math.max(0, Math.min(1, from / this.maxHp));
    const rTo = Math.max(0, Math.min(1, to / this.maxHp));
    const xTo = DESIGN_W / 2 - BAR_W / 2 + BAR_W * rTo;
    const w = BAR_W * (rFrom - rTo);
    if (w > 1) {
      this.barGhostG.fillStyle(0xffffff, 0.6);
      this.barGhostG.fillRoundedRect(xTo, BAR_Y - BAR_H / 2, w, BAR_H, BAR_H / 2);
    }
  }

  private updateBar(instant = false) {
    const prev = this.barValue;
    if (instant) {
      this.barValue = this.hp;
      this.drawBar(this.hp);
      this.barGhostG.clear();
      return;
    }
    const o = { v: prev };
    this.tweens.add({
      targets: o,
      v: this.hp,
      duration: 260,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.drawBar(o.v),
      onComplete: () => {
        this.barValue = this.hp;
      },
    });
    if (this.hp < prev) {
      const target = this.hp;
      const g = { v: prev };
      this.tweens.add({
        targets: g,
        v: target,
        delay: 150,
        duration: 520,
        ease: 'Cubic.easeIn',
        onUpdate: () => this.drawGhost(g.v, target),
        onComplete: () => this.barGhostG.clear(),
      });
    } else {
      this.barGhostG.clear();
    }
  }

  /** The beast whispers — rare, eerie, and it knows your name. */
  private maybeWhisper() {
    if (Math.random() > 0.07) return;
    const u = this.username && this.username !== 'anonymous' ? `u/${this.username}` : 'mortal';
    // 🩸 a returned beast holds a grudge — and if that's YOU, it says so
    const grudged = this.grudge && this.grudge === this.username;
    const lines = grudged
      ? [`You. I remember YOU, ${u}.`, `You drove me off once, ${u}. Never again.`, `I came back for you, ${u}.`]
      : [
          `I see you, ${u}.`,
          `You cannot banish what you fear…`,
          `I remember your face, ${u}.`,
          `Emberfall will burn.`,
          `Run, ${u}. It changes nothing.`,
          `Your hexes are… amusing.`,
          `Your chant order is… a choice.`,
          `Ten thousand witches. You are, technically, one of them.`,
          `That hex had notes of mediocrity.`,
          `The dead run in the catacombs beneath your feet, ${u}.`,
          `Beyond the dawn, the void keeps its words. You will be one.`,
        ];
    const line = lines[Math.floor(Math.random() * lines.length)] ?? '…';
    const t = chunkyText(this, DESIGN_W / 2, BOSS_Y + 30, line, 20, C.danger)
      .setFontFamily(FONT_DISPLAY)
      .setAlpha(0)
      .setDepth(900);
    this.tweens.add({
      targets: t,
      alpha: { from: 0.85, to: 0 },
      y: BOSS_Y,
      duration: 2400,
      ease: 'Sine.easeInOut',
      onComplete: () => t.destroy(),
    });
  }

  /** Persistent scars — the more dawns Emberfall has lost, the more it burns. */
  private applyScars(falls: number) {
    const n = Math.min(falls, 12);
    if (n <= 0) return;
    this.add.rectangle(DESIGN_W / 2, 340, DESIGN_W, 700, 0x000000, Math.min(0.32, n * 0.028)).setDepth(3);
    for (let i = 0; i < n; i++) {
      const fx = 30 + Math.random() * (DESIGN_W - 60);
      const flame = this.add.circle(fx, 662, 7 + Math.random() * 11, 0xff5a1c, 0.6).setDepth(3);
      this.tweens.add({ targets: flame, scaleY: 1.6, scaleX: 0.7, alpha: 0.28, duration: 280 + Math.random() * 320, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /** A quick camera zoom-punch — reads as an "expensive" impact. */
  private impactPunch(strength = 1.05) {
    const cam = this.cameras.main;
    cam.zoomTo(strength, 90, 'Quad.easeOut');
    this.time.delayedCall(110, () => cam.zoomTo(1, 150, 'Quad.easeIn'));
  }

  private slowMoOn = false;

  /** Engine-wide slow motion for the big hits — tweens, timers, and anims all
   *  crawl, then snap back. Restored on a real-time clock so it can't stick. */
  private slowMo(factor = 0.35, realMs = 450) {
    if (this.slowMoOn) return;
    this.slowMoOn = true;
    this.tweens.timeScale = factor;
    this.time.timeScale = factor;
    this.anims.globalTimeScale = factor;
    window.setTimeout(() => {
      this.tweens.timeScale = 1;
      this.time.timeScale = 1;
      this.anims.globalTimeScale = 1;
      this.slowMoOn = false;
    }, realMs);
  }

  /** The beast re-wards — the cracked sigil is replaced by a new secret one. */
  private onReWard() {
    this.castChant = [];
    this.knownChant = []; // the remembered chant is now worthless
    this.setSigil(0);
    this.pulseCircle();
    flashBanner(this, '🧬 IT RE-WARDS — a NEW secret sigil! Crack it again!', C.grape);
    this.cameras.main.flash(320, 90, 40, 160);
    this.emojiBurst(DESIGN_W / 2, BOSS_Y, ['🧬', '✨', '🌀'], 14);
  }

  private bumpCombo() {
    this.combo += 1;
    if (this.combo >= 2) {
      this.comboText.setText(`COMBO x${this.combo}`).setAlpha(1).setScale(0.7);
      this.tweens.add({ targets: this.comboText, scale: 1 + Math.min(this.combo, 12) * 0.03, duration: 160, ease: 'Back.easeOut' });
    }
    this.comboEvent?.remove();
    this.comboEvent = this.time.delayedCall(1600, () => {
      this.combo = 0;
      this.tweens.add({ targets: this.comboText, alpha: 0, duration: 300 });
    });
  }

  /** An arcane ring that blasts outward from the beast — sigil broken. */
  private runeRing() {
    const ring = this.add.circle(DESIGN_W / 2, BOSS_Y, 40).setStrokeStyle(6, 0xf2e28a, 1).setDepth(1480);
    this.tweens.add({
      targets: ring,
      radius: 260,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onUpdate: () => ring.setStrokeStyle(6, 0xf2e28a, ring.alpha),
      onComplete: () => ring.destroy(),
    });
    const sparks = this.add
      .particles(DESIGN_W / 2, BOSS_Y, 'spark', {
        speed: { min: 200, max: 420 },
        lifespan: 620,
        scale: { start: 0.7, end: 0 },
        tint: 0xf2e28a,
        emitting: false,
      })
      .setDepth(1470);
    sparks.explode(40);
    this.time.delayedCall(700, () => sparks.destroy());
  }

  /** Dust kicked up when a new beast slams down into the city. */
  private landingDust() {
    const dust = this.add
      .particles(DESIGN_W / 2, BOSS_Y + BOSS_SIZE * 0.42, 'spark', {
        speed: { min: 90, max: 240 },
        angle: { min: 200, max: 340 },
        lifespan: 550,
        scale: { start: 0.8, end: 0 },
        tint: 0x8a7f6a,
        emitting: false,
      })
      .setDepth(1460);
    dust.explode(34);
    this.time.delayedCall(650, () => dust.destroy());
    this.cameras.main.shake(200, 0.012);
  }

  private megaFlash() {
    const f = this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0xffffff, 0).setDepth(2000);
    this.tweens.add({ targets: f, alpha: { from: 0.5, to: 0 }, duration: 220, onComplete: () => f.destroy() });
  }

  /** When the beast drops below 30% HP it ENRAGES: red pulse + warning. */
  private checkRage() {
    if (this.enraged || this.maxHp <= 0) return;
    if (this.hp / this.maxHp > 0.3) return;
    this.enraged = true;
    flashBanner(this, '🔥 IT’S ENRAGED!', C.danger);
    this.cameras.main.flash(300, 130, 10, 10);
    const ov = this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, C.dangerNum, 0).setDepth(3);
    this.rageOverlay = ov;
    this.tweens.add({ targets: ov, alpha: 0.12, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** An expanding stroked ring — an impact shockwave. */
  private fxRing(x: number, y: number, color: number, startR: number, endR: number, lineW: number, dur = 480) {
    const r = this.add.circle(x, y, startR).setStrokeStyle(lineW, color, 1).setDepth(1456);
    this.tweens.add({
      targets: r,
      radius: endR,
      alpha: 0,
      duration: dur,
      ease: 'Cubic.easeOut',
      onUpdate: () => r.setStrokeStyle(lineW, color, r.alpha),
      onComplete: () => r.destroy(),
    });
  }

  /** A one-shot particle burst from the soft spark texture. */
  private fxSpray(
    x: number,
    y: number,
    color: number,
    count: number,
    cfg: Record<string, unknown> = {}
  ) {
    const life = typeof cfg.lifespan === 'number' ? cfg.lifespan : 520;
    const p = this.add
      .particles(x, y, 'spark', {
        speed: { min: 120, max: 380 },
        lifespan: 520,
        scale: { start: 0.9, end: 0 },
        tint: color,
        emitting: false,
        ...cfg,
      })
      .setDepth(1450);
    p.explode(count);
    this.time.delayedCall(life + 200, () => p.destroy());
  }

  /** A brief tinted full-screen flash — the whole world reacts to the hex. */
  private elementFlash(id: string, big: boolean) {
    const color = ELEM_FLASH[id] ?? C.grapeNum;
    const f = this.add.rectangle(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, color, 0).setDepth(1600);
    this.tweens.add({ targets: f, alpha: big ? 0.22 : 0.13, duration: 70, yoyo: true, hold: 40, ease: 'Quad.easeOut', onComplete: () => f.destroy() });
  }

  /** Each element detonates in its own distinct way — the juice players see. */
  private elementImpact(id: string, x: number, y: number, big: boolean) {
    const n = big ? 2.4 : 1;
    this.elementFlash(id, big);
    switch (id) {
      case 'fire': // billowing fireball + embers rising, then lingering flames
        this.fxRing(x, y, 0xff7a1c, 24, 210 * n, 6);
        this.fxRing(x, y, 0xffd76a, 12, 120 * n, 3, 360);
        this.fxSpray(x, y, 0xff9a3c, Math.round(30 * n), { angle: { min: 230, max: 310 }, speed: { min: 120, max: 360 }, gravityY: -150 });
        this.fxSpray(x, y, 0xff5a1c, Math.round(16 * n), { speed: { min: 60, max: 200 }, scale: { start: 1.4, end: 0 }, lifespan: 440 });
        this.lingerEmbers(x, y, big);
        break;
      case 'frost': // crisp shatter — fast pale shards + double ring + ice crystals
        this.fxRing(x, y, 0xbfe6ff, 20, 160 * n, 5, 360);
        this.fxRing(x, y, 0xffffff, 40, 220 * n, 2, 420);
        this.fxSpray(x, y, 0xbfe6ff, Math.round(34 * n), { speed: { min: 280, max: 600 }, lifespan: 360, scale: { start: 0.7, end: 0 } });
        this.frostCrystals(x, y, big);
        break;
      case 'storm': // a bolt splits the sky onto the beast, twice
        this.strikeBeast(0xbcd0ff);
        if (big) this.time.delayedCall(90, () => this.strikeBeast(0xe0e6ff));
        this.fxSpray(x, y, 0xffe14d, Math.round(26 * n), { speed: { min: 220, max: 560 }, lifespan: 300, scale: { start: 0.6, end: 0 } });
        break;
      case 'venom': // bubbling green splatter that drips, then a pooling puddle
        this.fxRing(x, y, 0x7ba84f, 20, 160 * n, 5);
        this.fxSpray(x, y, 0x9be15d, Math.round(28 * n), { speed: { min: 100, max: 320 }, gravityY: 440, lifespan: 750, scale: { start: 1.3, end: 0.2 } });
        this.venomPool(x, y, big);
        break;
      case 'void': // an implosion — light collapses inward, then a dark pulse
        this.voidImplosion(x, y, big);
        break;
      case 'blood': // arterial splatter, flung and dripping
        this.fxRing(x, y, 0xc0455f, 18, 140 * n, 5);
        this.fxSpray(x, y, 0xd23b52, Math.round(30 * n), { speed: { min: 140, max: 460 }, gravityY: 520, lifespan: 700, scale: { start: 1.1, end: 0.1 } });
        break;
      case 'light': // a radiant flash with lances of light
        if (this.textures.exists('softglow')) {
          const flash = this.add.image(x, y, 'softglow').setDisplaySize(90, 90).setTint(0xffe9a8).setAlpha(0.95).setDepth(1455);
          this.tweens.add({ targets: flash, alpha: 0, scale: flash.scaleX * (7 * n), duration: 440, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
        }
        this.lightRays(x, y, big);
        this.fxSpray(x, y, 0xffe9a8, Math.round(20 * n), { speed: { min: 80, max: 280 } });
        break;
      case 'arcane': // twin rune rings bloom outward
      default:
        this.fxRing(x, y, C.grapeNum, 24, 200 * n, 4);
        this.fxRing(x, y, C.indigoNum, 40, 150 * n, 2, 420);
        this.fxSpray(x, y, C.grapeNum, Math.round(26 * n), { speed: { min: 120, max: 380 } });
        break;
    }
  }

  /** Fire leaves a few embers hanging in the air, drifting up and winking out. */
  private lingerEmbers(x: number, y: number, big: boolean) {
    const count = big ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const ex = x + (Math.random() - 0.5) * 140;
      const ey = y + (Math.random() - 0.5) * 90;
      const em = this.add.circle(ex, ey, 2 + Math.random() * 3, Math.random() < 0.5 ? 0xff7a1c : 0xffd76a, 0.9).setDepth(1454);
      this.tweens.add({
        targets: em,
        y: ey - 90 - Math.random() * 80,
        alpha: 0,
        duration: 900 + Math.random() * 700,
        ease: 'Sine.easeIn',
        onComplete: () => em.destroy(),
      });
    }
  }

  /** Frost leaves sharp ice crystals that jut out, glint, then fade. */
  private frostCrystals(x: number, y: number, big: boolean) {
    const count = big ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const d = 30 + Math.random() * 60;
      const shard = this.add
        .triangle(x + Math.cos(a) * d, y + Math.sin(a) * d, 0, 0, 5, 22, 10, 0, 0xdff2ff, 0.9)
        .setDepth(1453);
      shard.setRotation(a + Math.PI / 2);
      shard.setScale(0);
      this.tweens.add({ targets: shard, scale: 1, duration: 120, ease: 'Back.easeOut' });
      this.tweens.add({ targets: shard, alpha: 0, delay: 300, duration: 500, onComplete: () => shard.destroy() });
    }
  }

  /** Venom pools at the beast's feet and slowly evaporates. */
  private venomPool(x: number, y: number, big: boolean) {
    const pool = this.add.ellipse(x, y + 90, big ? 160 : 110, big ? 40 : 28, 0x6fae3f, 0.5).setDepth(1449);
    this.tweens.add({ targets: pool, alpha: 0, scaleX: 1.3, duration: 1600, ease: 'Sine.easeIn', onComplete: () => pool.destroy() });
  }

  /** Void: particles rush inward and collapse, then a dark shock pulses out. */
  private voidImplosion(x: number, y: number, big: boolean) {
    const count = big ? 22 : 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const d = 120 + Math.random() * 90;
      const dot = this.add.circle(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + Math.random() * 3, C.grapeNum, 1).setDepth(1452);
      this.tweens.add({
        targets: dot,
        x,
        y,
        alpha: 0.2,
        duration: 260,
        ease: 'Cubic.easeIn',
        onComplete: () => dot.destroy(),
      });
    }
    this.time.delayedCall(260, () => {
      this.fxRing(x, y, 0x1a0a2e, 10, 220 * (big ? 1.6 : 1), 10, 420);
      this.fxRing(x, y, C.grapeNum, 6, 120, 3, 360);
    });
  }

  /** Light: lances of gold shooting radially outward. */
  private lightRays(x: number, y: number, big: boolean) {
    const rays = big ? 12 : 8;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + Math.random() * 0.2;
      const len = 120 + Math.random() * 90;
      const ray = this.add.rectangle(x, y, 3, 8, 0xffe9a8, 0.9).setDepth(1453);
      ray.setRotation(a - Math.PI / 2);
      this.tweens.add({
        targets: ray,
        x: x + Math.cos(a) * len,
        y: y + Math.sin(a) * len,
        scaleY: len / 8,
        alpha: 0,
        duration: 360,
        ease: 'Cubic.easeOut',
        onComplete: () => ray.destroy(),
      });
    }
  }

  /** A glowing elemental projectile that arcs from the tapped button into the
   *  beast, trailing sparks, and detonates in that element's own way. */
  private castSpell(attackId: string, fromX: number, fromY: number): Promise<void> {
    return new Promise((resolve) => {
      const isUlt = attackId === 'ultimate';
      // each element has its OWN synthesized voice; the ult keeps the sample
      if (isUlt) playSfx('sfx_cast', 0.4, 0.7);
      else playElementSound(attackId);
      const accent = ATTACK_ACCENT[attackId] ?? C.grapeNum;
      const atk = findAttack(attackId);
      const orb = this.add.container(fromX, fromY).setDepth(1400);
      orb.add(this.add.circle(0, 0, 16, accent, 0.35));
      orb.add(this.add.circle(0, 0, 9, accent, 1));
      if (atk) {
        orb.add(
          this.add
            .text(0, 0, HEX_GLYPH[attackId] ?? atk.emoji, { fontFamily: RA_FONT, fontSize: '24px', color: '#ffffff' })
            .setOrigin(0.5)
        );
      }
      // per-element projectile character
      if (attackId === 'fire' || attackId === 'blood') {
        this.tweens.add({ targets: orb, scale: { from: 0.85, to: 1.15 }, duration: 90, yoyo: true, repeat: -1 });
      } else if (attackId === 'frost' || attackId === 'arcane' || attackId === 'void') {
        this.tweens.add({ targets: orb, angle: 360, duration: 500, repeat: -1 });
      }
      const trail = this.add
        .particles(0, 0, 'spark', {
          speed: { min: 10, max: 50 },
          lifespan: 320,
          scale: { start: 0.45, end: 0 },
          tint: accent,
          quantity: 1,
          frequency: 22,
          follow: orb,
        })
        .setDepth(1390);
      this.tweens.add({ targets: orb, x: DESIGN_W / 2, duration: 300, ease: 'Sine.easeInOut' });
      this.tweens.add({
        targets: orb,
        y: BOSS_Y,
        duration: 300,
        ease: 'Back.easeIn',
        onComplete: () => {
          trail.destroy();
          orb.destroy();
          this.elementImpact(attackId, DESIGN_W / 2, BOSS_Y, isUlt);
          resolve();
        },
      });
    });
  }

  private async onAttack(attackId: string, x: number, y: number) {
    if (this.busy || this.revealing || !this.boss) return;
    this.busy = true;
    try {
      // send the caster's current sigil progress; server validates + returns the result
      const resPromise = fetch('/api/attack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attackId, progress: this.resonance }),
      });
      await this.castSpell(attackId, x, y);
      const res = await resPromise;
      if (!res.ok) throw new Error(`attack ${res.status}`);
      const data = (await res.json()) as AttackResponse;

      this.bumpCombo();
      const isUlt = attackId === 'ultimate';
      const advanced = !isUlt && !data.sigilBreak && data.resonance > this.resonance;
      this.hunters = data.hunters ?? this.hunters;

      // chant memory — track the runes I've confirmed; remember a cracked chant
      if (!isUlt) {
        if (data.sigilBreak) {
          this.knownChant = [...this.castChant.slice(0, COMBO_LEN - 1), attackId];
          this.castChant = [];
        } else if (data.resonance > 0) {
          this.castChant = [...this.castChant.slice(0, data.resonance - 1), attackId];
        } else {
          this.castChant = [];
        }
      }
      // ultimate charges from combo success only
      this.updateEnergy(data.sigilBreak ? 4 : advanced ? 1 : 0, isUlt);
      this.view?.react(data.sigilBreak || isUlt);
      const shakeI = Math.min(0.022, 0.004 + this.combo * 0.001);


      if (isUlt) {
        playSfx('sfx_ult', 0.5);
        this.megaFlash();
        this.strikeBeast(0xd6b6ff);
        this.impactPunch(1.07);
        this.cameras.main.shake(320, 0.02);
        floatText(this, DESIGN_W / 2, BOSS_Y - 40, `ULTIMATE! -${data.damage}`, C.grape, 62);
        this.emojiBurst(DESIGN_W / 2, BOSS_Y, ['⚡', '💥', '🌟', '✨'], 16);
      } else if (data.sigilBreak) {
        playSfx('sfx_shatter', 0.6);
        this.slowMo(0.35, 450); // the shatter deserves half a second of forever
        this.megaFlash();
        this.shatterCracks();
        this.impactPunch(1.06);
        this.cameras.main.shake(260, shakeI + 0.012);
        floatText(this, DESIGN_W / 2, BOSS_Y - 40, `SIGIL SHATTERED! -${data.damage}`, C.yellow, 52);
        this.emojiBurst(DESIGN_W / 2, BOSS_Y, ['💥', '⚡', '✨', '🔮'], 14);
        this.runeRing();
      } else if (advanced) {
        playSfx('sfx_reso', 0.55);
        this.cameras.main.shake(120, shakeI + 0.004);
        floatText(this, DESIGN_W / 2, BOSS_Y - 60, `🔮 RESONANCE! -${data.damage}`, C.grape, 40);
      } else {
        playSfx('sfx_wrong', 0.4);
        this.cameras.main.shake(80, shakeI);
        // a broken chant does almost nothing — say so, and point back at the cipher
        floatText(this, x, y - 70, `-${data.damage}  chant broken`, C.dim, 26);
        if (Math.random() < 0.4) {
          const nudges = [
            'read the prophecy — find the ORDER',
            'mashing won’t fell it — crack the sigil',
            'wrong rune. the chant resets',
            'the runes remember the right order',
          ];
          floatText(this, DESIGN_W / 2, BOSS_Y - 30, nudges[Math.floor(Math.random() * nudges.length)]!, C.yellow, 20);
        }
      }
      if (data.crit) {
        floatText(this, DESIGN_W / 2, BOSS_Y - 110, '💥 CRITICAL!', C.pink, 46);
        this.cameras.main.shake(160, 0.014);
      }
      // guided tutorial: explain what their very first cast did
      if (this.tutStep === 1) {
        this.tutStep = 2;
        this.tutHint?.destroy();
        this.tutHint = undefined;
        this.time.delayedCall(700, () => this.tutStepResult(advanced || data.sigilBreak));
      }
      // 🕯 the Dawn Ritual — first hex of the night strikes 3×
      if (data.ritual) {
        flashBanner(this, 'THE COVEN STIRS — your first hex tonight strikes 3×!', '#ffd76a');
        this.cameras.main.flash(300, 255, 205, 110);
        if (this.textures.exists('softglow')) {
          const candle = this.add
            .image(DESIGN_W / 2, BOSS_Y, 'softglow')
            .setDisplaySize(560, 560)
            .setTint(0xffc86a)
            .setAlpha(0)
            .setDepth(1485);
          this.tweens.add({
            targets: candle,
            alpha: { from: 0.55, to: 0 },
            scale: candle.scaleX * 1.4,
            duration: 900,
            ease: 'Cubic.easeOut',
            onComplete: () => candle.destroy(),
          });
        }
      }

      this.deadlineAt = Date.now() + data.deadlineMs;
      this.applyProgress(data.progress);
      this.riddle = data.riddle ?? this.riddle;
      this.renderProphecy();
      if (typeof data.shatters === 'number') {
        const bumped = data.shatters > this.shatters;
        this.shatters = data.shatters;
        this.updateMomentum(bumped);
      }
      if (data.firstSolver) this.celebrateFirstSolver();
      if (data.newDeeds && data.newDeeds.length > 0) this.handleNewDeeds(data.newDeeds);
      this.maybeWhisper();
      if (data.escapedName) {
        flashBanner(this, `🌆 EMBERFALL BURNED AT DAWN — ${data.escapedName} escaped!`, C.danger);
      }

      if (data.defeated) {
        this.playDefeat(data);
      } else if (data.escapedName) {
        // a new beast rose at dawn — re-render everything fresh
        this.hp = data.hp;
        this.maxHp = data.maxHp;
        this.barValue = data.hp;
        this.buildCity(data.dayCount);
        this.setBoss(data.boss, data.dayCount, data.nibblins, data.resonance, true);
      } else {
        this.hp = data.hp;
        this.updateBar();
        this.checkRage();
        // update the caller's sigil runes (this.resonance drives the next cast)
        if (data.sigilBreak) {
          this.setSigil(0); // shatter resets the chant; the big FX shows success
        } else {
          this.setSigil(data.resonance, advanced);
          if (!advanced && !isUlt) this.flashResist();
        }
        if (data.reWarded) this.onReWard();
        // the beast fed on failed hexes — it LASHES OUT at Emberfall
        if (data.fed) {
          flashBanner(this, '🩸 IT FEEDS ON YOUR BROKEN CHANTS — and HEALS!', C.danger);
          floatText(this, DESIGN_W / 2, BOSS_Y - 70, '+HP  crack the sigil!', C.danger, 32);
          playSfx('sfx_spawn', 0.5);
          this.view?.attack();
          this.cameras.main.shake(260, 0.016);
        }
      }
    } catch (e) {
      console.error('attack failed', e);
    } finally {
      this.busy = false;
    }
  }

  /** 🌅 The dawn breaks: the sun rises over the district, gold floods the sky —
   *  the coop payoff moment — then night falls and the next horror comes. */
  private dawnSequence(onDone: () => void) {
    const cx = DESIGN_W / 2;
    // the sun crests the horizon
    if (this.textures.exists('softglow')) {
      const sun = this.add.image(cx, 800, 'softglow').setDisplaySize(1000, 1000).setTint(0xffc86a).setAlpha(0).setDepth(-4);
      this.tweens.add({ targets: sun, y: 600, alpha: 0.9, duration: 1000, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: sun, alpha: 0, delay: 1600, duration: 700, onComplete: () => sun.destroy() });
    }
    // warm light washes the whole scene
    const warm = this.add.rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0xffb04c, 0).setDepth(1900);
    this.tweens.add({ targets: warm, alpha: 0.22, duration: 900, ease: 'Sine.easeOut' });
    const t = chunkyText(this, cx, 470, 'DAWN BREAKS OVER EMBERFALL', 34, '#ffe9c0')
      .setFontFamily(FONT_DISPLAY)
      .setAlpha(0)
      .setDepth(1901);
    t.setShadow(0, 3, 'rgba(140,60,10,0.9)', 14, false, true);
    this.tweens.add({ targets: t, alpha: 1, scale: { from: 0.85, to: 1 }, duration: 500, ease: 'Back.easeOut' });
    // the promise — say the return hook out loud
    const promise = chunkyText(this, cx, 516, 'Return at nightfall — your Dawn Ritual awaits (first hex strikes 3×)', 19, C.dim)
      .setAlpha(0)
      .setDepth(1901);
    this.tweens.add({ targets: promise, alpha: 1, delay: 500, duration: 400 });
    // …and then the next night falls
    this.time.delayedCall(1700, () => {
      this.tweens.add({ targets: [warm, t, promise], alpha: 0, duration: 600, ease: 'Sine.easeIn', onComplete: () => promise.destroy() });
      const night = this.add.rectangle(cx, DESIGN_H / 2, DESIGN_W, DESIGN_H, 0x05040c, 0).setDepth(1902);
      this.tweens.add({
        targets: night,
        alpha: { from: 0, to: 0.85 },
        duration: 600,
        yoyo: true,
        ease: 'Sine.easeInOut',
        onYoyo: onDone,
        onComplete: () => {
          night.destroy();
          warm.destroy();
          t.destroy();
        },
      });
    });
  }

  private playDefeat(data: AttackResponse) {
    this.revealing = true; // no casting during the dawn cinematic
    playSfx('sfx_banish', 0.6);
    this.slowMo(0.3, 550); // the killing blow hangs in the air
    this.megaFlash();
    this.impactPunch(1.08);
    this.cameras.main.shake(320, 0.02);
    this.hp = 0;
    this.updateBar(true);
    const slain =
      data.slainCreator && data.slainCreator !== 'The Coven'
        ? `u/${data.slainCreator}'s beast is BANISHED!`
        : 'The beast is BANISHED!';
    flashBanner(this, `💀 ${slain} Emberfall breathes…`, C.yellow);
    this.emojiBurst(DESIGN_W / 2, BOSS_Y, ['🎉', '✨', '💥', '🏆', '👑'], 20);

    const spawnNext = () => {
      this.hp = data.maxHp;
      this.maxHp = data.maxHp;
      this.barValue = data.maxHp;
      this.buildCity(data.dayCount); // a new night — the beast strikes a new district
      this.setBoss(data.boss, data.dayCount, data.nibblins, 0, true);
      if (this.view) {
        const v: MonsterView = this.view;
        v.container.setY(-260);
        this.tweens.add({
          targets: v.container,
          y: BOSS_Y,
          duration: 460,
          ease: 'Quad.easeIn', // accelerating slam, not a rubber bounce
          onComplete: () => this.landingDust(),
        });
      }
    };

    if (this.view) {
      const dying = this.view;
      this.view = null;
      dying.die(() => {
        dying.container.destroy();
        this.dawnSequence(spawnNext); // the sun rises before the next night falls
      });
    } else {
      this.dawnSequence(spawnNext);
    }
  }

  private emojiBurst(x: number, y: number, glyphs: string[], count: number) {
    for (let i = 0; i < count; i++) {
      const g = glyphs[i % glyphs.length] ?? '💥';
      const t = this.add
        .text(x, y, g, { fontFamily: FONT, fontSize: `${34 + Math.random() * 26}px` })
        .setOrigin(0.5)
        .setDepth(1500);
      const angle = Math.random() * Math.PI * 2;
      const dist = 130 + Math.random() * 240;
      this.tweens.add({
        targets: t,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: { from: 1, to: 0 },
        scale: { from: 1.3, to: 0.4 },
        angle: Math.random() * 360,
        duration: 750 + Math.random() * 450,
        ease: 'Cubic.easeOut',
        onComplete: () => t.destroy(),
      });
    }
  }
}
