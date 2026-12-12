/**
 * Document-wide behaviours that any template can opt into with a data attribute:
 *   data-nav="/path"          navigate to a route (cards, rows, tiles)
 *   data-menu                 open the mobile navigation drawer
 *   data-toggle-password      show or hide the password input beside the button
 *   data-copy="text"          copy text to the clipboard
 * Also makes role="button" elements keyboard friendly.
 */
export function installGlobalBehaviors({ router, bus, toast }) {
  document.addEventListener('click', async (e) => {
    const target = e.target;

    const pw = target.closest('[data-toggle-password]');
    if (pw) {
      const input = pw.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      pw.dataset.shown = show ? '1' : '';
      pw.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      pw.setAttribute('aria-pressed', show ? 'true' : 'false');
      return;
    }

    const copy = target.closest('[data-copy]');
    if (copy) {
      let ok = false;
      try { await navigator.clipboard.writeText(copy.dataset.copy); ok = true; } catch { /* fall back below */ }
      toast.show(ok ? 'Copied to clipboard' : 'Press Ctrl+C to copy', ok ? 'ok' : 'info');
      return;
    }

    if (target.closest('[data-menu]')) { bus.emit('ui:menu'); return; }

    const nav = target.closest('[data-nav]');
    if (nav) {
      const inner = target.closest('[data-action]');
      if (inner && nav.contains(inner) && inner !== nav) return; // a button inside a clickable row keeps its own job
      router.go(nav.dataset.nav);
    }
  });

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute?.('role') === 'button' && t.tagName !== 'BUTTON') {
      e.preventDefault();
      t.click();
    }
  });
}
