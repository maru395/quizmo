import { View } from '../framework/View.js';
import { logo } from '../components/parts.js';
import { esc } from '../../shared/dom.js';

/** Markup shared by the 404 screen and inline "not found" states inside other views. */
export function notFoundMarkup({ title = 'This page does not exist', message = 'The link may be broken, or what you were looking for was deleted.', compact = false } = {}) {
  return `<div class="nf${compact ? ' compact' : ''}"><div class="nf-art" aria-hidden="true"><span class="nf-c c1"></span><span class="nf-c c2"></span><span class="nf-c c3"><b>?</b></span></div>${compact ? '' : '<p class="nf-code">404</p>'}<h1>${esc(title)}</h1><p class="mut">${esc(message)}</p><div class="row center"><button class="btn p" data-nav="/">Go to home</button><button class="btn" data-action="back">Go back</button></div></div>`;
}

export class NotFoundView extends View {
  get title() { return 'Page not found – Quizmo'; }

  template() {
    return `<div class="wrap nf-wrap">${logo()}${notFoundMarkup()}</div>`;
  }

  onMount() {
    this.actions = { back: () => (history.length > 1 ? history.back() : this.ctx.router.go('/')) };
  }
}
