import { AppError } from '../../core/errors.js';

const notImplemented = (name) => { throw new AppError(`${name} is not implemented`, { code: 'not_implemented' }); };

/**
 * Contract for storing decks, cards and card memory.
 * SupabaseLibraryRepository and LocalLibraryRepository are interchangeable: services only know this shape.
 * Rows use the database column names (snake_case), the same shape the library_load procedure returns.
 */
export class LibraryRepository {
  /** @returns {Promise<{decks:object[], cards:object[], stats:object[]}>} */
  async load() { return notImplemented('load'); }
  async createDeck(_deck) { return notImplemented('createDeck'); }
  async updateDeck(_id, _changes) { return notImplemented('updateDeck'); }
  async moveDeck(_id, _parentId) { return notImplemented('moveDeck'); }
  /** @returns {Promise<string>} id of the new root deck */
  async duplicateDeck(_id) { return notImplemented('duplicateDeck'); }
  async deleteDeck(_id) { return notImplemented('deleteDeck'); }
  async resetProgress(_deckId) { return notImplemented('resetProgress'); }
  async addCards(_deckId, _cards) { return notImplemented('addCards'); }
  async updateCard(_card) { return notImplemented('updateCard'); }
  async deleteCard(_id) { return notImplemented('deleteCard'); }
  async recordAnswer(_cardId, _correct) { return notImplemented('recordAnswer'); }
}
