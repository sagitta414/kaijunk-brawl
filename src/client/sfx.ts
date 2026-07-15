import { Scene } from 'phaser';
import * as Phaser from 'phaser';

/** All sound-effect keys (files live in public/assets/sfx/<key>.wav). */
export const SFX_KEYS = [
  'sfx_cast',
  'sfx_reso',
  'sfx_wrong',
  'sfx_shatter',
  'sfx_banish',
  'sfx_click',
  'sfx_spawn',
  'sfx_ult',
  'sfx_vote',
] as const;

let manager: Phaser.Sound.NoAudioSoundManager | Phaser.Sound.HTML5AudioSoundManager | Phaser.Sound.WebAudioSoundManager | null = null;

/** Wire the global sound manager (called once from the Preloader). */
export const initSfx = (scene: Scene): void => {
  manager = scene.sound;
  manager.mute = isMuted();
};

/** Persisted mute preference (falls back gracefully in sandboxed iframes). */
export const isMuted = (): boolean => {
  try {
    return localStorage.getItem('kj_mute') === '1';
  } catch {
    return false;
  }
};

export const setMuted = (on: boolean): void => {
  try {
    localStorage.setItem('kj_mute', on ? '1' : '0');
  } catch {
    /* private mode / sandbox — session-only mute still works */
  }
  if (manager) manager.mute = on;
};

/** Play a one-shot sound effect. Never throws — audio must not break gameplay.
 *  `rate` pitch-shifts the sample (1 = normal) so one file can voice many things. */
export const playSfx = (key: string, volume = 0.5, rate = 1): void => {
  try {
    manager?.play(key, { volume, rate });
  } catch {
    /* ignore audio errors (autoplay policy, missing file, etc.) */
  }
};

let musicStarted = false;

/** Start the looping night ambience once per page load, respecting the
 *  browser autoplay lock (waits for the first user gesture if needed). */
export const startMusic = (): void => {
  if (musicStarted || !manager) return;
  musicStarted = true;
  const m = manager;
  const play = () => {
    try {
      m.play('music_night', { loop: true, volume: 0.28 });
    } catch {
      /* audio must never break gameplay */
    }
  };
  try {
    if (m.locked) m.once('unlocked', play);
    else play();
  } catch {
    /* ignore */
  }
};
