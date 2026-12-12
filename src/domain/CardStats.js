/** How well one card is remembered. Mirrors the card_stats table. */
export class CardStats {
  constructor({ correct = 0, missed = 0, streak = 0, lastResult = null, lastSeen = 0, lastCorrect = 0 } = {}) {
    Object.assign(this, { correct, missed, streak, lastResult, lastSeen, lastCorrect });
  }

  static fromRow(row) {
    return new CardStats({
      correct: row.correct,
      missed: row.missed,
      streak: row.streak,
      lastResult: row.last_result ?? null,
      lastSeen: row.last_seen ? Date.parse(row.last_seen) : 0,
      lastCorrect: row.last_correct ? Date.parse(row.last_correct) : 0,
    });
  }

  get attempts() {
    return this.correct + this.missed;
  }

  get missRate() {
    return this.attempts ? this.missed / this.attempts : 0;
  }

  /** Same rule as the stats_record stored procedure, applied locally for instant feedback. */
  record(isCorrect, now = Date.now()) {
    if (isCorrect) {
      this.correct++;
      this.streak++;
      this.lastCorrect = now;
    } else {
      this.missed++;
      this.streak = 0;
    }
    this.lastResult = isCorrect ? 1 : 0;
    this.lastSeen = now;
    return this;
  }
}
