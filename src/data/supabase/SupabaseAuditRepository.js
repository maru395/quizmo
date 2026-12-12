import { AuditRepository } from '../contracts/AuditRepository.js';

export class SupabaseAuditRepository extends AuditRepository {
  constructor(rpc) {
    super();
    this.rpc = rpc;
  }

  async log(event, provider = null) {
    try {
      await this.rpc.call('auth_event_log', { p_event: event, p_provider: provider, p_user_agent: navigator.userAgent });
    } catch (err) {
      console.warn('Quizmo: could not write the sign-in log', err); // logging must never block the person
    }
  }

  async recent(limit = 10) {
    return (await this.rpc.call('auth_event_recent', { p_limit: limit })) ?? [];
  }
}
