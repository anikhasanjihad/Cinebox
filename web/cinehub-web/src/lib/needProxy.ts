import {load, save} from './storage';

// The website never sends video through a proxy. A stream whose server refuses direct browser playback
// (CORS / hotlink / Referer / User-Agent needed) can not play here, so its host is remembered as inactive for a
// day and that stream is left out of the server list next time instead of failing again.
const KEY = 'needProxyHosts';
const TTL_MS = 24 * 60 * 60 * 1000;

const hostOf = (u: string) => { try { return new URL(u).host; } catch { return ''; } };
const read = (): Record<string, number> => {
  const now = Date.now();
  const all = load<Record<string, number>>(KEY, {});
  return Object.fromEntries(Object.entries(all).filter(([, t]) => typeof t === 'number' && now - t < TTL_MS));
};

export const markNeedsProxy = (link: string) => {
  const host = hostOf(link);
  if (host) save(KEY, {...read(), [host]: Date.now()});
};

/** True when this stream cannot play in a browser without a proxy (plain http, or a host that already failed). */
export const needsProxy = (link: string): boolean => !/^https:/i.test(link) || hostOf(link) in read();
