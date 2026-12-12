# Quizmo: hand-off for ChatGPT

Paste this whole file at the start of a new ChatGPT chat, then attach `quizmo-updated.zip` (or the files you want changed). Ask for changes **one at a time**, and only for the files named in the "Rules" section below.

## 1. What this project is

Quizmo is a flashcard / quiz web app.

- Hosting: **GitHub Pages** (static files only, no server, no build step).
- Backend: **Supabase** (Auth + Postgres + Row Level Security). Project URL: `https://aptnkildykoshuruhdwa.supabase.co`
- Frontend: plain HTML + CSS + **native ES modules** (no React, no npm, no bundler).
- Library: `supabase-js@2.112.3` loaded as a UMD script from jsDelivr in `index.html`. It is the global `window.supabase`.
- Owner: Claus Marvin, BS Aviation IT student (Python, PHP, React, web apps).

### Owner's standing preferences
- No glowing or purple/neon colours. Premium, calm, Gizmo-like look.
- Must work on mobile, tablet, desktop and large monitors.
- Correct answer plays a sound and shows green particles.
- Per-card memory: mastered / forgot / often missed.
- `deployment.md` must always explain how to deploy any change you make. Update it when you change deploy steps.

## 2. Features that exist now (do not remove)

Google sign-in, email sign-in / sign-up, forgot + reset password, show/hide password eye, route guards with return-to-page, sign out (this device) and sign out everywhere, profile page (name, avatar colour, email, password, recent sign-in activity), sharing a deck or single card by public link with "add a copy", card studio (live preview, multiple-choice builder, accepted-answer chips, Ctrl+Enter add-and-continue, JSON import with preview), edit/move/delete card, deck options dialog (rename, description, colour, move, duplicate, share, reset progress, delete), boot loading screen with failure message, custom `404.html` plus in-app 404, collapsible sidebar (`[` key, remembered; drawer on phones), 26 Postgres stored procedures, local mode (works with no Supabase).

## 3. Folder architecture (layered, dependencies point inward)

```
index.html            app shell + inline-CSS boot splash
404.html              self-contained 404 for GitHub Pages
config.js             PUBLIC Supabase URL + publishable key ONLY
deployment.md         how to deploy / upgrade / roll back
assets/css/           tokens, base, components, layout, views
src/main.js           COMPOSITION ROOT: the only file that picks concrete classes
src/app/              App.js (startup, guards), Router.js (hash router), routes.js
src/config/           AppConfig.js
src/core/             EventBus, errors, WriteQueue
src/shared/           dom, ids, text, colors, aiPrompts helpers
src/domain/           pure logic, no browser/DB: Card, CardStats, CardDraft, Deck, Library,
                      MemoryPolicy, AnswerMatcher, StudySession, PasswordPolicy, Profile
src/data/contracts/   abstract repositories (the interfaces): Library, Auth, Profile, Share, Audit
src/data/supabase/    Supabase implementations + SupabaseRpc + client factory (PKCE)
src/data/local/       localStorage implementations used when config.js keys are empty
src/services/         use cases: Auth, Library store, Deck, Card, Import, Study, Share,
                      Profile, Preferences
src/ui/framework/     View base class, Modal, Toast, behaviors, icons
src/ui/components/    Sidebar, parts, format
src/ui/dialogs/       Dialogs facade + deck/study/share dialogs
src/ui/effects/       SoundService, ParticleService
src/ui/views/         one class per screen
supabase/             migrations/001..006, setup.sql (generated), tests/
```

Dependency direction: `ui -> services -> data/contracts <- data/supabase | data/local`, and `domain` imports nothing. Never import a Supabase class from `domain`, `services` or `ui`. Only `src/main.js` may `new` a concrete repository.

### SOLID in this codebase (keep it this way)
- **S**: one job per class (a view renders, a service orchestrates, a repository stores).
- **O**: add a new screen by adding a View class plus a line in `routes.js`, without editing existing views.
- **L**: `Local*` and `Supabase*` repositories are interchangeable behind the contracts.
- **I**: five small contracts instead of one big one.
- **D**: services receive repositories through their constructors; they never create them.

## 4. Conventions you must follow

1. **Hash routing.** URLs look like `#/deck/:id`. Do not switch to path routing (GitHub Pages would 404 on refresh).
2. **PKCE auth flow** is on purpose, so `?code=` never collides with the hash router. Don't change the flow type.
3. **Views** extend `src/ui/framework/View.js`. Events use delegation through `data-action`, `data-input`, `data-key`, `data-submit` attributes, with handler tables named `actions`, `inputs`, `keys`, `forms`. Don't add `onclick="..."` inline handlers.
4. **Auth states:** `loading | signedOut | signedIn | recovery`. Route access levels: `auth | guest | recovery | public`. Layouts: `app | solo`.
5. **All database access goes through RPC** (stored procedures) via `SupabaseRpc`. Do not add `supabase.from('table')...` calls in the app.
6. **Cache-busting:** `index.html` loads CSS and `main.js` with `?v=5`. When you change CSS/JS, bump this number in `index.html` (all six places) so browsers fetch the new files.
7. Plain JavaScript classes, ES module `import`/`export` with explicit `.js` extensions in import paths.
8. Local mode (empty keys in `config.js`) must keep working. If you add a feature that needs the backend, add the matching `Local*` or `Disabled*` implementation.

## 5. Database: the 26 stored procedures

Public functions in `supabase/setup.sql`:

`library_load`, `deck_create`, `deck_update`, `deck_move`, `deck_duplicate`, `deck_reset_progress`, `deck_delete`, `cards_add` (inserts in chunks of 200), `card_update`, `card_delete`, `stats_record`, `profile_get`, `profile_update`, `auth_event_log`, `auth_event_recent`, `share_create`, `share_get`, `share_list`, `share_revoke`, `share_import`.

Internal helpers: `_require_user`, `_owns_deck`, `_card_clean`, `_deck_copy`, `_deck_share_json`, `_profile_ensure`; plus trigger functions `handle_new_user` and `touch_updated_at`.

Security model:
- Row Level Security is on for every table.
- Most functions are `security invoker`, so RLS applies. `share_get`, `share_import`, `profile_get` are `security definer`.
- `share_get` is the **only** function callable by anonymous (signed-out) visitors.
- Signed-in users can still read/write their **own** rows directly (RLS protects other users' rows). The procedures are the app's only path, not the only path that is possible.
- The old self-referencing "own decks" policy was replaced in migration 001 by the `_owns_deck()` helper. Do not bring the old policy back (it caused infinite recursion on Postgres 16).

### How to change the database safely
1. Add a **new** migration file `supabase/migrations/007_<name>.sql`. Never edit 001-006 once they are deployed.
2. Make it **idempotent** (`create or replace function`, `create table if not exists`, `drop policy if exists` before `create policy`, `add column if not exists`).
3. Regenerate the combined file: `bash supabase/build-setup.sh` (writes `supabase/setup.sql`).
4. New functions need explicit grants: `revoke all ... from public, anon;` then `grant execute ... to authenticated;`.
5. Add the matching call in `src/data/supabase/*Repository.js` and keep parameter names identical to the SQL parameter names.
6. Run in the Supabase SQL Editor, back up first (see `deployment.md`, "Upgrading an existing deployment").

## 6. Secrets: what may and may not be in the repo

- `config.js` may contain only the **project URL** and the **publishable (anon) key**. These are public by design.
- **Never** put these in the repo, in ChatGPT, or in any file: the Supabase `service_role` / secret key, the database password, the Google OAuth **client secret**.
- The Google client secret lives only in the Supabase dashboard (Authentication -> Sign In / Providers -> Google).
- Do not modify `config.js` unless asked. Do not ask ChatGPT to regenerate it.

## 7. Google sign-in setup (status: not yet verified end to end)

- Google Cloud -> Credentials -> OAuth client (Web):
  - **Authorized redirect URI:** `https://aptnkildykoshuruhdwa.supabase.co/auth/v1/callback`
  - **Authorized JavaScript origins:** `https://YOURNAME.github.io` (no path)
- Supabase -> Authentication -> URL Configuration:
  - **Site URL:** full site address including repo folder, e.g. `https://YOURNAME.github.io/quizmo/`
  - **Redirect URLs:** add the same address.
- Supabase -> Providers -> Google: enable, paste Client ID and Client secret.
- No code change is needed for Google.

## 8. Rules for ChatGPT (copy these into your first message)

1. Make the **smallest change** that does the job. Do not rewrite or "clean up" files that I didn't ask about.
2. Show **complete files** for every file you change, with its full path. No "rest unchanged" placeholders.
3. Keep the folder layering from section 3. If a change needs a new file, say where it goes and why.
4. Do not rename existing files, exports, CSS classes, `data-action` names, RPC names or SQL parameters unless I ask. Other files depend on them.
5. Never edit existing migrations 001-006. New database work goes in `007_...sql`, idempotent, and regenerate `setup.sql`.
6. Do not add npm, a bundler, a framework, TypeScript or a new CDN library without asking me first.
7. Do not touch `config.js`. Never ask me to paste secrets.
8. After each change, tell me: (a) files changed, (b) whether I must run SQL, (c) whether to bump the `?v=` number, (d) how to test it, (e) how to undo it.
9. Update `deployment.md` if deploy steps change.
10. If something is unclear, ask one short question before changing code.

## 9. Before you accept any change (safety checklist)

1. Make a copy: `git commit` (or copy the folder) **before** pasting ChatGPT's files.
2. Run locally. Opening `index.html` by double-click does **not** work (modules). Use:
   ```
   python3 -m http.server 5500
   ```
   then open `http://localhost:5500`.
3. Open the browser console (F12). There must be no red errors on load.
4. Smoke test: sign in, add a deck, add a card, study it (check sound + particles), edit the card, open deck options, collapse the sidebar, sign out.
5. Test at phone width (about 390px) and a wide monitor.
6. If SQL changed: back up, run in the SQL Editor on a copy of the data first if possible, then test the same flows signed in.
7. Only then `git push`. If it breaks: `git revert` the last commit (GitHub Pages redeploys in about a minute).

## 10. Known caveats

- Not yet tested against the real Supabase project or real Google sign-in (only against a stand-in and a real Postgres 16 for the SQL).
- Direct own-row table access is still allowed by RLS (see section 5).
- Browser cache can serve old files after a deploy. Bump `?v=` and hard refresh (Ctrl+Shift+R).
- Local mode stores data in the browser's localStorage under `quizmo.local.v2`.

## 11. Good first message to ChatGPT

> I'm continuing a project called Quizmo. Read the hand-off below and the attached zip. Follow the rules in section 8 exactly. Confirm you understand by replying with a 5-line summary of the architecture, then wait for my first change request.
>
> [paste this file]