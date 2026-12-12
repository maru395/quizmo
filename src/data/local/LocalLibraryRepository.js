import { LibraryRepository } from '../contracts/LibraryRepository.js';
import { AppError } from '../../core/errors.js';
import { uid } from '../../shared/ids.js';

const KEY = 'quizmo.local.v2';
const LEGACY_KEY = 'quizmo'; // the original single-file version stored nested decks here

/** Keeps everything in this browser. Same contract as the Supabase repository, so services never know the difference. */
export class LocalLibraryRepository extends LibraryRepository {
  constructor(storage = globalThis.localStorage) {
    super();
    this.storage = storage;
    this.data = this.#read();
  }

  #read() {
    try {
      const saved = JSON.parse(this.storage.getItem(KEY) || 'null');
      if (saved?.decks) return { decks: saved.decks, cards: saved.cards ?? [], stats: saved.stats ?? [] };
      return this.#fromLegacy(JSON.parse(this.storage.getItem(LEGACY_KEY) || 'null'));
    } catch { return { decks: [], cards: [], stats: [] }; }
  }

  /** Convert the original nested format ({decks:[{subs, cards:[{q,a,st}]}]}) into flat rows. */
  #fromLegacy(old) {
    const out = { decks: [], cards: [], stats: [] };
    const now = new Date().toISOString();
    const walk = (list, parentId) => (list ?? []).forEach((d) => {
      out.decks.push({ id: d.id, parent_id: parentId, name: d.name, color: d.color, description: '', created_at: now });
      (d.cards ?? []).forEach((c) => {
        out.cards.push({ id: c.id, deck_id: d.id, question: c.q, answer: c.a, alt: c.alt ?? [], choices: c.choices ?? null, created_at: now });
        const s = c.st;
        if (s) {
          out.stats.push({
            card_id: c.id, correct: s.r, missed: s.w, streak: s.s, last_result: s.l < 0 ? null : s.l,
            last_seen: s.t ? new Date(s.t).toISOString() : null, last_correct: s.lr ? new Date(s.lr).toISOString() : null,
          });
        }
      });
      walk(d.subs, d.id);
    });
    walk(old?.decks, null);
    return out;
  }

  #save() {
    try { this.storage.setItem(KEY, JSON.stringify(this.data)); }
    catch { throw new AppError('This browser is out of storage space. Free some space and try again.'); }
  }

  #subtreeIds(id) {
    const ids = [id];
    this.data.decks.filter((d) => d.parent_id === id).forEach((d) => ids.push(...this.#subtreeIds(d.id)));
    return ids;
  }

  async load() {
    return structuredClone(this.data);
  }

  async createDeck({ id, name, color, parentId, description }) {
    const row = { id: id ?? uid(), parent_id: parentId ?? null, name, color, description: description ?? '', created_at: new Date().toISOString() };
    this.data.decks.push(row);
    this.#save();
    return row;
  }

  async updateDeck(id, { name, color, description }) {
    const d = this.data.decks.find((x) => x.id === id);
    if (!d) throw new AppError('That deck no longer exists.');
    if (name != null) d.name = name;
    if (color != null) d.color = color;
    if (description != null) d.description = description;
    this.#save();
  }

  async moveDeck(id, parentId) {
    if (parentId && this.#subtreeIds(id).includes(parentId)) throw new AppError('A deck cannot be moved into itself.');
    const d = this.data.decks.find((x) => x.id === id);
    if (d) d.parent_id = parentId ?? null;
    this.#save();
  }

  async duplicateDeck(id) {
    const copyOf = (srcId, parentId, root) => {
      const src = this.data.decks.find((d) => d.id === srcId);
      const copy = { ...src, id: uid(), parent_id: parentId, name: root ? `${src.name} copy` : src.name, created_at: new Date().toISOString() };
      this.data.decks.push(copy);
      this.data.cards.filter((c) => c.deck_id === srcId).forEach((c) => this.data.cards.push({ ...c, id: uid(), deck_id: copy.id }));
      this.data.decks.filter((d) => d.parent_id === srcId && d.id !== copy.id).slice().forEach((d) => copyOf(d.id, copy.id, false));
      return copy.id;
    };
    const parent = this.data.decks.find((d) => d.id === id)?.parent_id ?? null;
    const newId = copyOf(id, parent, true);
    this.#save();
    return newId;
  }

  async deleteDeck(id) {
    const gone = new Set(this.#subtreeIds(id));
    const goneCards = new Set(this.data.cards.filter((c) => gone.has(c.deck_id)).map((c) => c.id));
    this.data.decks = this.data.decks.filter((d) => !gone.has(d.id));
    this.data.cards = this.data.cards.filter((c) => !goneCards.has(c.id));
    this.data.stats = this.data.stats.filter((s) => !goneCards.has(s.card_id));
    this.#save();
  }

  async resetProgress(deckId) {
    const decks = new Set(this.#subtreeIds(deckId));
    const ids = new Set(this.data.cards.filter((c) => decks.has(c.deck_id)).map((c) => c.id));
    this.data.stats = this.data.stats.filter((s) => !ids.has(s.card_id));
    this.#save();
  }

  async addCards(deckId, cards) {
    const now = new Date().toISOString();
    cards.forEach((c) => this.data.cards.push({
      id: c.id ?? uid(), deck_id: deckId, question: c.question, answer: c.answer, alt: c.alt ?? [], choices: c.choices ?? null, created_at: now,
    }));
    this.#save();
  }

  async updateCard({ id, question, answer, alt, choices, deckId }) {
    const c = this.data.cards.find((x) => x.id === id);
    if (!c) throw new AppError('That card no longer exists.');
    Object.assign(c, { question, answer, alt: alt ?? [], choices: choices ?? null, deck_id: deckId });
    this.#save();
  }

  async deleteCard(id) {
    this.data.cards = this.data.cards.filter((c) => c.id !== id);
    this.data.stats = this.data.stats.filter((s) => s.card_id !== id);
    this.#save();
  }

  async recordAnswer(cardId, correct) {
    let s = this.data.stats.find((x) => x.card_id === cardId);
    if (!s) this.data.stats.push((s = { card_id: cardId, correct: 0, missed: 0, streak: 0, last_result: null, last_seen: null, last_correct: null }));
    const now = new Date().toISOString();
    if (correct) { s.correct++; s.streak++; s.last_correct = now; } else { s.missed++; s.streak = 0; }
    s.last_result = correct ? 1 : 0;
    s.last_seen = now;
    this.#save();
    return s;
  }
}
