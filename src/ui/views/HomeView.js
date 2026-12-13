import { View } from '../framework/View.js';
import { esc, debounce } from '../../shared/dom.js';
import { icon } from '../framework/icons.js';
import { norm } from '../../shared/text.js';
import { topbar, jumpCard, emptyState } from '../components/parts.js';

export class HomeView extends View {
  get title() { return 'Quizmo – study decks'; }

  onMount() {
    this.query = '';
    this.promptTimer = null;
    this.promptIndex = 0;
    this.promptChar = 0;
    this.promptDeleting = false;
    this.actions = {
      newDeck: () => this.ctx.dialogs.newDeck(),
      addCards: () => this.ctx.dialogs.composer(false),
      addJson: () => this.ctx.dialogs.composer(true),
      magicImport: () => this.ctx.dialogs.magicImport(),
    };
    this.inputs = { search: debounce((el) => { this.query = el.value; this.#renderList(); }, 80) };
    this.keys = { search: (el, e) => { if (e.key === 'Enter') { const m = this.#matches()[0]; if (m) this.ctx.router.go(`/deck/${m.id}`); } } };
    this.listen('library:changed', () => {
      this.#renderList();
      this.#startPromptAnimation();
    });
  }

  #startPromptAnimation() {
    clearTimeout(this.promptTimer);
    const input = this.root?.querySelector('#q0');
    if (!input) return;
    if (document.activeElement === input || input.value) {
      input.placeholder = 'Search your decks…';
      return;
    }

    const names = this.ctx.store.library.flat().map(({ deck }) => deck.name).filter(Boolean).slice(0, 6);
    const prompts = names.length
      ? names.map((name) => `I want to study ${name}…`)
      : ['I want to study something new…'];
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      input.placeholder = prompts[0];
      return;
    }

    const tick = () => {
      if (!this.root?.contains(input) || document.activeElement === input || input.value) return;
      const prompt = prompts[this.promptIndex % prompts.length];
      this.promptChar = this.promptDeleting
        ? Math.max(0, this.promptChar - 1)
        : Math.min(prompt.length, this.promptChar + 1);
      input.placeholder = prompt.slice(0, this.promptChar);
      let delay = this.promptDeleting ? 26 : 46;
      if (!this.promptDeleting && this.promptChar === prompt.length) delay = 1450;
      if (this.promptDeleting && this.promptChar === 0) {
        this.promptDeleting = false;
        this.promptIndex = (this.promptIndex + 1) % prompts.length;
        delay = 240;
      } else if (!this.promptDeleting && this.promptChar === prompt.length) {
        this.promptDeleting = true;
      }
      this.promptTimer = setTimeout(tick, delay);
    };
    tick();
  }

  #matches() {
    const { store, prefs, uid } = this.ctx;
    const lib = store.library;
    if (norm(this.query)) return lib.search(this.query);
    const recent = prefs.recent(uid()).map((id) => lib.deck(id)).filter(Boolean);
    return (recent.length ? recent : lib.roots).slice(0, 6);
  }

  #renderList() {
    const box = this.root.querySelector('#jb');
    if (!box) return;
    const { store, policy } = this.ctx;
    const list = this.#matches();
    box.innerHTML = store.library.isEmpty
      ? emptyState('No decks yet.', '<button class="btn p" data-action="newDeck">Create your first deck</button>')
      : list.length ? `<div class="grid">${list.map((d) => jumpCard(d, policy)).join('')}</div>` : '<p class="mut">No matching decks.</p>';
  }

  template() {
    const first = this.ctx.profile.profile?.firstName;
    return `${topbar()}<header class="hero">${first ? `<p class="greet">Hi, ${esc(first)}</p>` : ''}<h1 class="home-title">What shall we study?</h1></header>
      <div class="sb">${icon('search', 20)}<input id="q0" data-input="search" data-key="search" placeholder="I want to study…" aria-label="Search your decks" autocomplete="off"></div>
      <div class="pills"><button class="btn" data-action="newDeck">${icon('plus', 18)}New deck</button><button class="btn" data-action="addCards">${icon('card', 18)}Add a card</button><button class="btn" data-action="addJson">${icon('json', 18)}Import JSON</button><button class="btn" data-action="magicImport">${icon('spark', 18)}Magic Import</button></div>
      <div class="sec first"><h2>Jump back in</h2></div><div id="jb"></div>`;
  }

  afterRender() {
    this.#renderList();
    const input = this.root.querySelector('#q0');
    input.addEventListener('focus', () => {
      clearTimeout(this.promptTimer);
      this.promptChar = 0;
      this.promptDeleting = false;
      input.placeholder = 'Search your decks…';
    });
    input.addEventListener('blur', () => {
      if (!input.value) this.#startPromptAnimation();
    });
    this.#startPromptAnimation();
  }

  onDestroy() { clearTimeout(this.promptTimer); }
}
