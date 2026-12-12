import { Library } from '../domain/Library.js';

/** Holds the loaded Library and its loading state. Other services mutate `library`, then emit library:changed. */
export class LibraryStore {
  /** @param {{repo:import('../data/contracts/LibraryRepository.js').LibraryRepository, bus:any}} deps */
  constructor({ repo, bus }) {
    Object.assign(this, { repo, bus });
    this.library = new Library();
    this.status = 'idle'; // idle | loading | ready | error
    this.error = null;
  }

  get isReady() { return this.status === 'ready'; }

  async load() {
    this.status = 'loading';
    this.error = null;
    this.bus.emit('library:status', this.status);
    try {
      this.library = Library.fromSnapshot(await this.repo.load());
      this.status = 'ready';
    } catch (err) {
      this.status = 'error';
      this.error = err;
    }
    this.bus.emit('library:status', this.status);
    this.bus.emit('library:changed', { kind: 'load' });
  }

  /** Re-fetch without showing the loading screen, after server-side copies such as duplicate or import. */
  async reload() {
    this.library = Library.fromSnapshot(await this.repo.load());
    this.status = 'ready';
    this.bus.emit('library:changed', { kind: 'reload' });
  }

  clear() {
    this.library = new Library();
    this.status = 'idle';
    this.error = null;
    this.bus.emit('library:changed', { kind: 'clear' });
  }

  changed(detail = {}) {
    this.bus.emit('library:changed', detail);
  }
}
