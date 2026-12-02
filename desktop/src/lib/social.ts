import {supabase} from './supabase';

export type SocialProvider = 'google' | 'discord' | 'facebook';

/** Hosted Telegram page (web/telegram-login). Empty = Telegram button hidden. */
export const TELEGRAM_LOGIN_URL: string = (import.meta.env.VITE_TELEGRAM_LOGIN_URL as string | undefined) || '';

/** The app's own origin. Add it to Supabase → Auth → URL Configuration → Redirect URLs. */
export const appOrigin = () => `${window.location.origin}/`;

export const signInWithProvider = async (provider: SocialProvider) => {
  const {error} = await supabase.auth.signInWithOAuth({provider, options: {redirectTo: appOrigin()}});
  if (error) throw error;
};

export const signInWithTelegram = () => {
  if (!TELEGRAM_LOGIN_URL) throw new Error('Telegram login is not set up yet.');
  const sep = TELEGRAM_LOGIN_URL.includes('?') ? '&' : '?';
  window.location.href = `${TELEGRAM_LOGIN_URL}${sep}redirect=${encodeURIComponent(appOrigin())}`;
};

/** Finishes a Telegram sign-in when the hosted page sends the user back with ?tg_token_hash=. */
export const completeTelegramSignIn = async () => {
  const q = new URLSearchParams(window.location.search);
  const hash = q.get('tg_token_hash');
  if (!hash) return;
  window.history.replaceState({}, '', window.location.pathname + window.location.hash);
  await supabase.auth.verifyOtp({token_hash: hash, type: 'magiclink'});
};
