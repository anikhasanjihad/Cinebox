# CineHub login setup (Supabase, social login, Telegram, TV QR)

Do these once. Project URL used by the app: `https://brggwbhrdxozibqesbpu.supabase.co`
(`<project>` below = `brggwbhrdxozibqesbpu`).

> If a login button shows *"... sign-in is not turned on yet"*, that provider is still off in step 3.

## 1. Database
Supabase → **SQL Editor** → run these files in order (each one is safe to run again):
1. `supabase/schema.sql` / `RUN_THIS_ONCE.sql` / `migration-v2.sql` / `v3` (if you have not yet)
2. `supabase/migration-v4.sql` – profile photo + social avatar
3. `supabase/migration-v5-tv-login.sql` – **TV QR login**

## 2. Redirect URLs
Supabase → **Authentication → URL Configuration → Redirect URLs** → add every line:
```
com.cinehub://auth-callback
cinehubapp://auth-callback
tauri://localhost/
http://tauri.localhost/
https://tauri.localhost/
http://localhost:1420/
http://127.0.0.1:53682/
http://127.0.0.1:53683/
http://127.0.0.1:53684/
```
Without these the browser sends the user back to the wrong place and login "does nothing".

## 3. Google / Discord / Facebook
Supabase → **Authentication → Providers**. Each provider shows a *Callback URL*:
`https://<project>.supabase.co/auth/v1/callback` – paste it into the provider's console, then paste the provider's Client ID + Secret into Supabase and switch it **on**.

| Provider | Console | What to create |
|---|---|---|
| Google | console.cloud.google.com → APIs & Services → Credentials | OAuth client ID, type **Web application**. Authorized redirect URI = callback URL. (Configure the consent screen first.) |
| Discord | discord.com/developers/applications → New Application → OAuth2 | Add the callback URL under *Redirects*. Copy Client ID + Client Secret. |
| Facebook | developers.facebook.com → My Apps → Create App → Facebook Login | Valid OAuth Redirect URI = callback URL. App ID = Client ID, App Secret = Secret. Set the app to **Live** or only testers can log in. |

Quick check: open `https://<project>.supabase.co/auth/v1/settings` with the `apikey` header
(or just tap the button in the app) – providers that are off show `false` under `external`.

## 4. Telegram login
Telegram is not built into Supabase, so CineHub uses the Telegram Login Widget + the `telegram-auth` edge function.

1. **Create a bot**: Telegram → `@BotFather` → `/newbot` → pick name + username (ends in `bot`). Copy the **bot token**.
2. **Set the domain**: `@BotFather` → `/setdomain` → choose your bot → send `anikhasanjihad.github.io` (the host of the page in step 5, no `https://`).
3. **Deploy the function** (needs the [Supabase CLI](https://supabase.com/docs/guides/cli), once: `supabase login`, `supabase link --project-ref brggwbhrdxozibqesbpu`):
   ```bash
   supabase secrets set TELEGRAM_BOT_TOKEN=123456:ABC-your-token
   supabase functions deploy telegram-auth --no-verify-jwt
   ```
4. **Edit the page**: in `web/telegram-login/index.html` change `BOT_USERNAME = 'YOUR_BOT_USERNAME'` to your bot's username (without `@`).
5. **Host the page** (HTTPS is required). Easiest = GitHub Pages: repo → **Settings → Pages → Deploy from a branch → `main` / `(root)`**. The page is then at
   `https://anikhasanjihad.github.io/Cinebox/web/telegram-login/`
6. **Tell the builds about it**: repo → **Settings → Secrets and variables → Actions → Variables → New repository variable**
   `TELEGRAM_LOGIN_URL` = `https://anikhasanjihad.github.io/Cinebox/web/telegram-login/`
   Then re-run the APK / desktop workflows. (Local builds: `TELEGRAM_LOGIN_URL=... npm run android`, desktop: `VITE_TELEGRAM_LOGIN_URL=...`.)
   Until this is set, the Telegram button stays hidden.

## 5. TV login with QR code (phone signs the TV in)
1. Run `supabase/migration-v5-tv-login.sql` (step 1).
2. Deploy the approval function (no secrets needed):
   ```bash
   supabase functions deploy tv-approve --no-verify-jwt
   ```
3. **On the TV**: open CineHub → Sign In screen shows a QR code and a code like `AB12-CD34`.
4. **On the phone** (already signed in): **Profile → Sign in on a TV** → scan the QR (or type the code) → *Sign in TV*.
   Scanning with the normal camera also works: it opens the CineHub app and asks to confirm.
5. The TV signs in within ~2 seconds. Codes expire after 10 minutes; the TV refreshes them itself.

How it stays safe: the TV keeps a secret that never leaves it (the database only stores its hash); the phone must be signed in and must confirm; the one-time token is handed to the TV once and then deleted.

## Notes
* Profile photos are stored **only on the device**. Google/Discord/Facebook pictures are used until a local photo is chosen.
* Desktop sign-in opens your **system browser** (Google blocks embedded windows). A tiny local server in `desktop/src-tauri/src/oauth.rs` listens on `127.0.0.1:53682-53684`, so those 3 URLs must be in the Redirect URLs list (step 2).
