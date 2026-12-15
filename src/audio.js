// All sound is synthesized with WebAudio: no audio files.
export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.musicOn = true;
    this.ambience = null;
    this.musicGain = null;
    this.intensity = 0; // 0 menu/shop, 1 wave
    this.nextBeat = 0;
    this.beat = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    // reverb send
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.2, 2.5);
    this.revSend = ctx.createGain(); this.revSend.gain.value = 0.35;
    this.revSend.connect(this.reverb); this.reverb.connect(this.master);
    // noise buffers
    const len = ctx.sampleRate * 2;
    this.white = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = this.white.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    this.musicGain = ctx.createGain(); this.musicGain.gain.value = 0; this.musicGain.connect(this.master);
    this.nextBeat = ctx.currentTime + 0.1;
  }

  impulse(dur, decay) {
    const ctx = this.ctx, len = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  setReverb(amount) { if (this.revSend) this.revSend.gain.value = amount; }

  setListener(pos, fwd) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else if (l.setPosition) {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }

  panner(pos) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 2.5; p.maxDistance = 60; p.rolloffFactor = 1.2;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(this.sfx);
    return p;
  }

  // Generic one-shot voice.
  voice({ src = 'noise', wave = 'sine', f0 = 440, f1 = null, dur = 0.2, attack = 0.002, gain = 0.5,
    filter = null, fq = 1, ff0 = 1000, ff1 = null, at = 0, pos = null, rev = 0, buffer = null, detune = 0 }) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + at;
    let s;
    if (src === 'noise') {
      s = ctx.createBufferSource(); s.buffer = buffer || this.white;
      s.playbackRate.value = 0.8 + Math.random() * 0.4;
      s.loop = true;
    } else {
      s = ctx.createOscillator(); s.type = wave;
      s.frequency.setValueAtTime(f0, t);
      if (f1) s.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      s.detune.value = detune;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = s;
    if (filter) {
      const f = ctx.createBiquadFilter(); f.type = filter; f.Q.value = fq;
      f.frequency.setValueAtTime(ff0, t);
      if (ff1) f.frequency.exponentialRampToValueAtTime(ff1, t + dur);
      node.connect(f); node = f;
    }
    node.connect(g);
    const out = pos ? this.panner(pos) : this.sfx;
    g.connect(out);
    if (rev > 0) { const rg = ctx.createGain(); rg.gain.value = rev; g.connect(rg); rg.connect(this.revSend); }
    s.start(t); s.stop(t + dur + 0.05);
  }

  // ---------- weapons ----------
  // Gunshots are layered like real recordings: transient crack, body, low thump, action noise, room slap, tail.
  shot(kind) {
    if (!this.ctx) return;
    const p = 0.94 + Math.random() * 0.12;
    const V = (o) => this.voice(o);
    if (kind === 'rifle') {
      V({ src: 'noise', dur: 0.028, attack: 0.001, gain: 0.75, filter: 'highpass', ff0: 3800 * p });
      V({ src: 'noise', dur: 0.13, attack: 0.001, gain: 0.75, filter: 'bandpass', ff0: 1700 * p, ff1: 480, fq: 0.9 });
      V({ src: 'osc', wave: 'sine', f0: 150 * p, f1: 40, dur: 0.17, attack: 0.001, gain: 0.95 });
      V({ src: 'osc', wave: 'triangle', f0: 75, f1: 38, dur: 0.12, gain: 0.45 });
      V({ src: 'noise', dur: 0.018, gain: 0.16, filter: 'bandpass', ff0: 5200, fq: 6, at: 0.032 });
      V({ src: 'noise', dur: 0.09, gain: 0.13, filter: 'bandpass', ff0: 850, fq: 1.2, at: 0.075 });
      V({ src: 'noise', dur: 0.55, gain: 0.1, filter: 'lowpass', ff0: 1300, ff1: 180, at: 0.01, rev: 0.9 });
    } else if (kind === 'shotgun') {
      V({ src: 'noise', dur: 0.035, attack: 0.001, gain: 0.9, filter: 'highpass', ff0: 3000 * p });
      V({ src: 'noise', dur: 0.38, attack: 0.001, gain: 0.95, filter: 'lowpass', ff0: 3800, ff1: 240, fq: 0.7 });
      V({ src: 'osc', wave: 'sine', f0: 100 * p, f1: 28, dur: 0.38, attack: 0.001, gain: 1.15 });
      V({ src: 'osc', wave: 'sine', f0: 55, f1: 30, dur: 0.3, gain: 0.7 });
      V({ src: 'noise', dur: 0.12, gain: 0.2, filter: 'bandpass', ff0: 700, fq: 1, at: 0.09 });
      V({ src: 'noise', dur: 1.0, gain: 0.16, filter: 'lowpass', ff0: 1100, ff1: 120, at: 0.02, rev: 1.1 });
      // pump: back, forward
      V({ src: 'noise', dur: 0.06, gain: 0.32, filter: 'bandpass', ff0: 1500, fq: 3, at: 0.38 });
      V({ src: 'osc', wave: 'square', f0: 140, f1: 90, dur: 0.05, gain: 0.07, filter: 'lowpass', ff0: 800, at: 0.38 });
      V({ src: 'noise', dur: 0.06, gain: 0.4, filter: 'bandpass', ff0: 2600, fq: 4, at: 0.5 });
      V({ src: 'osc', wave: 'sine', f0: 210, f1: 110, dur: 0.05, gain: 0.2, at: 0.5 });
    } else if (kind === 'smg') {
      V({ src: 'noise', dur: 0.018, attack: 0.001, gain: 0.55, filter: 'highpass', ff0: 4500 * p });
      V({ src: 'noise', dur: 0.075, attack: 0.001, gain: 0.5, filter: 'bandpass', ff0: 2600 * p, ff1: 800, fq: 1.1 });
      V({ src: 'osc', wave: 'sine', f0: 200 * p, f1: 55, dur: 0.09, attack: 0.001, gain: 0.65 });
      V({ src: 'osc', wave: 'sawtooth', f0: 1500 * p, f1: 260, dur: 0.045, gain: 0.07, filter: 'lowpass', ff0: 5000 });
      V({ src: 'noise', dur: 0.014, gain: 0.12, filter: 'bandpass', ff0: 6000, fq: 6, at: 0.025 });
      V({ src: 'noise', dur: 0.3, gain: 0.06, filter: 'lowpass', ff0: 1600, ff1: 250, at: 0.01, rev: 0.7 });
    } else if (kind === 'rail') {
      V({ src: 'noise', dur: 0.04, attack: 0.001, gain: 0.9, filter: 'highpass', ff0: 2500 });
      V({ src: 'osc', wave: 'sawtooth', f0: 2600, f1: 55, dur: 0.75, gain: 0.35, filter: 'lowpass', ff0: 9000, ff1: 300, rev: 1 });
      V({ src: 'osc', wave: 'sine', f0: 95, f1: 22, dur: 0.7, attack: 0.001, gain: 1.2 });
      V({ src: 'osc', wave: 'sine', f0: 48, f1: 24, dur: 0.5, gain: 0.8 });
      V({ src: 'noise', dur: 0.55, gain: 0.55, filter: 'highpass', ff0: 3200, ff1: 700, rev: 0.9 });
      V({ src: 'osc', wave: 'square', f0: 4200, f1: 3900, dur: 0.16, gain: 0.05, at: 0.02 });
      V({ src: 'noise', dur: 1.4, gain: 0.14, filter: 'lowpass', ff0: 900, ff1: 90, at: 0.03, rev: 1.2 });
      // capacitor recharge whine
      V({ src: 'osc', wave: 'sine', f0: 300, f1: 2400, dur: 0.9, gain: 0.04, at: 0.35 });
    }
  }

  // rising click in the last rounds of a mag
  lowAmmo(left) {
    const f = 2400 + Math.max(0, 6 - left) * 220;
    this.voice({ src: 'osc', wave: 'square', f0: f, f1: f * 0.9, dur: 0.022, gain: 0.035, at: 0.015 });
  }
  reloadStart() { this.voice({ src: 'noise', dur: 0.2, gain: 0.08, filter: 'bandpass', ff0: 700, ff1: 1200, fq: 1.5 }); }
  magOut() {
    this.voice({ src: 'noise', dur: 0.035, gain: 0.35, filter: 'bandpass', ff0: 2300, fq: 5 });
    this.voice({ src: 'noise', dur: 0.14, gain: 0.1, filter: 'bandpass', ff0: 1200, ff1: 500, fq: 2, at: 0.03 });
    this.voice({ src: 'osc', wave: 'sine', f0: 260, f1: 120, dur: 0.05, gain: 0.12, at: 0.25 });
  }
  magIn() {
    this.voice({ src: 'noise', dur: 0.05, gain: 0.45, filter: 'bandpass', ff0: 1600, fq: 4 });
    this.voice({ src: 'noise', dur: 0.04, gain: 0.35, filter: 'bandpass', ff0: 3300, fq: 5, at: 0.045 });
    this.voice({ src: 'osc', wave: 'sine', f0: 220, f1: 90, dur: 0.07, gain: 0.3, at: 0.04 });
  }
  bolt() {
    this.voice({ src: 'noise', dur: 0.05, gain: 0.38, filter: 'bandpass', ff0: 2800, fq: 5 });
    this.voice({ src: 'noise', dur: 0.06, gain: 0.5, filter: 'bandpass', ff0: 1900, fq: 4, at: 0.09 });
    this.voice({ src: 'osc', wave: 'sine', f0: 180, f1: 90, dur: 0.06, gain: 0.25, at: 0.09 });
  }
  shellIn() {
    this.voice({ src: 'noise', dur: 0.05, gain: 0.3, filter: 'bandpass', ff0: 1300, fq: 3 });
    this.voice({ src: 'osc', wave: 'sine', f0: 520, f1: 300, dur: 0.035, gain: 0.08, at: 0.02 });
  }
  pump() {
    this.voice({ src: 'noise', dur: 0.07, gain: 0.4, filter: 'bandpass', ff0: 900, fq: 2 });
    this.voice({ src: 'noise', dur: 0.07, gain: 0.45, filter: 'bandpass', ff0: 1600, fq: 3, at: 0.12 });
    this.voice({ src: 'osc', wave: 'sine', f0: 140, f1: 80, dur: 0.08, gain: 0.25, at: 0.12 });
  }
  // thwack at the husk when a round lands
  flesh(pos, head) {
    this.voice({ src: 'noise', dur: 0.1, gain: 0.5, filter: 'lowpass', ff0: 1000, ff1: 140, pos });
    this.voice({ src: 'osc', wave: 'sine', f0: 170, f1: 65, dur: 0.07, gain: 0.35, pos });
    if (head) this.voice({ src: 'noise', dur: 0.05, gain: 0.3, filter: 'bandpass', ff0: 2600, fq: 2, pos });
  }

  casing(delay = 0.4) {
    if (!this.ctx) return;
    const f = 3600 + Math.random() * 1400;
    this.voice({ src: 'osc', wave: 'triangle', f0: f, f1: f * 0.92, dur: 0.05, gain: 0.025, at: delay });
    this.voice({ src: 'osc', wave: 'triangle', f0: f * 1.1, f1: f, dur: 0.04, gain: 0.015, at: delay + 0.09 });
  }

  empty() { this.voice({ src: 'osc', wave: 'square', f0: 1800, f1: 1200, dur: 0.03, gain: 0.08 }); }

  reload(dur) {
    if (!this.ctx) return;
    this.voice({ src: 'noise', dur: 0.05, gain: 0.3, filter: 'bandpass', ff0: 1800, fq: 3, at: 0.05 });
    this.voice({ src: 'osc', wave: 'square', f0: 300, f1: 200, dur: 0.05, gain: 0.08, at: 0.06 });
    this.voice({ src: 'noise', dur: 0.07, gain: 0.35, filter: 'bandpass', ff0: 2600, fq: 4, at: dur * 0.55 });
    this.voice({ src: 'noise', dur: 0.05, gain: 0.4, filter: 'bandpass', ff0: 3500, fq: 4, at: dur * 0.85 });
    this.voice({ src: 'osc', wave: 'square', f0: 600, f1: 900, dur: 0.05, gain: 0.06, at: dur * 0.9 });
  }

  swap() { this.voice({ src: 'noise', dur: 0.12, gain: 0.25, filter: 'bandpass', ff0: 1500, ff1: 3000, fq: 2 }); }

  // ---------- impacts / zombies ----------
  hit(pos, head) {
    if (!this.ctx) return;
    this.voice({ src: 'noise', dur: 0.12, gain: 0.5, filter: 'lowpass', ff0: 1200, ff1: 200, pos });
    if (head) this.voice({ src: 'osc', wave: 'square', f0: 1900, f1: 2400, dur: 0.06, gain: 0.1 });
  }

  // the shooter's confirmation sounds: crisp tick, metallic ding on headshots, heavy thunk on kills
  hitmark(head = false, kill = false) {
    if (!this.ctx) return;
    this.voice({ src: 'noise', dur: 0.02, attack: 0.001, gain: 0.22, filter: 'highpass', ff0: 5000 });
    this.voice({ src: 'osc', wave: 'triangle', f0: 2900, f1: 2500, dur: 0.035, gain: 0.07 });
    if (head) {
      this.voice({ src: 'osc', wave: 'sine', f0: 2450, dur: 0.4, gain: 0.08, at: 0.005 });
      this.voice({ src: 'osc', wave: 'sine', f0: 3620, dur: 0.3, gain: 0.045, at: 0.005 });
      this.voice({ src: 'osc', wave: 'sine', f0: 5310, dur: 0.18, gain: 0.025, at: 0.005 });
    }
    if (kill) {
      this.voice({ src: 'osc', wave: 'sine', f0: 120, f1: 45, dur: 0.22, attack: 0.001, gain: 0.55, at: 0.01 });
      this.voice({ src: 'noise', dur: 0.08, gain: 0.32, filter: 'bandpass', ff0: 1100, fq: 1.5, at: 0.01 });
      this.voice({ src: 'osc', wave: 'square', f0: 660, f1: 1320, dur: 0.06, gain: 0.04, at: 0.06, filter: 'lowpass', ff0: 3000 });
    }
  }

  impact(pos) { this.voice({ src: 'noise', dur: 0.08, gain: 0.25, filter: 'bandpass', ff0: 3000, fq: 1.5, pos }); }

  groan(pos, pitch = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const dur = 0.8 + Math.random() * 0.9;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const base = (70 + Math.random() * 50) * pitch;
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.5), t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5 + Math.random() * 6;
    const lg = ctx.createGain(); lg.gain.value = base * 0.06; lfo.connect(lg); lg.connect(o.frequency);
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 500 + Math.random() * 300; f1.Q.value = 5;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1100 + Math.random() * 500; f2.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g);
    const pan = this.panner(pos);
    g.connect(pan);
    const rg = ctx.createGain(); rg.gain.value = 0.3; g.connect(rg); rg.connect(this.revSend);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }

  death(pos, big) {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'square', f0: big ? 300 : 700, f1: 40, dur: 0.5, gain: 0.18, filter: 'lowpass', ff0: 3000, ff1: 200, pos });
    this.voice({ src: 'noise', dur: 0.35, gain: 0.5, filter: 'bandpass', ff0: 900, ff1: 200, fq: 1, pos });
    // digital crackle
    for (let i = 0; i < 4; i++) this.voice({ src: 'osc', wave: 'square', f0: 200 + Math.random() * 3000, dur: 0.03, gain: 0.06, at: i * 0.05, pos });
  }

  // wet crunch for dismemberment; big = full burst
  gib(pos, big) {
    if (!this.ctx) return;
    this.voice({ src: 'noise', dur: big ? 0.35 : 0.18, gain: big ? 0.7 : 0.4, filter: 'lowpass', ff0: big ? 2200 : 1600, ff1: 200, pos });
    this.voice({ src: 'osc', wave: 'sine', f0: big ? 120 : 180, f1: 40, dur: big ? 0.3 : 0.12, gain: big ? 0.7 : 0.3, pos });
    this.voice({ src: 'noise', dur: 0.06, gain: 0.25, filter: 'bandpass', ff0: 3800, fq: 3, at: 0.02, pos });
    if (big) this.voice({ src: 'noise', dur: 0.5, gain: 0.25, filter: 'bandpass', ff0: 500, ff1: 150, fq: 0.8, at: 0.05, pos });
  }

  teleport(pos) {
    if (!this.ctx) return;
    for (let i = 0; i < 6; i++) this.voice({ src: 'osc', wave: 'square', f0: 300 + Math.random() * 2500, dur: 0.04, gain: 0.08, at: i * 0.03, pos });
    this.voice({ src: 'osc', wave: 'sine', f0: 1200, f1: 80, dur: 0.3, gain: 0.25, pos });
  }

  swipe(pos) { this.voice({ src: 'noise', dur: 0.2, gain: 0.35, filter: 'bandpass', ff0: 600, ff1: 2400, fq: 2, pos }); }

  doubleJump() {
    this.voice({ src: 'noise', dur: 0.22, gain: 0.18, filter: 'bandpass', ff0: 700, ff1: 3200, fq: 1.5 });
    this.voice({ src: 'osc', wave: 'sine', f0: 220, f1: 520, dur: 0.12, gain: 0.08 });
  }
  wallJump() {
    this.voice({ src: 'osc', wave: 'sine', f0: 140, f1: 60, dur: 0.1, gain: 0.3 });
    this.voice({ src: 'noise', dur: 0.18, gain: 0.16, filter: 'bandpass', ff0: 900, ff1: 2600, fq: 1.4 });
  }
  dash() {
    this.voice({ src: 'noise', dur: 0.2, gain: 0.3, filter: 'bandpass', ff0: 2400, ff1: 500, fq: 1.2 });
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 300, f1: 90, dur: 0.14, gain: 0.06, filter: 'lowpass', ff0: 1200 });
  }
  mantle() {
    this.voice({ src: 'noise', dur: 0.12, gain: 0.12, filter: 'lowpass', ff0: 900, ff1: 300 });
    this.voice({ src: 'osc', wave: 'sine', f0: 120, f1: 70, dur: 0.08, gain: 0.15, at: 0.12 });
  }
  // continuous wind that rises with speed
  setWind(speed) {
    if (!this.ctx) return;
    if (!this.wind) {
      const src = this.ctx.createBufferSource(); src.buffer = this.white; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 500;
      const g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      this.wind = { f, g };
    }
    const k = Math.max(0, Math.min(1, (speed - 7) / 15));
    const now = this.ctx.currentTime;
    this.wind.g.gain.setTargetAtTime(k * k * 0.22, now, 0.08);
    this.wind.f.frequency.setTargetAtTime(400 + k * 1600, now, 0.1);
  }
  slamStart() {
    this.voice({ src: 'noise', dur: 0.3, gain: 0.22, filter: 'bandpass', ff0: 600, ff1: 2600, fq: 1.2 });
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 420, f1: 120, dur: 0.25, gain: 0.05, filter: 'lowpass', ff0: 1500 });
  }
  slam(h) {
    const k = Math.min(1, h / 12);
    this.voice({ src: 'osc', wave: 'sine', f0: 90, f1: 22, dur: 0.5 + k * 0.3, gain: 0.9 });
    this.voice({ src: 'noise', dur: 0.45, gain: 0.5 + k * 0.3, filter: 'lowpass', ff0: 2600, ff1: 120, rev: 0.6 });
    this.voice({ src: 'osc', wave: 'square', f0: 70, f1: 30, dur: 0.18, gain: 0.12, filter: 'lowpass', ff0: 400 });
    this.voice({ src: 'noise', dur: 0.08, gain: 0.25, filter: 'highpass', ff0: 4000, at: 0.02 });
  }
  slamBounce() {
    this.voice({ src: 'osc', wave: 'sine', f0: 180, f1: 640, dur: 0.22, gain: 0.25 });
    this.voice({ src: 'noise', dur: 0.3, gain: 0.25, filter: 'bandpass', ff0: 500, ff1: 3000, fq: 1.4 });
  }
  pad() {
    this.voice({ src: 'osc', wave: 'square', f0: 140, f1: 900, dur: 0.28, gain: 0.08, filter: 'lowpass', ff0: 3000 });
    this.voice({ src: 'osc', wave: 'sine', f0: 70, f1: 220, dur: 0.25, gain: 0.5 });
    this.voice({ src: 'noise', dur: 0.4, gain: 0.25, filter: 'bandpass', ff0: 400, ff1: 2400, fq: 1 });
  }
  boost() {
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 220, f1: 880, dur: 0.18, gain: 0.06, filter: 'lowpass', ff0: 2500 });
    this.voice({ src: 'noise', dur: 0.25, gain: 0.2, filter: 'bandpass', ff0: 1200, ff1: 4000, fq: 1.5 });
  }
  hookFire() {
    this.voice({ src: 'noise', dur: 0.08, gain: 0.2, filter: 'highpass', ff0: 3000 });
    this.voice({ src: 'osc', wave: 'square', f0: 1800, f1: 600, dur: 0.07, gain: 0.05 });
  }
  hookHit(pos) {
    this.voice({ src: 'osc', wave: 'sine', f0: 320, f1: 120, dur: 0.12, gain: 0.35, pos });
    this.voice({ src: 'noise', dur: 0.06, gain: 0.3, filter: 'bandpass', ff0: 2500, fq: 2, pos });
    this.voice({ src: 'osc', wave: 'triangle', f0: 1200, f1: 1250, dur: 0.15, gain: 0.05, at: 0.03 });
  }
  hookMiss() { this.voice({ src: 'osc', wave: 'square', f0: 500, f1: 300, dur: 0.06, gain: 0.04 }); }
  ring(n, last) {
    const f = 660 * Math.pow(2, Math.min(n, 14) / 12);
    this.voice({ src: 'osc', wave: 'triangle', f0: f, dur: 0.25, gain: 0.12 });
    this.voice({ src: 'osc', wave: 'triangle', f0: f * 1.5, dur: 0.3, gain: 0.08, at: 0.06 });
    if (last) for (let i = 0; i < 4; i++) this.voice({ src: 'osc', wave: 'square', f0: 880 * Math.pow(2, i / 3), dur: 0.14, gain: 0.07, at: 0.15 + i * 0.09 });
  }
  slide() {
    this.voice({ src: 'noise', dur: 0.55, attack: 0.01, gain: 0.16, filter: 'lowpass', ff0: 1800, ff1: 500 });
  }
  step(wall) {
    this.voice({ src: 'noise', dur: 0.05, gain: wall ? 0.1 : 0.06, filter: 'lowpass', ff0: wall ? 1600 : 700, ff1: 200 });
  }
  jump() { this.voice({ src: 'noise', dur: 0.09, gain: 0.12, filter: 'bandpass', ff0: 900, ff1: 1800, fq: 1.2 }); }
  land(v, pos = null) {
    const k = Math.min(1, v / 9);
    this.voice({ src: 'osc', wave: 'sine', f0: 110, f1: 45, dur: 0.14, gain: 0.25 + k * 0.4, pos });
    this.voice({ src: 'noise', dur: 0.12, gain: 0.15 + k * 0.25, filter: 'lowpass', ff0: 1400, ff1: 300, pos });
  }

  hurt() {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'sine', f0: 90, f1: 40, dur: 0.3, gain: 0.9 });
    this.voice({ src: 'noise', dur: 0.2, gain: 0.4, filter: 'lowpass', ff0: 800, ff1: 100 });
    this.voice({ src: 'osc', wave: 'square', f0: 120, f1: 80, dur: 0.15, gain: 0.08 });
  }

  spawn(pos) {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 60, f1: 600, dur: 0.6, gain: 0.12, filter: 'lowpass', ff0: 400, ff1: 3000, pos });
  }

  thunder(delay = 0.4) {
    if (!this.ctx) return;
    this.voice({ src: 'noise', buffer: this.brown, dur: 3.5, attack: 0.05, gain: 0.9, filter: 'lowpass', ff0: 400, ff1: 60, at: delay, rev: 0.6 });
    this.voice({ src: 'noise', dur: 0.4, gain: 0.3, filter: 'lowpass', ff0: 2000, ff1: 200, at: delay });
  }

  // ---------- UI ----------
  // story props
  pickup() {
    this.voice({ src: 'osc', wave: 'square', f0: 880, f1: 1760, dur: 0.1, gain: 0.07 });
    this.voice({ src: 'osc', wave: 'square', f0: 1320, f1: 2640, dur: 0.14, gain: 0.06, at: 0.07 });
    this.voice({ src: 'osc', wave: 'sine', f0: 2640, dur: 0.3, gain: 0.05, at: 0.14, rev: 0.5 });
  }
  explode(pos) {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'sine', f0: 110, f1: 28, dur: 0.9, gain: 0.9, pos });
    this.voice({ src: 'noise', dur: 0.8, gain: 0.8, filter: 'lowpass', ff0: 4200, ff1: 150, rev: 0.6, pos });
    this.voice({ src: 'noise', dur: 0.12, gain: 0.4, filter: 'highpass', ff0: 3000, pos });
    for (let i = 0; i < 5; i++) this.voice({ src: 'osc', wave: 'square', f0: 300 + Math.random() * 2400, dur: 0.04, gain: 0.05, at: 0.05 + i * 0.06, pos });
  }
  bossRoar(pos, pitch = 1) {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 90 * pitch, f1: 45 * pitch, dur: 1.3, attack: 0.08, gain: 0.35, filter: 'lowpass', ff0: 900, ff1: 300, rev: 0.7, pos });
    this.voice({ src: 'osc', wave: 'square', f0: 61 * pitch, f1: 40 * pitch, dur: 1.2, attack: 0.1, gain: 0.12, filter: 'lowpass', ff0: 600, pos });
    this.voice({ src: 'noise', dur: 1.2, attack: 0.1, gain: 0.4, filter: 'bandpass', ff0: 500 * pitch, ff1: 250 * pitch, fq: 1.5, rev: 0.6, pos });
  }
  siren() {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 420, f1: 760, dur: 0.9, attack: 0.05, gain: 0.07, filter: 'lowpass', ff0: 2000, rev: 0.7 });
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 760, f1: 420, dur: 0.9, attack: 0.05, gain: 0.07, filter: 'lowpass', ff0: 2000, at: 0.95, rev: 0.7 });
  }
  blip(hi = false) { this.voice({ src: 'osc', wave: 'square', f0: hi ? 1320 : 880, dur: 0.05, gain: 0.07 }); }
  buy() { this.voice({ src: 'osc', wave: 'square', f0: 660, f1: 1320, dur: 0.12, gain: 0.08 }); this.voice({ src: 'osc', wave: 'square', f0: 990, f1: 1980, dur: 0.12, gain: 0.06, at: 0.08 }); }
  deny() { this.voice({ src: 'osc', wave: 'sawtooth', f0: 160, f1: 110, dur: 0.18, gain: 0.12 }); }

  // ---------- story ----------
  // radio: squelch of band-passed static, then a two-tone chirp (ORIEL clean, WREN detuned and dirty)
  radio(who) {
    if (!this.ctx) return;
    const wren = who === 'WREN';
    this.voice({ src: 'noise', dur: wren ? 0.5 : 0.22, gain: wren ? 0.13 : 0.08, filter: 'bandpass', ff0: 2200, ff1: 900, fq: 2.5 });
    this.voice({ src: 'osc', wave: wren ? 'sawtooth' : 'square', f0: wren ? 610 : 1480, dur: 0.06, gain: 0.05, at: 0.05, detune: wren ? 40 : 0 });
    this.voice({ src: 'osc', wave: wren ? 'sawtooth' : 'square', f0: wren ? 430 : 1970, dur: 0.07, gain: 0.045, at: 0.12, detune: wren ? -60 : 0 });
    if (wren) this.voice({ src: 'noise', dur: 0.12, gain: 0.1, filter: 'highpass', ff0: 5000, fq: 1, at: 0.3 });
  }
  termOpen() {
    this.voice({ src: 'osc', wave: 'square', f0: 220, f1: 880, dur: 0.12, gain: 0.07 });
    this.voice({ src: 'osc', wave: 'square', f0: 1760, dur: 0.05, gain: 0.05, at: 0.14 });
    this.voice({ src: 'noise', dur: 0.3, gain: 0.05, filter: 'highpass', ff0: 4000, fq: 0.7 });
  }
  termPage() { this.voice({ src: 'osc', wave: 'square', f0: 1320, f1: 990, dur: 0.05, gain: 0.05 }); }
  objective() {
    [523, 784, 1047].forEach((f, i) => this.voice({ src: 'osc', wave: 'triangle', f0: f, dur: 0.22, gain: 0.09, at: i * 0.07, rev: 0.3 }));
  }
  cine() { this.voice({ src: 'noise', buffer: this.brown, dur: 1.4, attack: 0.3, gain: 0.25, filter: 'lowpass', ff0: 300, ff1: 120, fq: 0.8, rev: 0.6 }); }

  waveStart() {
    if (!this.ctx) return;
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 220, f1: 440, dur: 1.2, gain: 0.12, filter: 'lowpass', ff0: 600, ff1: 3000, rev: 1 });
    this.voice({ src: 'osc', wave: 'sawtooth', f0: 330, f1: 660, dur: 1.2, gain: 0.08, filter: 'lowpass', ff0: 600, ff1: 3000, at: 0.05 });
    this.voice({ src: 'osc', wave: 'sine', f0: 55, f1: 40, dur: 1.4, gain: 0.6 });
  }

  waveClear() {
    if (!this.ctx) return;
    [523, 659, 784, 1046].forEach((f, i) => this.voice({ src: 'osc', wave: 'square', f0: f, dur: 0.25, gain: 0.07, at: i * 0.09, rev: 0.6 }));
  }

  gameOver() {
    if (!this.ctx) return;
    [392, 311, 261, 196].forEach((f, i) => this.voice({ src: 'osc', wave: 'sawtooth', f0: f, f1: f * 0.98, dur: 0.6, gain: 0.1, at: i * 0.28, filter: 'lowpass', ff0: 1500, rev: 1 }));
  }

  // ---------- ambience ----------
  setAmbience(kind) {
    if (!this.ctx) { this.pendingAmb = kind; return; }
    if (this.ambience) {
      const old = this.ambience;
      old.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      setTimeout(() => old.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* already stopped */ } }), 1500);
    }
    const ctx = this.ctx;
    const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(this.master);
    const nodes = [];
    const loop = (buf, type, freq, q, g) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
      s.playbackRate.value = 0.9 + Math.random() * 0.2;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const gg = ctx.createGain(); gg.gain.value = g;
      s.connect(f); f.connect(gg); gg.connect(gain);
      s.start(); nodes.push(s);
    };
    if (kind === 'jungle' || kind === 'city') {
      loop(this.white, 'highpass', 900, 0.5, kind === 'jungle' ? 0.12 : 0.09);
      loop(this.white, 'bandpass', 3500, 0.6, 0.05);
      loop(this.brown, 'lowpass', 250, 0.7, 0.25);
      if (kind === 'city') {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 50;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140;
        const g = ctx.createGain(); g.gain.value = 0.05;
        o.connect(f); f.connect(g); g.connect(gain); o.start(); nodes.push(o);
      }
    } else if (kind === 'station') {
      loop(this.brown, 'lowpass', 180, 0.7, 0.35);
      loop(this.white, 'bandpass', 600, 2, 0.02);
      for (const fr of [55, 110.5, 164]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
        const g = ctx.createGain(); g.gain.value = fr === 55 ? 0.08 : 0.025;
        o.connect(g); g.connect(gain); o.start(); nodes.push(o);
      }
    }
    gain.gain.setTargetAtTime(1, ctx.currentTime, 1.0);
    this.ambience = { gain, nodes };
    this.setReverb(kind === 'station' ? 0.6 : kind === 'city' ? 0.4 : 0.25);
  }

  // ---------- music: minimal dark synth sequencer ----------
  update(intensity) {
    if (!this.ctx) return;
    if (this.pendingAmb) { const k = this.pendingAmb; this.pendingAmb = null; this.setAmbience(k); }
    const target = this.musicOn ? (intensity > 0 ? 0.55 : 0.22) : 0;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.8);
    if (!this.musicOn) return;
    const bpm = intensity > 0 ? 112 : 84;
    const sixteenth = 60 / bpm / 4;
    const ctx = this.ctx;
    if (this.nextBeat < ctx.currentTime - 0.2) this.nextBeat = ctx.currentTime + 0.05;
    while (this.nextBeat < ctx.currentTime + 0.15) {
      this.note(this.beat, this.nextBeat, intensity);
      this.nextBeat += sixteenth;
      this.beat = (this.beat + 1) % 64;
    }
  }

  note(step, t, intensity) {
    const ctx = this.ctx;
    const roots = [36.71, 36.71, 32.7, 43.65]; // D1 D1 C1 F1
    const root = roots[Math.floor(step / 16) % 4];
    const pat = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0];
    const s16 = step % 16;
    const out = this.musicGain;
    if (pat[s16]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = root * 2 * (s16 === 13 ? 1.5 : 1);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 8;
      f.frequency.setValueAtTime(intensity > 0 ? 900 : 400, t); f.frequency.exponentialRampToValueAtTime(90, t + 0.18);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
    }
    if (intensity > 0) {
      if (s16 % 4 === 0) { // kick
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3);
      }
      if (s16 % 2 === 1) { // hat
        const s = ctx.createBufferSource(); s.buffer = this.white;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + 0.05);
      }
      if (s16 === 4 || s16 === 12) { // snare-ish
        const s = ctx.createBufferSource(); s.buffer = this.white;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        s.connect(f); f.connect(g); g.connect(out); g.connect(this.revSend); s.start(t, Math.random()); s.stop(t + 0.16);
      }
    }
    // sparse arp
    if (step % 8 === 6 && Math.random() < 0.7) {
      const scale = [1, 1.189, 1.335, 1.498, 1.782];
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = root * 16 * scale[Math.floor(Math.random() * 5)];
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g); g.connect(out); g.connect(this.revSend); o.start(t); o.stop(t + 0.32);
    }
  }
}
