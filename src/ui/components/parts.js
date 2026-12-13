import { esc, plural } from '../../shared/dom.js';
import { initialOf } from '../../shared/text.js';
import { tone, AVATAR_COLORS } from '../../shared/colors.js';
import { Status } from '../../domain/MemoryPolicy.js';
import { icon } from '../framework/icons.js';

export const logo = () => `<div class="logo"><img class="mk" src="assets/brand/quizmo-mark.webp" alt=""><span class="logo-t">Quizmo</span></div>`;

/** Top row on mobile (menu button) and deck pages (back button). */
export function topbar({ back = false } = {}) {
  return `<div class="mt"><button class="ib mb" data-menu aria-label="Open menu">${icon('menu')}</button>${back ? `<button class="ib bk" data-action="back" aria-label="Back">${icon('back')}</button>` : ''}</div>`;
}

/** Round avatar: provider photo when there is one, otherwise the first letter on the chosen colour. */
export function avatar({ name = '', email = '', avatarUrl = '', avatarColor = null } = {}, size = 36) {
  const label = name || email || '?';
  const color = avatarColor || AVATAR_COLORS[(label.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  const style = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px`;
  if (avatarUrl) return `<img class="av" src="${esc(avatarUrl)}" alt="" referrerpolicy="no-referrer" style="${style}">`;
  return `<span class="av" style="${style};background:${esc(color)}" aria-hidden="true">${esc(initialOf(label))}</span>`;
}

export const loadingState = (text = 'Loading…') => `<div class="state" role="status"><span class="spin"></span>${esc(text)}</div>`;

export const emptyState = (message, actionHtml = '') => `<div class="empty"><p>${esc(message)}</p>${actionHtml}</div>`;

export const cardCount = (n) => plural(n, 'card');

const STATUS_LABEL = { [Status.NEW]: 'New', [Status.LEARNING]: 'Learning', [Status.FORGOTTEN]: 'Forgotten', [Status.MASTERED]: 'Mastered' };
const STATUS_ICON = { [Status.NEW]: 'sprout', [Status.LEARNING]: 'half', [Status.FORGOTTEN]: 'help', [Status.MASTERED]: 'trophy' };

export const statusTag = (status, pos = '') => `<span class="stag s-${status}${pos ? ` ${pos}` : ''}">${icon(STATUS_ICON[status], 14)}${STATUS_LABEL[status]}</span>`;

/** Small mastery ring (or trophy) shown on deck tiles. */
export function progressRing(deck, policy) {
  const k = policy.summarize(deck);
  if (!k.total) return '';
  if (k.mastered === k.total) return `<span class="rg win" role="img" aria-label="All cards mastered">${icon('trophy', 24)}</span>`;
  const p = k.mastered / k.total;
  const C = 2 * Math.PI * 8;
  return `<span class="rg" role="img" aria-label="${Math.round(p * 100)}% mastered"><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="var(--line2)" stroke-width="3"/>${k.mastered ? `<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 12 12)"/>` : ''}</svg></span>`;
}

/** Larger card on the home page: coloured letter, name, count, ring. */
export function jumpCard(deck, policy) {
  const c = tone(deck.color);
  return `<div class="jc" role="button" tabindex="0" data-nav="/deck/${esc(deck.id)}"><div class="jh"><span class="hex" style="background:${esc(c)}">${esc(initialOf(deck.name))}</span><b>${esc(deck.name)}</b></div><div class="jf"><span class="sq" style="background:${esc(c)}"></span>${cardCount(deck.total())}${progressRing(deck, policy)}</div></div>`;
}

/** Tile used in deck lists: colour band on top, name and count below. */
export function deckTile(deck, policy) {
  return `<div class="st" role="button" tabindex="0" data-nav="/deck/${esc(deck.id)}"><div class="stt" style="background:${esc(tone(deck.color))}"></div><div class="stb"><div class="stx"><b>${esc(deck.name)}</b><span class="mut">${cardCount(deck.total())}</span></div>${progressRing(deck, policy)}</div></div>`;
}

/** A card in a deck's list. Shows the memory status and a menu button. */
export function cardItem(card, policy) {
  const answers = card.isMultipleChoice
    ? card.choices.map((o) => (o === card.answer ? `<mark>${esc(o)}</mark>` : `<span class="ch0">${esc(o)}</span>`)).join('')
    : `<mark>${esc(card.answer)}</mark>${card.alt.length ? `<span class="mut">also: ${card.alt.map(esc).join(', ')}</span>` : ''}`;
  return `<div class="ci"><div class="cq"><div class="cqt">${statusTag(policy.statusOf(card))}<span>${esc(card.question)}</span></div><button class="dots" data-action="cardMenu" data-id="${esc(card.id)}" aria-label="Card options">${icon('more')}</button></div><div class="ca">${answers}</div></div>`;
}

/** Mastery summary bar for a deck, with the most-missed cards and a practice button. */
export function memoryPanel(deck, policy) {
  const k = policy.summarize(deck);
  if (!k.total) return '';
  const seg = [['m', 'Mastered', k.mastered], ['l', 'Learning', k.learn], ['f', 'Forgotten', k.forgot], ['n', 'New', k.new]];
  const weak = policy.weakest(deck);
  const needs = deck.allCards().filter((c) => policy.needsReview(c)).length;
  return `<section class="mem" aria-label="Memory"><div class="mh"><h2>Memory</h2><span class="mut">${Math.round((k.mastered / k.total) * 100)}% mastered</span></div>`
    + `<div class="mbar" role="img" aria-label="${seg.map((x) => `${x[1]} ${x[2]}`).join(', ')}">${seg.filter((x) => x[2]).map((x) => `<i class="b-${x[0]}" style="flex:${x[2]}"></i>`).join('')}</div>`
    + `<div class="legend">${seg.map((x) => `<span class="lg"><i class="b-${x[0]}"></i>${x[1]} <b>${x[2]}</b></span>`).join('')}</div>`
    + (weak.length ? `<div class="weak"><h3>Often missed</h3><ul>${weak.map((c) => `<li><span>${esc(c.question)}</span><span class="mut">missed ${c.stats.missed} of ${c.stats.attempts}</span></li>`).join('')}</ul></div>` : '')
    + (needs ? `<button class="btn p" data-action="practiceWeak">${icon('cap', 18)}Practice weak spots (${needs})</button>` : '')
    + '</section>';
}

/** Password input with a show/hide button. Behaviour lives in framework/behaviors.js. */
export function passwordField({ id, label, autocomplete = 'current-password', hint = '', name = id, extra = '' }) {
  return `<label for="${id}">${esc(label)}</label><div class="pw"><input id="${id}" name="${name}" type="password" autocomplete="${autocomplete}" autocapitalize="off" spellcheck="false" ${extra}><button type="button" class="pw-btn" data-toggle-password aria-label="Show password" aria-pressed="false"><span class="on">${icon('eye', 20)}</span><span class="off">${icon('eyeoff', 20)}</span></button></div>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}`;
}
