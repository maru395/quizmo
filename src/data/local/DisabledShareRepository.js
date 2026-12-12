import { ShareRepository } from '../contracts/ShareRepository.js';
import { AppError } from '../../core/errors.js';

const unavailable = () => { throw new AppError('Sharing needs an account. Set up Supabase first (see deployment.md).'); };

export class DisabledShareRepository extends ShareRepository {
  async create() { return unavailable(); }
  async revoke() { return unavailable(); }
  async list() { return []; }
  async get() { return unavailable(); }
  async importShared() { return unavailable(); }
}
