export class Deck {
  constructor({ id, name, color, description = '', parentId = null, createdAt = null }) {
    Object.assign(this, { id, name, color, description, parentId, createdAt });
    /** @type {Deck[]} */ this.children = [];
    /** @type {import('./Card.js').Card[]} */ this.cards = [];
  }

  static fromRow(row) {
    return new Deck({
      id: row.id,
      name: row.name,
      color: row.color,
      description: row.description ?? '',
      parentId: row.parent_id ?? null,
      createdAt: row.created_at,
    });
  }

  /** Card count including every subdeck. */
  total() {
    return this.children.reduce((n, child) => n + child.total(), this.cards.length);
  }

  /** Every card in this deck and its subdecks. */
  allCards() {
    return this.children.reduce((all, child) => all.concat(child.allCards()), this.cards.slice());
  }

  /** True when `other` is this deck or sits anywhere below it. */
  contains(other) {
    return other === this || this.children.some((child) => child.contains(other));
  }
}
