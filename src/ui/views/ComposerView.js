import { View } from '../framework/View.js';
import { esc } from '../../shared/dom.js';
import { icon } from '../framework/icons.js';
import { messageOf } from '../../core/errors.js';
import { CardDraft, MAX_CHOICES } from '../../domain/CardDraft.js';
import { deckOptions } from '../dialogs/deckSelect.js';
import { topbar } from '../components/parts.js';
import { notFoundMarkup } from './NotFoundView.js';

/**
 * Card studio: write cards with a live preview, or import JSON with a preview of what will be added.
 * Used for adding (/deck/:id/add) and editing (/deck/:id/edit/:cardId).
 */
export class ComposerView extends View {
  get title() { return `${this.card ? 'Edit card' : 'Add a card'} – Quizmo`; }

  onMount() {
    const { ctx } = this;
    const lib = ctx.store.library;
    this.deckId = this.params.id;
    this.card = this.params.cardId ? lib.card(this.params.cardId) : null;
    this.missing = !lib.deck(this.deckId) || (this.params.cardId && (!this.card || this.card.deckId !== this.deckId));
    this.kind = this.card?.isMultipleChoice ? 'mc' : 'id';
    this.q = this.card?.question ?? '';
    this.a = this.card && !this.card.isMultipleChoice ? this.card.answer : '';
    this.alt = this.card ? [...this.card.alt] : [];
    this.choices = this.card?.isMultipleChoice ? [...this.card.choices] : ['', '', '', ''];
    this.correct = this.card?.isMultipleChoice ? Math.max(0, this.card.choices.indexOf(this.card.answer)) : 0;
    this.flipped = false;
    this.added = [];
    this.saving = false;

    this.actions = {
      back: () => ctx.router.go(`/deck/${this.deckId}`),
      kind: (el) => { this.#sync(); this.kind = el.dataset.kind; this.#applyKind(); },
      flip: () => { this.flipped = !this.flipped; this.#preview(); },
      correct: (el) => { this.#sync(); this.correct = +el.dataset.i; this.#renderChoices(); this.#preview(); },
      addChoice: () => { this.#sync(); if (this.choices.length < MAX_CHOICES) this.choices.push(''); this.#renderChoices(); this.#focusChoice(this.choices.length - 1); },
      removeChoice: (el) => {
        this.#sync();
        const i = +el.dataset.i;
        if (this.choices.length <= 2) return;
        this.choices.splice(i, 1);
        if (this.correct === i) this.correct = 0; else if (this.correct > i) this.correct--;
        this.#renderChoices(); this.#preview();
      },
      removeAlt: (el) => { this.alt.splice(+el.dataset.i, 1); this.#renderChips(); this.#preview(); },
    };
    this.inputs = {
      field: () => { this.#sync(); this.#preview(); },
      deck: (el) => { this.deckId = el.value; this.#counter(); },
    };
    this.keys = {
      field: (el, e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); this.#save(); }
      },
      alt: (el, e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); this.#commitAlt(el); this.#save(); return; }
        if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); this.#commitAlt(el); }
        else if (e.key === 'Backspace' && !el.value && this.alt.length) { this.alt.pop(); this.#renderChips(); this.#preview(); }
      },
    };
    this.forms = { save: () => this.#save() };
  }

  /* ---------- state <-> DOM ---------- */
  #sync() {
    const r = this.root;
    if (!r.querySelector('#cq')) return;
    this.q = r.querySelector('#cq').value;
    this.a = r.querySelector('#ca')?.value ?? this.a;
    this.choices = [...r.querySelectorAll('.cch')].map((i) => i.value);
    if (!this.choices.length) this.choices = ['', '', '', ''];
  }

  #commitAlt(input) {
    input.value.split(',').map((s) => s.trim()).filter(Boolean).forEach((s) => { if (!this.alt.includes(s)) this.alt.push(s); });
    input.value = '';
    this.#renderChips();
    this.#preview();
  }

  #focusChoice(i) { this.root.querySelectorAll('.cch')[i]?.focus(); }

  #applyKind() {
    this.root.querySelector('#idf').hidden = this.kind === 'mc';
    this.root.querySelector('#mcf').hidden = this.kind !== 'mc';
    this.root.querySelectorAll('[data-action=kind]').forEach((b) => { const on = b.dataset.kind === this.kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    this.#preview();
  }

  /* ---------- partial renders ---------- */
  #renderChips() {
    const box = this.root.querySelector('#chips');
    if (box) box.innerHTML = this.alt.map((a, i) => `<span class="chip">${esc(a)}<button type="button" data-action="removeAlt" data-i="${i}" aria-label="Remove ${esc(a)}">${icon('close', 12)}</button></span>`).join('');
  }

  #renderChoices() {
    const box = this.root.querySelector('#mclist');
    if (!box) return;
    box.innerHTML = this.choices.map((c, i) => `<div class="mcrow"><button type="button" class="pick${i === this.correct ? ' on' : ''}" data-action="correct" data-i="${i}" role="radio" aria-checked="${i === this.correct}" aria-label="Mark choice ${i + 1} as correct">${icon('check', 16)}</button><input class="cch" data-input="field" data-key="field" placeholder="Choice ${i + 1}" value="${esc(c)}" autocomplete="off"><button type="button" class="ib sm" data-action="removeChoice" data-i="${i}" aria-label="Remove choice ${i + 1}" ${this.choices.length <= 2 ? 'disabled' : ''}>${icon('close', 16)}</button></div>`).join('');
    const add = this.root.querySelector('[data-action=addChoice]');
    if (add) add.disabled = this.choices.length >= MAX_CHOICES;
  }

  #preview() {
    const box = this.root.querySelector('#pv');
    if (!box) return;
    const mc = this.kind === 'mc';
    const q = this.q.trim();
    const face = this.flipped && !mc ? (this.a.trim() || 'Answer') : q;
    const empty = this.flipped && !mc ? !this.a.trim() : !q;
    box.innerHTML = `<div class="pv-card${this.flipped && !mc ? ' back' : ''}"><span class="tag">${this.flipped && !mc ? 'Answer' : 'Question'}</span><div class="${empty ? 'ph' : ''}">${esc(empty ? (this.flipped ? 'Your answer appears here' : 'Your question appears here') : face)}</div></div>${
      mc ? `<ul class="pv-opts">${this.choices.map((c, i) => (c.trim() || i < 2 ? `<li class="${i === this.correct && c.trim() ? 'ok' : ''}">${c.trim() ? esc(c) : `<span class="ph">Choice ${i + 1}</span>`}${i === this.correct && c.trim() ? icon('check', 16) : ''}</li>` : '')).join('')}</ul>`
        : this.alt.length ? `<p class="mut tiny">Also accepted: ${this.alt.map(esc).join(', ')}</p>` : ''}`;
    const flipBtn = this.root.querySelector('[data-action=flip]');
    if (flipBtn) flipBtn.hidden = mc;
  }

  #renderAdded() {
    const box = this.root.querySelector('#added');
    if (!box) return;
    box.innerHTML = this.added.length ? `<h3>Added this session <span class="mut">${this.added.length}</span></h3><ul>${this.added.slice(-5).reverse().map((c) => `<li>${icon('check', 14)}<span>${esc(c.question)}</span></li>`).join('')}</ul>` : '';
  }

  /* ---------- actions ---------- */
  async #save() {
    if (this.saving) return;
    this.#sync();
    const pending = this.root.querySelector('#calt');
    if (pending?.value.trim()) this.#commitAlt(pending);
    const err = this.root.querySelector('#cerr');
    const { draft, error } = CardDraft.fromForm({ kind: this.kind, question: this.q, answer: this.a, alt: this.alt, choices: this.choices, correct: this.correct });
    if (error) { err.textContent = error; err.hidden = false; return; }
    err.hidden = true;
    this.saving = true;
    try {
      if (this.card) {
        await this.ctx.cards.update(this.card, draft, this.deckId);
        this.ctx.ui.toast.success('Card updated');
        this.ctx.router.go(`/deck/${this.deckId}`);
        return;
      }
      const [saved] = await this.ctx.cards.add(this.deckId, [draft]);
      this.added.push(saved);
      this.q = ''; this.a = ''; this.alt = []; this.choices = ['', '', '', '']; this.correct = 0; this.flipped = false;
      this.root.querySelector('#cq').value = '';
      const a = this.root.querySelector('#ca'); if (a) a.value = '';
      this.#renderChips(); this.#renderChoices(); this.#preview(); this.#renderAdded();
      this.#counter();
      this.root.querySelector('#cq').focus();
    } catch (e) {
      err.textContent = messageOf(e); err.hidden = false;
    } finally { this.saving = false; }
  }

  #counter() {
    const n = this.ctx.store.library.deck(this.deckId)?.cards.length ?? 0;
    const el = this.root.querySelector('#ccount');
    if (el) el.textContent = `${n} ${n === 1 ? 'card' : 'cards'} in this deck`;
  }

  /* ---------- template ---------- */
  template() {
    if (this.missing) return `${topbar()}${notFoundMarkup({ title: this.card ? 'Card not found' : 'Deck not found', message: 'It may have been deleted or moved.', compact: true })}`;
    const lib = this.ctx.store.library;
    const editing = Boolean(this.card);
    const mc = this.kind === 'mc';
    return `${topbar({ back: true })}
      <div class="comp">
        <header class="comp-head"><div><h1>${editing ? 'Edit card' : 'Add a card'}</h1><p class="mut" id="ccount"></p></div>
          <div class="deck-pick"><label for="cdeck">${editing ? 'Deck' : 'Adding to'}</label><select id="cdeck" data-input="deck">${deckOptions(lib, { selected: this.deckId, counts: false })}</select></div></header>
        <div class="comp-grid">
          <form class="comp-form" data-submit="save" novalidate>
            <div class="seg" role="group" aria-label="Card type"><button type="button" class="${mc ? '' : 'on'}" data-action="kind" data-kind="id" aria-pressed="${!mc}">Type the answer</button><button type="button" class="${mc ? 'on' : ''}" data-action="kind" data-kind="mc" aria-pressed="${mc}">Multiple choice</button></div>
            <label for="cq">Question or clue</label>
            <textarea id="cq" data-input="field" data-key="field" placeholder="What is shown on the front of the card?" autofocus>${esc(this.q)}</textarea>
            <div id="idf"${mc ? ' hidden' : ''}>
              <label for="ca">Answer <span class="opt">For enumeration, put each item on a new line</span></label><textarea id="ca" data-input="field" data-key="field" class="answer-entry" placeholder="The correct answer">${esc(this.a)}</textarea>
              <label for="calt">Also accept <span class="opt">optional, press Enter after each</span></label>
              <div class="chipbox"><span id="chips"></span><input id="calt" data-key="alt" placeholder="Abbreviation or other spelling" autocomplete="off"></div>
            </div>
            <div id="mcf"${mc ? '' : ' hidden'}>
              <label>Choices <span class="opt">tick the correct one</span></label>
              <div id="mclist" role="radiogroup" aria-label="Choices"></div>
              <button type="button" class="btn sm" data-action="addChoice">${icon('plus', 16)}Add choice</button>
            </div>
            <div id="cerr" class="res no" role="alert" hidden></div>
            <div class="row comp-actions">
              <button class="btn p" type="submit">${editing ? 'Save changes' : 'Add card'}</button>
              <button class="btn" type="button" data-action="back">${editing ? 'Cancel' : 'Done'}</button>
              <span class="mut tiny kbd">${editing ? '' : 'Ctrl + Enter adds and keeps this page open'}</span>
            </div>
          </form>
          <aside class="comp-side" aria-label="Preview">
            <div class="pv-head"><h2>Preview</h2><button type="button" class="btn sm" data-action="flip">${icon('flip', 16)}Flip</button></div>
            <div id="pv"></div>
            <div id="added" class="added"></div>
          </aside>
        </div>
      </div>`;
  }

  afterRender() {
    if (this.missing) return;
    this.#counter();
    this.#renderChips();
    this.#renderChoices();
    this.#preview();
    this.#renderAdded();
    this.root.querySelector('#cq')?.focus({ preventScroll: true });
  }
}
