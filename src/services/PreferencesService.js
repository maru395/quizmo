const KEY = 'quizmo.prefs.v1';

/** Per-browser conveniences: sidebar state, sound, recent and expanded decks. Never holds anything that must sync. */
export class PreferencesService {
  constructor(bus, storage = globalThis.localStorage) {
    this.bus = bus;
    this.storage = storage;
    this.state = this.#read();
  }

  #read() {
    let s = {};
    try { s = JSON.parse(this.storage.getItem(KEY) || '{}') || {}; } catch { /* storage blocked: use defaults */ }
    if (s.sound === undefined) {
      try { s.sound = this.storage.getItem('quizmo-snd') !== '0'; } catch { s.sound = true; } // value from the original version
    }
    return { sidebarCollapsed: false, sound: true, users: {}, ...s };
  }

  #write() {
    try { this.storage.setItem(KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
    this.bus.emit('prefs:changed', this.state);
  }

  get sidebarCollapsed() { return this.state.sidebarCollapsed; }
  set sidebarCollapsed(v) { this.state.sidebarCollapsed = Boolean(v); this.#write(); }
  get sound() { return this.state.sound; }
  set sound(v) { this.state.sound = Boolean(v); this.#write(); }

  #user(uid) { return (this.state.users[uid] ??= { recent: [], open: {} }); }

  recent(uid) { return this.#user(uid).recent; }
  touchRecent(uid, deckId) {
    const u = this.#user(uid);
    u.recent = [deckId, ...u.recent.filter((x) => x !== deckId)].slice(0, 8);
    this.#write();
  }
  isOpen(uid, deckId) { return Boolean(this.#user(uid).open[deckId]); }
  setOpen(uid, deckId, open) {
    const u = this.#user(uid);
    if (open) u.open[deckId] = true; else delete u.open[deckId];
    this.#write();
  }
}
