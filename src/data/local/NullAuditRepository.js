import { AuditRepository } from '../contracts/AuditRepository.js';

export class NullAuditRepository extends AuditRepository {
  async log() {}
  async recent() { return []; }
}
