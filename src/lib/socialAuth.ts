import {Linking} from 'react-native';
import Constants from 'expo-constants';
import {supabase} from './supabase';
import {handleTvLinkUrl} from './tvLogin';


const scheme = (): string => {
  const s = Constants.expoConfig?.scheme;
  return (Array.isArray(s) ? s[0] : s) || 'com.cinehub';
};

/** Where providers send the user back to. Add this to Supabase → Auth → URL Configuration. */
export const redirectUrl = () => `${scheme()}://auth-callback`;

/** The app's own link scheme, e.g. `com.cinehub`. */
export const appScheme = scheme;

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

/** Handles the deep link the browser sends back after an email link (confirm / reset). */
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
