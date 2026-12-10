import {beforeEach, describe, expect, it} from 'vitest';

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
};

import {markNeedsProxy, needsProxy} from '../src/lib/needProxy';

describe('needsProxy', () => {
  beforeEach(() => store.clear());

  it('rejects plain http streams', () => {
    expect(needsProxy('http://cdn.example.com/a.m3u8')).toBe(true);
  });

  it('accepts https streams from hosts that have not failed', () => {
    expect(needsProxy('https://cdn.example.com/a.m3u8')).toBe(false);
  });

  it('remembers a host that failed direct playback', () => {
    markNeedsProxy('https://blocked.example.com/x.m3u8');
    expect(needsProxy('https://blocked.example.com/y.mp4')).toBe(true);
    expect(needsProxy('https://other.example.com/y.mp4')).toBe(false);
  });

  it('forgets a host after a day', () => {
    store.set('needProxyHosts', JSON.stringify({'old.example.com': Date.now() - 25 * 3600 * 1000}));
    expect(needsProxy('https://old.example.com/a.m3u8')).toBe(false);
  });
});
