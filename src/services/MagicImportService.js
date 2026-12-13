const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODEL = 'gemini-3.8-flash';
const MAX_INLINE_BYTES = 14 * 1024 * 1024;

const TYPES = Object.freeze({
  '.pdf': ['application/pdf', 'document'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'document'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'document'],
  '.png': ['image/png', 'image'],
  '.jpg': ['image/jpeg', 'image'],
  '.jpeg': ['image/jpeg', 'image'],
  '.webp': ['image/webp', 'image'],
  '.gif': ['image/gif', 'image'],
});

/** Sends one user's reviewer to Gemini and turns its output into validated Quizmo cards. */
export class MagicImportService {
  async analyze({ apiKey, file = null, youtubeUrl = '' }) {
    const prompt = 'Read this study reviewer carefully. Return only JSON with exactly these fields: {"title":"short source title","notes":"organized, thorough study notes"}. Preserve every important fact, definition, list, formula, and named term. Do not invent facts. Keep the notes concise enough to create flashcards from.';
    const input = [{ type: 'text', text: prompt }];
    if (file) input.push(await this.#filePart(file));
    else input.push({ type: 'video', uri: this.#youtubeUrl(youtubeUrl) });
    const result = await this.#request(apiKey, input);
    const parsed = this.#json(result);
    if (!parsed || typeof parsed.notes !== 'string' || !parsed.notes.trim()) throw new Error('Gemini returned no study notes. Try a clearer or smaller reviewer.');
    return { title: String(parsed.title || file?.name || 'Reviewer').slice(0, 140), notes: parsed.notes.trim() };
  }

  async makeCards({ apiKey, notes, kind }) {
    const format = kind === 'mc'
      ? 'Create multiple-choice cards. Each card must have question, choices (exactly 4 distinct strings), and answer copied exactly from choices.'
      : 'Create identification cards. Each card must have question, answer, and alt (an array). For enumeration questions, answer may be an array of the required items.';
    const text = `Turn the study notes below into useful Quizmo cards. ${format} Make a card for each important fact or concept, remove duplicates, and do not add information that is not in the notes. Return only JSON in this format: {"cards":[...]}\n\nSTUDY NOTES:\n${String(notes).slice(0, 60000)}`;
    return this.#request(apiKey, [{ type: 'text', text }]);
  }

  async #filePart(file) {
    if (file.size > MAX_INLINE_BYTES) throw new Error('Choose a file smaller than 14 MB. This static version sends files inline to Gemini.');
    const ext = `.${file.name.split('.').pop().toLowerCase()}`;
    const config = TYPES[ext];
    const isText = /\.(txt|md|markdown|html|htm|csv|xml)$/i.test(file.name);
    if (!config && !isText) throw new Error('Choose a PDF, Word or PowerPoint file, OpenDocument file, image, or text reviewer.');
    if (isText) return { type: 'text', text: `REVIEWER FILE (${file.name}):\n${(await file.text()).slice(0, 60000)}` };
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => reject(new Error('The reviewer file could not be read.'));
      reader.readAsDataURL(file);
    });
    return { type: config[1], data, mime_type: config[0] };
  }

  #youtubeUrl(value) {
    let url;
    try { url = new URL(String(value).trim()); } catch { throw new Error('Paste a valid public YouTube link.'); }
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const validHost = host === 'youtu.be' || host === 'youtube.com' || host === 'm.youtube.com';
    if (!validHost || !(url.searchParams.has('v') || host === 'youtu.be' || /\/(shorts|embed)\//.test(url.pathname))) throw new Error('Paste a valid public YouTube link.');
    return url.toString();
  }

  async #request(apiKey, input) {
    const key = String(apiKey || '').trim();
    if (!key) throw new Error('Enter your Gemini API key to continue.');
    let response;
    try {
      response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key, 'Api-Revision': '2026-05-20' },
        body: JSON.stringify({ model: MODEL, input, store: false }),
      });
    } catch {
      throw new Error('Could not reach Gemini. Check your connection and browser access to the Gemini API.');
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error?.message || `Gemini request failed (${response.status}). Check the key, model access, and free-tier quota.`);
    const output = body.output_text ?? body.steps?.filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? []).filter((x) => x.type === 'text').map((x) => x.text).join('\n');
    if (!output) throw new Error('Gemini returned an empty response. Try again with a shorter reviewer.');
    return output;
  }

  #json(text) {
    const cleaned = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    try { return JSON.parse(cleaned); } catch { throw new Error('Gemini’s response was not valid JSON. Try again.'); }
  }
}
