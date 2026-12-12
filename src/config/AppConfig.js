/** Reads the public values from config.js and derives runtime facts from them. */
export class AppConfig {
  constructor(raw = globalThis.QUIZMO_CONFIG ?? {}, location = globalThis.location) {
    this.supabaseUrl = (raw.SUPABASE_URL ?? '').trim();
    this.supabaseKey = (raw.SUPABASE_PUBLISHABLE_KEY ?? '').trim();
    this.location = location;
  }

  /** True when Supabase keys are present. Otherwise the app runs in local mode. */
  get accountsEnabled() {
    return Boolean(this.supabaseUrl && this.supabaseKey);
  }

  /** The address of this app without a hash, used for email links and OAuth redirects. */
  get siteUrl() {
    const { origin, pathname } = this.location;
    return origin + pathname.replace(/index\.html$/, '');
  }

  shareLink(token) {
    return `${this.siteUrl}#/s/${token}`;
  }
}
