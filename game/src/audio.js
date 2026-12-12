// Synthesised sound only: no audio files, nothing to load.
// Wood knocks, a rolling hush that follows the marble, brass chimes.

export class BoardAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.rollGain = null;
    this.lastKnock = 0;
  }

  ensure() {
    if (!this.enabled) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      // Rolling noise: filtered white noise, gain follows marble speed.
      const len = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.rollGain = this.ctx.createGain();
      this.rollGain.gain.value = 0;
      src.connect(filter).connect(this.rollGain).connect(this.ctx.destination);
      src.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  setRoll(speed) {
    if (!this.ctx || !this.rollGain) return;
    const target = this.enabled ? Math.min(0.12, speed * 0.028) : 0;
    this.rollGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  knock(strength) {
    const now = performance.now();
    if (now - this.lastKnock < 70) return;
    this.lastKnock = now;
    const gain = Math.min(0.22, 0.03 + strength * 0.05);
    this.tone(150 + Math.random() * 40, 0.09, 'sine', gain, 70);
  }

  star() {
    this.tone(1180, 0.16, 'triangle', 0.12);
    setTimeout(() => this.tone(1560, 0.22, 'triangle', 0.1), 70);
  }

  button() {
    this.tone(520, 0.1, 'square', 0.05, 380);
    setTimeout(() => this.tone(880, 0.18, 'triangle', 0.09), 90);
  }

  fall() {
    this.tone(640, 0.42, 'sine', 0.13, 140);
  }

  win() {
    [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.34, 'triangle', 0.12), i * 110));
  }
}
