import { AppError } from '../../core/errors.js';

export class ProfileRepository {
  /** @returns {Promise<import('../../domain/Profile.js').Profile>} */
  async get() { throw new AppError('get is not implemented'); }
  /** @param {{displayName?:string, avatarColor?:string}} _changes */
  async update(_changes) { throw new AppError('update is not implemented'); }
}
