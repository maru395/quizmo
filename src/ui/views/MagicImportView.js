import { View } from '../framework/View.js';
import { esc } from '../../shared/dom.js';
import { messageOf } from '../../core/errors.js';
import { deckOptions } from '../dialogs/deckSelect.js';
import { topbar } from '../components/parts.js';
import { notFoundMarkup } from './NotFoundView.js';

/** Guided source → notes → card-type → validated card preview import flow. */
export class MagicImportView extends View {
  get title() { return 'Magic Import – Quizmo'; }

  onMount() {
    this.deckId = this.params.id;
    this.missing = !this.ctx.store.library.deck(this.deckId);
    this.apiKey = '';
    this.file = null;
    this.url = '';
    this.notes = '';
    this.sourceTitle = '';
    this.kind = 'id';
    this.step = 0;
    this.parsed = { drafts: [], skipped: [], fatal: null };
    this.busy = false;
    this.error = '';
    this.actions = {
      back: () => this.ctx.router.go(`/deck/${this.deckId}`),
      analyze: () => this.#analyze(),
      choose: (el) => { this.kind = el.dataset.kind; this.root.querySelectorAll('[data-action=choose]').forEach((b) => b.classList.toggle('on', b === el)); },
      generate: () => this.#generate(),
      previous: () => { this.step = Math.max(0, this.step - 1); this.error = ''; this.render(); },
      add: () => this.#add(),
      removeFile: () => { this.file = null; this.#renderSource(); },
    };
    this.inputs = {
      key: (el) => { this.apiKey = el.value; },
      url: (el) => { this.url = el.value; if (this.url) { this.file = null; this.#renderSource(); } },
      deck: (el) => { this.deckId = el.value; },
      notes: (el) => { this.notes = el.value; },
    };
    this.listen('library:changed', () => { this.missing = !this.ctx.store.library.deck(this.deckId); this.render(); });
  }

  onDestroy() { this.apiKey = ''; }

  #setFile(file) {
    if (!file) return;
    this.file = file;
    this.url = '';
    const urlInput = this.root.querySelector('#mi-url');
    if (urlInput) urlInput.value = '';
    this.error = '';
    this.#renderSource();
  }

  #renderSource() {
    const target = this.root.querySelector('#file-state');
    if (target) target.innerHTML = this.file ? `<div class="mi-file"><span>${esc(this.file.name)} · ${(this.file.size / 1024 / 1024).toFixed(1)} MB</span><button type="button" class="btn sm" data-action="removeFile">Remove</button></div>` : '<span>Drop a reviewer here, or browse your files</span><small>PDF, DOCX, PPTX, text, images · up to 14 MB</small>';
    const input = this.root.querySelector('#mi-file');
    if (input && this.file) input.value = '';
  }

  async #analyze() {
    if (this.busy) return;
    this.apiKey = this.root.querySelector('#mi-key')?.value.trim() || '';
    this.url = this.root.querySelector('#mi-url')?.value.trim() || '';
    if (!this.file && !this.url) { this.error = 'Choose a reviewer file or paste a public YouTube link.'; this.render(); return; }
    this.busy = true; this.error = ''; this.render();
    try {
      const result = await this.ctx.magicImporter.analyze({ apiKey: this.apiKey, file: this.file, youtubeUrl: this.url });
      this.sourceTitle = result.title;
      this.notes = result.notes;
      this.step = 1;
    } catch (e) { this.error = messageOf(e); }
    finally { this.busy = false; this.render(); }
  }

  async #generate() {
    if (this.busy) return;
    if (this.step === 1) { this.notes = this.root.querySelector('#mi-notes')?.value || this.notes; this.step = 2; this.error = ''; this.render(); return; }
    this.notes = this.root.querySelector('#mi-notes')?.value || this.notes;
    this.busy = true; this.error = ''; this.render();
    try {
      const raw = await this.ctx.magicImporter.makeCards({ apiKey: this.apiKey, notes: this.notes, kind: this.kind });
      this.parsed = this.ctx.importer.parse(raw);
      if (!this.parsed.drafts.length) throw new Error(this.parsed.fatal || 'No valid cards were returned. Try editing the notes or generating again.');
      this.step = 3;
    } catch (e) { this.error = messageOf(e); }
    finally { this.busy = false; this.render(); }
  }

  async #add() {
    if (this.busy || !this.parsed.drafts.length) return;
    this.busy = true;
    try {
      await this.ctx.cards.add(this.deckId, this.parsed.drafts);
      this.ctx.ui.toast.success(`Added ${this.parsed.drafts.length} ${this.parsed.drafts.length === 1 ? 'card' : 'cards'}`);
      this.ctx.router.go(`/deck/${this.deckId}`);
    } catch (e) { this.error = messageOf(e); this.busy = false; this.render(); }
  }

  #sourceStep(lib) {
    return `<div class="magic-grid"><section class="magic-panel">
      <label for="mi-key">Gemini API key <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a key</a></label>
      <input id="mi-key" type="password" autocomplete="off" data-input="key" placeholder="Paste your API key" value="${esc(this.apiKey)}">
      <p class="mut tiny">Your key stays in this page session and is sent directly to Google. Quizmo does not save it. Google receives the reviewer you submit. Gemini quotas and availability can change.</p>
      <label for="mi-file">Reviewer file</label><label class="magic-drop" id="drop-zone" for="mi-file"><input id="mi-file" class="file-hidden" type="file" accept=".pdf,.docx,.pptx,.txt,.md,.markdown,.html,.htm,.csv,.xml,.png,.jpg,.jpeg,.webp,.gif"> <span id="file-state"></span></label>
      <div class="magic-or"><span>or use a public YouTube link</span></div>
      <label for="mi-url">YouTube URL</label><input id="mi-url" type="url" data-input="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(this.url)}">
      <div class="deck-pick"><label for="mi-deck">Add cards to</label><select id="mi-deck" data-input="deck">${deckOptions(lib, { selected: this.deckId, counts: false })}</select></div>
      ${this.error ? `<div class="res no" role="alert">${esc(this.error)}</div>` : ''}
      <button class="btn p" data-action="analyze" ${this.busy ? 'disabled' : ''}>${this.busy ? 'Reading reviewer…' : 'Read reviewer'}</button>
    </section><aside class="magic-aside"><span class="magic-orb">✦</span><h2>Turn your notes into a study set</h2><p>Quizmo reads the reviewer, lets you adjust the notes, then builds ready-to-review cards.</p><ol><li>Choose a document or public video</li><li>Check and edit the extracted notes</li><li>Pick identification or multiple choice</li></ol></aside></div>`;
  }

  template() {
    if (this.missing) return `${topbar()}${notFoundMarkup({ title: 'Deck not found', message: 'It may have been deleted or moved.', compact: true })}`;
    const lib = this.ctx.store.library;
    const status = ['Your reviewer', 'Check the notes', 'Choose a card type', 'Preview your cards'];
    let content = '';
    if (this.step === 0) content = this.#sourceStep(lib);
    else if (this.step === 1) content = `<section class="magic-panel magic-notes"><p class="magic-step">Source · ${esc(this.sourceTitle)}</p><h2>Check the study notes</h2><p class="mut">Edit anything that needs correcting. These notes are used to generate the cards.</p><textarea id="mi-notes" data-input="notes" rows="16">${esc(this.notes)}</textarea>${this.error ? `<div class="res no" role="alert">${esc(this.error)}</div>` : ''}<div class="row"><button class="btn" data-action="previous">Back</button><button class="btn p" data-action="generate" ${this.busy ? 'disabled' : ''}>${this.busy ? 'Making cards…' : 'Choose card type'}</button></div></section>`;
    else if (this.step === 2) content = `<section class="magic-panel"><p class="magic-step">${esc(this.sourceTitle)}</p><h2>Choose a card format</h2><div class="magic-choice"><button class="${this.kind === 'id' ? 'on' : ''}" data-action="choose" data-kind="id"><b>Identification</b><span>Question and answer, including enumeration</span></button><button class="${this.kind === 'mc' ? 'on' : ''}" data-action="choose" data-kind="mc"><b>Multiple choice</b><span>Question with four possible answers</span></button></div>${this.error ? `<div class="res no" role="alert">${esc(this.error)}</div>` : ''}<div class="row"><button class="btn" data-action="previous">Back to notes</button><button class="btn p" data-action="generate" ${this.busy ? 'disabled' : ''}>${this.busy ? 'Making cards…' : 'Generate cards'}</button></div></section>`;
    else content = `<section class="magic-panel"><p class="magic-step">${esc(this.sourceTitle)}</p><h2>Review your ${this.parsed.drafts.length} cards</h2>${this.parsed.skipped.length ? `<div class="res no">Skipped ${this.parsed.skipped.length}: ${esc(this.parsed.skipped.slice(0, 4).join('; '))}</div>` : ''}${this.error ? `<div class="res no" role="alert">${esc(this.error)}</div>` : ''}${this.#preview()}<div class="row"><button class="btn" data-action="previous">Change format</button></div></section>`;
    return `${topbar({ back: true })}<main class="magic-import"><header class="magic-head"><span class="landing-kicker">Magic Import</span><h1>From reviewer to ready-to-study cards.</h1><p class="mut">${status[this.step]} · Step ${this.step + 1} of 4</p><div class="magic-progress"><i style="width:${(this.step + 1) * 25}%"></i></div></header>${content}</main>`;
  }

  #preview() {
    const cards = this.parsed.drafts;
    if (!cards.length) return '<p class="mut">Generate cards to see a preview.</p>';
    return `<div class="magic-card-list">${cards.slice(0, 8).map((c, i) => `<article class="magic-card"><small>Card ${i + 1}</small><b>${esc(c.question)}</b><p>${esc(c.answer)}</p>${c.choices ? `<ul>${c.choices.map((x) => `<li>${esc(x)}${x === c.answer ? ' ✓' : ''}</li>`).join('')}</ul>` : ''}</article>`).join('')}${cards.length > 8 ? `<p class="mut">And ${cards.length - 8} more cards</p>` : ''}</div><div class="row"><button class="btn p" data-action="add" ${this.busy ? 'disabled' : ''}>Add ${cards.length} ${cards.length === 1 ? 'card' : 'cards'} to deck</button></div>`;
  }

  afterRender() {
    if (this.missing) return;
    this.#renderSource();
    const fileInput = this.root.querySelector('#mi-file');
    if (fileInput) {
      const change = (e) => this.#setFile(e.target.files?.[0]);
      fileInput.addEventListener('change', change);
      const zone = this.root.querySelector('#drop-zone');
      const dragover = (e) => { e.preventDefault(); zone.classList.add('drag'); };
      const leave = () => zone.classList.remove('drag');
      const drop = (e) => { e.preventDefault(); leave(); this.#setFile(e.dataTransfer?.files?.[0]); };
      zone.addEventListener('dragover', dragover); zone.addEventListener('dragleave', leave); zone.addEventListener('drop', drop);
    }
  }
}
