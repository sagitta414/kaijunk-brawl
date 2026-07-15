/**
 * Per-element sound synthesis (Web Audio). Each hex has a genuinely distinct
 * TIMBRE — not just a pitch-shifted sample — so fire, frost, storm… are
 * instantly tellable by ear. Code-only: no audio files, no licensing.
 */
import { isMuted } from './sfx';

let ac: AudioContext | null = null;
let master: GainNode | null = null;

/** Lazily create (and resume) a shared AudioContext. Null if unsupported. */
const ctx = (): AudioContext | null => {
  try {
    if (!ac) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.5;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') void ac.resume();
    return ac;
  } catch {
    return null;
  }
};

const noiseBuffer = (c: AudioContext, dur: number): AudioBuffer => {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
};

/** A pitched oscillator with a fast attack + exponential decay envelope. */
const tone = (
  c: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  f0: number,
  f1: number,
  t0: number,
  dur: number,
  peak: number
) => {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
};

/** A filtered noise burst — crackles, zaps, splats. */
const noise = (
  c: AudioContext,
  dest: AudioNode,
  dur: number,
  filt: BiquadFilterType,
  filtHz: number,
  peak: number,
  t0: number
) => {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter();
  f.type = filt;
  f.frequency.value = filtHz;
  const g = c.createGain();
  g.gain.setValueAtTime(peak, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
};

/** Play the distinct sound for one element. Never throws; respects mute. */
export const playElementSound = (id: string): void => {
  if (isMuted()) return;
  const c = ctx();
  if (!c || !master) return;
  const t = c.currentTime;
  const M = master;
  try {
    switch (id) {
      case 'fire': // low roar + warm crackle
        tone(c, M, 'sawtooth', 120, 70, t, 0.5, 0.24);
        noise(c, M, 0.42, 'lowpass', 900, 0.16, t);
        break;
      case 'frost': // bright glassy tings
        [1568, 2093, 2637].forEach((f, i) => tone(c, M, 'triangle', f, f, t + i * 0.04, 0.3, 0.13));
        noise(c, M, 0.16, 'highpass', 4200, 0.05, t);
        break;
      case 'storm': // sharp electric zap
        noise(c, M, 0.18, 'highpass', 2600, 0.32, t);
        tone(c, M, 'square', 420, 1700, t, 0.12, 0.12);
        break;
      case 'venom': {
        // gurgling wobble (LFO-modulated low sine)
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = 180;
        const lfo = c.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 17;
        const lg = c.createGain();
        lg.gain.value = 65;
        lfo.connect(lg).connect(o.frequency);
        const g = c.createGain();
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o.connect(g).connect(M);
        o.start(t);
        lfo.start(t);
        o.stop(t + 0.53);
        lfo.stop(t + 0.53);
        break;
      }
      case 'void': // deep descending implosion
        tone(c, M, 'sine', 320, 38, t, 0.7, 0.3);
        tone(c, M, 'sine', 160, 20, t, 0.7, 0.18);
        break;
      case 'blood': // wet thud + splat
        tone(c, M, 'sine', 130, 55, t, 0.26, 0.28);
        noise(c, M, 0.12, 'bandpass', 700, 0.14, t);
        break;
      case 'light': // shimmering bell triad
        [1046, 1318, 1568].forEach((f) => tone(c, M, 'sine', f, f, t, 0.6, 0.1));
        break;
      case 'arcane': // detuned rising shimmer
        tone(c, M, 'triangle', 440, 880, t, 0.5, 0.12);
        tone(c, M, 'triangle', 444, 884, t, 0.5, 0.1);
        break;
      default:
        tone(c, M, 'sine', 440, 440, t, 0.2, 0.1);
    }
  } catch {
    /* audio must never break gameplay */
  }
};
