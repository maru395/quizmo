import { esc } from '../../shared/dom.js';

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';

/** One dialog at a time. Handles focus trapping, Escape, backdrop clicks and returns focus when closed. */
export class Modal {
  /** @param {HTMLElement} root the #modal overlay element */
  constructor(root) {
    this.root = root;
    this.handlers = {};
    this.locked = false;
    this.lastFocus = null;
    this.onClose = null;
    root.addEventListener('mousedown', (e) => { if (e.target === root && !this.locked) this.close(); });
    root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action],[data-close]');
      if (!el || !root.contains(el)) return;
      if (el.hasAttribute('data-close')) return this.close();
      this.handlers[el.dataset.action]?.(el, e);
    });
    root.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-submit]');
      if (!form) return;
      e.preventDefault();
      this.handlers[form.dataset.submit]?.(form, e);
    });
    document.addEventListener('keydown', (e) => this.#onKey(e));
  }

  get isOpen() { return !this.root.hidden; }

  /**
   * @param {{html:string, handlers?:Record<string,Function>, lock?:boolean, wide?:boolean, onClose?:Function}} opts
   */
  open({ html, handlers = {}, lock = false, wide = false, onClose = null }) {
    if (!this.isOpen) this.lastFocus = document.activeElement;
    this.handlers = handlers;
    this.locked = lock;
    this.onClose = onClose;
    this.root.innerHTML = `<div class="box${wide ? ' wide' : ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    this.root.hidden = false;
    document.body.classList.add('lock');
    const box = this.root.firstElementChild;
    const heading = box.querySelector('h2');
    if (heading) { heading.id = 'modal-title'; box.setAttribute('aria-labelledby', 'modal-title'); }
    const first = box.querySelector('[autofocus]');
    (first ?? box).focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    const done = this.onClose;
    this.onClose = null;
    this.root.hidden = true;
    this.root.innerHTML = '';
    this.handlers = {};
    document.body.classList.remove('lock');
    if (this.lastFocus && document.contains(this.lastFocus)) this.lastFocus.focus?.();
    this.lastFocus = null;
    done?.();
  }

  #onKey(e) {
    if (!this.isOpen) return;
    if (e.key === 'Escape' && !this.locked) { e.preventDefault(); e.stopPropagation(); this.close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...this.root.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items.at(-1).focus(); }
    else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
  }

  /** Simple message with an OK button. */
  alert(message, title = '') {
    return new Promise((resolve) => this.open({
      html: `${title ? `<h2>${esc(title)}</h2>` : ''}<p>${esc(message)}</p><div class="row"><button class="btn p" data-close autofocus>OK</button></div>`,
      onClose: resolve,
    }));
  }

  /** @returns {Promise<boolean>} */
  confirm({ title, message = '', confirmLabel = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      let answer = false;
      this.open({
        html: `<h2>${esc(title)}</h2>${message ? `<p>${esc(message)}</p>` : ''}<div class="row"><button class="btn ${danger ? 'd solid' : 'p'}" data-action="yes" autofocus>${esc(confirmLabel)}</button><button class="btn" data-close>Cancel</button></div>`,
        handlers: { yes: () => { answer = true; this.close(); } },
        onClose: () => resolve(answer),
      });
    });
  }

  /** @returns {Promise<string|null>} trimmed text, or null when cancelled */
  prompt({ title, label = '', placeholder = '', value = '', confirmLabel = 'Save', multiline = false }) {
    return new Promise((resolve) => {
      let answer = null;
      const field = multiline
        ? `<textarea id="prompt-input" placeholder="${esc(placeholder)}" autofocus>${esc(value)}</textarea>`
        : `<input id="prompt-input" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off" autofocus>`;
      this.open({
        html: `<h2>${esc(title)}</h2><form data-submit="ok">${label ? `<label for="prompt-input">${esc(label)}</label>` : ''}${field}<div class="row"><button class="btn p" type="submit">${esc(confirmLabel)}</button><button class="btn" type="button" data-close>Cancel</button></div></form>`,
        handlers: {
          ok: () => {
            const v = this.root.querySelector('#prompt-input').value.trim();
            if (!v) return;
            answer = v;
            this.close();
          },
        },
        onClose: () => resolve(answer),
      });
      const input = this.root.querySelector('#prompt-input');
      input?.select?.();
    });
  }
}
