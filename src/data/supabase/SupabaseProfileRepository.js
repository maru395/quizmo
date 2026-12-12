import { ProfileRepository } from '../contracts/ProfileRepository.js';
import { Profile } from '../../domain/Profile.js';

export class SupabaseProfileRepository extends ProfileRepository {
  constructor(rpc) {
    super();
    this.rpc = rpc;
  }

  async get() {
    return Profile.fromRow(await this.rpc.call('profile_get'));
  }

  async update({ displayName = null, avatarColor = null }) {
    return Profile.fromRow(await this.rpc.call('profile_update', { p_display_name: displayName, p_avatar_color: avatarColor }));
  }
}
