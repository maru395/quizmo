import { esc } from '../../shared/dom.js';
import { initialOf } from '../../shared/text.js';
import { tone } from '../../shared/colors.js';
import { icon } from '../framework/icons.js';
import { logo, avatar } from './parts.js';
import { getCustomAvatar } from './customAvatars.js';

/** Left navigation: collapsible on desktop, a slide-in drawer on phones and small tablets. */
export class Sidebar {
  constructor(ctx) {
    this.ctx = ctx;
    this.el = null;
    this.drawerOpen = false;
  }

  mount(el) {
    this.el = el;
    const { bus } = this.ctx;
    el.addEventListener('click', (e) => this.#onClick(e));
    document.getElementById('scrim')?.addEventListener('click', () => this.drawer(false));
    ['library:changed', 'prefs:changed', 'auth:changed', 'profile:changed', 'route:changed'].forEach((evt) => bus.on(evt, () => this.render()));
    bus.on('route:changed', () => this.drawer(false));
    bus.on('ui:menu', () => this.drawer(true));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.drawerOpen && !this.ctx.ui.modal.isOpen) this.drawer(false);
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if (e.key === '[' && !typing && !this.ctx.ui.modal.isOpen && !e.ctrlKey && !e.metaKey) this.toggleCollapsed();
    });
    this.render();
  }

  drawer(open) {
    this.drawerOpen = open;
    this.el.classList.toggle('open', open);
    document.body.classList.toggle('nav-open', open);
    document.querySelector('.mb')?.setAttribute('aria-expanded', String(open));
  }

  toggleCollapsed() {
    this.ctx.prefs.sidebarCollapsed = !this.ctx.prefs.sidebarCollapsed;
  }

  #onClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { dialogs, prefs, auth, router, ui, uid } = this.ctx;
    switch (el.dataset.action) {
      case 'collapse': this.toggleCollapsed(); break;
      case 'closeDrawer': this.drawer(false); break;
      case 'toggle': {
        const id = el.dataset.id;
        prefs.setOpen(uid(), id, !prefs.isOpen(uid(), id));
        break;
      }
      case 'study': dialogs.study(); break;
      case 'add': dialogs.addMenu(); break;
      case 'newDeck': dialogs.newDeck(); break;
      case 'signOut':
        auth.signOut().then(() => { ui.toast.show('Signed out'); router.go('/auth'); }).catch((err) => ui.toast.error(err.message));
        break;
      default: break;
    }
  }

  #active() {
    const { path, params } = this.ctx.router.current;
    return { home: path === '/home', decks: path === '/decks', deck: path.startsWith('/deck/') ? params.id : null, profile: path === '/profile' };
  }

  #tree(list, depth, active) {
    const { prefs, uid } = this.ctx;
    return list.map((d) => {
      const open = prefs.isOpen(uid(), d.id);
      const has = d.children.length > 0;
      const row = `<div class="ti${active.deck === d.id ? ' on' : ''}" role="button" tabindex="0" style="--dep:${depth}" data-nav="/deck/${esc(d.id)}">${
        has ? `<button class="chev" data-action="toggle" data-id="${esc(d.id)}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(d.name)}" aria-expanded="${open}">${icon(open ? 'down' : 'right', 16)}</button>` : '<span class="chev"></span>'
      }<span class="sq" style="background:${esc(tone(d.color))}"></span><span class="tn">${esc(d.name)}</span></div>`;
      return row + (has && open ? this.#tree(d.children, depth + 1, active) : '');
    }).join('');
  }

  #account() {
    const { auth, profile, config } = this.ctx;
    const p = profile.profile;
    const user = auth.user ?? {};
    const name = p?.displayName || user.name || user.email?.split('@')[0] || (config.accountsEnabled ? 'Account' : 'This browser');
    const who = avatar({ name, email: user.email, avatarUrl: getCustomAvatar(this.ctx.uid()) || p?.avatarUrl || user.avatarUrl, avatarColor: p?.avatarColor }, 34);
    const sub = user.email ? `<span class="acct-sub">${esc(user.email)}</span>` : '<span class="acct-sub">Saved on this device</span>';
    return `<div class="acct"><a class="acct-me" role="button" tabindex="0" data-nav="/profile" title="Profile and settings" aria-label="Profile and settings">${who}<span class="acct-txt"><span class="acct-name">${esc(name)}</span>${sub}</span></a>${
      config.accountsEnabled ? `<button class="ib sm" data-action="signOut" aria-label="Sign out" title="Sign out">${icon('logout', 18)}</button>` : ''
    }</div>`;
  }

  render() {
    const { store, prefs } = this.ctx;
    const collapsed = prefs.sidebarCollapsed;
    document.body.classList.toggle('side-collapsed', collapsed);
    const a = this.#active();
    const decks = store.library.roots;
    const on = (flag) => (flag ? ' on' : '');
    this.el.innerHTML = `
      <div class="side-head">${logo()}
        <button class="ib sm collapse-btn" data-action="collapse" aria-label="${collapsed ? 'Expand sidebar' : 'Collapse sidebar'}" aria-expanded="${!collapsed}" title="${collapsed ? 'Expand' : 'Collapse'} sidebar ( [ )">${icon(collapsed ? 'expand' : 'collapse', 18)}</button>
        <button class="ib sm close-btn" data-action="closeDrawer" aria-label="Close menu">${icon('close', 18)}</button>
      </div>
      <nav class="nav" aria-label="Main">
        <a role="button" tabindex="0" class="${on(a.home).trim()}" data-nav="/home" title="Home"${a.home ? ' aria-current="page"' : ''}>${icon('home')}<span class="lbl">Home</span></a>
        <a role="button" tabindex="0" class="${on(a.decks).trim()}" data-nav="/decks" title="My decks"${a.decks ? ' aria-current="page"' : ''}>${icon('folder')}<span class="lbl">My decks</span></a>
      </nav>
      <div class="sact">
        <button class="sbtn w" data-action="study" title="Study">${icon('cap', 18)}<span class="lbl">Study</span></button>
        <button class="sbtn o" data-action="add" title="Add">${icon('plus', 18)}<span class="lbl">Add</span></button>
      </div>
      <div class="dh"><span class="lbl">Decks</span><button class="ib sm" data-action="newDeck" aria-label="New deck" title="New deck">${icon('plus', 18)}</button></div>
      <div class="tree">${decks.length ? this.#tree(decks, 0, a) : '<p class="mut empty-note">No decks yet.</p>'}</div>
      <div class="rail" aria-label="Decks">${decks.slice(0, 12).map((d) => `<a role="button" tabindex="0" class="rd${a.deck === d.id ? ' on' : ''}" data-nav="/deck/${esc(d.id)}" title="${esc(d.name)}" style="background:${esc(tone(d.color))}">${esc(initialOf(d.name))}</a>`).join('')}</div>
      ${this.#account()}`;
  }
}
