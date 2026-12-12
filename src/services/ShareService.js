/** Create, revoke and open share links for decks and single cards. */
export class ShareService {
  constructor({ repo, config }) {
    Object.assign(this, { repo, config });
  }

  linkFor(token) { return this.config.shareLink(token); }

  async create(kind, targetId) {
    const token = await this.repo.create(kind, targetId);
    return { token, url: this.linkFor(token) };
  }

  revoke(token) { return this.repo.revoke(token); }
  list() { return this.repo.list(); }
  open(token) { return this.repo.get(token); }
  importShared(token, deckId = null) { return this.repo.importShared(token, deckId); }
}
