/** Password rules for new passwords. Sign-in never checks these, so older accounts still work. */
export class PasswordPolicy {
  static MIN_LENGTH = 8;

  /** @returns {string[]} unmet requirements, empty when the password is fine */
  static problems(password) {
    const out = [];
    if (password.length < PasswordPolicy.MIN_LENGTH) out.push(`at least ${PasswordPolicy.MIN_LENGTH} characters`);
    if (!/[a-z]/i.test(password)) out.push('a letter');
    if (!/\d/.test(password)) out.push('a number');
    return out;
  }

  /** 0 (empty) to 4 (strong), for the strength meter. */
  static score(password) {
    if (!password) return 0;
    let s = 0;
    if (password.length >= PasswordPolicy.MIN_LENGTH) s++;
    if (password.length >= 12) s++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) s++;
    if (/\d/.test(password) && /[^a-z0-9]/i.test(password)) s++;
    return Math.max(1, s);
  }
}

export const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
