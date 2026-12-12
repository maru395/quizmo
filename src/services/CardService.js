import { AppError } from '../core/errors.js';
import { Card } from '../domain/Card.js';
import { uid } from '../shared/ids.js';

/** Card use cases: add (single or many), edit, move, delete. */
export class CardService {
  constructor({ store, repo }) {
    Object.assign(this, { store, repo });
  }

  get library() { return this.store.library; }

  /** @param {{question:string,answer:string,alt:string[],choices:string[]|null}[]} drafts already validated by CardDraft */
  async add(deckId, drafts) {
    if (!this.library.deck(deckId)) throw new AppError('That deck no longer exists.');
    const cards = drafts.map((d) => new Card({ ...d, id: uid(), deckId, createdAt: new Date().toISOString() }));
    await this.repo.addCards(deckId, cards.map((c) => c.toPayload()));
    cards.forEach((c) => this.library.addCard(c));
    this.store.changed({ kind: 'cards', deckId });
    return cards;
  }

  async update(card, draft, deckId = card.deckId) {
    if (!this.library.deck(deckId)) throw new AppError('Pick a deck that exists.');
    await this.repo.updateCard({ id: card.id, ...draft, deckId });
    Object.assign(card, { question: draft.question, answer: draft.answer, alt: draft.alt, choices: draft.choices });
    this.library.moveCard(card, deckId);
    this.store.changed({ kind: 'cards', deckId });
  }

  async remove(card) {
    await this.repo.deleteCard(card.id);
    this.library.removeCard(card.id);
    this.store.changed({ kind: 'cards', deckId: card.deckId });
  }
}
