import { CardDraft } from '../domain/CardDraft.js';

/** Turns pasted JSON (usually written by an AI) into validated card drafts. Pure parsing, no storage. */
export class ImportService {
  /** @returns {{drafts:object[], skipped:string[], fatal:string|null}} */
  parse(text) {
    const cleaned = String(text ?? '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    if (!cleaned) return { drafts: [], skipped: [], fatal: null };
    let json;
    try { json = JSON.parse(cleaned); } catch (e) { return { drafts: [], skipped: [], fatal: `Invalid JSON: ${e.message}` }; }
    const list = Array.isArray(json) ? json : json?.cards;
    if (!Array.isArray(list)) return { drafts: [], skipped: [], fatal: 'Expected {"cards":[ ... ]} or an array of cards.' };

    const drafts = [];
    const skipped = [];
    list.forEach((item, i) => {
      const { draft, error } = CardDraft.fromImport(item);
      if (draft) drafts.push(draft); else skipped.push(`#${i + 1} ${error}`);
    });
    return { drafts, skipped, fatal: null };
  }
}
