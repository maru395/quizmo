import { LibraryRepository } from '../contracts/LibraryRepository.js';

const CHUNK = 200;

export class SupabaseLibraryRepository extends LibraryRepository {
  /** @param {import('./SupabaseRpc.js').SupabaseRpc} rpc */
  constructor(rpc) {
    super();
    this.rpc = rpc;
  }

  async load() {
    const data = (await this.rpc.call('library_load')) ?? {};
    return { decks: data.decks ?? [], cards: data.cards ?? [], stats: data.stats ?? [] };
  }

  createDeck({ id, name, color, parentId, description }) {
    return this.rpc.call('deck_create', {
      p_id: id, p_name: name, p_color: color, p_parent_id: parentId ?? null, p_description: description ?? '',
    });
  }

  updateDeck(id, { name = null, color = null, description = null }) {
    return this.rpc.call('deck_update', { p_id: id, p_name: name, p_color: color, p_description: description });
  }

  moveDeck(id, parentId) {
    return this.rpc.call('deck_move', { p_id: id, p_parent_id: parentId ?? null });
  }

  duplicateDeck(id) {
    return this.rpc.call('deck_duplicate', { p_id: id });
  }

  deleteDeck(id) {
    return this.rpc.call('deck_delete', { p_id: id });
  }

  resetProgress(deckId) {
    return this.rpc.call('deck_reset_progress', { p_id: deckId });
  }

  async addCards(deckId, cards) {
    for (let i = 0; i < cards.length; i += CHUNK) {
      await this.rpc.call('cards_add', { p_deck_id: deckId, p_cards: cards.slice(i, i + CHUNK) });
    }
  }

  updateCard({ id, question, answer, alt, choices, deckId }) {
    return this.rpc.call('card_update', {
      p_id: id, p_question: question, p_answer: answer, p_alt: alt ?? [], p_choices: choices ?? null, p_deck_id: deckId,
    });
  }

  deleteCard(id) {
    return this.rpc.call('card_delete', { p_id: id });
  }

  recordAnswer(cardId, correct) {
    return this.rpc.call('stats_record', { p_card_id: cardId, p_correct: correct });
  }
}
