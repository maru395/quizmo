import { AppError, messageOf } from '../../core/errors.js';

/** The single doorway to stored procedures. Repositories depend on this, not on the Supabase client. */
export class SupabaseRpc {
  constructor(client) {
    this.client = client;
  }

  async call(name, args = {}) {
    const { data, error } = await this.client.rpc(name, args);
    if (error) throw new AppError(messageOf(error), { code: error.code ?? 'rpc_error', cause: error });
    return data;
  }
}
