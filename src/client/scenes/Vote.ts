import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import type { QueueResponse, QueueEntry, VoteResponse, InitResponse } from '../../shared/api';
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
import { renderKaiju } from '../monster';

const ROW_H = 132;
const FIRST_ROW_Y = 300;
const MAX_ROWS = 6;

/** Short district names — index-aligned with the FIGHT screen's roster. */
const DISTRICT_SHORT = ['CATHEDRAL', 'FOUNDRY', 'DOCKS', 'OLD TOWN', 'ARCANUM'];

export class Vote extends Scene {
  private busy = false;

  constructor() {
    super('Vote');
  }

  init() {
    this.busy = false;
  }

  create() {
    paintBackground(this);
    buildNav(this, 'Vote');
    const cx = DESIGN_W / 2;
    const title = chunkyText(this, cx, 146, 'THE SUMMONING CIRCLE', 34, '#ffd76a').setFontFamily(FONT_DISPLAY);
    title.setShadow(0, 3, 'rgba(120,40,10,0.85)', 12, false, true);
    this.add.rectangle(cx - 268, 146, 70, 2, 0xffd76a, 0.4);
    this.add.rectangle(cx + 268, 146, 70, 2, 0xffd76a, 0.4);
    this.add.circle(cx - 310, 146, 3, 0xffd76a, 0.5);
    this.add.circle(cx + 310, 146, 3, 0xffd76a, 0.5);
    chunkyText(this, cx, 186, 'The coven chooses which horror rises next…', 19, C.dim);
    void this.loadQueue();
    void this.loadMap();
  }

  /** 🗺 The scarred city — dawns lost per district, remembered forever. */
  private async loadMap() {
    try {
      const res = await fetch('/api/init');
      if (!res.ok) return;
      const data = (await res.json()) as InitResponse;
      this.buildMap(data.districtFalls ?? []);
    } catch {
      /* the map is flavor — never break the screen for it */
    }
  }

  private buildMap(falls: number[]) {
    const cx = DESIGN_W / 2;
    const y = 1130;
    panel(this, cx, y, 730, 150, 0x0d0a18, 20, C.dangerNum, 0.92);
    chunkyText(this, cx, y - 52, 'EMBERFALL — THE SCARS', 18, '#ffd76a').setFontFamily(FONT_DISPLAY);
    const colW = 138;
    const startX = cx - colW * 2;
    DISTRICT_SHORT.forEach((name, i) => {
      const x = startX + i * colW;
      const n = falls[i] ?? 0;
      // a tiny silhouette, more fire the more it has burned
      const g = this.add.graphics();
      g.fillStyle(n > 0 ? 0x1c0e14 : 0x141026, 1);
      g.fillRect(x - 26, y - 20, 15, 26);
      g.fillRect(x - 8, y - 28, 17, 34);
      g.fillRect(x + 12, y - 14, 13, 20);
      if (n > 0) {
        const flame = this.add.circle(x, y - 30, 5 + Math.min(6, n), 0xff7a1c, 0.75);
        this.tweens.add({ targets: flame, scaleY: 1.5, scaleX: 0.7, alpha: 0.35, duration: 320, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      this.add
        .text(x, y + 22, name, { fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: C.dim })
        .setOrigin(0.5);
      this.add
        .text(x, y + 42, n > 0 ? `burned ×${n}` : 'stands', {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: 'bold',
          color: n > 0 ? C.danger : C.lime,
        })
        .setOrigin(0.5);
    });
  }

  private async loadQueue() {
    try {
      const res = await fetch('/api/queue');
      if (!res.ok) throw new Error(`queue ${res.status}`);
      const data = (await res.json()) as QueueResponse;
      if (data.entries.length === 0) {
        this.showEmpty();
        return;
      }
      data.entries.slice(0, MAX_ROWS).forEach((entry, i) => this.buildRow(entry, i));
    } catch (e) {
      console.error('queue load failed', e);
      this.showEmpty();
    }
  }

  private showEmpty() {
    const cx = DESIGN_W / 2;
    panel(this, cx, 640, 640, 340, 0x0d0a18, 24, C.grapeNum, 0.94);
    this.add
      .text(cx, 590, HEX_GLYPH.arcane ?? '', { fontFamily: RA_FONT, fontSize: '120px' })
      .setOrigin(0.5)
      .setTint(C.grapeNum)
      .setAlpha(0.12);
    chunkyText(this, cx, 590, 'The circle stands empty.', 27, C.white);
    chunkyText(this, cx, 630, 'No horrors await the summoning. Forge the first.', 18, C.dim);
    button(this, cx, 726, 320, 84, 'FORGE ONE', C.pinkNum, () => this.scene.start('Build'), 27, C.white);
  }

  private buildRow(entry: QueueEntry, i: number) {
    const y = FIRST_ROW_Y + i * ROW_H;
    const cx = DESIGN_W / 2;
    const lead = i === 0;
    panel(this, cx, y, 730, ROW_H - 14, 0x0d0a18, 18, lead ? 0xd9a824 : C.grapeNum, lead ? 0.96 : 0.9);
    if (lead) {
      // the front-runner — next to rise over Emberfall
      panel(this, cx, y - ROW_H / 2 + 8, 190, 26, 0x1a1226, 12, 0xd9a824, 1);
      chunkyText(this, cx, y - ROW_H / 2 + 8, 'NEXT TO RISE', 18, '#ffd76a');
    }

    // rank medallion
    const medal = lead ? 0xd9a824 : 0x241a3a;
    this.add.circle(66, y, 16, medal, 1).setStrokeStyle(2, 0x05040c, 0.7);
    this.add
      .text(66, y, `${i + 1}`, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: lead ? C.ink : C.dim })
      .setOrigin(0.5);

    // mini monster on a faint ring
    const rg = this.add.graphics();
    rg.lineStyle(1.5, C.grapeNum, 0.35);
    rg.strokeEllipse(160, y + 40, 110, 24);
    renderKaiju(this, 160, y, { kaiju: entry.monster.kaiju, tint: entry.monster.tint, aura: entry.monster.aura }, 96);

    // name + creator + votes
    this.add
      .text(280, y - 30, entry.monster.name, {
        fontFamily: FONT_DISPLAY,
        fontSize: '22px',
        color: C.white,
        stroke: C.ink,
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);
    this.add
      .text(280, y + 2, `forged by u/${entry.monster.creator}`, {
        fontFamily: FONT,
        fontSize: '18px',
        color: C.dim,
      })
      .setOrigin(0, 0.5);
    const votesText = this.add
      .text(280, y + 32, `${entry.votes} vow${entry.votes === 1 ? '' : 's'}`, {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd76a',
        stroke: C.ink,
        strokeThickness: 2,
      })
      .setOrigin(0, 0.5);

    // vote button
    const btn = button(
      this,
      660,
      y,
      120,
      74,
      entry.minePicked ? 'VOWED' : 'VOTE',
      entry.minePicked ? 0x241a3a : C.limeNum,
      () => {
        if (entry.minePicked) return;
        void this.vote(entry, votesText, btn.label, btn.setEnabled);
      },
      21,
      entry.minePicked ? C.dim : C.ink
    );
    if (entry.minePicked) btn.setEnabled(false);
  }

  private async vote(
    entry: QueueEntry,
    votesText: Phaser.GameObjects.Text,
    label: Phaser.GameObjects.Text,
    setEnabled: (on: boolean) => void
  ) {
    if (this.busy) return;
    this.busy = true;
    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monsterId: entry.monster.id }),
      });
      const data = (await res.json()) as VoteResponse;
      votesText.setText(`${data.votes} vow${data.votes === 1 ? '' : 's'}`);
      if (data.ok) {
        entry.minePicked = true;
        label.setText('VOWED');
        setEnabled(false);
        flashBanner(this, 'Your vow is cast.', C.lime);
        if (data.newDeeds && data.newDeeds.length > 0) {
          const names = data.newDeeds.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name).filter(Boolean).join(', ');
          if (names) this.time.delayedCall(700, () => flashBanner(this, `❦ DEED EARNED: ${names}`, C.yellow));
        }
      } else {
        flashBanner(this, data.message, C.yellow);
      }
    } catch (e) {
      console.error('vote failed', e);
      flashBanner(this, 'The vow fizzled. Try again!', C.danger);
    } finally {
      this.busy = false;
    }
  }
}
