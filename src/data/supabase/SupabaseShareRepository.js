import { ShareRepository } from '../contracts/ShareRepository.js';

export class SupabaseShareRepository extends ShareRepository {
  constructor(rpc) {
    super();
    this.rpc = rpc;
  }

  create(kind, targetId) {
    return this.rpc.call('share_create', { p_kind: kind, p_target: targetId });
  }

  revoke(token) {
    return this.rpc.call('share_revoke', { p_token: token });
  }

  async list() {
    return (await this.rpc.call('share_list')) ?? [];
  }

  get(token) {
    return this.rpc.call('share_get', { p_token: token });
  }

  importShared(token, deckId = null) {
    return this.rpc.call('share_import', { p_token: token, p_deck_id: deckId });
  }
}
