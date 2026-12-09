# Deploying Quizmo for free (Supabase + GitHub Pages)

Time needed: about 30 minutes. Cost: $0.

What you get: a website at `https://YOUR-USERNAME.github.io/quizmo/` where you sign up, log in, and your decks sync to a Supabase database from any device.

How the pieces fit:
- **GitHub Pages** hosts the files (`index.html`, `style.css`, `script.js`, `config.js`). It only serves static files.
- **Supabase** provides login (Auth) and the database (Postgres). The browser talks to it directly.
- **Row Level Security (RLS)** in the database makes sure every user can only read and change their own decks and cards. This is what keeps the public key safe.

Free plan limits (checked December 2026, they can change): Supabase free projects pause after 1 week of inactivity, allow 2 active projects, 500 MB database, 50,000 monthly active users, and have no automatic backups. GitHub Pages on a free account needs a **public** repository.

---

## Files in this folder

| File | What it is |
|---|---|
| `index.html`, `style.css`, `script.js` | The app |
| `config.js` | Your Supabase URL and publishable key (public values, safe to commit) |
| `supabase/schema.sql` | Creates the tables and security rules |
| `supabase/card-stats.sql` | Adds the memory table to an existing project (safe to run more than once) |
| `.gitignore` | Keeps secrets and junk files out of GitHub |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |
| `deployment.md` | This guide |

---

## Database design

Two main tables. Subdecks of any depth work by pointing a deck at its parent.

```
auth.users (managed by Supabase)
   |  1 user has many
   v
decks  (id, user_id, parent_id -> decks.id, name, color, created_at)
   |  1 deck has many
   v
cards  (id, user_id, deck_id -> decks.id, question, answer, alt[], choices jsonb, created_at)
```

- A third table, `card_stats`, remembers how well you know each card. It has one row per card: times right, times wrong, current streak and when you last saw it.
- A top-level deck has `parent_id = null`. A subdeck has the id of its parent.
- An identification card has `choices = null`. A multiple choice card stores its choices as a JSON array, and `answer` is the text of the correct choice.
- `alt` holds extra accepted answers for typing (for example `FIDS`).
- Deleting a deck deletes its subdecks and cards automatically (`on delete cascade`). Deleting a user deletes everything they own.
- RLS policies "own decks" and "own cards" only allow rows where `user_id` equals the logged-in user. A card can only be attached to a deck the same user owns.
- IDs are UUIDs created in the browser, so the app works instantly and saves to Supabase in the background, in order.
- On login the app downloads all of your decks and cards once (in pages of 1000 rows). Study sessions run in the browser with no extra requests. Hearts and the "recent decks" list are not stored in the database; they stay in the browser.

---

## Step 1. Create the Supabase project

1. Go to https://supabase.com and click **Start your project**. Sign in with GitHub or email.
2. Click **New project**. If asked, create an **Organization** first (name it anything, plan **Free**).
3. Fill in:
   - **Name:** `quizmo`
   - **Database password:** click **Generate a password**, then save it in a password manager. You will almost never need it, but it cannot be viewed again later.
   - **Region:** pick the closest one to you (for the Philippines, **Southeast Asia (Singapore)**).
4. Click **Create new project** and wait 1 to 2 minutes until the dashboard finishes setting up.

## Step 2. Create the tables

1. In the left sidebar click **SQL Editor**, then **New query**.
2. Open `supabase/schema.sql` from this folder in a text editor, copy **everything**, and paste it into the SQL Editor.
3. Click **Run**. You should see "Success. No rows returned".
4. Check it worked: left sidebar **Table Editor**. You should see `cards` and `decks`. Both should show that RLS is enabled (there is no "RLS disabled" warning). The schema also grants the `authenticated` role table access; the RLS policies still restrict each user to their own rows.

If you see `relation "decks" already exists`, the schema was already run. Do not run it again.

## Step 3. Configure login

1. Left sidebar **Authentication**, then **Sign In / Providers** (older dashboards call it **Providers**), then open **Email**.
2. Decide on **Confirm email**:
   - **On (default):** new users must click a link in an email before they can sign in. The free built-in email sender is meant for testing and has strict limits, so signups can fail with a rate limit error if several people sign up quickly.
   - **Off:** users can sign in right after signing up. Best for personal use or a class group. Toggle **Confirm email** off and click **Save**.
3. You will set the URL rules in Step 8, after you know your site address.

## Step 4. Put your project keys in config.js

1. In the Supabase dashboard click **Connect** (top of the project page). Copy the **Project URL** and the **Publishable key** (starts with `sb_publishable_`). You can also find every key in **Project Settings**, then **API Keys**.
2. Open `config.js` and paste them between the quotes:

```js
window.QUIZMO_CONFIG = {
  SUPABASE_URL: "https://abcdefghijklmnop.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_xxxxxxxxxxxxxxxx"
};
```

3. Never paste anything else here. In particular **never** use the **secret key** (`sb_secret_...`), the old `service_role` key, or the database password. Those bypass all security. The publishable key is meant to be public.

If your dashboard only shows the older **anon** key, use it as the value instead. Supabase is replacing it with publishable keys by the end of 2026, so use the publishable key if you can create one (**Project Settings, API Keys, Create new API Keys**).

## Step 5. Test on your computer

Opening `index.html` by double-clicking will not work for email links, so serve the folder:

1. Open a terminal in this folder.
2. Run `python3 -m http.server 5500` (on Windows try `py -m http.server 5500`).
3. Open http://localhost:5500 in your browser. You should see the login page.
4. In Supabase go to **Authentication**, **URL Configuration**, and under **Redirect URLs** click **Add URL**, enter `http://localhost:5500/**`, and save.
5. Create an account, sign in, create a deck, add a card, refresh the page. The card should still be there. In the Supabase **Table Editor** you should see the rows.

Press Ctrl+C in the terminal to stop the server.

## Step 6. Put the project on GitHub

1. Install Git from https://git-scm.com if you do not have it. Create a free account at https://github.com.
2. On GitHub click **+** (top right), **New repository**:
   - **Repository name:** `quizmo`
   - **Public** (required for free GitHub Pages)
   - Leave **Add a README**, **.gitignore** and **license** **unchecked**. This folder already has its own `.gitignore`.
   - Click **Create repository**.
3. In a terminal inside this folder, run these one at a time. Replace `YOUR-USERNAME`:

```
git init
git add .
git status
```

4. Read the `git status` list. It should show `config.js`, `index.html`, `script.js`, `style.css`, `deployment.md`, `.gitignore`, `.nojekyll` and `supabase/schema.sql`. It must **not** show any `.env` files or `.zip` files. Those are ignored by `.gitignore`.
5. Then run:

```
git commit -m "Quizmo"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/quizmo.git
git push -u origin main
```

When asked to sign in, use the browser window that opens, or a personal access token as the password (GitHub, Settings, Developer settings, Personal access tokens).

What `.gitignore` is protecting: any `.env` file, `*.local.js`, key files (`*.pem`, `*.key`), `secrets/`, `node_modules/`, editor and OS junk, and zips. `config.js` is intentionally **not** ignored, because GitHub Pages must serve it and it only holds public values.

## Step 7. Turn on GitHub Pages

1. In your repository click **Settings**, then **Pages** (left sidebar).
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
4. Wait 1 to 2 minutes and refresh the page. A box at the top shows **Your site is live at** `https://YOUR-USERNAME.github.io/quizmo/`. Copy that address.

## Step 8. Allow your site to log people in

1. In Supabase go to **Authentication**, **URL Configuration**.
2. **Site URL:** `https://YOUR-USERNAME.github.io/quizmo/`
3. **Redirect URLs:** add `https://YOUR-USERNAME.github.io/quizmo/**` (keep the localhost one from Step 5 if you want to keep testing locally).
4. Click **Save**.

Without this step, confirmation and password reset emails link to the wrong place.

## Step 9. Test the live site

1. Open your GitHub Pages address.
2. Click **Create an account**, enter an email and a password of 6+ characters.
3. If Confirm email is on, open the email, click the link (it returns you to your site), then sign in.
4. Create a deck, add cards, use **Add JSON** with the AI prompts, and study.
5. Open the site on your phone and sign in. Your decks should appear.

## Updating the site later

Edit the files, then run:

```
git add .
git commit -m "Describe your change"
git push
```

GitHub Pages republishes in 1 to 2 minutes. If you do not see the change, hard refresh (Ctrl+Shift+R).

## Keeping the project alive and backed up

- **Pausing:** a free project pauses after 1 week without activity. Signing in at least once a week avoids it. If it pauses, open the Supabase dashboard, open the project, and click **Restore project**.
- **Backups:** the free plan has no automatic backups. Keep your original notes and the JSON your AI generated. You can also open **Table Editor**, pick a table, and export it as CSV.
- **Deleting your data:** deleting a deck in the app removes its subdecks and cards from the database too.

## Troubleshooting

| Problem | Fix |
|---|---|
| The page says "Welcome back" but nothing works, or no login screen appears | `config.js` is empty or has a typo. Both values must be filled in, inside quotes. |
| `Invalid API key` | You pasted the wrong key or added spaces. Copy the publishable key again from **Connect**. |
| `relation "public.decks" does not exist` | Step 2 was not run. Run `schema.sql`. |
| `permission denied for table decks` | In Supabase **SQL Editor**, run the grants below. This fixes table privileges without changing your data or RLS policies. |
| `infinite recursion detected in policy for relation "decks"` | In Supabase **SQL Editor**, run the deck-policy repair SQL below. It keeps existing data and removes the recursive policy. |
| `new row violates row-level security policy` | You are not signed in, or the schema was edited. Sign out, sign in, and rerun a fresh `schema.sql` on a new project if it persists. |
| Confirmation email never arrives | Check spam. The built-in sender has strict limits. Turn **Confirm email** off (Step 3) or add custom SMTP under **Authentication**, **Emails**. |
| Email link opens a blank page or the wrong site | Redirect URLs from Step 8 are missing or have a typo. Include the trailing `/**`. |
| GitHub Pages shows 404 | Check Step 7: branch `main`, folder `/ (root)`, and that `index.html` is at the top level of the repo, not inside another folder. |
| "Could not load your decks" | The project may be paused. Restore it in the Supabase dashboard, then click Try again. |
| Changes do not show on the live site | Wait 2 minutes and hard refresh. Confirm `git push` finished without errors. |

For `infinite recursion detected in policy for relation "decks"`, open Supabase **SQL Editor**, create a new query, and run:

```sql
create or replace function public.user_owns_deck(deck_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.decks d
    where d.id = deck_id
      and d.user_id = (select auth.uid())
  );
$$;

revoke all on function public.user_owns_deck(uuid) from public, anon;
grant execute on function public.user_owns_deck(uuid) to authenticated;

drop policy if exists "own decks" on public.decks;
create policy "own decks" on public.decks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (parent_id is null or public.user_owns_deck(parent_id))
  );
```

The policy previously queried `decks` while checking a `decks` row, causing PostgreSQL to recurse. The helper checks parent ownership without re-entering that policy. This repair does not delete or alter existing rows.

For `permission denied for table decks`, run:

```sql
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.decks, public.cards to authenticated;
```

## Security checklist

- `config.js` contains only the project URL and the publishable key.
- RLS is enabled on both tables (Table Editor shows no warning).
- No `sb_secret_...`, `service_role` key or database password is anywhere in the repo. If you ever committed one by mistake, rotate it in **Project Settings**, **API Keys** right away.

## Deploying the UI/UX update (redesign)

This update changes how Quizmo looks and behaves on screen. It does **not** change your database, your login setup or your Supabase project.

**What changed**

| File | Change |
|---|---|
| `style.css` | Rewritten: calm dark theme, no glow or neon colors, layout that adapts to phones, tablets, laptops and large monitors |
| `script.js` | Screen markup only: SVG icons instead of emoji, keyboard access, dialogs that trap focus and close with Esc, mobile menu with a dimmed backdrop, new study layout. The Supabase code is untouched. |
| `index.html` | New page title and description, theme color, icon, `?v=2` on the two file links (see Step 5) |
| `deployment.md` | This guide |

**What does not change**

- `config.js`: keep your own file. Do not replace it. It already holds your Supabase URL and publishable key.
- `supabase/schema.sql`: do not run it again. No tables or policies changed.
- Your decks and cards are safe. Old deck colors are converted to the new softer colors on screen only, nothing is rewritten in the database.

**Screen sizes the layout is built for**

| Screen | Width | Layout |
|---|---|---|
| Phone | under 600px | Menu button opens a side drawer. Dialogs slide up from the bottom. Study buttons stay at the bottom of the screen. |
| Tablet portrait | 600 to 860px | Drawer menu, two or more deck columns |
| Tablet landscape, small laptop | 861 to 1199px | Narrow sidebar always visible |
| Desktop | 1200 to 1599px | Full sidebar, content centered up to 78rem |
| Large monitor | 1600px and up | Everything scales up in steps at 1600px, 2200px and 3000px, so text never looks tiny |

### Step 1. Test on your computer first

1. Open a terminal in your Quizmo folder (the one with `index.html`).
2. Run `python3 -m http.server 5500` (on Windows try `py -m http.server 5500`).
3. Open http://localhost:5500 and sign in.
4. Check these, then press Ctrl+C in the terminal:
   - Home, **My decks**, a deck with subdecks, and a deck with cards all look right.
   - **Study** works in Flashcards and Quiz (multiple choice and typed answers).
   - Resize the browser window narrow and wide, or press F12 and click the device icon to try a phone and a tablet. Nothing should scroll sideways.

### Step 2. Make a safety copy (recommended)

In a terminal inside your Quizmo folder:

```
git checkout -b ui-refresh
```

This keeps the working site on `main` while you prepare the change. GitHub Pages only publishes `main`, so nothing goes live yet.

### Step 3. Replace the files

Copy these four files from the update into your Quizmo folder, replacing the old ones:

- `index.html`
- `style.css`
- `script.js`
- `deployment.md`

Leave `config.js`, `.gitignore`, `.nojekyll` and the `supabase` folder as they are.

### Step 4. Commit and publish

```
git add .
git status
```

`git status` should list only the four files above as modified. If `config.js` appears, it means it was changed. Check that it still has your Supabase values.

Then:

```
git commit -m "Redesign UI and make layout responsive"
git checkout main
git merge ui-refresh
git push
```

If you skipped Step 2 and are already on `main`, run only the `git commit` and `git push` lines.

### Step 5. Wait for GitHub Pages, then refresh

1. In your repository click **Actions**. Wait for the latest "pages build and deployment" run to turn green (1 to 2 minutes).
2. Open your site and hard refresh: **Ctrl+Shift+R** (Windows and Linux) or **Cmd+Shift+R** (Mac).
3. On a phone, close the tab and open the site again. If it still looks old, clear the site data in the browser settings.

Browsers keep old copies of `style.css` and `script.js`. That is why `index.html` now links them as `style.css?v=2` and `script.js?v=2`. **Next time you change either file, raise the number** (`?v=3`, `?v=4`, and so on) so visitors get the new version straight away.

### Step 6. Check the live site

1. Sign in and confirm your decks and cards are all there.
2. Open the site on your phone: open the menu, create a deck, add a card, start a Quiz.
3. Open it on a tablet or a wide monitor if you have one.
4. Press Tab on the keyboard. A white outline should move through buttons and decks.

### If something looks wrong: go back

To undo the redesign and return to the previous version:

```
git log --oneline
git revert HEAD
git push
```

`git revert HEAD` adds a new commit that undoes the last one, so you lose no history. Wait 1 to 2 minutes, then hard refresh.

---

## Keeping the project alive and backed up

- **Pausing:** a free project pauses after 1 week without activity. Signing in at least once a week avoids it. If it pauses, open the Supabase dashboard, open the project, and click **Restore project**.
- **Backups:** the free plan has no automatic backups. Keep your original notes and the JSON your AI generated. You can also open **Table Editor**, pick a table, and export it as CSV.
- **Deleting your data:** deleting a deck in the app removes its subdecks and cards from the database too.

## Troubleshooting

| Problem | Fix |
|---|---|
| The page says "Welcome back" but nothing works, or no login screen appears | `config.js` is empty or has a typo. Both values must be filled in, inside quotes. |
| `Invalid API key` | You pasted the wrong key or added spaces. Copy the publishable key again from **Connect**. |
| `relation "public.decks" does not exist` | Step 2 was not run. Run `schema.sql`. |
| `permission denied for table decks` | In Supabase **SQL Editor**, run the grants below. This fixes table privileges without changing your data or RLS policies. |
| `new row violates row-level security policy` | You are not signed in, or the schema was edited. Sign out, sign in, and rerun a fresh `schema.sql` on a new project if it persists. |
| Confirmation email never arrives | Check spam. The built-in sender has strict limits. Turn **Confirm email** off (Step 3) or add custom SMTP under **Authentication**, **Emails**. |
| Email link opens a blank page or the wrong site | Redirect URLs from Step 8 are missing or have a typo. Include the trailing `/**`. |
| GitHub Pages shows 404 | Check Step 7: branch `main`, folder `/ (root)`, and that `index.html` is at the top level of the repo, not inside another folder. |
| "Could not load your decks" | The project may be paused. Restore it in the Supabase dashboard, then click Try again. |
| Changes do not show on the live site | Wait 2 minutes and hard refresh. Confirm `git push` finished without errors. |

For `permission denied for table decks`, run:

```sql
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.decks, public.cards to authenticated;
```

## Security checklist

- `config.js` contains only the project URL and the publishable key.
- RLS is enabled on both tables (Table Editor shows no warning).
- No `sb_secret_...`, `service_role` key or database password is anywhere in the repo. If you ever committed one by mistake, rotate it in **Project Settings**, **API Keys** right away.

## Deploying the UI/UX update (redesign)

This update changes how Quizmo looks and behaves on screen. It does **not** change your database, your login setup or your Supabase project.

**What changed**

| File | Change |
|---|---|
| `style.css` | Rewritten: calm dark theme, no glow or neon colors, layout that adapts to phones, tablets, laptops and large monitors |
| `script.js` | Screen markup only: SVG icons instead of emoji, keyboard access, dialogs that trap focus and close with Esc, mobile menu with a dimmed backdrop, new study layout. The Supabase code is untouched. |
| `index.html` | New page title and description, theme color, icon, `?v=2` on the two file links (see Step 5) |
| `deployment.md` | This guide |

**What does not change**

- `config.js`: keep your own file. Do not replace it. It already holds your Supabase URL and publishable key.
- `supabase/schema.sql`: do not run it again. No tables or policies changed.
- Your decks and cards are safe. Old deck colors are converted to the new softer colors on screen only, nothing is rewritten in the database.

**Screen sizes the layout is built for**

| Screen | Width | Layout |
|---|---|---|
| Phone | under 600px | Menu button opens a side drawer. Dialogs slide up from the bottom. Study buttons stay at the bottom of the screen. |
| Tablet portrait | 600 to 860px | Drawer menu, two or more deck columns |
| Tablet landscape, small laptop | 861 to 1199px | Narrow sidebar always visible |
| Desktop | 1200 to 1599px | Full sidebar, content centered up to 78rem |
| Large monitor | 1600px and up | Everything scales up in steps at 1600px, 2200px and 3000px, so text never looks tiny |

### Step 1. Test on your computer first

1. Open a terminal in your Quizmo folder (the one with `index.html`).
2. Run `python3 -m http.server 5500` (on Windows try `py -m http.server 5500`).
3. Open http://localhost:5500 and sign in.
4. Check these, then press Ctrl+C in the terminal:
   - Home, **My decks**, a deck with subdecks, and a deck with cards all look right.
   - **Study** works in Flashcards and Quiz (multiple choice and typed answers).
   - Resize the browser window narrow and wide, or press F12 and click the device icon to try a phone and a tablet. Nothing should scroll sideways.

### Step 2. Make a safety copy (recommended)

In a terminal inside your Quizmo folder:

```
git checkout -b ui-refresh
```

This keeps the working site on `main` while you prepare the change. GitHub Pages only publishes `main`, so nothing goes live yet.

### Step 3. Replace the files

Copy these four files from the update into your Quizmo folder, replacing the old ones:

- `index.html`
- `style.css`
- `script.js`
- `deployment.md`

Leave `config.js`, `.gitignore`, `.nojekyll` and the `supabase` folder as they are.

### Step 4. Commit and publish

```
git add .
git status
```

`git status` should list only the four files above as modified. If `config.js` appears, it means it was changed. Check that it still has your Supabase values.

Then:

```
git commit -m "Redesign UI and make layout responsive"
git checkout main
git merge ui-refresh
git push
```

If you skipped Step 2 and are already on `main`, run only the `git commit` and `git push` lines.

### Step 5. Wait for GitHub Pages, then refresh

1. In your repository click **Actions**. Wait for the latest "pages build and deployment" run to turn green (1 to 2 minutes).
2. Open your site and hard refresh: **Ctrl+Shift+R** (Windows and Linux) or **Cmd+Shift+R** (Mac).
3. On a phone, close the tab and open the site again. If it still looks old, clear the site data in the browser settings.

Browsers keep old copies of `style.css` and `script.js`. That is why `index.html` now links them as `style.css?v=2` and `script.js?v=2`. **Next time you change either file, raise the number** (`?v=3`, `?v=4`, and so on) so visitors get the new version straight away.

### Step 6. Check the live site

1. Sign in and confirm your decks and cards are all there.
2. Open the site on your phone: open the menu, create a deck, add a card, start a Quiz.
3. Open it on a tablet or a wide monitor if you have one.
4. Press Tab on the keyboard. A white outline should move through buttons and decks.

### If something looks wrong: go back

To undo the redesign and return to the previous version:

```
git log --oneline
git revert HEAD
git push
```

`git revert HEAD` adds a new commit that undoes the last one, so you lose no history. Wait 1 to 2 minutes, then hard refresh.

---

## Deploying the memory update (progress, sounds, particles)

This update makes Quizmo remember how well you know every card, and adds a sound and green particles when you answer correctly.

**How study rounds work**

- Press **Study** and pick a deck. Quizmo automatically selects a round based on how many cards still need work: about 20% of those cards, with a minimum of 5 and a maximum of 20 (or all remaining cards if fewer than 5).
- Forgotten and Learning cards are prioritized; new cards fill the remaining places. As cards are mastered, Quizmo recalculates the round size from the remaining cards.
- When a round ends you see a summary: accuracy, how many cards you newly mastered, a progress ring for the whole deck, and the cards you just studied with their new labels. Press **Next round** to continue or **Finish** to stop.
- Rounds keep coming until every card in the deck is mastered. Then you get the "Every card mastered" screen.
- A card needs 3 right answers in a row to be mastered, so each card usually comes back in 3 different rounds. A wrong answer sends the card to the back of the same round.
- If everything is already mastered, Quizmo says so and offers **Review anyway**, which runs a random review round.
- **Practice weak spots** on a deck page uses the same rounds, but only with the cards that need work.

**How memory works**

| Label | Meaning |
|---|---|
| New | You have never answered this card. |
| Learning | You have answered it, but not 3 times right in a row yet. |
| Forgotten | You knew it before but your last answer was wrong, or you mastered it and have not reviewed it for 14 days. |
| Mastered | 3 right answers in a row, and reviewed within the last 14 days. |

- Every deck page has a **Memory** panel: a bar with the four counts and the percent mastered.
- **Often missed** lists the cards you miss most (missed at least twice, and wrong in at least a third of your tries). **Practice weak spots** starts a quiz with only those cards and your Forgotten cards.
- Deck tiles show a progress ring. A gold trophy replaces it when every card in the deck is mastered. A deck counts its subdecks too.
- Each card shows its label in the card list and above the question while you study. At the end of a round you see your accuracy, how many cards you newly mastered, and which ones to look at again.
- A correct answer plays a short chime and bursts green particles from the answer. Mastering a card, and clearing a round, play a longer chime with a bigger burst. Particles are skipped for people who turned on "reduce motion" in their device. The speaker button at the top of the study screen turns sound off and on (it remembers your choice). Phones only play sound after you have tapped something, which answering a card always does.

**What changed**

| File | Change |
|---|---|
| `script.js` | Memory tracking, automatic round sizing and card selection, sound, particles, new study summary |
| `style.css` | Styles for the labels, Memory panel, rings and summary |
| `index.html` | Cache number raised to `?v=4` |
| `supabase/card-stats.sql` | New. Creates the `card_stats` table. |
| `supabase/schema.sql` | Now also creates `card_stats` (only matters for a new project) |
| `deployment.md` | This guide |

Your decks, cards and `config.js` do not change.

### Step 1. Add the memory table in Supabase

1. In Supabase open **SQL Editor**, then **New query**.
2. Open `supabase/card-stats.sql` from this folder, copy everything and paste it in.
3. Click **Run**. You should see "Success. No rows returned".
4. Open **Table Editor**. You should see `card_stats` with no RLS warning.

Do this before or right after Step 3. Do **not** run `schema.sql` again on your existing project.

If you skip this step, Quizmo still works and still remembers your progress, but only in the browser you used. It will not sync to your other devices. Open the browser console (F12) to see a note saying so. Once you run the SQL later, progress saved in each browser is uploaded the next time you sign in there.

### Step 2. Test on your computer

1. Run `python3 -m http.server 5500` in the Quizmo folder and open http://localhost:5500 (on Windows try `py -m http.server 5500`).
2. Sign in, open a deck, press **Study deck**, then **Quiz**, and answer a card correctly. Quizmo should automatically choose a round. You should hear a chime and see green particles.
3. Go back to the deck page. The **Memory** panel should show your progress.
4. In Supabase **Table Editor**, open `card_stats`. There should be a row for the card you answered.

### Step 3. Publish

Copy the changed files into your Quizmo folder, replacing the old ones: `index.html`, `style.css`, `script.js`, `deployment.md`, `supabase/schema.sql` and the new `supabase/card-stats.sql`. Then:

```
git add .
git status
git commit -m "Add card memory, sounds and particles"
git push
```

`git status` should list only those files. Wait 1 to 2 minutes for GitHub Pages, then hard refresh with **Ctrl+Shift+R** (the new `?v=4` makes browsers fetch the new files).

### Step 4. Check the live site

1. Sign in, study a few cards, then open the deck page and look at the Memory panel.
2. Open the site on your phone. The same progress should appear (this proves the sync works).
3. Turn your phone's silent switch off and check the sound.

### Going back

To undo this update: `git revert HEAD` then `git push`. The `card_stats` table can stay. The older version simply ignores it. To remove all remembered progress for good, run `drop table public.card_stats;` in the SQL Editor.

---

## Keeping the project alive and backed up

- **Pausing:** a free project pauses after 1 week without activity. Signing in at least once a week avoids it. If it pauses, open the Supabase dashboard, open the project, and click **Restore project**.
- **Backups:** the free plan has no automatic backups. Keep your original notes and the JSON your AI generated. You can also open **Table Editor**, pick a table, and export it as CSV.
- **Deleting your data:** deleting a deck in the app removes its subdecks and cards from the database too.

## Troubleshooting

| Problem | Fix |
|---|---|
| The page says "Welcome back" but nothing works, or no login screen appears | `config.js` is empty or has a typo. Both values must be filled in, inside quotes. |
| `Invalid API key` | You pasted the wrong key or added spaces. Copy the publishable key again from **Connect**. |
| `relation "public.decks" does not exist` | Step 2 was not run. Run `schema.sql`. |
| `permission denied for table decks` | In Supabase **SQL Editor**, run the grants below. This fixes table privileges without changing your data or RLS policies. |
| `new row violates row-level security policy` | You are not signed in, or the schema was edited. Sign out, sign in, and rerun a fresh `schema.sql` on a new project if it persists. |
| Confirmation email never arrives | Check spam. The built-in sender has strict limits. Turn **Confirm email** off (Step 3) or add custom SMTP under **Authentication**, **Emails**. |
| Email link opens a blank page or the wrong site | Redirect URLs from Step 8 are missing or have a typo. Include the trailing `/**`. |
| GitHub Pages shows 404 | Check Step 7: branch `main`, folder `/ (root)`, and that `index.html` is at the top level of the repo, not inside another folder. |
| "Could not load your decks" | The project may be paused. Restore it in the Supabase dashboard, then click Try again. |
| Changes do not show on the live site | Wait 2 minutes and hard refresh. Confirm `git push` finished without errors. |
| Progress is not syncing between devices, and the console says to run `card-stats.sql` | The `card_stats` table does not exist yet. Run `supabase/card-stats.sql` (memory update, Step 1), then sign in again. |
| No sound | The speaker button on the study screen is off, the phone is on silent, or the browser tab is muted. Tap the speaker button to turn it on. |

For `permission denied for table decks`, run:

```sql
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.decks, public.cards to authenticated;
```

## Security checklist

- `config.js` contains only the project URL and the publishable key.
- RLS is enabled on both tables (Table Editor shows no warning).
- No `sb_secret_...`, `service_role` key or database password is anywhere in the repo. If you ever committed one by mistake, rotate it in **Project Settings**, **API Keys** right away.
