import { norm, lev } from '../shared/text.js';

/** Ignores case, punctuation and accents, and forgives a few typos in longer answers. */
export class AnswerMatcher {
  matches(input, card) {
    const typed = norm(input);
    if (!typed) return false;
    return [card.answer, ...(card.alt ?? [])].some((target) => {
      const t = norm(target);
      const len = t.length;
      const allowed = len < 4 ? 0 : len < 8 ? 1 : len < 13 ? 2 : 3;
      return lev(t, typed) <= allowed;
    });
  }
}
