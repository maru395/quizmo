import { openStudyPicker, launchStudy, pickDeck } from './studyDialogs.js';
import { newDeck, addMenu, startComposer, startMagicImport, openDeckOptions, openCardMenu } from './deckDialogs.js';
import { openShare } from './shareDialog.js';

/** One place for views to open dialogs, so views never import dialog internals. */
export class Dialogs {
  constructor(ctx) { this.ctx = ctx; }
  study(deckId) { return openStudyPicker(this.ctx, deckId); }
  launchStudy(cards, mode, opts) { return launchStudy(this.ctx, cards, mode, opts); }
  pickDeck(opts) { return pickDeck(this.ctx, opts); }
  newDeck(opts) { return newDeck(this.ctx, opts); }
  addMenu() { return addMenu(this.ctx); }
  composer(json = false) { return startComposer(this.ctx, { json }); }
  magicImport(deckId) { return startMagicImport(this.ctx, deckId); }
  deckOptions(deck) { return openDeckOptions(this.ctx, deck); }
  cardMenu(card) { return openCardMenu(this.ctx, card); }
  share(kind, target) { return openShare(this.ctx, kind, target); }
}
