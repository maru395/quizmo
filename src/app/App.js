import { ROUTES } from './routes.js';
import { Sidebar } from '../ui/components/Sidebar.js';
import { NotFoundView } from '../ui/views/NotFoundView.js';
import { StateView } from '../ui/views/StateView.js';

/** Starts the app, enforces route access, swaps views and keeps the loading splash honest. */
export class App {
  constructor(ctx) {
    this.ctx = ctx;
    this.view = null;
    this.sidebar = new Sidebar(ctx);
  }

  async start() {
    const { auth, store, profile, router, bus, ui } = this.ctx;
    this.side = document.getElementById('side');
    this.main = document.getElementById('main');

    this.#reportUrlErrors();
    try {
      await auth.init();
      if (auth.status === 'signedIn') {
        await store.load();
        profile.load().catch(() => {});
      }
    } catch (err) {
      this.#fatal(err);
      return;
    }

    ROUTES.forEach((r) => router.add(r));
    this.sidebar.mount(this.side);
    router.onResolve = (cur) => this.#show(cur);
    bus.on('auth:changed', (e) => this.#onAuth(e));
    bus.on('library:status', () => { if (this.waiting) this.#show(router.current); });
    bus.on('sync:error', (msg) => ui.toast.error(msg));
    this.#cleanUrl();
    router.start();
    await this.#hideSplash();
  }

  async #onAuth({ status }) {
    const { store, profile, router } = this.ctx;
    if (status === 'signedIn') {
      this.waiting = true;
      this.#showState('loading');
      await store.load();
      profile.load().catch(() => {});
      const target = router.returnTo;
      router.returnTo = null;
      this.waiting = false;
      if (target) router.go(target, { replace: true }); else router.resolve();
    } else if (status === 'signedOut') {
      store.clear();
      profile.clear();
      this.ctx.study.end();
      router.current.route?.access === 'public' ? router.resolve() : router.go('/auth', { replace: true });
    } else if (status === 'recovery') {
      router.go('/reset', { replace: true });
    }
  }

  #show(cur) {
    const { auth, store, router } = this.ctx;
    const route = cur.route;
    this.waiting = false;

    if (!route) return this.#mount(NotFoundView, cur, 'solo');

    if (route.access === 'auth' && auth.status !== 'signedIn') {
      if (auth.status === 'recovery') return router.go('/reset', { replace: true });
      router.returnTo = router.fullPath;
      return router.go('/auth', { replace: true });
    }
    if (route.access === 'guest' && auth.status === 'signedIn') return router.go('/', { replace: true });
    if (route.access === 'recovery' && auth.status !== 'recovery') return router.go(auth.status === 'signedIn' ? '/' : '/auth', { replace: true });

    if (route.access === 'auth' && !store.isReady) {
      this.waiting = true;
      return this.#showState(store.status === 'error' ? 'error' : 'loading');
    }
    this.#mount(route.view, cur, route.layout);
  }

  #showState(kind) {
    const { store } = this.ctx;
    this.#mount(StateView, { params: { kind, error: store.error }, path: '', query: {} }, 'solo', false);
  }

  #mount(ViewClass, cur, layout, announce = true) {
    this.view?.destroy();
    document.body.classList.toggle('solo', layout === 'solo');
    document.body.dataset.route = cur.route?.path ?? 'not-found';
    this.main.innerHTML = '';
    this.main.scrollTop = 0;
    scrollTo(0, 0);
    if (announce) this.ctx.bus.emit('route:changed', cur);
    this.view = new ViewClass(this.ctx);
    this.view.mount(this.main, { ...cur.params, query: cur.query });
    this.main.focus({ preventScroll: true });
  }

  /** Show messages from failed email links or OAuth (they arrive as query or hash parameters). */
  #reportUrlErrors() {
    const params = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.replace(/^#\/?/, '').split('?')[1] ?? '');
    const msg = params.get('error_description') || hash.get('error_description');
    if (msg) setTimeout(() => this.ctx.ui.toast.error(msg.replace(/\+/g, ' ')), 600);
  }

  /** Remove leftover ?code= / ?error= parameters so refreshes and shared links stay clean. */
  #cleanUrl() {
    if (/[?&](code|error|error_description|error_code)=/.test(location.search)) {
      history.replaceState(null, '', location.pathname + location.hash);
    }
  }

  #fatal(err) {
    const boot = document.getElementById('boot');
    boot?.classList.add('failed');
    const box = boot?.querySelector('.boot-msg');
    if (box) box.innerHTML = `<b>Quizmo could not start</b><span></span><button class="btn p" onclick="location.reload()">Reload</button>`;
    boot?.querySelector('.boot-msg span')?.append(err?.message || String(err));
    console.error(err);
  }

  async #hideSplash() {
    const boot = document.getElementById('boot');
    if (!boot) return;
    const shown = performance.now() - (globalThis.__bootStart ?? 0);
    await new Promise((r) => setTimeout(r, Math.max(0, 550 - shown)));
    window.__quizmoBooted = true;
    boot.classList.add('done');
    setTimeout(() => boot.remove(), 450);
  }
}
