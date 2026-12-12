/** Hash-based router: works on GitHub Pages without server rewrites, and keeps OAuth/email `?code=` links separate from routes. */
export class Router {
  constructor() {
    this.routes = [];
    this.current = { path: '/', params: {}, query: {}, route: null };
    this.onResolve = () => {};
    /** Where to go after signing in, set when a guarded page bounced the visitor to /auth. */
    this.returnTo = null;
  }

  /** @param {{path:string, [key:string]:any}} route e.g. { path: '/deck/:id', ... } */
  add(route) {
    const keys = [];
    const pattern = route.path.replace(/\/:([A-Za-z]+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; });
    this.routes.push({ ...route, regex: new RegExp(`^${pattern}$`), keys });
    return this;
  }

  start() {
    addEventListener('hashchange', () => this.resolve());
    this.resolve();
  }

  #parse() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [pathPart, queryPart = ''] = raw.split('?');
    const path = ('/' + pathPart.replace(/^\/+/, '')).replace(/(.)\/+$/, '$1');
    return { path, query: Object.fromEntries(new URLSearchParams(queryPart)) };
  }

  resolve() {
    const { path, query } = this.#parse();
    let route = null;
    let params = {};
    for (const r of this.routes) {
      const m = r.regex.exec(path);
      if (m) {
        route = r;
        params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
        break;
      }
    }
    this.current = { path, params, query, route };
    this.onResolve(this.current);
  }

  /** Navigate. Re-resolves even when the hash does not change (for refreshes after edits). */
  go(path, { replace = false } = {}) {
    const target = `#${path}`;
    if (location.hash === target) return this.resolve();
    if (replace) location.replace(target); else location.hash = path;
  }

  get fullPath() {
    const q = new URLSearchParams(this.current.query).toString();
    return this.current.path + (q ? `?${q}` : '');
  }

  linkTo(path) {
    return `${location.origin}${location.pathname}#${path}`;
  }
}
