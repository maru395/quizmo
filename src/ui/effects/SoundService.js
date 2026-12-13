/** Short synthesized study sounds. Nothing to download. */
export class SoundService {
  /** @param {import('../../services/PreferencesService.js').PreferencesService} prefs */
  constructor(prefs) {
    this.prefs = prefs;
    this.ctx = null;
  }

  #audio() {
    try {
      if (!this.ctx) {
        const C = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!C) return null;
        this.ctx = new C();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }

  #beep(freq, at, dur, type, vol) {
    const ac = this.ctx;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  #clap(at, volume) {
    const ac = this.ctx;
    const duration = 0.085;
    const length = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * ((1 - i / length) ** 3);
    const source = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.value = 1100 + Math.random() * 1500;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    source.start(at);
    source.stop(at + duration);
  }

  /** @param {'ok'|'no'|'win'|'master'|'round'|'complete'} kind */
  play(kind) {
    if (!this.prefs.sound || !this.#audio()) return;
    const t = this.ctx.currentTime + 0.01;
    if (kind === 'ok') { this.#beep(659.25, t, 0.18, 'triangle', 0.18); this.#beep(987.77, t + 0.09, 0.34, 'triangle', 0.18); }
    else if (kind === 'no') { this.#beep(196, t, 0.22, 'sine', 0.2); this.#beep(147, t + 0.13, 0.36, 'sine', 0.18); }
    else if (kind === 'round') {
      this.#beep(783.99, t, 0.12, 'sine', 0.12);
      this.#beep(1046.5, t + 0.075, 0.2, 'triangle', 0.14);
      this.#beep(1318.5, t + 0.16, 0.34, 'sine', 0.12);
    } else if (kind === 'complete') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.#beep(f, t + i * 0.075, 0.62, 'triangle', 0.1));
      for (let i = 0; i < 22; i++) this.#clap(t + 0.18 + Math.random() * 1.15, 0.045 + Math.random() * 0.035);
    }
    else [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.#beep(f, t + i * 0.09, 0.42, 'triangle', 0.16));
  }
}
