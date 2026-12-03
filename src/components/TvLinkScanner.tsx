import React, {useEffect, useRef, useState} from 'react';
import {AppState, Linking, TextInput, View} from 'react-native';
import {CameraView, useCameraPermissions} from 'expo-camera';
import {useM3Colors} from '../theme/M3PaletteContext';
import AppText from './ui/Text';
import Button from './ui/Button';
import MaterialDialogSurface from './ui/MaterialDialogSurface';
import {approveTvLogin, formatTvCode, parseTvCode} from '../lib/tvLogin';

type Step = 'scan' | 'confirm' | 'working' | 'done';

/** Phone: scan the QR on the TV (or type its code) to sign that TV in with this account. */
export default function TvLinkScanner({onClose}: {onClose: () => void}) {
  const colors = useM3Colors();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [step, setStep] = useState<Step>('scan');
  const [code, setCode] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [cameraError, setCameraError] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') {
        void getPermission();
      }
    });
    return () => sub.remove();
  }, [getPermission]);

  const picked = (c: string) => {
    setCode(c);
    setError('');
    setStep('confirm');
  };

  const approve = async () => {
    setStep('working');
    setError('');
    try {
      await approveTvLogin(code);
      setStep('done');
    } catch (e) {
      locked.current = false;
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setStep('scan');
    }
  };

  const muted = {color: colors.onSurfaceVariant};
  return (
    <MaterialDialogSurface visible onDismiss={onClose} style={{width: 340}}>
      <View style={{gap: 16}}>
        <AppText role="titleLarge" style={{color: colors.onSurface}}>
          Sign in on a TV
        </AppText>

        {step === 'scan' && (
          <>
            <AppText role="bodyMedium" style={muted}>
              Open CineHub on your TV and scan the QR code on its sign-in screen.
            </AppText>
            {permission?.granted && !cameraError ? (
              <CameraView
                style={{height: 240, width: '100%', borderRadius: 16, overflow: 'hidden'}}
                facing="back"
                onMountError={() => setCameraError(true)}
                barcodeScannerSettings={{barcodeTypes: ['qr']}}
                onBarcodeScanned={({data}) => {
                  const c = parseTvCode(data);
                  if (c && !locked.current) {
                    locked.current = true;
                    picked(c);
                  }
                }}
              />
            ) : (
              <Button onPress={() => (permission?.canAskAgain === false ? void Linking.openSettings() : void requestPermission())}>
                {permission?.canAskAgain === false ? 'Open settings' : 'Allow camera'}
              </Button>
            )}
            <AppText role="bodySmall" style={muted}>
              No camera? Type the code shown on the TV:
            </AppText>
            <TextInput
              value={typed}
              onChangeText={setTyped}
              placeholder="ABCD-1234"
              placeholderTextColor={colors.onSurfaceVariant}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={9}
              onSubmitEditing={() => {
                const c = parseTvCode(typed);
                if (c) {
                  picked(c);
                } else {
                  setError('That code does not look right.');
                }
              }}
              style={{
                color: colors.onSurface,
                borderWidth: 1,
                borderColor: colors.outlineVariant ?? '#444',
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 10,
                fontSize: 18,
                letterSpacing: 2,
              }}
            />
          </>
        )}

        {step === 'confirm' && (
          <AppText role="bodyMedium" style={muted}>
            Sign in the TV that shows the code {formatTvCode(code)}? Only continue if you are looking at that code on your own TV.
          </AppText>
        )}
        {step === 'working' && (
          <AppText role="bodyMedium" style={muted}>
            Signing in your TV…
          </AppText>
        )}
        {step === 'done' && (
          <AppText role="bodyMedium" style={muted}>
            Done! Your TV is signed in. You can close this.
          </AppText>
        )}
        {!!error && (
          <AppText role="bodyMedium" style={{color: '#ff6b73'}}>
            {error}
          </AppText>
        )}

        <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 8}}>
          <Button variant="text" onPress={onClose}>
            {step === 'done' ? 'Close' : 'Cancel'}
          </Button>
          {step === 'confirm' && <Button onPress={() => void approve()}>Sign in TV</Button>}
        </View>
      </View>
    </MaterialDialogSurface>
  );
}
