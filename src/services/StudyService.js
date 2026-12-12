import { StudySession } from '../domain/StudySession.js';
import { WriteQueue } from '../core/WriteQueue.js';

/** Starts study sessions and records each answer: instantly in memory, then in the background to storage. */
export class StudyService {
  constructor({ repo, policy, matcher, bus }) {
    Object.assign(this, { repo, policy, matcher, bus });
    /** @type {StudySession|null} */ this.session = null;
    /** Where the exit button returns to. Set by whoever launches the session. */
    this.returnTo = '/';
    this.queue = new WriteQueue(() => bus.emit('sync:error', 'Some answers could not be saved. They will not count toward your progress.'));
  }

  /** @returns {'empty'|'mastered'|'started'} */
  start(cards, mode, { review = false } = {}) {
    if (!cards.length) return 'empty';
    const session = new StudySession({
      cards, mode, review, policy: this.policy, matcher: this.matcher, onAnswer: (card, ok) => this.#record(card, ok),
    });
    if (!session.nextRound()) return 'mastered';
    this.session = session;
    return 'started';
  }

  end() {
    this.session = null;
  }

  #record(card, ok) {
    const was = this.policy.statusOf(card);
    card.ensureStats().record(ok);
    const now = this.policy.statusOf(card);
    this.queue.enqueue(() => this.repo.recordAnswer(card.id, ok));
    return { was, now };
  }
}
