export class Profile {
  constructor({ id, email = '', displayName = '', avatarColor = null, avatarUrl = null, providers = [], createdAt = null }) {
    Object.assign(this, { id, email, displayName, avatarColor, avatarUrl, providers, createdAt });
  }

  static fromRow(row) {
    return new Profile({
      id: row.id,
      email: row.email ?? '',
      displayName: row.display_name ?? '',
      avatarColor: row.avatar_color ?? null,
      avatarUrl: row.avatar_url ?? null,
      providers: row.providers ?? [],
      createdAt: row.created_at ?? null,
    });
  }

  get firstName() {
    return (this.displayName || this.email.split('@')[0] || '').split(/\s+/)[0];
  }

  get usesPassword() {
    return this.providers.includes('email');
  }

  get usesGoogle() {
    return this.providers.includes('google');
  }
}
