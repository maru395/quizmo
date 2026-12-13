import { esc } from '../../shared/dom.js';
import { DECK_COLORS, tone } from '../../shared/colors.js';
import { icon } from '../framework/icons.js';
import { attempt, pickDeck, currentDeckId } from './studyDialogs.js';
import { openShare } from './shareDialog.js';
import { openMagicImport } from './magicImportDialog.js';
import { openJsonImport } from './jsonImportDialog.js';

export async function newDeck(ctx, { parentId = null } = {}) {
  const name = await ctx.ui.modal.prompt({
    title: parentId ? 'New subdeck' : 'New deck', label: 'Name', placeholder: 'e.g. Airport Systems', confirmLabel: 'Create',
  });
  if (!name) return;
  const { ok, result: deck } = await attempt(ctx, () => ctx.decks.create({ name, parentId }));
  if (!ok) return;
  if (parentId) {
    ctx.prefs.setOpen(ctx.uid(), parentId, true);
    ctx.ui.toast.success('Subdeck created');
  } else ctx.router.go(`/deck/${deck.id}`);
}

/** Open the card studio for the current deck, or ask which deck first. */
export async function startComposer(ctx, { json = false } = {}) {
  if (ctx.store.library.isEmpty) return ctx.ui.modal.alert('Create a deck first.');
  const id = currentDeckId(ctx) ?? (await pickDeck(ctx));
  if (!id) return;
  if (json) openJsonImport(ctx, id);
  else ctx.router.go(`/deck/${id}/add`);
}

export async function startMagicImport(ctx, deckId = null) {
  if (ctx.store.library.isEmpty) return ctx.ui.modal.alert('Create a deck first.');
  const id = ctx.store.library.deck(deckId)?.id ?? currentDeckId(ctx) ?? (await pickDeck(ctx));
  if (id) openMagicImport(ctx, id);
}

export function addMenu(ctx) {
  const { modal } = ctx.ui;
  const here = currentDeckId(ctx);
  const withDeck = (json) => () => { modal.close(); startComposer(ctx, { json }); };
  modal.open({
    html: `<h2>Add</h2><div class="col"><button class="btn" data-action="deck">${icon('folder', 18)}New deck</button>${here ? `<button class="btn" data-action="sub">${icon('plus', 18)}New subdeck here</button>` : ''}<button class="btn" data-action="cards">${icon('card', 18)}Add a card</button><button class="btn" data-action="json">${icon('json', 18)}Import JSON</button><button class="btn" data-action="magic">${icon('spark', 18)}Magic Import</button><button class="btn" data-close>Cancel</button></div>`,
    handlers: {
      deck: () => { modal.close(); newDeck(ctx); },
      sub: () => { modal.close(); newDeck(ctx, { parentId: here }); },
      cards: withDeck(false),
      json: withDeck(true),
      magic: () => { modal.close(); startMagicImport(ctx); },
    },
  });
}

export function openDeckOptions(ctx, deck) {
  const { modal } = ctx.ui;
  let color = deck.color;
  const swatch = (c) => `<button type="button" class="sw${tone(c) === tone(color) ? ' on' : ''}" style="background:${esc(c)}" data-action="color" data-color="${esc(c)}" role="radio" aria-checked="${tone(c) === tone(color)}" aria-label="Colour ${esc(c)}"></button>`;
  const colors = DECK_COLORS.includes(tone(deck.color)) ? DECK_COLORS : [tone(deck.color), ...DECK_COLORS];
  const item = (action, ic, label, danger = false) => `<button class="mi${danger ? ' danger' : ''}" data-action="${action}">${icon(ic, 18)}<span>${label}</span></button>`;

  modal.open({
    wide: true,
    html: `<h2>Edit deck</h2>
      <form data-submit="save">
        <label for="do-name">Name</label><input id="do-name" value="${esc(deck.name)}" maxlength="120" autocomplete="off" autofocus>
        <label for="do-desc">Description <span class="opt">optional</span></label><textarea id="do-desc" maxlength="500" placeholder="What is this deck about?" style="min-height:5rem">${esc(deck.description)}</textarea>
        <label>Colour</label><div class="swatches" role="radiogroup" aria-label="Deck colour">${colors.map(swatch).join('')}</div>
        <div class="row"><button class="btn p" type="submit">Save changes</button><button class="btn" type="button" data-close>Cancel</button></div>
      </form>
      <div class="menu-list">${item('move', 'move', 'Move to another deck')}${item('duplicate', 'copy', 'Duplicate deck')}${item('share', 'share', 'Share deck')}${item('reset', 'reset', 'Reset progress')}${item('delete', 'trash', 'Delete deck', true)}</div>`,
    handlers: {
      color: (el) => {
        color = el.dataset.color;
        modal.root.querySelectorAll('.sw').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      },
      save: async () => {
        const name = modal.root.querySelector('#do-name').value;
        const description = modal.root.querySelector('#do-desc').value;
        const { ok } = await attempt(ctx, () => ctx.decks.update(deck, { name, description, color }), 'Deck saved');
        if (ok) modal.close();
      },
      move: async () => {
        modal.close();
        const target = await pickDeck(ctx, { title: 'Move deck to', exclude: deck, rootLabel: 'Top level (no parent)', selected: deck.parentId, confirmLabel: 'Move' });
        if (target === null || (target || null) === deck.parentId) return;
        await attempt(ctx, () => ctx.decks.move(deck, target || null), 'Deck moved');
      },
      duplicate: async () => {
        modal.close();
        const { ok, result } = await attempt(ctx, () => ctx.decks.duplicate(deck), 'Deck duplicated');
        if (ok) ctx.router.go(`/deck/${result}`);
      },
      share: () => { modal.close(); openShare(ctx, 'deck', deck); },
      reset: async () => {
        modal.close();
        const yes = await modal.confirm({ title: 'Reset progress?', message: 'Every card in this deck and its subdecks goes back to New. The cards themselves are kept.', confirmLabel: 'Reset progress', danger: true });
        if (yes) await attempt(ctx, () => ctx.decks.resetProgress(deck), 'Progress reset');
      },
      delete: async () => {
        modal.close();
        const yes = await modal.confirm({ title: 'Delete this deck?', message: `"${deck.name}" with its subdecks and ${deck.total()} cards will be deleted for good.`, confirmLabel: 'Delete deck', danger: true });
        if (!yes) return;
        const parent = ctx.store.library.parentOf(deck);
        const { ok } = await attempt(ctx, () => ctx.decks.remove(deck), 'Deck deleted');
        if (ok) ctx.router.go(parent ? `/deck/${parent.id}` : '/decks');
      },
    },
  });
}

export function openCardMenu(ctx, card) {
  const { modal } = ctx.ui;
  const item = (action, ic, label, danger = false) => `<button class="mi${danger ? ' danger' : ''}" data-action="${action}">${icon(ic, 18)}<span>${label}</span></button>`;
  modal.open({
    html: `<h2>Card</h2><p class="mut card-peek">${esc(card.question)}</p><div class="menu-list flush">${item('edit', 'edit', 'Edit card')}${item('move', 'move', 'Move to another deck')}${item('share', 'share', 'Share card')}${item('delete', 'trash', 'Delete card', true)}</div><div class="row"><button class="btn" data-close>Close</button></div>`,
    handlers: {
      edit: () => { modal.close(); ctx.router.go(`/deck/${card.deckId}/edit/${card.id}`); },
      move: async () => {
        modal.close();
        const target = await pickDeck(ctx, { title: 'Move card to', selected: card.deckId, confirmLabel: 'Move' });
        if (!target || target === card.deckId) return;
        const { question, answer, alt, choices } = card;
        await attempt(ctx, () => ctx.cards.update(card, { question, answer, alt, choices }, target), 'Card moved');
      },
      share: () => { modal.close(); openShare(ctx, 'card', card); },
      delete: async () => {
        modal.close();
        const yes = await modal.confirm({ title: 'Delete this card?', message: 'This cannot be undone.', confirmLabel: 'Delete card', danger: true });
        if (yes) await attempt(ctx, () => ctx.cards.remove(card), 'Card deleted');
      },
    },
  });
}
