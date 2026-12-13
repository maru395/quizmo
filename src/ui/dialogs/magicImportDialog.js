import { esc } from '../../shared/dom.js';
import { deckOptions } from './deckSelect.js';
import { messageOf } from '../../core/errors.js';

/** Multi-step Magic Import that stays inside Quizmo's modal. */
export function openMagicImport(ctx, deckId) {
  const { modal } = ctx.ui;
  const state = { deckId, step: 0, file: null, url: '', notes: '', title: '', kind: 'id', parsed: { drafts: [], skipped: [], fatal: null }, showAllCards: false, busy: false, error: '' };
  const library = () => ctx.store.library;
  const clearError = () => { state.error = ''; modal.root.querySelector('[role="alert"]')?.remove(); };
  const preview = () => {
    const cards = state.parsed.drafts;
    if (!cards.length) return '<p class="mut">No cards to preview yet.</p>';
    const shown = state.showAllCards ? cards : cards.slice(0, 6);
    return `<div class="magic-card-list">${shown.map((c, i) => `<article class="magic-card"><small>Card ${i + 1}</small><b>${esc(c.question)}</b><p>${esc(c.answer)}</p>${c.choices ? `<ul>${c.choices.map((x) => `<li>${esc(x)}${x === c.answer ? ' ✓' : ''}</li>`).join('')}</ul>` : ''}</article>`).join('')}</div>${cards.length > 6 ? `<button class="btn sm" data-action="toggleCards" aria-expanded="${state.showAllCards}">${state.showAllCards ? 'Show fewer cards' : `Show ${cards.length - 6} more cards`}</button>` : ''}`;
  };
  const render = () => {
    const steps = ['Add a reviewer', 'Check the notes', 'Choose a format', 'Review cards'];
    let content;
    if (state.step === 0) content = `<label>Reviewer file</label><label class="magic-drop" id="magic-drop" for="magic-file"><input id="magic-file" class="file-hidden" type="file" accept=".pdf,.docx,.pptx,.txt,.md,.markdown,.html,.htm,.csv,.xml,.png,.jpg,.jpeg,.webp,.gif"><span>${state.file ? `${esc(state.file.name)} · ${(state.file.size / 1024 / 1024).toFixed(1)} MB` : 'Drop a reviewer here or browse files'}</span><small>PDF, DOCX, PPTX, text, images · up to 5 MB</small></label>${state.file ? '<button class="btn sm" data-action="removeFile">Remove file</button>' : ''}<div class="magic-or">or use a public YouTube link</div><label for="magic-url">YouTube URL</label><input id="magic-url" type="url" placeholder="https://www.youtube.com/watch?v=…" value="${esc(state.url)}"><label for="magic-deck">Add cards to</label><select id="magic-deck">${deckOptions(library(), { selected: state.deckId, counts: false })}</select><p class="mut tiny">The reviewer is sent to Google Gemini for processing. Quizmo’s service key stays in Supabase secrets.</p>${state.error ? `<div class="res no" role="alert">${esc(state.error)}</div>` : ''}<div class="row"><button class="btn" data-close>Cancel</button><button class="btn p" data-action="analyze" ${state.busy ? 'disabled' : ''}>${state.busy ? 'Reading reviewer…' : 'Continue'}</button></div>`;
    else if (state.step === 1) content = `<p class="magic-step">${esc(state.title)}</p><label for="magic-notes">Review and edit the notes</label><textarea id="magic-notes" rows="12">${esc(state.notes)}</textarea>${state.error ? `<div class="res no" role="alert">${esc(state.error)}</div>` : ''}<div class="row"><button class="btn" data-action="previous">Back</button><button class="btn p" data-action="continue">Choose card type</button></div>`;
    else if (state.step === 2) content = `<p class="magic-step">${esc(state.title)}</p><h3>What kind of cards?</h3><div class="magic-choice"><button class="${state.kind === 'id' ? 'on' : ''}" data-action="choose" data-kind="id"><b>Identification</b><span>Questions and answers, including enumeration</span></button><button class="${state.kind === 'mc' ? 'on' : ''}" data-action="choose" data-kind="mc"><b>Multiple choice</b><span>Questions with four answer choices</span></button></div>${state.error ? `<div class="res no" role="alert">${esc(state.error)}</div>` : ''}<div class="row"><button class="btn" data-action="previous">Back</button><button class="btn p" data-action="generate" ${state.busy ? 'disabled' : ''}>${state.busy ? 'Making cards…' : 'Generate cards'}</button></div>`;
    else content = `<p class="magic-step">${esc(state.title)}</p><h3>${state.parsed.drafts.length} cards ready</h3>${state.parsed.skipped.length ? `<p class="mut">${state.parsed.skipped.length} card${state.parsed.skipped.length === 1 ? '' : 's'} skipped because their format was invalid.</p>` : ''}${state.error ? `<div class="res no" role="alert">${esc(state.error)}</div>` : ''}${preview()}<div class="row"><button class="btn" data-action="previous">Change format</button><button class="btn p" data-action="add" ${state.busy ? 'disabled' : ''}>Add ${state.parsed.drafts.length} cards</button></div>`;
    modal.open({ wide: true, html: `<div class="magic-dialog"><span class="landing-kicker">Magic Import</span><h2>Turn a reviewer into study cards</h2><p class="mut">${steps[state.step]} · ${state.step + 1} of 4</p><div class="magic-progress"><i style="width:${(state.step + 1) * 25}%"></i></div><div class="magic-content">${content}</div></div>`,
      onClose: () => { state.file = null; state.notes = ''; },
      handlers: {
        removeFile: () => { state.file = null; clearError(); render(); },
        analyze: async () => {
          state.url = modal.root.querySelector('#magic-url')?.value.trim() || '';
          state.deckId = modal.root.querySelector('#magic-deck')?.value || state.deckId;
          if (!state.file && !state.url) { state.error = 'Choose a reviewer file or paste a public YouTube link.'; render(); return; }
          state.busy = true; state.error = ''; render();
          try { const result = await ctx.magicImporter.analyze({ file: state.file, youtubeUrl: state.url }); state.title = result.title; state.notes = result.notes; state.step = 1; }
          catch (e) { state.error = messageOf(e); }
          finally { state.busy = false; render(); }
        },
        previous: () => { state.step = Math.max(0, state.step - 1); state.error = ''; render(); },
        continue: () => { state.notes = modal.root.querySelector('#magic-notes')?.value || state.notes; state.step = 2; render(); },
        choose: (el) => { state.kind = el.dataset.kind; render(); },
        toggleCards: () => { state.showAllCards = !state.showAllCards; render(); },
        generate: async () => {
          if (state.busy) return;
          state.busy = true; state.error = ''; render();
          try { const raw = await ctx.magicImporter.makeCards({ notes: state.notes, kind: state.kind }); state.parsed = ctx.importer.parse(raw); if (!state.parsed.drafts.length) throw new Error(state.parsed.fatal || 'No valid cards were returned. Try editing the notes and generating again.'); state.showAllCards = false; state.step = 3; }
          catch (e) { state.error = messageOf(e); }
          finally { state.busy = false; render(); }
        },
        add: async () => {
          if (!state.parsed.drafts.length || state.busy) return;
          state.busy = true;
          try { await ctx.cards.add(state.deckId, state.parsed.drafts); modal.close(); ctx.ui.toast.success(`Added ${state.parsed.drafts.length} cards`); }
          catch (e) { state.error = messageOf(e); state.busy = false; render(); }
        },
      },
    });
    const fileInput = modal.root.querySelector('#magic-file');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => { state.file = e.target.files?.[0] || null; if (state.file) state.url = ''; clearError(); render(); });
      const zone = modal.root.querySelector('#magic-drop');
      zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag'); });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag'));
      zone.addEventListener('drop', (e) => { e.preventDefault(); zone.classList.remove('drag'); state.file = e.dataTransfer?.files?.[0] || null; if (state.file) state.url = ''; clearError(); render(); });
      modal.root.querySelector('#magic-url')?.addEventListener('input', (e) => {
        state.url = e.target.value;
        clearError();
        if (state.url) {
          state.file = null;
          const picker = modal.root.querySelector('#magic-file');
          if (picker) picker.value = '';
          const span = modal.root.querySelector('#magic-drop span');
          if (span) span.textContent = 'Drop a reviewer here or browse files';
        }
      });
    }
  };
  render();
}
