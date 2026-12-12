import { ProfileRepository } from '../contracts/ProfileRepository.js';
import { Profile } from '../../domain/Profile.js';

const KEY = 'quizmo.local.profile';

export class LocalProfileRepository extends ProfileRepository {
  constructor(storage = globalThis.localStorage) {
    super();
    this.storage = storage;
  }

  #read() {
    try { return JSON.parse(this.storage.getItem(KEY) || '{}'); } catch { return {}; }
  }

  async get() {
    const p = this.#read();
    return new Profile({ id: 'local', displayName: p.displayName ?? '', avatarColor: p.avatarColor ?? null });
  }

  async update({ displayName, avatarColor }) {
    const p = this.#read();
    if (displayName != null) p.displayName = displayName.trim().slice(0, 60);
    if (avatarColor != null) p.avatarColor = avatarColor;
    this.storage.setItem(KEY, JSON.stringify(p));
    return this.get();
  }
}
