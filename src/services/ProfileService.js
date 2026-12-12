import { AppError } from '../core/errors.js';

export class ProfileService {
  constructor({ repo, audit, bus }) {
    Object.assign(this, { repo, audit, bus });
    this.profile = null;
  }

  async load() {
    this.profile = await this.repo.get();
    this.bus.emit('profile:changed', this.profile);
    return this.profile;
  }

  clear() {
    this.profile = null;
    this.bus.emit('profile:changed', null);
  }

  async update({ displayName, avatarColor }) {
    if (displayName !== undefined && !displayName.trim()) throw new AppError('Your name cannot be empty.');
    this.profile = await this.repo.update({ displayName, avatarColor });
    await this.audit.log('profile_updated');
    this.bus.emit('profile:changed', this.profile);
    return this.profile;
  }

  recentActivity(limit = 8) { return this.audit.recent(limit); }
}
