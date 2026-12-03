import {Linking} from 'react-native';
import Constants from 'expo-constants';
import {supabase, SUPABASE_KEY, SUPABASE_URL} from './supabase';
import {handleTvLinkUrl} from './tvLogin';

export type SocialProvider = 'google' | 'discord' | 'facebook';

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;

/** Hosted Telegram login page (see web/telegram-login). Empty = Telegram button hidden. */
export const TELEGRAM_LOGIN_URL = String(extra.telegramLoginUrl || '').trim();

const scheme = (): string => {
  const s = Constants.expoConfig?.scheme;
  return (Array.isArray(s) ? s[0] : s) || 'com.cinehub';
};

/** Where providers send the user back to. Add this to Supabase → Auth → URL Configuration. */
export const redirectUrl = () => `${scheme()}://auth-callback`;

/** The app's own link scheme, e.g. `com.cinehub`. */
export const appScheme = scheme;

const LABEL: Record<SocialProvider, string> = {google: 'Google', discord: 'Discord', facebook: 'Facebook'};

/** Which providers are switched on in Supabase (null = could not check, so just try). */
export const fetchEnabledProviders = async (): Promise<Record<string, boolean> | null> => {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {headers: {apikey: SUPABASE_KEY}});
    if (!r.ok) return null;
    const j = (await r.json()) as {external?: Record<string, boolean>};
    return j.external ?? null;
  } catch {
    return null;
  }
};

export const signInWithProvider = async (provider: SocialProvider): Promise<void> => {
  const on = await fetchEnabledProviders();
  if (on && on[provider] === false) {
    throw new Error(
      `${LABEL[provider]} sign-in is not turned on yet. In Supabase open Authentication > Providers > ${LABEL[provider]} and enable it.`,
    );
  }
  const {data, error} = await supabase.auth.signInWithOAuth({
    provider,
    options: {redirectTo: redirectUrl(), skipBrowserRedirect: true},
  });
  if (error || !data?.url) {
    throw new Error(error?.message || 'Could not start sign-in.');
  }
  await Linking.openURL(data.url);
};

export const signInWithTelegram = async (): Promise<void> => {
  if (!TELEGRAM_LOGIN_URL) {
    throw new Error('Telegram login is not set up yet.');
  }
  const url = `${TELEGRAM_LOGIN_URL}${TELEGRAM_LOGIN_URL.includes('?') ? '&' : '?'}redirect=${encodeURIComponent(redirectUrl())}`;
  await Linking.openURL(url);
};

const parseParams = (url: string): Record<string, string> => {
  const out: Record<string, string> = {};
  const raw = url.split('#')[1] ?? '';
  const query = url.split('#')[0].split('?')[1] ?? '';
  [query, raw].forEach(part =>
    part
      .split('&')
      .filter(Boolean)
      .forEach(kv => {
        const i = kv.indexOf('=');
        const k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
        const v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
        out[k] = v;
      }),
  );
  return out;
};

/** Handles the deep link the browser sends back after Google/Discord/Facebook/Telegram sign-in. */
export const handleAuthDeepLink = async (url: string | null): Promise<boolean> => {
  if (url && url.includes('tv-login')) {
    void handleTvLinkUrl(url);
    return true;
  }
  if (!url || !url.includes('auth-callback')) {
    return false;
  }
  const p = parseParams(url);
  try {
    if (p.access_token && p.refresh_token) {
      await supabase.auth.setSession({access_token: p.access_token, refresh_token: p.refresh_token});
      return true;
    }
    if (p.code) {
      await supabase.auth.exchangeCodeForSession(p.code);
      return true;
    }
    if (p.tg_token_hash) {
      const {error} = await supabase.auth.verifyOtp({token_hash: p.tg_token_hash, type: 'magiclink'});
      return !error;
    }
  } catch {
    return false;
  }
  return false;
};

export const listenForAuthLinks = (): (() => void) => {
  Linking.getInitialURL().then(u => void handleAuthDeepLink(u)).catch(() => {});
  const sub = Linking.addEventListener('url', e => void handleAuthDeepLink(e.url));
  return () => sub.remove();
};
