/** Short synthesized sounds for right, wrong and "newly mastered". Nothing to download. */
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

  /** @param {'ok'|'no'|'win'|'master'} kind */
  play(kind) {
    if (!this.prefs.sound || !this.#audio()) return;
    const t = this.ctx.currentTime + 0.01;
    if (kind === 'ok') { this.#beep(659.25, t, 0.18, 'triangle', 0.18); this.#beep(987.77, t + 0.09, 0.34, 'triangle', 0.18); }
    else if (kind === 'no') { this.#beep(196, t, 0.22, 'sine', 0.2); this.#beep(147, t + 0.13, 0.36, 'sine', 0.18); }
    else [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.#beep(f, t + i * 0.09, 0.42, 'triangle', 0.16));
  }
}
