import { View } from '../framework/View.js';
import { esc, plural } from '../../shared/dom.js';
import { tone } from '../../shared/colors.js';
import { messageOf } from '../../core/errors.js';
import { icon } from '../framework/icons.js';
import { logo, loadingState } from '../components/parts.js';
import { notFoundMarkup } from './NotFoundView.js';

const countCards = (d) => d.cards.length + d.subs.reduce((n, s) => n + countCards(s), 0);
const flatten = (d, out = []) => { out.push(...d.cards); d.subs.forEach((s) => flatten(s, out)); return out; };

/** Public page for a share link. Anyone can read it; signing in lets them add a copy. */
export class SharedView extends View {
  get title() { return `${this.data?.title ?? 'Shared'} – Quizmo`; }

  onMount() {
    const { ctx } = this;
    this.state = 'loading';
    this.data = null;
    this.actions = {
      add: () => this.#import(),
      signIn: () => { ctx.router.returnTo = ctx.router.fullPath; ctx.router.go('/auth'); },
      home: () => ctx.router.go('/home'),
    };
    this.#load();
  }

  async #load() {
    try {
      this.data = await this.ctx.share.open(this.params.token);
      this.state = this.data ? 'ready' : 'missing';
    } catch (err) {
      this.state = 'error';
      this.error = messageOf(err);
    }
    this.render();
  }

  async #import() {
    const { ctx } = this;
    if (!ctx.auth.isSignedIn) return this.actions.signIn();
    try {
      let target = null;
      if (this.data.kind === 'card') {
        target = await ctx.dialogs.pickDeck({ title: 'Add this card to', confirmLabel: 'Add card' });
        if (!target) return;
      }
      const btn = this.root.querySelector('[data-action=add]');
      btn.disabled = true;
      const id = await ctx.share.importShared(this.params.token, target);
      await ctx.store.reload();
      ctx.ui.toast.success(this.data.kind === 'deck' ? 'Deck added to your library' : 'Card added');
      ctx.router.go(`/deck/${id}`);
    } catch (err) {
      ctx.ui.toast.error(messageOf(err));
      this.root.querySelector('[data-action=add]').disabled = false;
    }
  }

  #header() {
    const signedIn = this.ctx.auth.isSignedIn;
    return `<header class="share-top">${logo()}${signedIn ? '<button class="btn" data-action="home">Open Quizmo</button>' : '<button class="btn" data-action="signIn">Sign in</button>'}</header>`;
  }

  #card(c) {
    const answers = Array.isArray(c.choices) ? c.choices.map((o) => (o === c.answer ? `<mark>${esc(o)}</mark>` : `<span class="ch0">${esc(o)}</span>`)).join('') : `<mark>${esc(c.answer)}</mark>${c.alt?.length ? `<span class="mut">also: ${c.alt.map(esc).join(', ')}</span>` : ''}`;
    return `<div class="ci"><div class="cq"><div class="cqt"><span>${esc(c.question)}</span></div></div><div class="ca">${answers}</div></div>`;
  }

  template() {
    const wrap = (inner) => `<div class="wrap share">${this.#header()}${inner}</div>`;
    if (this.state === 'loading') return wrap(loadingState('Opening shared link…'));
    if (this.state === 'error') return wrap(`<div class="panel"><h1>Could not open this link</h1><p class="mut">${esc(this.error)}</p></div>`);
    if (this.state === 'missing') return wrap(notFoundMarkup({ title: 'This link is no longer shared', message: 'The owner may have turned sharing off, or deleted what they shared.', compact: true }));

    const d = this.data;
    const signedIn = this.ctx.auth.isSignedIn;
    const isDeck = d.kind === 'deck';
    const cards = isDeck ? flatten(d.deck) : [d.card];
    const color = tone(isDeck ? d.color : '#8fb4e3');
    const shown = cards.slice(0, 40);
    return wrap(`<section class="share-hero"><span class="sq big" style="background:${esc(color)}"></span><div><p class="mut">Shared by ${esc(d.owner_name)}</p><h1>${esc(d.title)}</h1>${isDeck && d.deck.description ? `<p class="mut">${esc(d.deck.description)}</p>` : ''}<p class="mut">${isDeck ? `${plural(countCards(d.deck), 'card')}${d.deck.subs.length ? `, ${plural(d.deck.subs.length, 'subdeck')}` : ''}` : '1 card'}</p></div></section>
      <div class="row"><button class="btn p" data-action="add">${icon('plus', 18)}${signedIn ? (isDeck ? 'Add to my decks' : 'Add to a deck') : 'Sign in to add a copy'}</button></div>
      <div class="sec"><h2>${isDeck ? 'Cards' : 'Card'}</h2>${cards.length > shown.length ? `<span class="mut">Showing ${shown.length} of ${cards.length}</span>` : ''}</div>
      <div class="cards">${shown.map((c) => this.#card(c)).join('')}</div>`);
  }
}
