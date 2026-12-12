import { messageOf } from '../core/errors.js';
import { PasswordPolicy, isEmail } from '../domain/PasswordPolicy.js';
import { AppError } from '../core/errors.js';

const PROVIDER_KEY = 'quizmo.pending-provider';
const LOGGED_KEY = 'quizmo.logged-in';

/**
 * Owns the sign-in state machine: loading, signedOut, signedIn, recovery.
 * Talks to an AuthGateway, records sign-in activity through an AuditRepository, announces changes on the bus.
 */
export class AuthService {
  /** @param {{gateway:import('../data/contracts/AuthGateway.js').AuthGateway, audit:import('../data/contracts/AuditRepository.js').AuditRepository, bus:import('../core/EventBus.js').EventBus, siteUrl:string, storage?:Storage}} deps */
  constructor({ gateway, audit, bus, siteUrl, storage = globalThis.sessionStorage }) {
    Object.assign(this, { gateway, audit, bus, siteUrl, storage });
    this.status = 'loading';
    this.user = null;
  }

  get isSignedIn() { return this.status === 'signedIn'; }

  async init() {
    this.gateway.onChange((event, user) => this.#onGatewayEvent(event, user));
    const { user, recovery } = await this.gateway.getSession();
    this.#set(recovery ? 'recovery' : user ? 'signedIn' : 'signedOut', user, false);
  }

  #set(status, user, announce = true) {
    const changed = status !== this.status || user?.id !== this.user?.id;
    this.status = status;
    this.user = user ?? null;
    if (announce && changed) this.bus.emit('auth:changed', { status, user: this.user });
  }

  #onGatewayEvent(event, user) {
    if (event === 'PASSWORD_RECOVERY') return this.#set('recovery', user);
    if (event === 'SIGNED_OUT') { this.#forget(); return this.#set('signedOut', null); }
    if (event === 'USER_UPDATED' && user) { this.user = user; return this.bus.emit('auth:updated', user); }
    if (event === 'SIGNED_IN' && user) {
      if (this.status === 'recovery') { this.user = user; return; } // stay on the reset screen
      if (this.status === 'signedIn' && this.user?.id === user.id) return; // token refresh or tab focus, not a new sign-in
      this.#set('signedIn', user);
      this.#logSignIn(user);
    }
  }

  #logSignIn(user) {
    try {
      if (this.storage.getItem(`${LOGGED_KEY}.${user.id}`)) return;
      this.storage.setItem(`${LOGGED_KEY}.${user.id}`, '1');
      const provider = this.storage.getItem(PROVIDER_KEY) || user.providers[0] || 'email';
      this.storage.removeItem(PROVIDER_KEY);
      this.audit.log('signed_in', provider);
    } catch { /* storage blocked: skip the log */ }
  }

  #forget() {
    try { Object.keys(this.storage).filter((k) => k.startsWith(LOGGED_KEY)).forEach((k) => this.storage.removeItem(k)); } catch { /* ignore */ }
  }

  /** @returns {string|null} the first problem with the form, or null */
  validateCredentials(email, password, { creating = false } = {}) {
    if (!isEmail(email)) return 'Enter a valid email address.';
    if (!password) return 'Enter your password.';
    if (creating) {
      const missing = PasswordPolicy.problems(password);
      if (missing.length) return `Your password needs ${missing.join(', ')}.`;
    }
    return null;
  }

  async signIn(email, password) {
    const problem = this.validateCredentials(email.trim(), password);
    if (problem) throw new AppError(problem);
    this.#remember('email');
    await this.gateway.signInWithPassword(email.trim(), password);
  }

  async signUp(email, password, name = '') {
    const problem = this.validateCredentials(email.trim(), password, { creating: true });
    if (problem) throw new AppError(problem);
    this.#remember('email');
    const result = await this.gateway.signUp(email.trim(), password, name.trim(), this.siteUrl);
    if (result.alreadyRegistered) throw new AppError('An account with that email already exists. Sign in instead.');
    if (!result.needsConfirmation) this.audit.log('signed_up', 'email'); // signed in straight away, so the log call is authenticated
    return result;
  }

  async signInWithGoogle() {
    this.#remember('google');
    await this.gateway.signInWithOAuth('google', this.siteUrl);
  }

  #remember(provider) {
    try { this.storage.setItem(PROVIDER_KEY, provider); } catch { /* ignore */ }
  }

  /** Signs out this device by default. Pass everywhere=true to end every session. */
  async signOut({ everywhere = false } = {}) {
    await this.audit.log('signed_out');
    await this.gateway.signOut(everywhere ? 'global' : 'local');
    this.#forget();
    this.#set('signedOut', null);
  }

  async requestPasswordReset(email) {
    if (!isEmail(email.trim())) throw new AppError('Enter a valid email address first.');
    await this.gateway.resetPassword(email.trim(), this.siteUrl);
  }

  async changePassword(password, { fromRecovery = false } = {}) {
    const missing = PasswordPolicy.problems(password);
    if (missing.length) throw new AppError(`Your password needs ${missing.join(', ')}.`);
    await this.gateway.updatePassword(password);
    await this.audit.log(fromRecovery ? 'password_reset' : 'password_changed');
    if (fromRecovery) this.#set('signedIn', this.user);
  }

  async changeEmail(email) {
    if (!isEmail(email.trim())) throw new AppError('Enter a valid email address.');
    await this.gateway.updateEmail(email.trim(), this.siteUrl);
  }

  static messageOf = messageOf;
}
