/**
 * Procedural ambient space audio + UI clicks via Web Audio API.
 * No external audio files required.
 */

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
    this.ambientNodes = [];
    this.musicNodes = [];
    this.started = false;
  }

  async init() {
    if (this.started) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    this.started = true;
  }

  async enable() {
    await this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.enabled = true;
    this._startAmbient();
    this._startMusic();
  }

  disable() {
    this.enabled = false;
    this._stopAll();
    if (this.master) this.master.gain.value = 0;
  }

  toggle() {
    if (this.enabled) {
      this.disable();
      return false;
    }
    this.enable();
    return true;
  }

  _stopAll() {
    for (const n of [...this.ambientNodes, ...this.musicNodes]) {
      try {
        n.stop?.();
        n.disconnect?.();
      } catch {
        /* noop */
      }
    }
    this.ambientNodes = [];
    this.musicNodes = [];
  }

  _startAmbient() {
    if (!this.ctx || !this.enabled) return;
    this._stopAll();
    this.master.gain.value = 0.35;

    // Deep drone
    const drone = this.ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 55;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.08;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 200;
    drone.connect(filter);
    filter.connect(droneGain);
    droneGain.connect(this.master);
    drone.start();
    this.ambientNodes.push(drone);

    // Soft noise floor (space hiss)
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.15;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 400;
    noiseFilter.Q.value = 0.5;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.03;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.master);
    noise.start();
    this.ambientNodes.push(noise);

    // High shimmer pad
    const pad = this.ctx.createOscillator();
    pad.type = 'triangle';
    pad.frequency.value = 220;
    const padGain = this.ctx.createGain();
    padGain.gain.value = 0.02;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    pad.connect(padGain);
    padGain.connect(this.master);
    pad.start();
    lfo.start();
    this.ambientNodes.push(pad, lfo);
  }

  _startMusic() {
    if (!this.ctx || !this.enabled) return;
    // Sparse cinematic fifths
    const notes = [110, 165, 220, 330];
    let i = 0;
    const playNote = () => {
      if (!this.enabled || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = notes[i % notes.length];
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, this.ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.04, this.ctx.currentTime + 1.5);
      g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 6);
      osc.connect(g);
      g.connect(this.master);
      osc.start();
      osc.stop(this.ctx.currentTime + 6.2);
      this.musicNodes.push(osc);
      i++;
      this._musicTimer = setTimeout(playNote, 5000 + Math.random() * 3000);
    };
    playNote();
  }

  playClick() {
    if (!this.enabled || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.value = 880;
    osc.type = 'sine';
    g.gain.setValueAtTime(0.08, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  /** Warp / hyperjump whoosh */
  playWarp(kind = 'warp') {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const dur = kind === 'hyper' ? 2.2 : 1.2;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(kind === 'hyper' ? 60 : 120, t0);
    osc.frequency.exponentialRampToValueAtTime(kind === 'hyper' ? 800 : 400, t0 + dur * 0.6);
    osc.frequency.exponentialRampToValueAtTime(40, t0 + dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(200, t0);
    filter.frequency.exponentialRampToValueAtTime(4000, t0 + dur * 0.5);
    filter.frequency.exponentialRampToValueAtTime(300, t0 + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);

    // Noise burst
    const bufferSize = this.ctx.sampleRate * dur;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.04;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 900;
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.master);
    noise.start(t0);
  }

  /** Deeper black-hole rumble */
  playBlackHole() {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 28;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.1, t0 + 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 3);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 3.1);
  }

  /** Simple speech synthesis narration */
  narrate(text) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 0.95;
    u.volume = 0.9;
    window.speechSynthesis.speak(u);
  }

  stopNarration() {
    window.speechSynthesis?.cancel();
  }

  dispose() {
    this.disable();
    clearTimeout(this._musicTimer);
    this.ctx?.close();
  }
}
