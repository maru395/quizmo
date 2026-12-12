import { AppError } from '../../core/errors.js';

/** Contract for the sign-in activity log. */
export class AuditRepository {
  async log(_event, _provider) { throw new AppError('log is not implemented'); }
  async recent(_limit) { throw new AppError('recent is not implemented'); }
}
