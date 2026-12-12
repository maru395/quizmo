import { CardStats } from './CardStats.js';

export class Card {
  constructor({ id, deckId, question, answer, alt = [], choices = null, createdAt = null, stats = null }) {
    Object.assign(this, { id, deckId, question, answer, alt, choices, createdAt, stats });
  }

  static fromRow(row) {
    return new Card({
      id: row.id,
      deckId: row.deck_id,
      question: row.question,
      answer: row.answer,
      alt: row.alt ?? [],
      choices: Array.isArray(row.choices) ? row.choices : null,
      createdAt: row.created_at,
    });
  }

  get isMultipleChoice() {
    return Array.isArray(this.choices);
  }

  ensureStats() {
    return (this.stats ??= new CardStats());
  }

  /** The shape the repositories send to storage. */
  toPayload() {
    return { id: this.id, question: this.question, answer: this.answer, alt: this.alt, choices: this.choices };
  }
}
