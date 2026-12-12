import { deckOptions } from './deckSelect.js';
import { messageOf } from '../../core/errors.js';

/** The deck the person is looking at, if any. */
export function currentDeckId(ctx) {
  const { path, params } = ctx.router.current;
  return path.startsWith('/deck/') && ctx.store.library.deck(params.id) ? params.id : null;
}

/** Begin a study session and open the study screen. Offers a review when everything is mastered. */
export async function launchStudy(ctx, cards, mode, opts = {}) {
  const result = ctx.study.start(cards, mode, opts);
  if (result === 'started') {
    ctx.study.returnTo = ctx.router.current.path === '/study' ? ctx.study.returnTo : ctx.router.fullPath;
    return ctx.router.go('/study');
  }
  if (result === 'empty') return ctx.ui.modal.alert('Add some cards first.');
  const again = await ctx.ui.modal.confirm({
    title: 'Everything is mastered',
    message: `All ${cards.length} cards here are mastered. Cards come back as Forgotten after 14 days without review, or you can review them now.`,
    confirmLabel: 'Review anyway',
  });
  if (again) launchStudy(ctx, cards, mode, { review: true });
}

export function openStudyPicker(ctx, deckId = currentDeckId(ctx)) {
  const { modal } = ctx.ui;
  const lib = ctx.store.library;
  if (lib.isEmpty) return modal.alert('Create a deck first.');
  const run = (mode) => () => {
    const deck = lib.deck(modal.root.querySelector('#study-deck').value);
    modal.close();
    launchStudy(ctx, deck.allCards(), mode);
  };
  modal.open({
    html: `<h2>Study</h2><label for="study-deck">Deck (includes its subdecks)</label><select id="study-deck">${deckOptions(lib, { selected: deckId })}</select>
      <p class="mut" style="margin:.75rem 0 0">Quizmo picks a manageable group and puts cards you need to review first. Rounds continue until every card is mastered.</p>
      <div class="row"><button class="btn p" data-action="flash">Flashcards</button><button class="btn p" data-action="quiz">Quiz</button><button class="btn" data-close>Cancel</button></div>`,
    handlers: { flash: run('flash'), quiz: run('quiz') },
  });
}

/** Ask which deck to use. Resolves to a deck id, '' for "top level" when allowed, or null if cancelled. */
export function pickDeck(ctx, { title = 'Which deck?', exclude = null, rootLabel = null, selected = null, confirmLabel = 'Continue' } = {}) {
  const { modal } = ctx.ui;
  return new Promise((resolve) => {
    let answer = null;
    modal.open({
      html: `<h2>${title}</h2><label for="pick-deck">Deck</label><select id="pick-deck">${deckOptions(ctx.store.library, { selected, exclude, rootLabel })}</select><div class="row"><button class="btn p" data-action="ok">${confirmLabel}</button><button class="btn" data-close>Cancel</button></div>`,
      handlers: { ok: () => { answer = modal.root.querySelector('#pick-deck').value; modal.close(); } },
      onClose: () => resolve(answer),
    });
  });
}

/** Run an async action and report failures as a toast. */
export async function attempt(ctx, fn, okMessage) {
  try {
    const result = await fn();
    if (okMessage) ctx.ui.toast.success(okMessage);
    return { ok: true, result };
  } catch (err) {
    ctx.ui.toast.error(messageOf(err));
    return { ok: false };
  }
}
