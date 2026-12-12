import { View } from '../framework/View.js';
import { messageOf } from '../../core/errors.js';
import { PasswordPolicy } from '../../domain/PasswordPolicy.js';
import { logo, passwordField } from '../components/parts.js';

/** Shown after someone opens the reset link from their email. */
export class ResetPasswordView extends View {
  get title() { return 'Choose a new password – Quizmo'; }

  onMount() {
    this.forms = {
      save: async (form) => {
        const pw = form.querySelector('#rp-pw').value;
        const again = form.querySelector('#rp-pw2').value;
        const box = form.querySelector('#am');
        const fail = (t) => { box.hidden = false; box.className = 'res no'; box.textContent = t; };
        if (pw !== again) return fail('The two passwords do not match.');
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        try {
          await this.ctx.auth.changePassword(pw, { fromRecovery: true });
          this.ctx.ui.toast.success('Password updated. You are signed in.');
        } catch (err) { btn.disabled = false; fail(messageOf(err)); }
      },
    };
  }

  template() {
    return `<div class="wrap auth">${logo()}<div class="panel"><h1>Choose a new password</h1><p class="mut">Pick something you have not used on this account before.</p>
      <form data-submit="save" novalidate>
        ${passwordField({ id: 'rp-pw', label: 'New password', autocomplete: 'new-password' })}
        ${passwordField({ id: 'rp-pw2', label: 'Repeat new password', autocomplete: 'new-password', hint: `Use ${PasswordPolicy.MIN_LENGTH}+ characters with a letter and a number.` })}
        <div id="am" class="res" role="alert" hidden></div>
        <button class="btn p wide" type="submit">Save password</button>
      </form></div></div>`;
  }
}
