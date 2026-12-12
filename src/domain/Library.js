import { Deck } from './Deck.js';
import { Card } from './Card.js';
import { CardStats } from './CardStats.js';
import { norm } from '../shared/text.js';

/** The in-memory tree of decks and cards for the signed-in person. Pure data, no I/O. */
export class Library {
  constructor() {
    /** @type {Deck[]} */ this.roots = [];
    /** @type {Map<string, Deck>} */ this.decks = new Map();
    /** @type {Map<string, Card>} */ this.cards = new Map();
  }

  /** Build from the rows a repository returns (same shape as the library_load procedure). */
  static fromSnapshot({ decks = [], cards = [], stats = [] } = {}) {
    const lib = new Library();
    decks.forEach((row) => lib.decks.set(row.id, Deck.fromRow(row)));
    lib.decks.forEach((deck) => {
      const parent = deck.parentId && lib.decks.get(deck.parentId);
      (parent ? parent.children : lib.roots).push(deck);
    });
    cards.forEach((row) => {
      const deck = lib.decks.get(row.deck_id);
      if (!deck) return;
      const card = Card.fromRow(row);
      deck.cards.push(card);
      lib.cards.set(card.id, card);
    });
    stats.forEach((row) => {
      const card = lib.cards.get(row.card_id);
      if (card) card.stats = CardStats.fromRow(row);
    });
    return lib;
  }

  get isEmpty() {
    return this.decks.size === 0;
  }

  deck(id) {
    return this.decks.get(id) ?? null;
  }

  card(id) {
    return this.cards.get(id) ?? null;
  }

  parentOf(deck) {
    return deck.parentId ? this.deck(deck.parentId) : null;
  }

  /** Root-to-deck chain, e.g. [Aviation, Airports, Terminals]. */
  path(deck) {
    const out = [];
    for (let d = deck; d; d = this.parentOf(d)) out.unshift(d);
    return out;
  }

  /** Depth-first list with indent levels, for pickers and the sidebar. */
  flat(list = this.roots, depth = 0, out = []) {
    list.forEach((deck) => {
      out.push({ deck, depth });
      this.flat(deck.children, depth + 1, out);
    });
    return out;
  }

  search(query) {
    const q = norm(query);
    return q ? this.flat().map((x) => x.deck).filter((d) => norm(d.name).includes(q)) : [];
  }

  addDeck(deck) {
    this.decks.set(deck.id, deck);
    (this.parentOf(deck)?.children ?? this.roots).push(deck);
    return deck;
  }

  removeDeck(id) {
    const deck = this.deck(id);
    if (!deck) return;
    this.#detach(deck);
    const drop = (d) => {
      d.cards.forEach((c) => this.cards.delete(c.id));
      d.children.forEach(drop);
      this.decks.delete(d.id);
    };
    drop(deck);
  }

  moveDeck(id, parentId) {
    const deck = this.deck(id);
    if (!deck) return;
    this.#detach(deck);
    deck.parentId = parentId;
    (this.parentOf(deck)?.children ?? this.roots).push(deck);
  }

  addCard(card) {
    this.deck(card.deckId)?.cards.push(card);
    this.cards.set(card.id, card);
    return card;
  }

  removeCard(id) {
    const card = this.card(id);
    if (!card) return;
    const deck = this.deck(card.deckId);
    if (deck) deck.cards = deck.cards.filter((c) => c.id !== id);
    this.cards.delete(id);
  }

  moveCard(card, deckId) {
    if (card.deckId === deckId) return;
    const from = this.deck(card.deckId);
    if (from) from.cards = from.cards.filter((c) => c.id !== card.id);
    card.deckId = deckId;
    this.deck(deckId)?.cards.push(card);
  }

  #detach(deck) {
    const siblings = this.parentOf(deck)?.children ?? this.roots;
    const i = siblings.indexOf(deck);
    if (i >= 0) siblings.splice(i, 1);
  }
}
