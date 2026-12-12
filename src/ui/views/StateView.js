import { View } from '../framework/View.js';
import { esc } from '../../shared/dom.js';
import { messageOf } from '../../core/errors.js';
import { logo } from '../components/parts.js';

/** Full-screen status while the library loads, or when loading failed. */
export class StateView extends View {
  get title() { return 'Quizmo'; }

  template() {
    if (this.params.kind === 'error') {
      return `<div class="wrap state-wrap">${logo()}<div class="panel"><h1>Could not load your decks</h1><p class="mut">${esc(messageOf(this.params.error))}</p><div class="row"><button class="btn p" data-action="retry">Try again</button>${this.ctx.features.accounts ? '<button class="btn" data-action="signOut">Sign out</button>' : ''}</div></div></div>`;
    }
    return `<div class="wrap state-wrap">${logo()}<section class="deck-loading" role="status" aria-live="polite"><div class="deck-loading-title"><span class="spin"></span><span><b>Gathering your decks</b><small>Getting your cards ready to study…</small></span></div><div class="deck-skeleton"><i></i><i></i><i></i></div><div class="deck-skeleton wide"><i></i><i></i></div></section></div>`;
  }

  onMount() {
    this.actions = {
      retry: () => this.ctx.store.load(),
      signOut: () => this.ctx.auth.signOut().then(() => this.ctx.router.go('/auth')),
    };
  }
}
