import { norm, lev } from '../shared/text.js';

/** Ignores case, punctuation and accents, and forgives a few typos in longer answers. */
export class AnswerMatcher {
  matches(input, card) {
    const expected = String(card.answer ?? '').split(/\n/).map(norm).filter(Boolean);
    if (expected.length > 1) {
      const supplied = String(input).split(/[\n,;]+/).map(norm).filter(Boolean).sort();
      const items = expected.slice().sort();
      return supplied.length === items.length && items.every((item, i) => supplied[i] === item);
    }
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
