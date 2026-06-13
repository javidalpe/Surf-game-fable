// Lightweight procedural audio: a low ocean rumble bed, wind that rises with
// speed, a muffled "in the barrel" filter and a wipeout crash. All synthesized,
// no assets. Created lazily on first user gesture (autoplay policy).
export class Audio {
  constructor() { this.ready = false; }

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);

    // ocean bed: filtered brown noise
    const noise = this._noise(ctx);
    this.oceanFilter = ctx.createBiquadFilter();
    this.oceanFilter.type = 'lowpass'; this.oceanFilter.frequency.value = 420;
    this.oceanGain = ctx.createGain(); this.oceanGain.gain.value = 0.25;
    noise.connect(this.oceanFilter); this.oceanFilter.connect(this.oceanGain); this.oceanGain.connect(this.master);

    // wind: separate noise band tied to speed
    const wind = this._noise(ctx);
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 800; this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    wind.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);

    this.ready = true;
  }

  _noise(ctx) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.start();
    return src;
  }

  update(speed, inBarrel) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(Math.min(0.22, speed * 0.012), t, 0.2);
    this.windFilter.frequency.setTargetAtTime(500 + speed * 40, t, 0.2);
    // barrel: muffle everything, boom of the breaking wave
    this.oceanFilter.frequency.setTargetAtTime(inBarrel ? 240 : 420, t, 0.3);
    this.oceanGain.gain.setTargetAtTime(inBarrel ? 0.4 : 0.25, t, 0.3);
    this.master.gain.setTargetAtTime(inBarrel ? 0.65 : 0.5, t, 0.3);
  }

  wipeout() {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const n = this._noise(ctx);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    n.connect(f); f.connect(g); g.connect(this.master);
    setTimeout(() => { try { n.stop(); } catch (e) {} }, 2400);
  }
}
