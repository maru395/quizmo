import { esc } from '../../shared/dom.js';

/**
 * <select> options for the whole deck tree, indented by depth.
 * @param {import('../../domain/Library.js').Library} library
 * @param {{selected?:string|null, exclude?:object|null, rootLabel?:string|null, counts?:boolean}} opts
 */
export function deckOptions(library, { selected = null, exclude = null, rootLabel = null, counts = true } = {}) {
  const root = rootLabel ? `<option value=""${selected ? '' : ' selected'}>${esc(rootLabel)}</option>` : '';
  const items = library.flat()
    .filter(({ deck }) => !(exclude && exclude.contains(deck)))
    .map(({ deck, depth }) => `<option value="${esc(deck.id)}"${deck.id === selected ? ' selected' : ''}>${'  '.repeat(depth)}${esc(deck.name)}${counts ? ` (${deck.total()})` : ''}</option>`);
  return root + items.join('');
}
