import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { playSfx, isMuted, setMuted } from './sfx';

/** Fixed portrait design resolution, letterboxed by Phaser's FIT mode. */
export const DESIGN_W = 800;
export const DESIGN_H = 1280;

/** Clean modern system font stack. */
export const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, Helvetica, sans-serif';
/** Carved-rune display for the KAIJUNK wordmark, headers + banners (legible). */
export const FONT_TITLE = '"Metamorphous", "Trebuchet MS", serif';
export const FONT_DISPLAY = '"Metamorphous", "Trebuchet MS", serif';

/** RPG Awesome icon font — crisp monochrome fantasy glyphs (replaces emoji). */
export const RA_FONT = '"RPG Awesome"';
/** Element → RPG Awesome glyph (Private-Use codepoints). */
export const HEX_GLYPH: Record<string, string> = {
  fire: String.fromCharCode(0xe9c3),
  frost: String.fromCharCode(0xe9d6),
  storm: String.fromCharCode(0xea2d),
  venom: String.fromCharCode(0xea71),
  void: String.fromCharCode(0xe9b3),
  blood: String.fromCharCode(0xe9a5),
  light: String.fromCharCode(0xeabd),
  arcane: String.fromCharCode(0xe984),
};
/** number 0xRRGGBB → '#rrggbb' string for Phaser text colors. */
export const hexStr = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/**
 * Committed dark-fantasy palette — bone, ash, ember, dried blood, moon-gold,
 * with violet reserved as the ARCANE accent (not the hero color). Deliberately
 * warm and moody to shed the cool Tailwind-default "AI app" look. Key names are
 * kept for compatibility; the values carry the new intent.
 */
export const C = {
  // aubergine-black night
  bg: '#0a0710',
  bgNum: 0x0a0710,
  // warm obsidian panels (not blue-grey)
  panel: '#1b1520',
  panelNum: 0x1b1520,
  panelDark: '#110c17',
  panelDarkNum: 0x110c17,
  ink: '#050309',
  inkNum: 0x050309,
  // success / high vitality: sickly verdigris (witch-green)
  lime: '#7ba84f',
  limeNum: 0x7ba84f,
  // blood-rose — the UNLEASH accent
  pink: '#c0455f',
  pinkNum: 0xc0455f,
  // moon-gold / amber — the warm hero
  yellow: '#e0a63c',
  yellowNum: 0xe0a63c,
  // weathered frost-steel (cold, not neon)
  sky: '#5f97a8',
  skyNum: 0x5f97a8,
  // arcane violet — accent only
  grape: '#9a5cd6',
  grapeNum: 0x9a5cd6,
  // dusky arcane indigo
  indigo: '#6d5aa0',
  indigoNum: 0x6d5aa0,
  // dried-blood crimson
  danger: '#cc3a34',
  dangerNum: 0xcc3a34,
  // bone / parchment text (warm off-white)
  white: '#f1e7d6',
  whiteNum: 0xf1e7d6,
  // warm ash for secondary text
  dim: '#9a8b7a',
};

export const NAV_TABS: { key: string; label: string }[] = [
  { key: 'Brawl', label: 'FIGHT' },
  { key: 'Build', label: 'BUILD' },
  { key: 'Vote', label: 'VOTE' },
  { key: 'Hall', label: 'HALL' },
];

/** Modern text: bold, subtle soft shadow, no heavy comic stroke. */
export const chunkyText = (
  scene: Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  color: string = C.white,
  _legacyStroke = 0
): Phaser.GameObjects.Text => {
  const t = scene.add
    .text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      fontStyle: 'bold',
      align: 'center',
    })
    .setOrigin(0.5);
  t.setShadow(0, 3, 'rgba(0,0,0,0.55)', 8, false, true);
  return t;
};

/** A frosted-glass rounded panel with a hairline border and top highlight. */
export const panel = (
  scene: Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fillNum = C.panelNum,
  radius = 22,
  borderNum = C.whiteNum,
  fillAlpha = 0.9
): Phaser.GameObjects.Graphics => {
  const g = scene.add.graphics();
  const left = x - w / 2;
  const top = y - h / 2;
  // soft drop shadow
  g.fillStyle(C.inkNum, 0.35);
  g.fillRoundedRect(left, top + 5, w, h, radius);
  // body
  g.fillStyle(fillNum, fillAlpha);
  g.fillRoundedRect(left, top, w, h, radius);
  // top gloss
  g.fillStyle(0xffffff, 0.05);
  g.fillRoundedRect(left + 3, top + 3, w - 6, h * 0.42, radius);
  // hairline border
  g.lineStyle(1.5, borderNum, borderNum === C.whiteNum ? 0.12 : 0.55);
  g.strokeRoundedRect(left, top, w, h, radius);
  return g;
};

export type Button = {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  setEnabled: (on: boolean) => void;
};

/** A glossy, springy rounded button. `fillNum` is the accent color. */
export const button = (
  scene: Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fillNum: number,
  onClick: () => void,
  fontSize = 28,
  textColor: string = C.white
): Button => {
  const container = scene.add.container(x, y);
  const r = Math.min(h / 2, 20);
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    const off = pressed ? 1 : 4;
    // shadow
    g.fillStyle(C.inkNum, 0.45);
    g.fillRoundedRect(-w / 2, -h / 2 + off, w, h, r);
    // base
    g.fillStyle(fillNum, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    // gloss top
    g.fillStyle(0xffffff, 0.22);
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.4, r);
    // border
    g.lineStyle(1.5, 0xffffff, 0.25);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  };
  draw(false);
  const text = scene.add
    .text(0, 0, label, { fontFamily: FONT, fontSize: `${fontSize}px`, color: textColor, fontStyle: 'bold' })
    .setOrigin(0.5);
  text.setShadow(0, 2, 'rgba(0,0,0,0.45)', 4, false, true);
  const hit = scene.add.rectangle(0, 0, w, h, 0xffffff, 0).setInteractive({ useHandCursor: true });
  container.add([g, text, hit]);

  let enabled = true;
  hit.on('pointerover', () => enabled && scene.tweens.add({ targets: container, scale: 1.05, duration: 90, ease: 'Back.easeOut' }));
  hit.on('pointerout', () => scene.tweens.add({ targets: container, scale: 1, duration: 90 }));
  hit.on('pointerdown', () => {
    if (!enabled) return;
    playSfx('sfx_click', 0.35);
    draw(true);
    scene.tweens.add({
      targets: container,
      scale: 0.94,
      duration: 70,
      yoyo: true,
      onComplete: () => {
        draw(false);
        onClick();
      },
    });
  });

  return {
    container,
    bg: hit,
    label: text,
    setEnabled: (on: boolean) => {
      enabled = on;
      container.setAlpha(on ? 1 : 0.4);
    },
  };
};

/**
 * Sleek gradient-mesh background: charcoal→indigo gradient with soft glowing
 * color orbs. Clean and modern — drawn behind everything.
 */
export const paintBackground = (scene: Scene): void => {
  scene.cameras.main.setBackgroundColor(C.bg);
  // deep-negative depths so scenes can layer their own backdrops above this
  const g = scene.add.graphics().setDepth(-12);
  g.fillGradientStyle(0x0a0710, 0x0a0710, 0x140d1c, 0x1c1226, 1);
  g.fillRect(0, 0, DESIGN_W, DESIGN_H);
  // soft glow orbs (layered translucent circles = mesh gradient feel):
  // ember, dried blood, arcane violet, faint moon-gold
  scene.add.circle(120, 170, 280, 0x6a2a12, 0.1).setDepth(-11);
  scene.add.circle(700, 1080, 320, 0x5a1424, 0.1).setDepth(-11);
  scene.add.circle(660, 320, 200, C.grapeNum, 0.06).setDepth(-11);
  scene.add.circle(140, 900, 220, 0x4a3a1a, 0.07).setDepth(-11);
  // cinematic grade — film grain + vignette tie all the art into one world
  if (scene.textures.exists('grain')) {
    scene.add.tileSprite(DESIGN_W / 2, DESIGN_H / 2, DESIGN_W, DESIGN_H, 'grain').setAlpha(0.05).setDepth(45);
  }
  if (scene.textures.exists('vignette')) {
    scene.add
      .image(DESIGN_W / 2, DESIGN_H / 2, 'vignette')
      .setDisplaySize(DESIGN_W + 80, DESIGN_H + 80)
      .setDepth(48)
      .setAlpha(0.62);
  }

  // gentle fade-in for smooth transitions
  scene.cameras.main.fadeIn(280, 10, 7, 16);
};

/** Transient banner that rises and fades — feedback messages. */
export const flashBanner = (scene: Scene, message: string, color: string = C.yellow): void => {
  const t = chunkyText(scene, DESIGN_W / 2, 150, message, 36, color);
  t.setFontFamily(FONT_DISPLAY);
  t.setDepth(1000).setScale(0.6);
  scene.tweens.add({ targets: t, scale: 1, duration: 200, ease: 'Back.easeOut' });
  scene.tweens.add({
    targets: t,
    y: 118,
    alpha: { from: 1, to: 0 },
    delay: 700,
    duration: 900,
    ease: 'Cubic.easeIn',
    onComplete: () => t.destroy(),
  });
};

/** Floating number/text popup at a point. */
export const floatText = (
  scene: Scene,
  x: number,
  y: number,
  message: string,
  color: string,
  size = 40
): void => {
  const t = chunkyText(scene, x, y, message, size, color);
  t.setDepth(1000);
  scene.tweens.add({
    targets: t,
    y: y - 95,
    alpha: { from: 1, to: 0 },
    scale: { from: 1.3, to: 0.85 },
    duration: 950,
    ease: 'Cubic.easeOut',
    onComplete: () => t.destroy(),
  });
};

/** Small sound toggle in the bottom corner — never force audio on anyone. */
const buildMuteToggle = (scene: Scene): void => {
  const x = 40;
  const y = 1214;
  const bg = scene.add.circle(x, y, 21, C.panelDarkNum, 0.85).setStrokeStyle(1.5, C.whiteNum, 0.15).setDepth(2950);
  const note = scene.add
    .text(x, y, '♪', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: C.dim })
    .setOrigin(0.5)
    .setDepth(2951);
  const strike = scene.add.rectangle(x, y, 30, 2.5, C.dangerNum, 0.95).setAngle(-45).setDepth(2952);
  const render = () => {
    strike.setVisible(isMuted());
    note.setColor(isMuted() ? C.dim : C.yellow);
  };
  render();
  bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
    setMuted(!isMuted());
    render();
    if (!isMuted()) playSfx('sfx_click', 0.3);
  });
};

/** The top nav: a glass bar with pill tabs; the active tab glows. */
export const buildNav = (scene: Scene, active: string): void => {
  buildMuteToggle(scene);
  const y = 60;
  panel(scene, DESIGN_W / 2, y, DESIGN_W - 24, 76, C.panelDarkNum, 26, C.whiteNum, 0.75);
  const pad = 26;
  const totalW = DESIGN_W - pad * 2;
  const gap = 10;
  const bw = (totalW - gap * (NAV_TABS.length - 1)) / NAV_TABS.length;
  NAV_TABS.forEach((tab, i) => {
    const x = pad + bw / 2 + i * (bw + gap);
    const isActive = tab.key === active;
    button(
      scene,
      x,
      y,
      bw,
      52,
      tab.label,
      isActive ? C.indigoNum : C.panelNum,
      () => {
        if (!isActive) {
          scene.cameras.main.fadeOut(160, 10, 7, 16);
          scene.time.delayedCall(160, () => scene.scene.start(tab.key));
        }
      },
      22,
      isActive ? C.white : C.dim
    );
  });
};
