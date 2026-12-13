import { View } from '../framework/View.js';
import { esc, debounce } from '../../shared/dom.js';
import { icon } from '../framework/icons.js';
import { norm } from '../../shared/text.js';
import { topbar, jumpCard, emptyState } from '../components/parts.js';

export class HomeView extends View {
  get title() { return 'Quizmo – study decks'; }

  onMount() {
    this.query = '';
    this.actions = {
      newDeck: () => this.ctx.dialogs.newDeck(),
      addCards: () => this.ctx.dialogs.composer(false),
      addJson: () => this.ctx.dialogs.composer(true),
      magicImport: () => this.ctx.dialogs.magicImport(),
    };
    this.inputs = { search: debounce((el) => { this.query = el.value; this.#renderList(); }, 80) };
    this.keys = { search: (el, e) => { if (e.key === 'Enter') { const m = this.#matches()[0]; if (m) this.ctx.router.go(`/deck/${m.id}`); } } };
    this.listen('library:changed', () => this.#renderList());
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

  afterRender() { this.#renderList(); }
}
