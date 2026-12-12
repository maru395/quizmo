import { AppError } from '../../core/errors.js';

const notImplemented = (name) => { throw new AppError(`${name} is not implemented`); };

export class ShareRepository {
  /** @returns {Promise<string>} share token */
  async create(_kind, _targetId) { return notImplemented('create'); }
  async revoke(_token) { return notImplemented('revoke'); }
  async list() { return notImplemented('list'); }
  /** Public read, works without signing in. @returns {Promise<object|null>} */
  async get(_token) { return notImplemented('get'); }
  /** @returns {Promise<string>} id of the deck that received the copy */
  async importShared(_token, _deckId) { return notImplemented('importShared'); }
}
