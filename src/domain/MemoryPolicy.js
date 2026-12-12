export const Status = Object.freeze({ NEW: 'new', LEARNING: 'learn', FORGOTTEN: 'forgot', MASTERED: 'mastered' });

/** The rules that turn a card's history into New, Learning, Forgotten or Mastered. */
export class MemoryPolicy {
  constructor({ masterStreak = 3, staleMs = 14 * 864e5, clock = Date.now } = {}) {
    this.masterStreak = masterStreak;
    this.staleMs = staleMs;
    this.clock = clock;
  }

  statusOf(card) {
    const s = card.stats;
    if (!s || s.attempts === 0) return Status.NEW;
    if (s.streak >= this.masterStreak) {
      return this.clock() - (s.lastCorrect || s.lastSeen) > this.staleMs ? Status.FORGOTTEN : Status.MASTERED;
    }
    if (s.lastResult === 0 && s.correct > 0) return Status.FORGOTTEN;
    return Status.LEARNING;
  }

  isWeak(card) {
    const s = card.stats;
    return Boolean(s) && s.missed >= 2 && s.missRate >= 0.35 && this.statusOf(card) !== Status.MASTERED;
  }

  needsReview(card) {
    return this.statusOf(card) === Status.FORGOTTEN || this.isWeak(card);
  }

  /** Counts per status for a deck (including subdecks). */
  summarize(deck) {
    const k = { total: 0, new: 0, learn: 0, forgot: 0, mastered: 0 };
    deck.allCards().forEach((c) => { k.total++; k[this.statusOf(c)]++; });
    return k;
  }

  weakest(deck, limit = 5) {
    return deck.allCards().filter((c) => this.isWeak(c))
      .sort((a, b) => b.stats.missed - a.stats.missed || b.stats.missRate - a.stats.missRate)
      .slice(0, limit);
  }

  masteredCount(cards) {
    return cards.filter((c) => this.statusOf(c) === Status.MASTERED).length;
  }
}
