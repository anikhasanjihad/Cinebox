import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Text, View} from 'react-native';
import Svg, {Path, Rect} from 'react-native-svg';
import qrcode from 'qrcode-generator';
import {TVFocusable} from './tv';
import {appScheme} from '../lib/socialAuth';
import {
  createTvLogin,
  finishTvLogin,
  formatTvCode,
  pollTvLogin,
  tvLoginUri,
  type TvLoginSession,
} from '../lib/tvLogin';

const POLL_MS = 2000;
const REFRESH_MS = 9 * 60 * 1000; // codes live 10 minutes; swap a minute early

const QrCode = ({value, size}: {value: string; size: number}) => {
  const {d, count} = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let path = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          path += `M${c} ${r}h1v1h-1z`;
        }
      }
    }
    return {d: path, count: n};
  }, [value]);
  const quiet = 2;
  const total = count + quiet * 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
      <Rect x={0} y={0} width={total} height={total} fill="#fff" />
      <Path d={d} fill="#000" transform={`translate(${quiet} ${quiet})`} />
    </Svg>
  );
};

/** TV sign-in: show a QR code; the phone scans it and signs this TV in. */
export default function TvQrLogin() {
  const [session, setSession] = useState<TvLoginSession | null>(null);
  const [error, setError] = useState('');
  const [finishing, setFinishing] = useState(false);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    setError('');
    setSession(null);
    try {
      const s = await createTvLogin();
      if (alive.current) {
        setSession(s);
      }
    } catch (e) {
      if (alive.current) {
        setError(e instanceof Error ? e.message : 'Could not get a code.');
      }
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void refresh();
    return () => {
      alive.current = false;
    };
  }, [refresh]);

  // keep asking until the phone approves
  useEffect(() => {
    if (!session || finishing) {
      return;
    }
    let stopped = false;
    const timer = setInterval(async () => {
      const res = await pollTvLogin(session);
      if (stopped) {
        return;
      }
      if (res.status === 'approved') {
        stopped = true;
        clearInterval(timer);
        setFinishing(true);
        try {
          await finishTvLogin(res.token_hash);
        } catch (e) {
          if (alive.current) {
            setFinishing(false);
            setError(e instanceof Error ? e.message : 'Sign-in failed. Try a new code.');
            void refresh();
          }
        }
      } else if (res.status === 'expired' || res.status === 'invalid') {
        stopped = true;
        clearInterval(timer);
        void refresh();
      }
    }, POLL_MS);
    const renew = setTimeout(() => {
      stopped = true;
      void refresh();
    }, REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
      clearTimeout(renew);
    };
  }, [session, finishing, refresh]);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        marginBottom: 18,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.06)',
      }}>
      <View
        style={{
          width: 176,
          height: 176,
          borderRadius: 12,
          overflow: 'hidden',
          backgroundColor: '#fff',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {session && !finishing ? (
          <QrCode value={tvLoginUri(appScheme(), session.code)} size={176} />
        ) : (
          <ActivityIndicator color="#E50914" size="large" />
        )}
      </View>
      <View style={{flex: 1, marginLeft: 20}}>
        <Text style={{color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 6}}>
          {finishing ? 'Signing you in…' : 'Sign in with your phone'}
        </Text>
        <Text style={{color: 'rgba(255,255,255,0.7)', fontSize: 15, lineHeight: 21}}>
          Open CineHub on your phone, go to Profile → “Sign in on a TV”, and scan this code.
        </Text>
        {session && !finishing && (
          <Text style={{color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: 3, marginTop: 10}}>
            {formatTvCode(session.code)}
          </Text>
        )}
        {!!error && <Text style={{color: '#ff6b73', fontSize: 13, marginTop: 8}}>{error}</Text>}
        <TVFocusable
          onPress={() => void refresh()}
          borderRadius={10}
          style={{
            alignSelf: 'flex-start',
            marginTop: 12,
            paddingVertical: 8,
            paddingHorizontal: 16,
            borderRadius: 10,
            backgroundColor: 'rgba(255,255,255,0.12)',
          }}>
          <Text style={{color: '#fff', fontSize: 14, fontWeight: '600'}}>New code</Text>
        </TVFocusable>
      </View>
    </View>
  );
}
