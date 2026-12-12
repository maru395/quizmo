import { View } from '../framework/View.js';
import { esc } from '../../shared/dom.js';
import { messageOf } from '../../core/errors.js';
import { PasswordPolicy } from '../../domain/PasswordPolicy.js';
import { icon } from '../framework/icons.js';
import { logo, passwordField } from '../components/parts.js';

/** Sign in, create account, forgot password and "check your email" in one screen. */
export class AuthView extends View {
  get title() { return 'Sign in – Quizmo'; }

  onMount() {
    this.mode = this.params.query?.mode === 'up' ? 'up' : 'in'; // in | up | forgot | sent
    this.sentText = '';
    this.draft = { name: '', email: '' };
    this.pending = false;
    this.actions = {
      google: () => this.#google(),
      mode: (el) => { this.#keepDraft(); this.mode = el.dataset.mode; this.render(); },
      forgot: () => { this.#keepDraft(); this.mode = 'forgot'; this.render(); },
    };
    this.forms = { go: () => this.#submit() };
    this.inputs = { pw: (el) => this.#meter(el.value) };
  }

  #keepDraft() {
    this.draft = { name: this.root.querySelector('#au-name')?.value ?? this.draft.name, email: this.root.querySelector('#au-email')?.value ?? this.draft.email };
  }

  #say(text, ok = false) {
    const box = this.root.querySelector('#am');
    box.hidden = false;
    box.className = `res ${ok ? 'ok' : 'no'}`;
    box.textContent = text;
  }

  #busy(on) {
    this.pending = on;
    const b = this.root.querySelector('[type=submit]');
    if (b) { b.disabled = on; b.dataset.label ??= b.textContent; b.textContent = on ? 'One moment…' : b.dataset.label; }
    const g = this.root.querySelector('[data-action=google]');
    if (g) g.disabled = on;
  }

  #meter(value) {
    const m = this.root.querySelector('.meter');
    if (!m) return;
    const score = PasswordPolicy.score(value);
    m.dataset.score = value ? String(score) : '0';
    const missing = PasswordPolicy.problems(value);
    const hint = this.root.querySelector('#pw-hint');
    if (hint) hint.textContent = value && !missing.length ? 'Looks good.' : `Use ${PasswordPolicy.MIN_LENGTH}+ characters with a letter and a number.`;
  }

  async #google() {
    if (this.pending) return;
    this.#busy(true);
    try { await this.ctx.auth.signInWithGoogle(); } catch (err) { this.#busy(false); this.#say(messageOf(err)); }
  }

  async #submit() {
    if (this.pending) return;
    const q = (s) => this.root.querySelector(s)?.value ?? '';
    const email = q('#au-email');
    const { auth } = this.ctx;
    this.#busy(true);
    try {
      if (this.mode === 'forgot') {
        await auth.requestPasswordReset(email);
        this.sentText = `If ${email.trim()} has an account, a reset link is on its way. It can take a minute to arrive.`;
        this.mode = 'sent';
        return this.render();
      }
      if (this.mode === 'up') {
        const res = await auth.signUp(email, q('#au-pw'), q('#au-name'));
        if (res.needsConfirmation) {
          this.sentText = `We sent a confirmation link to ${email.trim()}. Open it, then come back here and sign in.`;
          this.mode = 'sent';
          return this.render();
        }
        return; // signed in already: App reacts to the auth change
      }
      await auth.signIn(email, q('#au-pw'));
    } catch (err) {
      this.#busy(false);
      this.#say(messageOf(err));
    }
  }

  template() {
    const { accounts } = this.ctx.features;
    const { mode, draft } = this;
    if (mode === 'sent') {
      return `<div class="wrap auth">${logo()}<div class="panel center-panel"><span class="big-ic">${icon('mail', 28)}</span><h1>Check your email</h1><p class="mut">${esc(this.sentText)}</p><div class="row center"><button class="btn" data-action="mode" data-mode="in">Back to sign in</button></div></div></div>`;
    }
    const up = mode === 'up';
    const forgot = mode === 'forgot';
    const heading = forgot ? 'Reset your password' : up ? 'Create your account' : 'Welcome back';
    const sub = forgot ? 'Enter your email and we will send you a link to choose a new password.' : up ? 'Your decks sync to your account on every device.' : 'Sign in to open your decks.';
    return `<div class="wrap auth">${logo()}<div class="panel"><h1>${heading}</h1><p class="mut">${sub}</p>
      ${!forgot && accounts ? `<button class="btn gbtn" type="button" data-action="google">${icon('google')}Continue with Google</button><div class="or"><span>or use email</span></div>` : ''}
      <form data-submit="go" novalidate>
        ${up ? `<label for="au-name">Your name <span class="opt">optional</span></label><input id="au-name" autocomplete="name" value="${esc(draft.name)}" maxlength="60">` : ''}
        <label for="au-email">Email</label><input id="au-email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" value="${esc(draft.email)}" ${forgot ? 'autofocus' : ''}>
        ${forgot ? '' : passwordField({ id: 'au-pw', label: 'Password', autocomplete: up ? 'new-password' : 'current-password', extra: up ? 'data-input="pw"' : '' })}
        ${up ? `<div class="meter" data-score="0" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="hint" id="pw-hint">Use ${PasswordPolicy.MIN_LENGTH}+ characters with a letter and a number.</p>` : ''}
        <div id="am" class="res" role="alert" hidden></div>
        <button class="btn p wide" type="submit">${forgot ? 'Send reset link' : up ? 'Create account' : 'Sign in'}</button>
      </form>
      <div class="row between">
        ${forgot ? '<a role="button" tabindex="0" data-action="mode" data-mode="in">Back to sign in</a><span></span>'
    : `<a role="button" tabindex="0" data-action="mode" data-mode="${up ? 'in' : 'up'}">${up ? 'I already have an account' : 'Create an account'}</a>${up ? '<span></span>' : '<a role="button" tabindex="0" data-action="forgot">Forgot password?</a>'}`}
      </div><p class="hint auth-home">New to Quizmo? <a data-nav="/">See how it works</a></p></div></div>`;
  }

  afterRender() {
    this.pending = false; // a fresh render always has fresh, enabled buttons
    if (this.mode === 'in' || this.mode === 'up') this.root.querySelector(this.mode === 'up' ? '#au-name' : '#au-email')?.focus({ preventScroll: true });
    if (this.mode === 'forgot') this.root.querySelector('#au-email')?.focus({ preventScroll: true });
  }
}
