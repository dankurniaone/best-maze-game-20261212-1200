// Synthesised sound only: no audio files, nothing to load.
// A soft plucked-string feel from triangle oscillators through a
// lowpass, plus a quiet two-note night drone under the run.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.drone = null;
  }

  wake() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3200;
      this.master.connect(filter).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, { at = 0, dur = 0.35, gain = 0.16, type = 'triangle' } = {}) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step() { this.tone(190 + Math.random() * 40, { dur: 0.07, gain: 0.028, type: 'sine' }); }
  bump() { this.tone(96, { dur: 0.12, gain: 0.07, type: 'sine' }); }
  shard(n) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
    this.tone(scale[Math.min(n, scale.length - 1)], { dur: 0.55, gain: 0.18 });
    this.tone(scale[Math.min(n, scale.length - 1)] * 2, { dur: 0.3, gain: 0.05 });
  }
  wisp() {
    this.tone(740, { dur: 0.4, gain: 0.1, type: 'sine' });
    this.tone(494, { at: 0.09, dur: 0.5, gain: 0.1, type: 'sine' });
  }
  gate() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, { at: i * 0.11, dur: 0.9, gain: 0.16 }));
  }
  click() { this.tone(660, { dur: 0.09, gain: 0.08 }); }

  startDrone() {
    if (!this.ctx || this.drone || !this.enabled) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.016;
    gain.connect(this.master);
    this.drone = [110, 164.81].map((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    this.droneGain = gain;
  }

  stopDrone() {
    if (!this.drone) return;
    for (const osc of this.drone) { try { osc.stop(); } catch { /* already stopped */ } }
    this.drone = null;
  }
}
