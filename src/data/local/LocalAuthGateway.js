import { AuthGateway } from '../contracts/AuthGateway.js';
import { AppError } from '../../core/errors.js';

const LOCAL_USER = Object.freeze({ id: 'local', email: '', name: '', avatarUrl: '', providers: [], createdAt: null });

/** Local mode has no accounts: the person is always "signed in" on this browser. */
export class LocalAuthGateway extends AuthGateway {
  async getSession() { return { user: { ...LOCAL_USER }, recovery: false }; }
  onChange() { return () => {}; }
  async signInWithPassword() { throw new AppError('Accounts are not set up. See deployment.md.'); }
  async signUp() { throw new AppError('Accounts are not set up. See deployment.md.'); }
  async signInWithOAuth() { throw new AppError('Accounts are not set up. See deployment.md.'); }
  async signOut() {}
  async resetPassword() { throw new AppError('Accounts are not set up. See deployment.md.'); }
  async updatePassword() { throw new AppError('Accounts are not set up. See deployment.md.'); }
  async updateEmail() { throw new AppError('Accounts are not set up. See deployment.md.'); }
}
