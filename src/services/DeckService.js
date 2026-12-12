import { AppError } from '../core/errors.js';
import { Deck } from '../domain/Deck.js';
import { uid } from '../shared/ids.js';
import { randomDeckColor } from '../shared/colors.js';

/** Deck use cases: create, edit, move, duplicate, reset progress, delete. */
export class DeckService {
  constructor({ store, repo }) {
    Object.assign(this, { store, repo });
  }

  get library() { return this.store.library; }

  static cleanName(name) {
    const n = String(name ?? '').trim();
    if (!n) throw new AppError('Give the deck a name.');
    if (n.length > 120) throw new AppError('Deck names can have up to 120 characters.');
    return n;
  }

  async create({ name, parentId = null, color, description = '' }) {
    const parent = parentId ? this.library.deck(parentId) : null;
    const deck = new Deck({
      id: uid(), name: DeckService.cleanName(name), color: color ?? parent?.color ?? randomDeckColor(),
      description: description.trim(), parentId: parent?.id ?? null, createdAt: new Date().toISOString(),
    });
    await this.repo.createDeck({ id: deck.id, name: deck.name, color: deck.color, parentId: deck.parentId, description: deck.description });
    this.library.addDeck(deck);
    this.store.changed({ kind: 'deck', id: deck.id });
    return deck;
  }

  async update(deck, { name, color, description }) {
    const changes = {};
    if (name !== undefined) changes.name = DeckService.cleanName(name);
    if (color !== undefined) changes.color = color;
    if (description !== undefined) {
      if (description.length > 500) throw new AppError('Descriptions can have up to 500 characters.');
      changes.description = description.trim();
    }
    await this.repo.updateDeck(deck.id, changes);
    Object.assign(deck, changes);
    this.store.changed({ kind: 'deck', id: deck.id });
  }

  async move(deck, parentId) {
    if (parentId && deck.contains(this.library.deck(parentId))) throw new AppError('A deck cannot be moved into itself or one of its subdecks.');
    await this.repo.moveDeck(deck.id, parentId);
    this.library.moveDeck(deck.id, parentId);
    this.store.changed({ kind: 'deck', id: deck.id });
  }

  /** @returns {Promise<string>} id of the copy */
  async duplicate(deck) {
    const id = await this.repo.duplicateDeck(deck.id);
    await this.store.reload();
    return id;
  }

  async resetProgress(deck) {
    await this.repo.resetProgress(deck.id);
    deck.allCards().forEach((c) => { c.stats = null; });
    this.store.changed({ kind: 'progress', id: deck.id });
  }

  async remove(deck) {
    await this.repo.deleteDeck(deck.id);
    this.library.removeDeck(deck.id);
    this.store.changed({ kind: 'deck-removed', id: deck.id });
  }
}
