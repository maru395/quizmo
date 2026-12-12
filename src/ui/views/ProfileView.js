import { View } from '../framework/View.js';
import { esc } from '../../shared/dom.js';
import { AVATAR_COLORS } from '../../shared/colors.js';
import { messageOf } from '../../core/errors.js';
import { PasswordPolicy } from '../../domain/PasswordPolicy.js';
import { icon } from '../framework/icons.js';
import { topbar, avatar, passwordField, loadingState } from '../components/parts.js';
import { timeAgo, describeAgent, EVENT_LABELS, PROVIDER_LABELS } from '../components/format.js';
import { customAnimalChoices, getCustomAvatar, removeCustomAvatar, saveAnimalAvatar, saveImportedAvatar } from '../components/customAvatars.js';

export class ProfileView extends View {
  get title() { return 'Profile – Quizmo'; }

  onMount() {
    const { ctx } = this;
    this.activity = null;
    this.color = ctx.profile.profile?.avatarColor ?? null;
    this.customAvatar = getCustomAvatar(ctx.uid());
    this.selectedAnimal = '';
    const say = (form, text, ok = false) => {
      const box = form.querySelector('.res');
      box.hidden = false; box.className = `res ${ok ? 'ok' : 'no'}`; box.textContent = text;
    };
    const busy = (form, on) => { const b = form.querySelector('[type=submit]'); if (b) b.disabled = on; };
    const run = async (form, fn, okText) => {
      busy(form, true);
      try { await fn(); if (okText) say(form, okText, true); } catch (err) { say(form, messageOf(err)); } finally { busy(form, false); }
    };

    this.actions = {
      color: (el) => {
        this.color = el.dataset.color;
        this.root.querySelectorAll('.sw').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
        this.#paintAvatar();
      },
      animal: async (el) => {
        try {
          this.customAvatar = await saveAnimalAvatar(ctx.uid(), el.dataset.animal);
          this.selectedAnimal = el.dataset.animal;
          this.root.querySelectorAll('.animal-choice').forEach((b) => b.classList.toggle('on', b === el));
          this.#paintAvatar(); ctx.bus.emit('profile:changed', ctx.profile.profile);
        }
        catch (e) { ctx.ui.toast.error(messageOf(e)); }
      },
      clearAvatar: () => { removeCustomAvatar(ctx.uid()); this.customAvatar = ''; this.#paintAvatar(); ctx.bus.emit('profile:changed', ctx.profile.profile); },
      signOut: () => ctx.auth.signOut().then(() => { ctx.ui.toast.show('Signed out'); ctx.router.go('/auth'); }).catch((e) => ctx.ui.toast.error(messageOf(e))),
      signOutAll: async () => {
        const yes = await ctx.ui.modal.confirm({ title: 'Sign out everywhere?', message: 'Every device and browser signed in to this account will be signed out, including this one.', confirmLabel: 'Sign out everywhere' });
        if (!yes) return;
        try { await ctx.auth.signOut({ everywhere: true }); ctx.router.go('/auth'); } catch (e) { ctx.ui.toast.error(messageOf(e)); }
      },
    };
    this.inputs = {
      name: () => this.#paintAvatar(),
      sound: (el) => { ctx.prefs.sound = el.checked; if (el.checked) ctx.fx.sound.play('ok'); },
    };
    const onAvatarFile = async (el) => {
      const file = el.files?.[0];
      if (!file) return;
      try { this.customAvatar = await saveImportedAvatar(ctx.uid(), file); this.selectedAnimal = ''; this.root.querySelectorAll('.animal-choice').forEach((b) => b.classList.remove('on')); this.#paintAvatar(); ctx.bus.emit('profile:changed', ctx.profile.profile); }
      catch (e) { ctx.ui.toast.error(messageOf(e)); }
      finally { el.value = ''; }
    };
    const onChange = (e) => { if (e.target.id === 'pf-avatar-file') onAvatarFile(e.target); };
    this.root.addEventListener('change', onChange);
    this._listeners.push(['change', onChange]);
    this.forms = {
      saveProfile: (form) => run(form, async () => {
        const p = await ctx.profile.update({ displayName: form.querySelector('#pf-name').value, avatarColor: this.color ?? undefined });
        this.color = p.avatarColor;
        const heading = this.root.querySelector('.prof-head h2');
        if (heading) heading.textContent = p.displayName || heading.textContent;
      }, 'Profile saved.'),
      saveEmail: (form) => run(form, async () => {
        await ctx.auth.changeEmail(form.querySelector('#pf-email').value);
      }, 'Check both your old and new inbox for a confirmation link. Your email changes after you confirm.'),
      savePassword: (form) => {
        const pw = form.querySelector('#pf-pw').value;
        if (pw !== form.querySelector('#pf-pw2').value) return say(form, 'The two passwords do not match.');
        return run(form, async () => {
          await ctx.auth.changePassword(pw);
          form.reset();
        }, 'Password saved.');
      },
    };
    this.#loadProfile();
    if (ctx.features.accounts) ctx.profile.recentActivity().then((rows) => { this.activity = rows; this.#renderActivity(); }).catch(() => { this.activity = []; this.#renderActivity(); });
  }

  /** Fetch the profile once. Only redraws if nothing was shown yet, so messages and typed text survive. */
  async #loadProfile() {
    const hadProfile = Boolean(this.ctx.profile.profile);
    try {
      await this.ctx.profile.load();
      this.color ??= this.ctx.profile.profile?.avatarColor ?? null;
      if (!hadProfile) this.render();
    } catch (err) { this.ctx.ui.toast.error(messageOf(err)); }
  }

  #identity() {
    const p = this.ctx.profile.profile;
    const u = this.ctx.auth.user ?? {};
    return { name: p?.displayName || u.name || '', email: p?.email || u.email || '', avatarUrl: this.customAvatar || p?.avatarUrl || u.avatarUrl || '', color: this.color ?? p?.avatarColor ?? null, providers: p?.providers?.length ? p.providers : (u.providers ?? []) };
  }

  #paintAvatar() {
    const id = this.#identity();
    const typed = this.root.querySelector('#pf-name')?.value ?? id.name;
    const box = this.root.querySelector('#pf-av');
    if (box) box.innerHTML = avatar({ name: typed || id.email.split('@')[0] || 'You', email: id.email, avatarUrl: id.avatarUrl, avatarColor: this.color }, 72);
  }

  #renderActivity() {
    const box = this.root.querySelector('#activity');
    if (!box) return;
    box.innerHTML = this.activity === null ? loadingState('Loading activity…')
      : this.activity.length ? `<ul class="activity">${this.activity.map((a) => `<li><span class="act-ic">${icon(a.event === 'signed_out' ? 'logout' : a.event.startsWith('password') ? 'lock' : a.event === 'profile_updated' ? 'user' : 'shield', 18)}</span><span class="act-t"><b>${esc(EVENT_LABELS[a.event] ?? a.event)}${a.provider && a.event === 'signed_in' ? ` with ${esc(PROVIDER_LABELS[a.provider] ?? a.provider)}` : ''}</b><span class="mut">${esc(describeAgent(a.user_agent))}</span></span><time class="mut" datetime="${esc(a.created_at)}">${esc(timeAgo(a.created_at))}</time></li>`).join('')}</ul>`
        : '<p class="mut">No activity recorded yet.</p>';
  }

  template() {
    const { ctx } = this;
    const accounts = ctx.features.accounts;
    const id = this.#identity();
    const display = id.name || id.email.split('@')[0] || 'You';
    const swatch = (c) => `<button type="button" class="sw${this.color === c ? ' on' : ''}" style="background:${c}" data-action="color" data-color="${c}" role="radio" aria-checked="${this.color === c}" aria-label="Avatar colour ${c}"></button>`;
    const form = (name, inner) => `<form data-submit="${name}" novalidate>${inner}<div class="res" role="status" hidden></div></form>`;
    const hasPassword = id.providers.includes('email');
    const methods = id.providers.map((p) => `<span class="pill-tag">${icon(p === 'google' ? 'google' : 'mail', 16)}${esc(PROVIDER_LABELS[p] ?? p)}</span>`).join('');

    return `${topbar()}<h1>Profile</h1>
      <div class="prof">
        <section class="panel-s"><div class="prof-head"><span id="pf-av">${avatar({ name: id.name || display, email: id.email, avatarUrl: id.avatarUrl, avatarColor: id.color }, 72)}</span><div><h2>${esc(display)}</h2>${id.email ? `<p class="mut">${esc(id.email)}</p>` : '<p class="mut">Saved on this device</p>'}</div></div>
          <label>Choose an animal avatar</label><div class="animal-grid" role="group" aria-label="Cute animal avatars">${customAnimalChoices().map((a) => `<button class="animal-choice${this.selectedAnimal === a.id ? ' on' : ''}" type="button" data-action="animal" data-animal="${a.id}" aria-label="Use ${a.label} avatar"><img src="${a.preview}" alt=""><span>${a.label}</span></button>`).join('')}</div>
          <div class="row avatar-import"><label class="btn" for="pf-avatar-file">Import a picture</label><input id="pf-avatar-file" class="file-hidden" type="file" accept="image/*"><span class="hint">Images are converted to WebP and saved in this browser.</span>${this.customAvatar ? '<button class="btn sm" type="button" data-action="clearAvatar">Use initials/photo</button>' : ''}</div>
          ${form('saveProfile', `<label for="pf-name">Display name</label><input id="pf-name" data-input="name" value="${esc(id.name)}" maxlength="60" autocomplete="name">
            <label>Avatar colour ${id.avatarUrl && !this.customAvatar ? '<span class="opt">your Google photo is used while you sign in with Google</span>' : ''}</label><div class="swatches" role="radiogroup" aria-label="Avatar colour">${AVATAR_COLORS.map(swatch).join('')}</div>
            <div class="row"><button class="btn p" type="submit">Save profile</button></div>`)}</section>
        ${accounts ? `
        <section class="panel-s"><h2>Sign-in</h2><p class="mut">Methods linked to this account</p><div class="pills-row">${methods || '<span class="mut">None</span>'}</div>
          ${form('saveEmail', `<label for="pf-email">Email address</label><input id="pf-email" type="email" value="${esc(id.email)}" autocomplete="email" inputmode="email"><p class="hint">We email a link to confirm a new address.</p><div class="row"><button class="btn" type="submit">Change email</button></div>`)}</section>
        <section class="panel-s"><h2>${hasPassword ? 'Change password' : 'Set a password'}</h2><p class="mut">${hasPassword ? 'Use a password you have not used on this account before.' : 'You sign in with Google. Add a password if you also want to sign in with your email.'}</p>
          ${form('savePassword', `${passwordField({ id: 'pf-pw', label: 'New password', autocomplete: 'new-password' })}${passwordField({ id: 'pf-pw2', label: 'Repeat new password', autocomplete: 'new-password', hint: `Use ${PasswordPolicy.MIN_LENGTH}+ characters with a letter and a number.` })}<div class="row"><button class="btn p" type="submit">${hasPassword ? 'Update password' : 'Save password'}</button></div>`)}</section>
        <section class="panel-s"><h2>Recent activity</h2><p class="mut">Sign-ins and account changes</p><div id="activity"></div></section>` : `
        <section class="panel-s"><h2>No account yet</h2><p class="mut">Quizmo is running without Supabase, so your decks live in this browser only. Follow deployment.md to add sign-in, sync and sharing.</p></section>`}
        <section class="panel-s"><h2>Preferences</h2>
          <label class="switch"><input type="checkbox" data-input="sound" ${ctx.prefs.sound ? 'checked' : ''}><span class="track" aria-hidden="true"></span><span>Sound and particles when answering</span></label>
          <p class="hint">Collapse the sidebar with the arrow button or the [ key.</p></section>
        ${accounts ? `<section class="panel-s"><h2>Session</h2><div class="row flush"><button class="btn" data-action="signOut">${icon('logout', 18)}Sign out</button><button class="btn d" data-action="signOutAll">Sign out everywhere</button></div></section>` : ''}
      </div>`;
  }

  afterRender() { this.#renderActivity(); }
}
