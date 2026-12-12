import { AuthGateway } from '../contracts/AuthGateway.js';
import { AppError, messageOf } from '../../core/errors.js';

const toUser = (u) => u && ({
  id: u.id,
  email: u.email ?? '',
  name: u.user_metadata?.full_name || u.user_metadata?.name || '',
  avatarUrl: u.user_metadata?.avatar_url || u.user_metadata?.picture || '',
  providers: [...new Set([...(u.app_metadata?.providers ?? []), u.app_metadata?.provider].filter(Boolean))],
  createdAt: u.created_at ?? null,
});

const fail = (error) => { throw new AppError(messageOf(error), { code: error.code ?? error.status, cause: error }); };

export class SupabaseAuthGateway extends AuthGateway {
  #recovery = false;
  #listeners = new Set();

  constructor(client) {
    super();
    this.auth = client.auth;
    // Subscribe right away: the recovery event can fire before anyone calls getSession().
    this.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') this.#recovery = true;
      // Never call Supabase from inside this callback (it can deadlock), so hand off to the next tick.
      setTimeout(() => this.#listeners.forEach((fn) => fn(event, toUser(session?.user))), 0);
    });
  }

  async getSession() {
    const { data, error } = await this.auth.getSession();
    if (error) fail(error);
    return { user: toUser(data.session?.user), recovery: this.#recovery };
  }

  onChange(handler) {
    this.#listeners.add(handler);
    return () => this.#listeners.delete(handler);
  }

  async signInWithPassword(email, password) {
    const { error } = await this.auth.signInWithPassword({ email, password });
    if (error) fail(error);
  }

  async signUp(email, password, name, redirectTo) {
    const { data, error } = await this.auth.signUp({
      email, password, options: { emailRedirectTo: redirectTo, data: name ? { full_name: name } : {} },
    });
    if (error) fail(error);
    // Supabase hides duplicate emails by returning a user with no identities.
    return { needsConfirmation: !data.session, alreadyRegistered: data.user?.identities?.length === 0 };
  }

  async signInWithOAuth(provider, redirectTo) {
    const { error } = await this.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) fail(error);
  }

  /** scope 'local' signs out this device only; 'global' signs out every device. */
  async signOut(scope = 'local') {
    const { error } = await this.auth.signOut({ scope });
    if (error && !/session/i.test(error.message)) fail(error);
    this.#recovery = false;
  }

  async resetPassword(email, redirectTo) {
    const { error } = await this.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) fail(error);
  }

  async updatePassword(password) {
    const { error } = await this.auth.updateUser({ password });
    if (error) fail(error);
    this.#recovery = false;
  }

  async updateEmail(email, redirectTo) {
    const { error } = await this.auth.updateUser({ email }, { emailRedirectTo: redirectTo });
    if (error) fail(error);
  }
}
