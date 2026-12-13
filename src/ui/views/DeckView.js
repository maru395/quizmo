import { View } from '../framework/View.js';
import { esc, plural, debounce } from '../../shared/dom.js';
import { tone } from '../../shared/colors.js';
import { norm } from '../../shared/text.js';
import { icon } from '../framework/icons.js';
import { topbar, deckTile, cardItem, memoryPanel, emptyState } from '../components/parts.js';
import { notFoundMarkup } from './NotFoundView.js';

export class DeckView extends View {
  get title() { return `${this.deck?.name ?? 'Deck'} – Quizmo`; }

  get deck() { return this.ctx.store.library.deck(this.params.id); }

  onMount() {
    const { ctx } = this;
    this.filter = '';
    if (this.deck) ctx.prefs.touchRecent(ctx.uid(), this.deck.id);
    this.actions = {
      back: () => {
        const parent = ctx.store.library.parentOf(this.deck);
        ctx.router.go(parent ? `/deck/${parent.id}` : '/decks');
      },
      options: () => ctx.dialogs.deckOptions(this.deck),
      study: () => ctx.dialogs.study(this.deck.id),
      newSub: () => ctx.dialogs.newDeck({ parentId: this.deck.id }),
      addCard: () => ctx.router.go(`/deck/${this.deck.id}/add`),
      addJson: () => ctx.router.go(`/deck/${this.deck.id}/add?tab=import`),
      magicImport: () => ctx.router.go(`/deck/${this.deck.id}/magic`),
      cardMenu: (el) => { const c = ctx.store.library.card(el.dataset.id); if (c) ctx.dialogs.cardMenu(c); },
      practiceWeak: () => ctx.dialogs.launchStudy(this.deck.allCards().filter((c) => ctx.policy.needsReview(c)), 'quiz'),
    };
    this.inputs = { filter: debounce((el) => { this.filter = el.value; this.#renderCards(); }, 80) };
    this.listen('library:changed', () => { if (this.deck) { document.title = this.title; this.render(); } else this.render(); });
  }

  #visibleCards() {
    const q = norm(this.filter);
    const cards = this.deck.cards;
    return q ? cards.filter((c) => norm(`${c.question} ${c.answer}`).includes(q)) : cards;
  }

  #renderCards() {
    const box = this.root.querySelector('#cl');
    if (!box) return;
    const list = this.#visibleCards();
    box.innerHTML = list.length ? `<div class="cards">${list.map((c) => cardItem(c, this.ctx.policy)).join('')}</div>` : '<p class="mut">No cards match.</p>';
  }

  template() {
    const d = this.deck;
    if (!d) return `${topbar()}${notFoundMarkup({ title: 'Deck not found', message: 'It may have been deleted or moved.', compact: true })}`;
    const { store, policy } = this.ctx;
    const crumbs = store.library.path(d).slice(0, -1).map((x) => `<a role="button" tabindex="0" data-nav="/deck/${esc(x.id)}">${esc(x.name)}</a>`).join(icon('right', 14));
    return `${topbar({ back: true })}${crumbs ? `<nav class="crumb" aria-label="Breadcrumb">${crumbs}${icon('right', 14)}</nav>` : ''}
      <div class="dt"><span class="sq big" style="background:${esc(tone(d.color))}"></span><div class="dt-main"><h1>${esc(d.name)}</h1>${d.description ? `<p class="mut dt-desc">${esc(d.description)}</p>` : ''}</div>
        <div class="acts"><button class="ib" data-action="options" aria-label="Edit deck" title="Edit deck">${icon('edit', 20)}</button><button class="btn" data-action="addCard">${icon('plus', 18)}Add a card</button><button class="btn p" data-action="study">${icon('cap', 18)}Study deck</button></div></div>
      ${memoryPanel(d, policy)}
      <div class="sec"><h2>Subdecks (${d.children.length})</h2><button class="btn" data-action="newSub">${icon('plus', 18)}Subdeck</button></div>
      ${d.children.length ? `<div class="grid">${d.children.map((c) => deckTile(c, policy)).join('')}</div>` : ''}
      <div class="sec"><h2>Cards (${d.cards.length})</h2><div class="row flush"><button class="btn" data-action="addCard">${icon('plus', 18)}Add a card</button><button class="btn" data-action="addJson">${icon('json', 18)}Import JSON</button><button class="btn" data-action="magicImport">${icon('spark', 18)}Magic Import</button></div></div>
      ${d.cards.length > 6 ? `<div class="sb sb-inline">${icon('search', 18)}<input data-input="filter" placeholder="Filter cards" aria-label="Filter cards" autocomplete="off" value="${esc(this.filter)}"></div>` : ''}
      <div id="cl">${d.cards.length ? `<div class="cards">${this.#visibleCards().map((c) => cardItem(c, policy)).join('')}</div>` : emptyState(`No cards in this deck yet.`, '<button class="btn p" data-action="addCard">Add your first card</button>')}</div>
      <p class="mut tiny">${plural(d.total(), 'card')} including subdecks</p>`;
  }
}
