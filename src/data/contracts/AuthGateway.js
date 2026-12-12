import { AppError } from '../../core/errors.js';

const notImplemented = (name) => { throw new AppError(`${name} is not implemented`, { code: 'not_implemented' }); };

/**
 * Contract for the identity provider.
 * A user is a plain object: { id, email, name, avatarUrl, providers[], createdAt }.
 */
export class AuthGateway {
  /** @returns {Promise<{user:object|null, recovery:boolean}>} */
  async getSession() { return notImplemented('getSession'); }
  /** @param {(event:string, user:object|null)=>void} _handler @returns {() => void} unsubscribe */
  onChange(_handler) { return notImplemented('onChange'); }
  async signInWithPassword(_email, _password) { return notImplemented('signInWithPassword'); }
  /** @returns {Promise<{needsConfirmation:boolean, alreadyRegistered:boolean}>} */
  async signUp(_email, _password, _name, _redirectTo) { return notImplemented('signUp'); }
  async signInWithOAuth(_provider, _redirectTo) { return notImplemented('signInWithOAuth'); }
  async signOut(_scope) { return notImplemented('signOut'); }
  async resetPassword(_email, _redirectTo) { return notImplemented('resetPassword'); }
  async updatePassword(_password) { return notImplemented('updatePassword'); }
  async updateEmail(_email, _redirectTo) { return notImplemented('updateEmail'); }
}
