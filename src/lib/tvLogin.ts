import {Alert} from 'react-native';
import * as Crypto from 'expo-crypto';
import {supabase} from './supabase';

/** Link the TV shows as a QR code. Opens the phone app if scanned with the normal camera. */
export const tvLoginUri = (scheme: string, code: string) => `${scheme}://tv-login?code=${code}`;

export const formatTvCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Accepts a scanned link or a typed code ("ABCD-1234") and returns the clean 8-character code. */
export const parseTvCode = (text: string): string | null => {
  const m = /tv-login\?code=([0-9A-Za-z-]+)/.exec(text);
  const clean = (m ? m[1] : text).replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  return /^[0-9A-F]{8}$/.test(clean) ? clean : null;
};

const randomSecret = (): string =>
  Array.from(Crypto.getRandomBytes(24), b => b.toString(16).padStart(2, '0')).join('');

export interface TvLoginSession {
  code: string;
  secret: string;
}

/** TV: get a new code. Only a hash of `secret` is stored in the database. */
export const createTvLogin = async (): Promise<TvLoginSession> => {
  const secret = randomSecret();
  const {data, error} = await supabase.rpc('tv_login_create', {p_secret: secret});
  if (error || typeof data !== 'string') {
    throw new Error(error?.message || 'Could not get a TV code. Is supabase/migration-v5-tv-login.sql installed?');
  }
  return {code: data, secret};
};

export type TvPoll = {status: 'pending' | 'expired' | 'invalid'} | {status: 'approved'; token_hash: string};

/** TV: has the phone approved yet? */
export const pollTvLogin = async (s: TvLoginSession): Promise<TvPoll> => {
  const {data, error} = await supabase.rpc('tv_login_poll', {p_code: s.code, p_secret: s.secret});
  if (error || !data) {
    return {status: 'pending'};
  }
  return data as TvPoll;
};

/** TV: turn the one-time token into a normal session. */
export const finishTvLogin = async (tokenHash: string): Promise<void> => {
  const {error} = await supabase.auth.verifyOtp({token_hash: tokenHash, type: 'magiclink'});
  if (error) {
    throw error;
  }
};

/** Phone (signed in): approve the TV that shows this code. */
export const approveTvLogin = async (code: string): Promise<void> => {
  const {error} = await supabase.functions.invoke('tv-approve', {body: {code}});
  if (!error) {
    return;
  }
  let message = 'Could not sign in the TV. Check your connection and try again.';
  try {
    const res = (error as {context?: Response}).context;
    const j = res ? ((await res.json()) as {error?: string}) : null;
    if (j?.error) {
      message = j.error;
    }
  } catch {
    // keep the generic message
  }
  throw new Error(message);
};

/** Phone: the TV's QR was scanned with the normal camera and opened the app. */
export const handleTvLinkUrl = async (url: string): Promise<void> => {
  const code = parseTvCode(url);
  if (!code) {
    return;
  }
  const {data} = await supabase.auth.getSession();
  if (!data.session) {
    Alert.alert('Sign in first', 'Sign in on this phone, then scan the TV code again.');
    return;
  }
  Alert.alert('Sign in on your TV?', `Only continue if you are looking at the code ${formatTvCode(code)} on your TV.`, [
    {text: 'Cancel', style: 'cancel'},
    {
      text: 'Sign in TV',
      onPress: () => {
        approveTvLogin(code)
          .then(() => Alert.alert('Done', 'Your TV is signed in.'))
          .catch(e => Alert.alert('Could not sign in TV', e instanceof Error ? e.message : String(e)));
      },
    },
  ]);
};
