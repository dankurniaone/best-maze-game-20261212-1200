// TURNVAULT sound: small WebAudio chimes and clunks, made in code.
// No audio files, no network. Starts on the first key or click, as
// browsers require, and M mutes it.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (err) {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function clunk(freq, dur, gain) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.45), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playEvent(type) {
  if (!ctx || muted) return;
  if (type === 'turn') tone(220, 0.28, 'sine', 0.12, 440);
  else if (type === 'jump') tone(330, 0.14, 'sine', 0.07, 520);
  else if (type === 'key') { tone(880, 0.16, 'triangle', 0.12); tone(1318, 0.3, 'triangle', 0.1); }
  else if (type === 'sigil') tone(1174, 0.22, 'sine', 0.1, 1568);
  else if (type === 'gate') clunk(140, 0.4, 0.16);
  else if (type === 'plate') clunk(190, 0.18, 0.13);
  else if (type === 'plateoff') clunk(150, 0.14, 0.09);
  else if (type === 'push') clunk(110, 0.12, 0.08);
  else if (type === 'die') tone(392, 0.4, 'sawtooth', 0.06, 98);
  else if (type === 'win') {
    tone(523, 0.22, 'triangle', 0.12);
    setTimeout(() => tone(659, 0.22, 'triangle', 0.12), 130);
    setTimeout(() => tone(784, 0.4, 'triangle', 0.14), 260);
  }
}
