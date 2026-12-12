/**
 * Base class for every screen. A view renders HTML into `root` and reacts to clicks, input and form
 * submits through event delegation: elements carry data-action / data-input / data-submit / data-key
 * and the subclass lists matching handlers in `actions`, `inputs`, `forms` and `keys`.
 */
export class View {
  /** @param {object} ctx services and UI helpers handed out by the composition root */
  constructor(ctx) {
    this.ctx = ctx;
    this.root = null;
    this.params = {};
    this.actions = {};
    this.inputs = {};
    this.forms = {};
    this.keys = {};
    this._unsubs = [];
    this._listeners = [];
  }

  /** Page title shown in the browser tab. Override in subclasses. */
  get title() { return 'Quizmo'; }

  mount(root, params = {}) {
    this.root = root;
    this.params = params;
    this.#delegate('click', 'action', 'actions');
    this.#delegate('input', 'input', 'inputs');
    this.#delegate('keydown', 'key', 'keys');
    const onSubmit = (e) => {
      const form = e.target.closest('[data-submit]');
      if (!form) return;
      e.preventDefault();
      this.forms[form.dataset.submit]?.call(this, form, e);
    };
    root.addEventListener('submit', onSubmit);
    this._listeners.push(['submit', onSubmit]);
    document.title = this.title;
    this.onMount?.();
    this.render();
  }

  /** Looks the handler table up on every event, so subclasses can assign it in onMount. */
  #delegate(type, attr, tableName) {
    const handler = (e) => {
      const el = e.target.closest(`[data-${attr}]`);
      if (!el || !this.root.contains(el)) return;
      this[tableName]?.[el.dataset[attr]]?.call(this, el, e);
    };
    this.root.addEventListener(type, handler);
    this._listeners.push([type, handler]);
  }

  render() {
    this.root.innerHTML = this.template();
    this.afterRender?.();
  }

  /** @returns {string} HTML for this screen */
  template() { return ''; }

  /** Subscribe to a bus event for as long as the view is mounted. */
  listen(event, handler) {
    this._unsubs.push(this.ctx.bus.on(event, handler.bind(this)));
  }

  destroy() {
    this._unsubs.forEach((off) => off());
    this._listeners.forEach(([type, fn]) => this.root?.removeEventListener(type, fn));
    this._unsubs = [];
    this._listeners = [];
    this.onDestroy?.();
  }
}
