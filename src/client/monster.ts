import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { findKaiju, findTint, findAura } from '../shared/content';
import { C } from './ui';

export type MonsterParts = {
  kaiju: string;
  tint: string;
  aura?: string;
};

export type MonsterView = {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  react: (superEffective: boolean) => void;
  attack: () => void;
  die: (onDone: () => void) => void;
};

/**
 * Renders an animated kaiju sprite (idle loop) with an optional tint and, for
 * bosses, a menacing dark-halo + blood-red aura. `h` is the desired on-screen
 * creature height. Returns hooks to play hurt/death animations.
 */
export const renderKaiju = (
  scene: Scene,
  x: number,
  y: number,
  m: MonsterParts,
  h = 300,
  menacing = false
): MonsterView => {
  const kaiju = findKaiju(m.kaiju) ?? findKaiju('dragon')!;
  const tintNum = findTint(m.tint)?.num ?? 0xffffff;
  // scale by how much of its canvas the creature actually fills
  const scale = h / (kaiju.nativeH * kaiju.fill);

  const container = scene.add.container(x, y);

  // soft gradient glows (the 'softglow' texture) — never hard-edged circles
  const hasGlowTex = scene.textures.exists('softglow');
  if (menacing && hasGlowTex) {
    container.add(scene.add.image(0, 0, 'softglow').setDisplaySize(h * 2, h * 2).setTint(0x120006).setAlpha(0.8));
  }
  const glow = hasGlowTex
    ? scene.add
        .image(0, h * 0.02, 'softglow')
        .setDisplaySize(h * (menacing ? 1.6 : 1.35), h * (menacing ? 1.6 : 1.35))
        .setTint(menacing ? C.dangerNum : C.indigoNum)
        .setAlpha(menacing ? 0.4 : 0.28)
    : scene.add.circle(0, h * 0.02, h * (menacing ? 0.5 : 0.42), menacing ? C.dangerNum : C.indigoNum, 0.2);
  const shadow = scene.add.ellipse(0, h * 0.42, h * 0.7, h * 0.13, C.inkNum, 0.45);
  container.add([glow, shadow]);

  // elemental aura: a soft halo behind + rising sparks
  const auraNum = m.aura ? findAura(m.aura)?.num ?? 0 : 0;
  if (auraNum && hasGlowTex) {
    const ring = scene.add.image(0, h * 0.02, 'softglow').setDisplaySize(h * 1.5, h * 1.5).setTint(auraNum).setAlpha(0.3);
    container.add(ring);
    scene.tweens.add({ targets: ring, alpha: 0.48, scale: ring.scaleX * 1.08, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  const sprite = scene.add.sprite(0, 0, `${kaiju.id}_idle1`);
  sprite.setScale(scale);
  if (tintNum !== 0xffffff) sprite.setTint(tintNum);
  sprite.play(`${kaiju.id}_idle`);
  container.add(sprite);

  if (auraNum) {
    for (let i = 0; i < 9; i++) {
      const sx = (Math.random() - 0.5) * h * 0.7;
      const startY = h * 0.4;
      const spark = scene.add.circle(sx, startY, 2 + Math.random() * 3, auraNum, 0.9);
      container.add(spark);
      scene.tweens.add({
        targets: spark,
        y: startY - h * (0.7 + Math.random() * 0.4),
        alpha: 0,
        duration: 1200 + Math.random() * 1000,
        repeat: -1,
        delay: Math.random() * 1000,
        ease: 'Sine.easeIn',
      });
    }
  }

  const applyTint = () => {
    if (tintNum !== 0xffffff) sprite.setTint(tintNum);
    else sprite.clearTint();
  };

  // idle bob — animate the SPRITE inside the container so the container's
  // position stays free for entrances / knockbacks (no tween conflicts)
  scene.tweens.add({ targets: sprite, y: -8, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.tweens.add({
    targets: glow,
    alpha: menacing ? 0.58 : 0.4,
    scale: glow.scaleX * (menacing ? 1.12 : 1.06),
    duration: menacing ? 900 : 1500,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });

  const react = (superEffective: boolean) => {
    sprite.play(`${kaiju.id}_hurt`, true);
    sprite.once('animationcomplete', () => sprite.play(`${kaiju.id}_idle`, true));
    sprite.setTint(superEffective ? 0xffffff : 0xff6b6b);
    scene.time.delayedCall(superEffective ? 160 : 90, applyTint);
    scene.tweens.add({
      targets: container,
      x: x + (superEffective ? 20 : 8),
      duration: 55,
      yoyo: true,
      repeat: superEffective ? 4 : 1,
      ease: 'Sine.easeInOut',
      onComplete: () => container.setX(x),
    });
  };

  /** The beast lashes out — plays its attack animation and lunges forward. */
  const attack = () => {
    sprite.play(`${kaiju.id}_attack`, true);
    sprite.once('animationcomplete', () => sprite.play(`${kaiju.id}_idle`, true));
    scene.tweens.add({
      targets: container,
      y: y + 24,
      scaleX: 1.06,
      scaleY: 0.96,
      duration: 130,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        container.setY(y);
        container.setScale(1);
      },
    });
  };

  const die = (onDone: () => void) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onDone();
    };
    scene.tweens.killTweensOf(container);
    scene.tweens.killTweensOf(sprite);
    sprite.setY(0);
    sprite.play(`${kaiju.id}_death`, true);
    applyTint();
    sprite.once('animationcomplete', () => {
      scene.tweens.add({
        targets: container,
        alpha: 0,
        y: y + 60,
        duration: 500,
        ease: 'Cubic.easeIn',
        onComplete: finish,
      });
    });
    // safety: fire even if the anim event is missed
    scene.time.delayedCall(1600, finish);
  };

  return { container, sprite, react, attack, die };
};
