import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { allKaijuFrames, KAIJU } from '../../shared/content';
import { C, DESIGN_W, DESIGN_H, FONT, FONT_TITLE } from '../ui';
import { SFX_KEYS, initSfx } from '../sfx';

/** Loads all kaiju animation frames, builds their anims, then enters the game. */
export class Preloader extends Scene {
  constructor() {
    super('Preloader');
  }

  preload() {
    this.cameras.main.setBackgroundColor(C.bg);
    const g = this.add.graphics();
    g.fillGradientStyle(0x0b0e1a, 0x0b0e1a, 0x141024, 0x1a1330, 1);
    g.fillRect(0, 0, DESIGN_W, DESIGN_H);
    this.add.circle(160, 260, 260, C.indigoNum, 0.12);
    this.add.circle(660, 1000, 300, C.pinkNum, 0.1);

    const title = this.add
      .text(DESIGN_W / 2, DESIGN_H / 2 - 70, 'KAIJUNK', { fontFamily: FONT_TITLE, fontSize: '92px', color: C.lime })
      .setOrigin(0.5);
    title.setShadow(0, 5, 'rgba(0,0,0,0.6)', 12, false, true);
    this.add
      .text(DESIGN_W / 2, DESIGN_H / 2, 'Emberfall sleeps. Something stirs in the Junkyard of Souls…', {
        fontFamily: FONT,
        fontSize: '22px',
        color: C.dim,
        align: 'center',
        wordWrap: { width: 600 },
      })
      .setOrigin(0.5);

    const bw = 480;
    const bh = 26;
    const by = DESIGN_H / 2 + 70;
    const track = this.add.graphics();
    track.fillStyle(C.inkNum, 0.6);
    track.fillRoundedRect(DESIGN_W / 2 - bw / 2, by - bh / 2, bw, bh, bh / 2);
    const bar = this.add.graphics();
    this.load.on('progress', (p: number) => {
      bar.clear();
      bar.fillStyle(C.limeNum, 1);
      bar.fillRoundedRect(DESIGN_W / 2 - bw / 2 + 3, by - bh / 2 + 3, Math.max(bh, (bw - 6) * p), bh - 6, (bh - 6) / 2);
    });

    this.load.setPath('../assets/sfx');
    for (const key of SFX_KEYS) this.load.audio(key, `${key}.wav`);

    this.load.setPath('../assets/music');
    this.load.audio('music_night', 'night_ambience.ogg');

    this.load.setPath('../assets/kaiju');
    for (const f of allKaijuFrames()) this.load.image(f.key, f.file);
  }

  create() {
    initSfx(this);
    this.makeGradeTextures();
    // soft round spark texture for spell particles
    const spark = this.add.graphics();
    spark.fillStyle(0xffffff, 0.35);
    spark.fillCircle(16, 16, 16);
    spark.fillStyle(0xffffff, 1);
    spark.fillCircle(16, 16, 8);
    spark.generateTexture('spark', 32, 32);
    spark.destroy();

    for (const k of KAIJU) {
      // painted (smooth) art gets linear filtering + higher fps
      if (k.smooth) {
        for (let i = 1; i <= k.idles; i++) this.textures.get(`${k.id}_idle${i}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
        for (let i = 1; i <= k.hurts; i++) this.textures.get(`${k.id}_hurt${i}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
        for (let i = 1; i <= k.deaths; i++) this.textures.get(`${k.id}_death${i}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
        for (let i = 1; i <= k.attacks; i++) this.textures.get(`${k.id}_attack${i}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
      this.anims.create({
        key: `${k.id}_idle`,
        frames: Array.from({ length: k.idles }, (_, i) => ({ key: `${k.id}_idle${i + 1}` })),
        frameRate: k.smooth ? 12 : 4,
        repeat: -1,
      });
      this.anims.create({
        key: `${k.id}_hurt`,
        frames: Array.from({ length: k.hurts }, (_, i) => ({ key: `${k.id}_hurt${i + 1}` })),
        frameRate: 12,
        repeat: 0,
      });
      this.anims.create({
        key: `${k.id}_death`,
        frames: Array.from({ length: k.deaths }, (_, i) => ({ key: `${k.id}_death${i + 1}` })),
        frameRate: k.smooth ? 12 : 10,
        repeat: 0,
      });
      this.anims.create({
        key: `${k.id}_attack`,
        frames: Array.from({ length: k.attacks }, (_, i) => ({ key: `${k.id}_attack${i + 1}` })),
        frameRate: k.smooth ? 14 : 10,
        repeat: 0,
      });
    }
    // wait for the display fonts so the first render uses them (no FOUT)
    const go = () => this.scene.start('Brawl');
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.load) {
      Promise.all([fonts.load("40px 'Metamorphous'"), fonts.load("40px 'RPG Awesome'")])
        .then(go)
        .catch(go);
    } else {
      go();
    }
  }

  /** Generate a vignette + film-grain texture for the cinematic grade. */
  private makeGradeTextures() {
    const vt = this.textures.createCanvas('vignette', 256, 256);
    if (vt) {
      const ctx = vt.context;
      const grad = ctx.createRadialGradient(128, 128, 66, 128, 128, 188);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0.92)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      vt.refresh();
    }
    const gt = this.textures.createCanvas('grain', 128, 128);
    if (gt) {
      const ctx = gt.context;
      const img = ctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(Math.random() * 255);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      gt.refresh();
    }

    // the blood moon — painted with real radial gradients (no banding)
    const mt = this.textures.createCanvas('moon', 512, 512);
    if (mt) {
      const ctx = mt.context;
      const cx = 256;
      const cy = 256;
      const R = 250;
      const base = ctx.createRadialGradient(cx - 70, cy - 80, 30, cx, cy, R);
      base.addColorStop(0, '#f6e3c2');
      base.addColorStop(0.55, '#e6bd92');
      base.addColorStop(0.85, '#c98d62');
      base.addColorStop(1, '#a05a3c');
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      // soft craters
      const craters: Array<[number, number, number]> = [
        [-80, -60, 34], [60, -100, 24], [100, 40, 42], [-40, 90, 28], [10, -10, 18], [-130, 20, 20], [70, 130, 22],
      ];
      for (const [ox, oy, cr] of craters) {
        const cg = ctx.createRadialGradient(cx + ox, cy + oy, cr * 0.15, cx + ox, cy + oy, cr);
        cg.addColorStop(0, 'rgba(150,84,52,0.5)');
        cg.addColorStop(1, 'rgba(150,84,52,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, cr, 0, Math.PI * 2);
        ctx.fill();
      }
      // blood limb-darkening toward the rim
      const rim = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
      rim.addColorStop(0, 'rgba(120,30,30,0)');
      rim.addColorStop(0.8, 'rgba(120,30,30,0.18)');
      rim.addColorStop(1, 'rgba(90,18,26,0.75)');
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      mt.refresh();
    }
    // a soft white radial glow — tint it at draw time for halos of any color
    const st = this.textures.createCanvas('softglow', 256, 256);
    if (st) {
      const ctx = st.context;
      const gg = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      gg.addColorStop(0, 'rgba(255,255,255,0.55)');
      gg.addColorStop(0.4, 'rgba(255,255,255,0.22)');
      gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(0, 0, 256, 256);
      st.refresh();
    }
  }
}
