// Floodline sound: everything synthesised in the browser, no audio files.
// Water hush that rises with the tide, splashes, a brass key chime, the
// sluice crank's groan and rush, gate bars, and the door at the top.

let ctx = null;
let master = null;
let hushGain = null;
let enabled = true;

export function soundEnabled() { return enabled; }
export function setSound(on) {
  enabled = on;
  if (master) master.gain.value = on ? 0.9 : 0;
}

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = enabled ? 0.9 : 0;
  master.connect(ctx.destination);
  // Looping filtered noise: the tide itself.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  hushGain = ctx.createGain();
  hushGain.gain.value = 0.05;
  src.connect(filter).connect(hushGain).connect(master);
  src.start();
  return true;
}

export function unlockAudio() { if (enabled) ensure(); }

// tideNear: 0 far below you, 1 at your chin.
export function setTideHush(tideNear, submerged) {
  if (!ctx || !hushGain) return;
  const target = 0.04 + tideNear * 0.16 + (submerged ? 0.1 : 0);
  hushGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!enabled || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, freq, gain = 0.2, delay = 0) {
  if (!enabled || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  splash() { noiseBurst(0.22, 900, 0.14); },
  key() { tone(1318, 0.16, 'triangle', 0.18); tone(1760, 0.24, 'triangle', 0.16, null, 0.09); },
  pearl() { tone(1568, 0.2, 'sine', 0.16, 2093); },
  gate() {
    tone(98, 0.5, 'sawtooth', 0.1, 73);
    noiseBurst(0.4, 300, 0.12);
    tone(523, 0.3, 'triangle', 0.12, null, 0.32);
  },
  crank() {
    tone(147, 0.55, 'sawtooth', 0.09, 196);
    noiseBurst(0.9, 640, 0.2, 0.15);
    tone(392, 0.4, 'triangle', 0.1, null, 0.5);
  },
  checkpoint() { tone(659, 0.25, 'triangle', 0.14); tone(988, 0.35, 'triangle', 0.12, null, 0.12); },
  drown() { noiseBurst(0.7, 500, 0.26); tone(330, 0.7, 'sine', 0.14, 110); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.16, null, i * 0.13));
    noiseBurst(0.8, 1200, 0.06, 0.4);
  },
  bump() { tone(82, 0.09, 'sine', 0.08); },
};
