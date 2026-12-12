import { View } from '../framework/View.js';
import { plural } from '../../shared/dom.js';
import { icon } from '../framework/icons.js';
import { topbar, deckTile, emptyState } from '../components/parts.js';

export class DecksView extends View {
  get title() { return 'My decks – Quizmo'; }

  onMount() {
    this.actions = { newDeck: () => this.ctx.dialogs.newDeck() };
    this.listen('library:changed', () => this.render());
  }

  template() {
    const { store, policy } = this.ctx;
    const roots = store.library.roots;
    return `${topbar()}<h1>My decks</h1><div class="sec"><span class="mut">${plural(roots.length, 'deck')}</span><button class="btn" data-action="newDeck">${icon('plus', 18)}New deck</button></div>${
      roots.length ? `<div class="grid">${roots.map((d) => deckTile(d, policy)).join('')}</div>` : emptyState('No decks yet.', '<button class="btn p" data-action="newDeck">Create your first deck</button>')}`;
  }
}
