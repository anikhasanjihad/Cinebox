# Social login & profile setup (do once)

## 1. Database
Supabase → SQL Editor → run `supabase/migration-v4.sql`.

## 2. Redirect URLs
Supabase → Authentication → URL Configuration → **Redirect URLs**, add:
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

## 3. Providers (Supabase → Authentication → Providers)
Each provider gives you a **callback URL** like `https://<project>.supabase.co/auth/v1/callback`. Paste that into the provider's console.

| Provider | Where to get Client ID / Secret |
|---|---|
| Google | console.cloud.google.com → APIs & Services → Credentials → OAuth client (Web application) |
| Discord | discord.com/developers/applications → OAuth2 |
| Facebook | developers.facebook.com → My Apps → Facebook Login |

Paste ID + Secret into Supabase and enable the provider.

## 4. Telegram
1. Talk to @BotFather → `/newbot` → copy the bot token. Then `/setdomain` → your hosted page's domain.
2. `supabase secrets set TELEGRAM_BOT_TOKEN=<token>`
3. `supabase functions deploy telegram-auth --no-verify-jwt`
4. Edit `BOT_USERNAME` in `web/telegram-login/index.html` and host the folder (GitHub Pages works, HTTPS required).
5. Build the app with `TELEGRAM_LOGIN_URL=https://<your-pages-url>/telegram-login/` (APK) and `VITE_TELEGRAM_LOGIN_URL=...` (desktop). Without it the Telegram button stays hidden.

## Notes
* Profile photos are stored **only on the device** (mobile app folder / desktop localStorage). Google/Discord/Facebook pictures are used until a local photo is chosen.
* Desktop sign-in opens your **system browser** (Google blocks embedded windows). A tiny local server in `desktop/src-tauri/src/oauth.rs` listens on 127.0.0.1:53682-53684 to catch the redirect, so those 3 URLs must be in the Redirect URLs list above.
