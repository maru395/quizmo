import { esc } from '../../shared/dom.js';
import { icon } from '../framework/icons.js';
import { messageOf } from '../../core/errors.js';

/** Create (or reuse) a public link for a deck or a card, with copy, native share and stop-sharing. */
export async function openShare(ctx, kind, target) {
  const { modal, toast } = ctx.ui;
  if (!ctx.features.sharing) return modal.alert('Sharing needs an account. Set up Supabase first (see deployment.md).');
  const label = kind === 'deck' ? `deck "${target.name}"` : 'this card';
  modal.open({ html: `<h2>Share ${esc(label)}</h2><div class="state" role="status"><span class="spin"></span>Creating link…</div>` });

  let link;
  try { link = await ctx.share.create(kind, target.id); } catch (err) {
    modal.open({ html: `<h2>Could not create the link</h2><p>${esc(messageOf(err))}</p><div class="row"><button class="btn p" data-close>OK</button></div>` });
    return;
  }

  const canShare = typeof navigator.share === 'function';
  modal.open({
    html: `<h2>Share ${esc(label)}</h2>
      <p class="mut">Anyone with this link can read ${kind === 'deck' ? 'the deck and its cards' : 'the card'} and add a copy to their own account. They cannot change yours.</p>
      <label for="share-url">Link</label>
      <div class="copy-row"><input id="share-url" readonly value="${esc(link.url)}" onfocus="this.select()"><button class="btn p" data-copy="${esc(link.url)}">${icon('copy', 18)}Copy</button></div>
      <div class="row">${canShare ? `<button class="btn" data-action="native">${icon('share', 18)}Share…</button>` : ''}<button class="btn d" data-action="stop">Stop sharing</button><button class="btn" data-close>Done</button></div>`,
    handlers: {
      native: () => navigator.share({ title: kind === 'deck' ? target.name : 'Quizmo card', url: link.url }).catch(() => {}),
      stop: async () => {
        try { await ctx.share.revoke(link.token); toast.success('Link turned off'); modal.close(); } catch (err) { toast.error(messageOf(err)); }
      },
    },
  });
}
