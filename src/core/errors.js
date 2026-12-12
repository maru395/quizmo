/** Errors the app understands, and the plain-language text people see. */
export class AppError extends Error {
  constructor(message, { code = 'app_error', cause } = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.cause = cause;
  }
}

const AUTH_MESSAGES = [
  [/invalid login credentials/i, 'That email and password do not match.'],
  [/email not confirmed/i, 'Confirm your email first. Open the link we sent you, then sign in.'],
  [/user already registered|already been registered/i, 'An account with that email already exists. Sign in instead.'],
  [/rate limit|too many requests|over_email_send_rate_limit/i, 'Too many attempts. Wait a minute, then try again.'],
  [/password should be at least/i, 'Use a longer password.'],
  [/same password|different from the old/i, 'Choose a password you have not used on this account.'],
  [/weak|pwned|easy to guess/i, 'That password is too easy to guess. Choose a stronger one.'],
  [/provider is not enabled|unsupported provider/i, 'Google sign-in is not turned on for this project yet. See deployment.md, Google sign-in.'],
  [/failed to fetch|networkerror|load failed/i, 'Cannot reach the server. Check your connection and try again.'],
  [/jwt expired|refresh token|session.*(missing|expired)|not authenticated/i, 'Your session ended. Sign in again.'],
];

/** Turn any thrown value into a sentence for the person. */
export function messageOf(error, fallback = 'Something went wrong. Try again.') {
  const raw = typeof error === 'string' ? error : error?.message;
  if (!raw) return fallback;
  for (const [pattern, text] of AUTH_MESSAGES) if (pattern.test(raw)) return text;
  return raw;
}
