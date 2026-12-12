/** Small formatting helpers for the activity list. */
export function timeAgo(iso, now = Date.now()) {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  const units = [[86400, 'day'], [3600, 'hour'], [60, 'minute']];
  for (const [secs, name] of units) {
    if (s >= secs) { const n = Math.floor(s / secs); return `${n} ${name}${n === 1 ? '' : 's'} ago`; }
  }
  return 'just now';
}

/** "Chrome on Windows" from a user agent string. Best effort, for display only. */
export function describeAgent(ua = '') {
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iOS/.test(ua) ? 'iOS'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

export const EVENT_LABELS = {
  signed_in: 'Signed in', signed_out: 'Signed out', signed_up: 'Account created',
  password_changed: 'Password changed', password_reset: 'Password reset', profile_updated: 'Profile updated',
};
export const PROVIDER_LABELS = { google: 'Google', email: 'email and password' };
