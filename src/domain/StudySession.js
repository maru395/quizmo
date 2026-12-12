import { shuffle } from '../shared/dom.js';
import { Status } from './MemoryPolicy.js';

const MAX_HEARTS = 5;

/**
 * One study run: a pool of cards played in rounds until every card is mastered.
 * Pure logic. Recording an answer is delegated to `onAnswer`, so storage stays out of here.
 */
export class StudySession {
  /**
   * @param {{cards: import('./Card.js').Card[], mode:'flash'|'quiz', review?:boolean,
   *   policy: import('./MemoryPolicy.js').MemoryPolicy, matcher: import('./AnswerMatcher.js').AnswerMatcher,
   *   onAnswer:(card:any, ok:boolean)=>{was:string, now:string}}} opts
   */
  constructor({ cards, mode, review = false, policy, matcher, onAnswer }) {
    Object.assign(this, { pool: cards, mode, review, policy, matcher, onAnswer });
    this.hearts = MAX_HEARTS;
    this.round = 0;
    this.totals = { right: 0, wrong: 0, up: 0 };
    this.queue = [];
    this.roundCards = [];
    this.result = null;
    this.flipped = false;
    this.animateFlip = false;
    this.choices = null;
    this.startStatus = null;
    this.celebrated = false;
    this.reviewPending = new Set(review ? cards : []);
    this.hints = 0;
    this.hintText = '';
    this.#resetRound();
  }

  get isQuiz() { return this.mode === 'quiz'; }
  get current() { return this.queue[0] ?? null; }
  get roundOver() { return this.queue.length === 0; }
  get masteredCount() { return this.policy.masteredCount(this.pool); }
  get cardsDone() { return this.review ? this.pool.length - this.reviewPending.size : this.masteredCount; }
  get allMastered() { return this.masteredCount === this.pool.length && !this.review; }
  get percentDone() { return this.pool.length ? Math.round((this.cardsDone / this.pool.length) * 100) : 0; }
  get heartsLeft() { return this.hearts; }
  get maxHearts() { return MAX_HEARTS; }

  /** 20% of the cards still needing work, with a floor of 5 and a cap of 20. */
  static roundSize(count) {
    return Math.min(count, 20, Math.max(5, Math.ceil(count * 0.2)));
  }

  /** Forgotten and learning cards come first; new cards fill the remaining places. */
  #pickRound() {
    const status = (c) => this.policy.statusOf(c);
    const live = this.pool.filter((c) => status(c) !== Status.MASTERED);
    const n = StudySession.roundSize(this.review ? this.reviewPending.size : live.length);
    if (this.review) return shuffle([...this.reviewPending]).slice(0, n);
    if (!live.length) return [];
    const rank = { [Status.FORGOTTEN]: 0, [Status.LEARNING]: 1 };
    const seen = live.filter((c) => status(c) !== Status.NEW).sort((a, b) => rank[status(a)] - rank[status(b)] || b.stats.missed - a.stats.missed);
    const fresh = shuffle(live.filter((c) => status(c) === Status.NEW));
    const take = seen.slice(0, Math.max(Math.ceil(n * 0.7), n - fresh.length));
    return shuffle(take.concat(fresh.slice(0, n - take.length))).slice(0, n);
  }

  /** Start the next round. Returns false when there is nothing left to study. */
  nextRound() {
    const cards = this.#pickRound();
    if (!cards.length) return false;
    if (this.round > 0) {
      this.totals.right += this.sr; this.totals.wrong += this.sw; this.totals.up += this.up;
    }
    this.round++;
    this.queue = shuffle(cards);
    this.roundCards = cards.slice();
    this.total = cards.length;
    this.#resetRound(true);
    this.#prepareCurrent();
    return true;
  }

  #resetRound(keepQueue = false) {
    this.done = 0; this.sr = 0; this.sw = 0; this.up = 0; this.missed = []; this.celebrated = false;
    if (!keepQueue) this.total = 0;
  }

  #prepareCurrent() {
    const card = this.current;
    this.result = null;
    this.flipped = false;
    this.choices = card?.choices ? shuffle(card.choices) : null;
    this.startStatus = card ? this.policy.statusOf(card) : null;
    this.hintText = '';
  }

  #answer(card, ok) {
    const change = this.onAnswer(card, ok);
    if (ok) this.sr++;
    else {
      this.sw++;
      if (!this.missed.includes(card)) this.missed.push(card);
    }
    const up = change.now === Status.MASTERED && change.was !== Status.MASTERED;
    if (this.review && ok) this.reviewPending.delete(card);
    if (up) this.up++;
    return { ...change, up };
  }

  flip() {
    this.flipped = !this.flipped;
    this.animateFlip = true;
  }

  /** Flashcard mode: "Got it" or "Still learning". */
  know(ok) {
    const card = this.queue.shift();
    const change = this.#answer(card, ok);
    if (ok) this.done++; else this.queue.push(card);
    this.#prepareCurrent();
    return { ok, up: change.up };
  }

  /** Quiz mode, multiple choice. */
  pick(index) {
    if (this.result) return null;
    const card = this.current;
    const ok = this.choices[index] === card.answer;
    const change = this.#answer(card, ok);
    this.result = { ok, pick: index, up: change.up };
    if (!ok) this.hearts--;
    return this.result;
  }

  /** Quiz mode, typed answer. */
  check(text) {
    if (this.result || !String(text).trim()) return null;
    const card = this.current;
    const ok = this.matcher.matches(text, card);
    const change = this.#answer(card, ok);
    this.result = { ok, typed: text, up: change.up };
    if (!ok) this.hearts--;
    return this.result;
  }

  /** Move past a checked answer. Returns 'out-of-hearts' when the break activity is due. */
  advance() {
    const card = this.queue.shift();
    if (this.result.ok) this.done++; else this.queue.push(card);
    if (!this.result.ok && this.hearts <= 0) return 'out-of-hearts';
    this.#prepareCurrent();
    return 'next';
  }

  refillHearts() {
    this.hearts = MAX_HEARTS;
    this.hints++;
    this.#prepareCurrent();
  }

  useHint() {
    if (!this.hints || !this.current) return '';
    this.hints--;
    const answer = String(this.current.answer ?? '').split('\n')[0];
    this.hintText = answer.length > 2 ? `${answer.slice(0, Math.max(1, Math.ceil(answer.length / 3)))}…` : 'Think of the first letter: ' + answer.charAt(0);
    return this.hintText;
  }

  /** Overall numbers across every round so far, including the current one. */
  get lifetime() {
    return { right: this.totals.right + this.sr, wrong: this.totals.wrong + this.sw, up: this.totals.up + this.up };
  }
}
