import { Scene } from 'phaser';
import type { InitResponse, LeaderEntry, TrophyEntry } from '../../shared/api';
import { findTint } from '../../shared/content';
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
  panel,
} from '../ui';

// medallion tints: gold, silver, bronze, then plain iron
const MEDAL_TINT = [0xd9a824, 0x9aa4b4, 0xb0713c];

export class Hall extends Scene {
  constructor() {
    super('Hall');
  }

  create() {
    paintBackground(this);
    buildNav(this, 'Hall');
    const cx = DESIGN_W / 2;
    if (this.textures.exists('softglow')) {
      this.add.image(cx, 150, 'softglow').setDisplaySize(420, 200).setTint(0x8a5c20).setAlpha(0.4);
    }
    const title = chunkyText(this, cx, 146, 'THE GRIMOIRE', 38, '#ffd76a').setFontFamily(FONT_DISPLAY);
    title.setShadow(0, 3, 'rgba(120,40,10,0.85)', 12, false, true);
    this.add.rectangle(cx - 220, 146, 100, 2, 0xffd76a, 0.4);
    this.add.rectangle(cx + 220, 146, 100, 2, 0xffd76a, 0.4);
    this.add.circle(cx - 274, 146, 3, 0xffd76a, 0.5);
    this.add.circle(cx + 274, 146, 3, 0xffd76a, 0.5);
    chunkyText(this, cx, 186, 'Legends of Emberfall — summoners & banishers', 19, C.dim);
    // OGA-BY 3.0 attribution for the kaiju art
    this.add
      .text(cx, 1250, 'Art: “Pixel Art RPG Monsters” (OGA-BY 3.0) · “Dragon” by Cethiel (CC0) · Ambience by JaggedStone (CC0) · OpenGameArt', {
        fontFamily: FONT,
        fontSize: '19px',
        color: C.dim,
      })
      .setOrigin(0.5);
    void this.loadHall();
  }

  private async loadHall() {
    try {
      const res = await fetch('/api/init');
      if (!res.ok) throw new Error(`init ${res.status}`);
      const data = (await res.json()) as InitResponse;

      chunkyText(
        this,
        DESIGN_W / 2,
        228,
        `NIGHT ${data.dayCount + 1}   ·   ${data.nibblins} hexes cast   ·   ${data.slays} banished   ·   ${data.townFalls} dawns lost`,
        18,
        C.yellow
      );

      this.block(
        420,
        'DREAD SUMMONERS',
        'Infamy — how long their horrors terrorized Emberfall',
        data.hallTop,
        C.pink,
        C.pinkNum,
        'void',
        (s) => `${s} infamy`
      );
      this.block(
        736,
        'MASTER BANISHERS',
        'Damage dealt banishing the horde',
        data.brawlTop,
        C.sky,
        C.skyNum,
        'light',
        (s) => `${s} dmg`
      );
      this.trophyWall(1048, data.trophies ?? []);
    } catch (e) {
      console.error('hall load failed', e);
      chunkyText(this, DESIGN_W / 2, 500, 'The hall is dusty… try again.', 24, C.dim, 3);
    }
  }

  /** A page of the grimoire — obsidian parchment, a rune watermark, and the
   *  names of the coven's legends with forged rank medallions. */
  private block(
    centerY: number,
    title: string,
    subtitle: string,
    entries: LeaderEntry[],
    accent: string,
    accentNum: number,
    watermark: string,
    fmt: (score: number) => string
  ) {
    panel(this, DESIGN_W / 2, centerY, 730, 300, 0x0d0a18, 24, accentNum, 0.94);
    // a faint elemental rune haunts the page
    this.add
      .text(DESIGN_W / 2, centerY + 20, HEX_GLYPH[watermark] ?? '', { fontFamily: RA_FONT, fontSize: '150px' })
      .setOrigin(0.5)
      .setTint(accentNum)
      .setAlpha(0.06);
    chunkyText(this, DESIGN_W / 2, centerY - 116, title, 27, accent).setFontFamily(FONT_DISPLAY);
    chunkyText(this, DESIGN_W / 2, centerY - 86, subtitle, 18, C.dim);
    this.add.rectangle(DESIGN_W / 2, centerY - 66, 620, 1.5, accentNum, 0.35);

    if (entries.length === 0) {
      chunkyText(this, DESIGN_W / 2, centerY + 8, 'These pages are blank.', 22, C.white);
      chunkyText(this, DESIGN_W / 2, centerY + 42, 'No legends yet — write yours tonight.', 18, C.dim);
      return;
    }

    const startY = centerY - 38;
    entries.slice(0, 5).forEach((e, i) => {
      const y = startY + i * 40;
      // forged medallion: gold / silver / bronze, then dark iron
      const tint = MEDAL_TINT[i] ?? 0x241a3a;
      this.add.circle(122, y, 15, tint, 1).setStrokeStyle(2, 0x05040c, 0.7);
      this.add
        .text(122, y, `${i + 1}`, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: 'bold',
          color: i < 3 ? C.ink : C.dim,
        })
        .setOrigin(0.5);
      this.add
        .text(165, y, `u/${e.name}`, {
          fontFamily: FONT,
          fontSize: '23px',
          fontStyle: i === 0 ? 'bold' : 'normal',
          color: C.white,
          stroke: C.ink,
          strokeThickness: 3,
        })
        .setOrigin(0, 0.5);
      // dotted leader line between name and score
      this.add.rectangle(DESIGN_W / 2 + 60, y + 2, 150, 1, accentNum, 0.18);
      this.add
        .text(DESIGN_W - 80, y, fmt(e.score), {
          fontFamily: FONT,
          fontSize: '21px',
          color: accent,
          stroke: C.ink,
          strokeThickness: 3,
        })
        .setOrigin(1, 0.5);
    });
  }

  /** 🏆 The Trophy Wall — banished beasts' heads mounted in the Grimoire. */
  private trophyWall(centerY: number, trophies: TrophyEntry[]) {
    const cx = DESIGN_W / 2;
    panel(this, cx, centerY, 730, 280, 0x0d0a18, 24, 0xd9a824, 0.94);
    chunkyText(this, cx, centerY - 106, 'THE TROPHY WALL', 27, '#ffd76a').setFontFamily(FONT_DISPLAY);
    chunkyText(this, cx, centerY - 76, 'Banished horrors, mounted in memory', 18, C.dim);
    this.add.rectangle(cx, centerY - 56, 620, 1.5, 0xd9a824, 0.35);

    if (trophies.length === 0) {
      chunkyText(this, cx, centerY + 14, 'The wall is bare.', 22, C.white);
      chunkyText(this, cx, centerY + 48, 'Banish tonight’s beast and mount its head here.', 18, C.dim);
      return;
    }

    const shown = trophies.slice(0, 4);
    const gap = 176;
    const startX = cx - ((shown.length - 1) * gap) / 2;
    shown.forEach((t, i) => {
      const x = startX + i * gap;
      const y = centerY + 8;
      if (this.textures.exists('softglow')) {
        this.add.image(x, y, 'softglow').setDisplaySize(130, 130).setTint(0x8a2a1c).setAlpha(0.4);
      }
      // the mounted head — its sprite, dimmed like a hunting trophy
      const key = `${t.kaiju}_idle1`;
      if (this.textures.exists(key)) {
        const img = this.add.image(x, y, key);
        img.setScale(86 / Math.max(1, img.height));
        const tintNum = findTint(t.tint)?.num ?? 0xffffff;
        if (tintNum !== 0xffffff) img.setTint(tintNum);
        img.setAlpha(0.92);
        // slow trophy sway — still faintly alive…
        this.tweens.add({ targets: img, angle: 2, duration: 2600 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      const name = t.name.length > 15 ? `${t.name.slice(0, 14)}…` : t.name;
      this.add
        .text(x, y + 62, name, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: C.white })
        .setOrigin(0.5);
      const slain = t.slayer ? `slain by u/${t.slayer}` : 'slain by the coven';
      this.add
        .text(x, y + 82, slain, { fontFamily: FONT, fontSize: '19px', color: C.dim })
        .setOrigin(0.5);
    });
  }
}
