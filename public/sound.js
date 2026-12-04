// Procedural soundtrack (no audio files). The same scheduler runs live in an
// AudioContext and offline in an OfflineAudioContext for video export.

export const BPM = 118;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;

// i–VI–III–VII in A minor: Am, F, C, G
const PROG = [
  { root: 110.0, tones: [220.0, 261.63, 329.63, 440.0] },
  { root: 87.31, tones: [174.61, 220.0, 261.63, 349.23] },
  { root: 130.81, tones: [261.63, 329.63, 392.0, 523.25] },
  { root: 98.0, tones: [196.0, 246.94, 293.66, 392.0] },
];
const ARP = [0, 2, 1, 3, 2, 1, 3, 2];

let noiseCache = new WeakMap();
function noise(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}

function env(ctx, t, attack, decay, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function kick(ctx, out, t) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(160, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  const g = env(ctx, t, 0.002, 0.38, 0.95);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.45);
}

function hat(ctx, out, t, v = 0.18) {
  const s = ctx.createBufferSource();
  s.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 8000;
  const g = env(ctx, t, 0.001, 0.05, v);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + 0.08);
}

function clap(ctx, out, t) {
  const s = ctx.createBufferSource();
  s.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1700;
  f.Q.value = 0.8;
  const g = env(ctx, t, 0.002, 0.2, 0.5);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + 0.25);
}

function bass(ctx, out, t, freq, len) {
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = freq;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(900, t);
  f.frequency.exponentialRampToValueAtTime(180, t + len);
  const g = env(ctx, t, 0.005, len, 0.32);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.05);
}

function pluck(ctx, out, t, freq, v = 0.12) {
  const o = ctx.createOscillator();
  o.type = 'square';
  o.frequency.value = freq;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(3200, t);
  f.frequency.exponentialRampToValueAtTime(500, t + 0.22);
  const g = env(ctx, t, 0.003, 0.24, v);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.3);
}

/** Schedules bar `n` of the loop starting at time t. */
export function scheduleBar(ctx, out, t, n) {
  const chord = PROG[n % PROG.length];
  const intro = n < 2;
  for (let s = 0; s < 8; s++) {
    const st = t + s * (BEAT / 2);
    pluck(ctx, out, st, chord.tones[ARP[s]] * (n % 8 >= 4 ? 2 : 1), intro ? 0.09 : 0.11);
    if (!intro) {
      if (s % 2 === 0) kick(ctx, out, st);
      if (s % 2 === 1) hat(ctx, out, st);
      if (s === 2 || s === 6) clap(ctx, out, st);
      bass(ctx, out, st, chord.root * (s % 2 ? 2 : 1), BEAT / 2 - 0.02);
    }
  }
}

export function whoosh(ctx, out, t) {
  const s = ctx.createBufferSource();
  s.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(5000, t + 0.35);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  s.connect(f).connect(g).connect(out);
  s.start(t);
  s.stop(t + 0.5);
}

export function blip(ctx, out, t, up = true) {
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(up ? 660 : 330, t);
  o.frequency.exponentialRampToValueAtTime(up ? 1320 : 165, t + 0.12);
  const g = env(ctx, t, 0.003, 0.18, 0.3);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.22);
}

function masterChain(ctx) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  const gain = ctx.createGain();
  gain.gain.value = 0.55;
  gain.connect(comp).connect(ctx.destination);
  return gain;
}

/** Renders `seconds` of the soundtrack into an AudioBuffer (for video export). */
export async function renderSoundtrack(seconds, cues = [], sampleRate = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const out = masterChain(ctx);
  for (let n = 0; n * BAR < seconds; n++) scheduleBar(ctx, out, n * BAR, n + 2);
  for (const c of cues) if (c < seconds - 0.5) whoosh(ctx, out, c);
  return ctx.startRendering().then((buf) => {
    // Fade the last second out.
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      const n = sampleRate;
      for (let i = 0; i < n; i++) d[d.length - n + i] *= 1 - i / n;
    }
    return buf;
  });
}

/** Live music player with a look-ahead scheduler. */
export class Music {
  constructor() {
    this.ctx = null;
    this.out = null;
    this.muted = false;
    this.timer = 0;
    this.nextBar = 0;
    this.bar = 0;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.out = masterChain(this.ctx);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }
  /** Starts the loop `delay` seconds from now, at bar index `bar` (keeps the story's beat grid). */
  start(delay = 0.08, bar = 0) {
    if (!this.ensure()) return;
    this.stop();
    this.bar = bar;
    this.nextBar = this.ctx.currentTime + delay;
    const tick = () => {
      if (!this.ctx) return;
      while (this.nextBar < this.ctx.currentTime + 0.6) {
        if (!this.muted && this.ctx.state === 'running') scheduleBar(this.ctx, this.out, this.nextBar, this.bar);
        this.nextBar += BAR;
        this.bar++;
      }
    };
    tick();
    this.timer = setInterval(tick, 120);
  }
  stop() {
    clearInterval(this.timer);
    this.timer = 0;
  }
  setPaused(p) {
    if (!this.ctx) return;
    if (p) this.ctx.suspend();
    else if (!this.muted) this.ctx.resume();
  }
  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.out.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }
  fx(kind) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.01;
    if (kind === 'whoosh') whoosh(this.ctx, this.out, t);
    else if (kind === 'right') blip(this.ctx, this.out, t, true);
    else if (kind === 'wrong') blip(this.ctx, this.out, t, false);
  }
}
