// Fully procedural audio (no audio files): ambience, footsteps, heartbeat, glitch noise, door sounds.
import { settings } from './settings.js';
class AudioManager {
  constructor() { this.ctx = null; this.master = null; this.ambient = null; this.hbT = 0; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.setVolume(settings.volume);
    const len = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setVolume(v) { if (this.master) this.master.gain.value = v; }
  startAmbience() {
    if (!this.ctx || this.ambient) return;
    const c = this.ctx, g = c.createGain(); g.gain.value = 0.0; g.connect(this.master);
    [48, 50.3, 71].forEach((f, i) => { const o = c.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f;
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 160; o.connect(flt); flt.connect(g); o.start(); });
    g.gain.linearRampToValueAtTime(0.05, c.currentTime + 4); this.ambient = g;
  }
  stopAmbience() { if (this.ambient) { this.ambient.gain.value = 0; this.ambient = null; } }
  _noise(dur, freq, vol, type = 'lowpass', q = 1) {
    if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(0, Math.random() * 0.5, dur);
  }
  _tone(freq, dur, vol, type = 'sine', slideTo = null) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur);
  }
  step(vol = 0.3, heavy = false) { this._noise(heavy ? 0.18 : 0.1, heavy ? 260 : 420, vol, 'lowpass'); }
  click() { this._tone(900, 0.05, 0.12, 'square'); }
  pickup() { this._tone(520, 0.12, 0.15, 'triangle', 880); }
  door() { this._noise(0.5, 180, 0.4, 'lowpass'); this._tone(70, 0.5, 0.2, 'sawtooth', 40); }
  locked() { this._noise(0.12, 600, 0.2, 'bandpass', 4); this._tone(120, 0.15, 0.15, 'square'); }
  glitch() { this._noise(0.35, 2500, 0.35, 'highpass'); this._tone(220, 0.3, 0.12, 'square', 60); }
  growl() { this._tone(90, 0.8, 0.28, 'sawtooth', 45); this._noise(0.8, 300, 0.25, 'lowpass'); }
  hit() { this._noise(0.25, 200, 0.6, 'lowpass'); this._tone(60, 0.3, 0.4, 'sine', 30); }
  radio() { this._noise(0.6, 1800, 0.18, 'bandpass', 2); }
  // intensity 0..1 -> faster, louder heartbeat
  heartbeat(dt, intensity) {
    if (intensity <= 0.02) return; this.hbT -= dt; if (this.hbT > 0) return;
    this.hbT = 1.1 - intensity * 0.6; this._tone(55, 0.12, 0.25 * intensity + 0.05, 'sine', 40);
    setTimeout(() => this._tone(50, 0.14, 0.18 * intensity + 0.04, 'sine', 38), 140);
  }
}
export const audio = new AudioManager();
