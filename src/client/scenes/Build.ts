import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { KAIJU, TINTS, AURAS, TRAITS, ATTACKS } from '../../shared/content';
import type { BuildResponse } from '../../shared/api';
import { ACHIEVEMENTS } from '../../shared/achievements';
import {
  C,
  DESIGN_W,
  FONT,
  FONT_DISPLAY,
  RA_FONT,
  HEX_GLYPH,
  chunkyText,
  paintBackground,
  buildNav,
  button,
  panel,
  flashBanner,
} from '../ui';
import { renderKaiju, type MonsterView } from '../monster';
import { playSfx } from '../sfx';

type ChoiceLike = { id: string; label: string };

const NAME_PREFIX = ['Sir', 'Lord', 'Madame', 'Baron', 'Emperor', 'Count', 'The Dread', 'General', 'Warlord', 'Doom'];
const NAME_NOUN = ['Gnarlmaw', 'Rotfang', 'Vipergaze', 'Doomclaw', 'Bloodwing', 'Grimscale', 'Ashmaw', 'Venomtail', 'Direhorn', 'Nightmaw'];

const LISTS: Record<string, ChoiceLike[]> = {
  kaiju: KAIJU,
  tint: TINTS,
  aura: AURAS,
  trait: TRAITS,
};
const PREVIEW_KEYS = ['kaiju', 'tint', 'aura'];

// element colors — kept in sync with ATTACK_ACCENT on the FIGHT screen so a
// given rune reads the same everywhere
const ELEM_COLOR: Record<string, string> = {
  fire: '#cc3a34',
  frost: '#5f97a8',
  storm: '#e0a63c',
  venom: '#7ba84f',
  void: '#9a5cd6',
  blood: '#c0455f',
  light: '#ffd76a',
  arcane: '#6d5aa0',
};

const PREVIEW_Y = 312;

export class Build extends Scene {
  private idx: Record<string, number> = {};
  private sigilIdx: number[] = [0, 1, 2];
  private sigilGlyphs: Phaser.GameObjects.Text[] = [];
  private orbitGlyphs: Phaser.GameObjects.Text[] = [];
  private menaceDiamonds: Phaser.GameObjects.Rectangle[] = [];
  private stageGlow: Phaser.GameObjects.Image | undefined = undefined;
  private name = 'The Dread Gnarlmaw';
  private view: MonsterView | null = null;
  private nameText!: Phaser.GameObjects.Text;
  private abilityDesc!: Phaser.GameObjects.Text;
  private setters: Array<() => void> = [];

  constructor() {
    super('Build');
  }

  private rnd(n: number): number {
    return Math.floor(Math.random() * n);
  }

  init() {
    this.idx = {
      kaiju: this.rnd(KAIJU.length),
      tint: this.rnd(TINTS.length),
      aura: this.rnd(AURAS.length),
      trait: this.rnd(TRAITS.length),
    };
    this.sigilIdx = [this.rnd(ATTACKS.length), this.rnd(ATTACKS.length), this.rnd(ATTACKS.length)];
    this.sigilGlyphs = [];
    this.orbitGlyphs = [];
    this.menaceDiamonds = [];
    this.stageGlow = undefined;
    this.view = null;
    this.setters = [];
  }

  create() {
    paintBackground(this);
    buildNav(this, 'Build');
    const cx = DESIGN_W / 2;
    const title = chunkyText(this, cx, 120, 'THE FORGE', 38, '#ffd76a').setFontFamily(FONT_DISPLAY);
    title.setShadow(0, 3, 'rgba(120,40,10,0.85)', 12, false, true);
    // ornamental rules flanking the title
    this.add.rectangle(cx - 200, 120, 110, 2, 0xffd76a, 0.4);
    this.add.rectangle(cx + 200, 120, 110, 2, 0xffd76a, 0.4);
    this.add.circle(cx - 258, 120, 3, 0xffd76a, 0.5);
    this.add.circle(cx + 258, 120, 3, 0xffd76a, 0.5);
    chunkyText(this, cx, 154, 'Design the beast — and the secret chant that breaks it.', 18, C.dim);

    this.buildForgeStage();
    this.refreshPreview();

    panel(this, 300, 452, 470, 52, 0x0d0a18, 18, C.grapeNum, 0.94);
    this.nameText = chunkyText(this, 300, 452, this.name, 22, C.yellow).setFontFamily(FONT_DISPLAY);
    button(this, 622, 452, 150, 52, 'REROLL', 0x241a3a, () => this.rollName(), 21, C.yellow);
    // roll AFTER nameText exists — create() reuses the scene instance, so calling
    // rollName() earlier would hit last visit's destroyed Text and crash to black.
    this.rollName();

    let y = 528;
    const step = 55;
    this.addCycler(y, 'BEAST', 'kaiju'); y += step;
    this.addCycler(y, 'COLOR', 'tint'); y += step;
    this.addCycler(y, 'AURA', 'aura'); y += step;
    this.addCycler(y, 'ABILITY', 'trait'); y += step;
    this.abilityDesc = chunkyText(this, DESIGN_W / 2, y + 6, '', 18, C.sky);
    this.updateAbilityDesc();

    this.buildSigilSetter(y + 82);

    button(this, 228, 1134, 356, 88, 'SURPRISE ME', 0x14202e, () => this.surprise(), 25, C.sky);
    button(this, 588, 1134, 356, 88, 'UNLEASH IT', C.pinkNum, () => void this.submit(), 29, C.white);
  }

  /** The forge stage — a live summoning ring beneath the preview. The three
   *  chosen sigil elements orbit the beast (only its creator sees the chant). */
  private buildForgeStage() {
    const cx = DESIGN_W / 2;
    const fy = PREVIEW_Y + 74;
    if (this.textures.exists('softglow')) {
      this.stageGlow = this.add.image(cx, PREVIEW_Y, 'softglow').setDisplaySize(380, 380).setTint(0x8a2a1c).setAlpha(0.45);
      this.tweens.add({ targets: this.stageGlow, alpha: 0.65, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const ring = this.add.graphics();
    ring.lineStyle(2.5, C.grapeNum, 0.55);
    ring.strokeEllipse(cx, fy, 320, 66);
    ring.lineStyle(1.5, C.grapeNum, 0.3);
    ring.strokeEllipse(cx, fy, 248, 50);
    ring.lineStyle(1.5, C.grapeNum, 0.28);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      ring.lineBetween(cx + Math.cos(a) * 158, fy + Math.sin(a) * 32.5, cx + Math.cos(a) * 170, fy + Math.sin(a) * 35);
    }
    // the secret chant, orbiting its beast in perspective
    this.orbitGlyphs = [0, 1, 2].map(() =>
      this.add.text(0, 0, '', { fontFamily: RA_FONT, fontSize: '22px' }).setOrigin(0.5)
    );
    this.tweens.addCounter({
      from: 0,
      to: Math.PI * 2,
      duration: 14000,
      repeat: -1,
      onUpdate: (tw) => this.layoutForgeOrbit(tw.getValue() ?? 0),
    });
    // forge sparks drifting up around the beast
    for (let i = 0; i < 8; i++) {
      const ex = cx - 150 + Math.random() * 300;
      const ey = fy + Math.random() * 10;
      const em = this.add.circle(ex, ey, 1.5 + Math.random() * 2, 0xffb04c, 0.8);
      this.tweens.add({
        targets: em,
        y: ey - 160 - Math.random() * 120,
        x: ex + (Math.random() * 50 - 25),
        alpha: 0,
        duration: 2200 + Math.random() * 1800,
        repeat: -1,
        delay: Math.random() * 2000,
        ease: 'Sine.easeIn',
      });
    }
    // menace rating — how fearsome this combination reads
    this.add
      .text(cx - 78, PREVIEW_Y + 108, 'MENACE', { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: C.dim })
      .setOrigin(1, 0.5);
    this.menaceDiamonds = [];
    for (let i = 0; i < 5; i++) {
      const d = this.add.rectangle(cx - 48 + i * 26, PREVIEW_Y + 108, 13, 17, C.dangerNum, 0.15);
      d.setRotation(Math.PI / 4);
      d.setStrokeStyle(1.5, C.dangerNum, 0.5);
      this.menaceDiamonds.push(d);
    }
  }

  /** Orbit the three chosen sigil glyphs around the forge ring in pseudo-3D. */
  private layoutForgeOrbit(base: number) {
    const cx = DESIGN_W / 2;
    const cy = PREVIEW_Y + 74;
    this.orbitGlyphs.forEach((g, i) => {
      const a = base + (i / 3) * Math.PI * 2;
      const s = Math.sin(a);
      const near = (s + 1) / 2;
      g.setPosition(cx + Math.cos(a) * 160, cy + s * 33);
      g.setScale(0.75 + 0.4 * near);
      g.setAlpha(0.45 + 0.5 * near);
      g.setDepth(s > 0 ? 2 : 0); // pass in front of the beast on the near arc
    });
  }

  /** Fill the menace diamonds — pure flavor, forged from the combo chosen. */
  private updateMenace() {
    const score = 1 + (((this.idx.kaiju ?? 0) * 3 + (this.idx.trait ?? 0) * 2 + (this.idx.aura ?? 0)) % 5);
    this.menaceDiamonds.forEach((d, i) => {
      d.setFillStyle(C.dangerNum, i < score ? 0.95 : 0.15);
      if (i < score) {
        this.tweens.add({ targets: d, scale: { from: 1.5, to: 1 }, duration: 200, delay: i * 40, ease: 'Back.easeOut' });
      }
    });
  }

  /** The player designs the secret 3-hex sigil — the chant the coven must crack. */
  private buildSigilSetter(y: number) {
    const cx = DESIGN_W / 2;
    panel(this, cx, y + 4, 720, 104, 0x0d0a18, 18, C.grapeNum, 0.94);
    chunkyText(this, cx, y - 32, 'SET THE SECRET SIGIL', 19, C.grape).setFontFamily(FONT_DISPLAY);
    chunkyText(this, cx, y - 8, 'The chant the coven must cast, in order, to banish it — tap to change', 18, C.dim);
    this.sigilGlyphs = [];
    const gap = 92;
    const startX = cx - gap;
    for (let i = 0; i < 3; i++) {
      const rx = startX + i * gap;
      if (this.textures.exists('softglow')) {
        this.add.image(rx, y + 26, 'softglow').setDisplaySize(96, 96).setTint(C.grapeNum).setAlpha(0.35);
      }
      const bg = this.add
        .circle(rx, y + 26, 27, 0x05040c, 1)
        .setStrokeStyle(2.5, C.grapeNum, 0.85)
        .setInteractive({ useHandCursor: true });
      const glyph = this.add.text(rx, y + 26, '', { fontFamily: RA_FONT, fontSize: '30px' }).setOrigin(0.5);
      const slot = i;
      bg.on('pointerdown', () => {
        this.sigilIdx[slot] = ((this.sigilIdx[slot] ?? 0) + 1) % ATTACKS.length;
        this.renderSigil();
        playSfx('sfx_click', 0.3);
        this.tweens.add({ targets: glyph, scale: { from: 1.4, to: 1 }, duration: 180, ease: 'Back.easeOut' });
      });
      this.sigilGlyphs.push(glyph);
    }
    this.renderSigil();
  }

  private renderSigil() {
    this.sigilGlyphs.forEach((g, i) => {
      const a = ATTACKS[this.sigilIdx[i] ?? 0];
      if (a) g.setText(HEX_GLYPH[a.id] ?? a.emoji).setColor(ELEM_COLOR[a.id] ?? '#ffffff');
    });
    // the chant orbiting the beast mirrors the chosen sigil
    this.orbitGlyphs.forEach((g, i) => {
      const a = ATTACKS[this.sigilIdx[i] ?? 0];
      if (a) g.setText(HEX_GLYPH[a.id] ?? a.emoji).setColor(ELEM_COLOR[a.id] ?? '#ffffff');
    });
  }

  private rollName() {
    const p = NAME_PREFIX[this.rnd(NAME_PREFIX.length)] ?? 'Sir';
    const n = NAME_NOUN[this.rnd(NAME_NOUN.length)] ?? 'Gnarlmaw';
    this.name = `${p} ${n}`.slice(0, 24);
    if (this.nameText) this.nameText.setText(this.name);
  }

  private updateAbilityDesc() {
    if (this.abilityDesc) this.abilityDesc.setText(TRAITS[this.idx.trait ?? 0]?.desc ?? '');
    if (this.menaceDiamonds.length) this.updateMenace();
  }

  private refreshPreview() {
    if (this.view) {
      this.tweens.killTweensOf(this.view.container);
      this.view.container.destroy();
    }
    this.view = renderKaiju(
      this,
      DESIGN_W / 2,
      PREVIEW_Y,
      {
        kaiju: KAIJU[this.idx.kaiju ?? 0]?.id ?? 'dragon',
        tint: TINTS[this.idx.tint ?? 0]?.id ?? 'none',
        aura: AURAS[this.idx.aura ?? 0]?.id ?? 'none',
      },
      160
    );
    // materialize: the new form snaps into being amid forge sparks
    this.view.container.setDepth(1);
    this.view.container.setScale(0.82);
    this.tweens.add({ targets: this.view.container, scale: 1, duration: 220, ease: 'Back.easeOut' });
    if (this.textures.exists('spark')) {
      const tintNum = TINTS[this.idx.tint ?? 0]?.num ?? 0xffb04c;
      const burst = this.add
        .particles(DESIGN_W / 2, PREVIEW_Y, 'spark', {
          speed: { min: 80, max: 260 },
          lifespan: 420,
          scale: { start: 0.6, end: 0 },
          tint: tintNum === 0xffffff ? 0xffb04c : tintNum,
          emitting: false,
        })
        .setDepth(2);
      burst.explode(16);
      this.time.delayedCall(500, () => burst.destroy());
    }
    this.updateMenace();
  }

  private surprise() {
    this.idx.kaiju = this.rnd(KAIJU.length);
    this.idx.tint = this.rnd(TINTS.length);
    this.idx.aura = this.rnd(AURAS.length);
    this.idx.trait = this.rnd(TRAITS.length);
    this.sigilIdx = [this.rnd(ATTACKS.length), this.rnd(ATTACKS.length), this.rnd(ATTACKS.length)];
    this.rollName();
    this.setters.forEach((s) => s());
    this.renderSigil();
    this.updateAbilityDesc();
    this.refreshPreview();
    flashBanner(this, 'A new terror takes shape…', C.sky);
  }

  private addCycler(y: number, title: string, key: string) {
    const list = LISTS[key] ?? [];
    const affectsPreview = PREVIEW_KEYS.includes(key);
    const cx = DESIGN_W / 2;
    panel(this, cx, y, 720, 48, 0x0d0a18, 17, C.grapeNum, 0.92);
    // dim category on the left, the chosen value front and center
    const cat = this.add
      .text(118, y, title, { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: C.dim })
      .setOrigin(0, 0.5);
    cat.setShadow(0, 2, 'rgba(0,0,0,0.5)', 4, false, true);
    const label = this.add
      .text(cx + 40, y, list[this.idx[key] ?? 0]?.label ?? '', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: C.white,
        align: 'center',
      })
      .setOrigin(0.5);
    label.setShadow(0, 2, 'rgba(0,0,0,0.5)', 4, false, true);
    const render = () => {
      label.setText(list[this.idx[key] ?? 0]?.label ?? '');
      this.tweens.add({ targets: label, scale: { from: 1.12, to: 1 }, duration: 140, ease: 'Back.easeOut' });
    };
    const set = (n: number, fire = true) => {
      this.idx[key] = ((n % list.length) + list.length) % list.length;
      render();
      if (key === 'trait') this.updateAbilityDesc();
      if (fire && affectsPreview) this.refreshPreview();
    };
    button(this, 70, y, 50, 44, '‹', 0x241a3a, () => set((this.idx[key] ?? 0) - 1), 30, C.yellow);
    button(this, 730, y, 50, 44, '›', 0x241a3a, () => set((this.idx[key] ?? 0) + 1), 30, C.yellow);
    this.setters.push(() => set(this.idx[key] ?? 0, false));
  }

  private async submit() {
    const sigil = this.sigilIdx.map((i) => ATTACKS[i]?.id ?? 'fire').join(',');
    const payload = {
      name: this.name,
      kaiju: KAIJU[this.idx.kaiju ?? 0]?.id ?? 'dragon',
      tint: TINTS[this.idx.tint ?? 0]?.id ?? 'none',
      aura: AURAS[this.idx.aura ?? 0]?.id ?? 'none',
      trait: TRAITS[this.idx.trait ?? 0]?.id ?? 'feral',
      sigil,
    };
    try {
      const res = await fetch('/api/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as BuildResponse;
      if (data.ok) {
        // the beast awakens — it strikes, the forge flares, the deed is done
        this.view?.attack();
        this.cameras.main.flash(260, 255, 120, 80);
        this.cameras.main.shake(200, 0.008);
        flashBanner(this, 'UNLEASHED! Your chant is set — go rally votes!', C.lime);
        if (data.newDeeds && data.newDeeds.length > 0) {
          const names = data.newDeeds.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name).filter(Boolean).join(', ');
          if (names) this.time.delayedCall(700, () => flashBanner(this, `❦ DEED EARNED: ${names}`, C.yellow));
        }
        this.time.delayedCall(1600, () => {
          this.cameras.main.fadeOut(160, 10, 7, 16);
          this.time.delayedCall(160, () => this.scene.start('Vote'));
        });
      } else {
        flashBanner(this, data.message, C.danger);
      }
    } catch (e) {
      console.error('build submit failed', e);
      flashBanner(this, 'The coven rejected your beast. Try again!', C.danger);
    }
  }
}
