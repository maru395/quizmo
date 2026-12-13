import { esc } from '../../shared/dom.js';
import { icon } from '../framework/icons.js';
import { deckOptions } from './deckSelect.js';
import { IDENTIFICATION_PROMPT, MULTIPLE_CHOICE_PROMPT } from '../../shared/aiPrompts.js';
import { messageOf } from '../../core/errors.js';

/** JSON import stays modal so pasted sets don't navigate away from the working context. */
export function openJsonImport(ctx, deckId) {
  const { modal } = ctx.ui;
  let kind = 'id';
  let text = '';
  let showAll = false;
  let parsed = ctx.importer.parse('');
  let busy = false;
  const prompt = () => kind === 'id' ? IDENTIFICATION_PROMPT : MULTIPLE_CHOICE_PROMPT;
  const resultMarkup = () => {
    if (parsed.fatal) return `<div class="res no" role="alert">${esc(parsed.fatal)}</div>`;
    if (!parsed.drafts.length && !parsed.skipped.length) return '<p class="mut">Paste a JSON card set to preview it.</p>';
    const shown = showAll ? parsed.drafts : parsed.drafts.slice(0, 4);
    return `<div class="res ${parsed.drafts.length ? 'ok' : 'no'}" role="status">${parsed.drafts.length} cards ready${parsed.skipped.length ? ` · ${parsed.skipped.length} skipped` : ''}</div>${parsed.drafts.length ? `<ul class="imp-list${showAll ? ' expanded' : ''}">${shown.map((d) => `<li><b>${esc(d.question)}</b><span class="mut">${esc(d.answer)}</span></li>`).join('')}</ul>${parsed.drafts.length > 4 ? `<button class="btn sm" data-action="togglePreview" aria-expanded="${showAll}">${showAll ? 'Show fewer cards' : `Show ${parsed.drafts.length - 4} more cards`}</button>` : ''}` : ''}`;
  };
  const render = () => {
    modal.open({ wide: true, html: `<div class="json-dialog"><h2>Import a card set</h2><p class="mut">Use a prompt to create JSON, then preview the cards before adding them.</p><label for="json-deck">Add to deck</label><select id="json-deck">${deckOptions(ctx.store.library, { selected: deckId, counts: false })}</select><section class="json-dialog-step"><h3>1. Copy a prompt</h3><div class="row"><button class="btn${kind === 'id' ? ' p' : ''}" data-action="kind" data-kind="id">Identification prompt</button><button class="btn${kind === 'mc' ? ' p' : ''}" data-action="kind" data-kind="mc">Multiple choice prompt</button></div><textarea id="json-prompt" class="mono" readonly rows="6">${esc(prompt())}</textarea><button class="btn sm" data-copy="${esc(prompt())}">${icon('copy', 16)}Copy prompt</button></section><section class="json-dialog-step"><h3>2. Paste the JSON</h3><textarea id="json-input" class="mono" rows="7" placeholder='{"cards":[{"question":"…","answer":"…"}]}'></textarea><div id="json-result">${resultMarkup()}</div><div class="row"><button class="btn" data-close>Cancel</button><button class="btn p" data-action="add" ${!parsed.drafts.length || busy ? 'disabled' : ''}>${busy ? 'Adding…' : `Add ${parsed.drafts.length || ''} ${parsed.drafts.length === 1 ? 'card' : 'cards'}`}</button></div></section></div>`,
      handlers: {
        kind: (el) => { kind = el.dataset.kind; render(); },
        togglePreview: () => { showAll = !showAll; render(); },
        add: async () => {
          if (!parsed.drafts.length || busy) return;
          busy = true;
          const targetDeck = modal.root.querySelector('#json-deck')?.value || deckId;
          try { await ctx.cards.add(targetDeck, parsed.drafts); const count = parsed.drafts.length; modal.close(); ctx.ui.toast.success(`Added ${count} ${count === 1 ? 'card' : 'cards'}`); }
          catch (e) { busy = false; ctx.ui.toast.error(messageOf(e)); render(); }
        },
      },
    });
    const input = modal.root.querySelector('#json-input');
    input.value = text;
    input.addEventListener('input', () => {
      text = input.value;
      parsed = ctx.importer.parse(text);
      const box = modal.root.querySelector('#json-result');
      if (box) box.innerHTML = resultMarkup();
      const add = modal.root.querySelector('[data-action="add"]');
      if (add) { add.disabled = !parsed.drafts.length; add.textContent = parsed.drafts.length ? `Add ${parsed.drafts.length} ${parsed.drafts.length === 1 ? 'card' : 'cards'}` : 'Add cards'; }
    });
  };
  render();
}
