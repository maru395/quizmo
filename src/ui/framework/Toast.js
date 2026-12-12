import { esc } from '../../shared/dom.js';

/** Short, non-blocking messages. Errors stay a little longer. */
export class Toast {
  constructor(root) {
    this.root = root;
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
  }

  show(message, kind = 'info', ms = kind === 'error' ? 6000 : 3200) {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<span>${esc(message)}</span>`;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    const remove = () => { el.classList.remove('in'); setTimeout(() => el.remove(), 220); };
    el.addEventListener('click', remove);
    setTimeout(remove, ms);
  }

  success(message) { this.show(message, 'ok'); }
  error(message) { this.show(message, 'error'); }
}
