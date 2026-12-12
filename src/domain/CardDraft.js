import { norm } from '../shared/text.js';

export const MAX_CHOICES = 8;

/**
 * Validates and normalises card input from the composer or from imported JSON.
 * Returns { draft } when valid, or { error } with a sentence the person can act on.
 * The database enforces the same rules again in the cards_add and card_update procedures.
 */
export class CardDraft {
  /** @param {{kind:'id'|'mc', question:string, answer?:string, alt?:string[], choices?:string[], correct?:number}} input */
  static fromForm({ kind, question, answer = '', alt = [], choices = [], correct = 0 }) {
    const q = String(question ?? '').trim();
    if (!q) return { error: 'Write the question first.' };

    if (kind === 'mc') {
      const rows = choices.map((c) => String(c ?? '').trim());
      const picked = rows[correct];
      if (!picked) return { error: 'The choice marked correct is empty.' };
      const filled = rows.filter(Boolean);
      if (filled.length < 2) return { error: 'Add at least 2 choices.' };
      if (new Set(filled.map(norm)).size !== filled.length) return { error: 'Two choices are the same. Make each one different.' };
      return { draft: { question: q, answer: picked, alt: [], choices: filled } };
    }

    const a = Array.isArray(answer) ? answer.map((v) => String(v).trim()).filter(Boolean).join('\n') : String(answer ?? '').trim();
    if (!a) return { error: 'Add the answer.' };
    const extras = [...new Set(alt.map((x) => String(x).trim()).filter(Boolean))];
    return { draft: { question: q, answer: a, alt: extras, choices: null } };
  }

  /** Accepts the loose formats an AI might return: question/q, answer/a, numeric or letter answers for choices. */
  static fromImport(x) {
    const question = String(x?.question ?? x?.q ?? '').trim();
    if (!question) return { error: 'missing question' };

    if (Array.isArray(x.choices)) {
      const choices = x.choices.map((v) => String(v).trim()).filter(Boolean);
      if (choices.length < 2) return { error: 'needs at least 2 choices' };
      let answer = x.answer;
      if (typeof answer === 'number') answer = choices[answer];
      else {
        const text = String(answer ?? '');
        let found = choices.find((v) => norm(v) === norm(text));
        if (!found && /^[a-d]$/i.test(text.trim())) found = choices[text.trim().toLowerCase().charCodeAt(0) - 97];
        answer = found;
      }
      if (!answer) return { error: 'answer does not match a choice' };
      return { draft: { question, answer, alt: [], choices } };
    }

    const rawAnswer = x?.answer ?? x?.a ?? '';
    const answer = Array.isArray(rawAnswer) ? rawAnswer.map((v) => String(v).trim()).filter(Boolean).join('\n') : String(rawAnswer).trim();
    if (!answer) return { error: 'missing answer' };
    const alt = (Array.isArray(x.alt) ? x.alt : []).map(String).map((s) => s.trim()).filter(Boolean);
    return { draft: { question, answer, alt, choices: null } };
  }
}
