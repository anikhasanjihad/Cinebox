import React, {useCallback, useState} from 'react';
import {
  BackHandler,
  Image,
  Linking,
  ScrollView,
  Text,
  TextInput,
  ToastAndroid,
  View,
  StyleSheet,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {MaterialIcons} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {SettingsStackParamList} from '../../App';
import {TVFocusable, TVFocusGuide} from '../../components/tv';
import {isTV} from '../../lib/tv';
import {useM3Colors} from '../../theme/M3PaletteContext';
import useAuthStore from '../../lib/zustand/authStore';
import {showAppDialog} from '../../lib/zustand/appDialogStore';
import {clearManagedServers} from '../../lib/services/serverSync';
import {socialLinks} from '../../lib/constants';
import useLocalAvatar from '../../lib/localAvatar';
import LinearGradient from 'react-native-linear-gradient';
import TvLinkScanner from '../../components/TvLinkScanner';

type Props = NativeStackScreenProps<SettingsStackParamList, 'Profile'>;

const RED = '#E50914';
const AVATAR_COLORS = ['#E50914', '#F5A623', '#46D369', '#2D9CDB', '#9B51E0', '#EB5757', '#00B8A9', '#8A8A8A'];

export const Avatar = ({
  name,
  color,
  size = 64,
  uri,
}: {
  name?: string | null;
  color?: string | null;
  size?: number;
  /** local file or remote picture; falls back to the coloured letter */
  uri?: string | null;
}) => {
  const [failed, setFailed] = useState(false);
  const radius = size / 2;
  if (uri && !failed) {
    return (
      <Image
        source={{uri}}
        onError={() => setFailed(true)}
        style={{width: size, height: size, borderRadius: radius, backgroundColor: '#222', borderWidth: size > 60 ? 2 : 1.5, borderColor: 'rgba(255,255,255,0.22)'}}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        borderWidth: size > 60 ? 2 : 1.5,
        borderColor: 'rgba(255,255,255,0.22)',
        backgroundColor: color || RED,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{color: '#fff', fontSize: size * 0.46, fontWeight: '800'}}>
        {(name || '?').trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
};

/** Avatar of the signed-in user: local photo > social picture > letter. */
export const MyAvatar = ({size = 40}: {size?: number}) => {
  const profile = useAuthStore(st => st.profile);
  const user = useAuthStore(st => st.user);
  const localUri = useLocalAvatar(st => st.uri);
  return (
    <Avatar
      name={profile?.display_name || user?.email}
      color={profile?.avatar_color}
      uri={localUri || profile?.avatar_url}
      size={size}
    />
  );
};

const Profile = ({navigation}: Props) => {
  const colors = useM3Colors();
  const profile = useAuthStore(s => s.profile);
  const user = useAuthStore(s => s.user);
  const isAdmin = useAuthStore(s => s.isAdmin);
  const updateProfile = useAuthStore(s => s.updateProfile);
  const signOut = useAuthStore(s => s.signOut);

  const [name, setName] = useState(profile?.display_name ?? '');
  const [saving, setSaving] = useState(false);
  const localUri = useLocalAvatar(st => st.uri);
  const pickPhoto = useLocalAvatar(st => st.pick);
  const removePhoto = useLocalAvatar(st => st.remove);

  useFocusEffect(
    useCallback(() => {
      if (!isTV) {
        return;
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true;
      });
      return () => sub.remove();
    }, [navigation]),
  );

  const color = profile?.avatar_color || RED;
  const dirty = name.trim() !== (profile?.display_name ?? '') && name.trim().length > 0;

  const saveName = async () => {
    setSaving(true);
    try {
      await updateProfile({display_name: name.trim()});
      ToastAndroid.show('Profile updated', ToastAndroid.SHORT);
    } catch (e) {
      ToastAndroid.show(e instanceof Error ? e.message : 'Could not save', ToastAndroid.LONG);
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async () => {
    if (!user?.id) {
      return;
    }
    try {
      const ok = await pickPhoto(user.id);
      if (ok) {
        ToastAndroid.show('Photo saved on this device', ToastAndroid.SHORT);
      }
    } catch {
      ToastAndroid.show('Could not use that photo', ToastAndroid.SHORT);
    }
  };

  const deletePhoto = async () => {
    if (user?.id) {
      await removePhoto(user.id);
    }
  };

  const pickColor = async (c: string) => {
    try {
      await updateProfile({avatar_color: c});
    } catch {
      ToastAndroid.show('Could not change colour', ToastAndroid.SHORT);
    }
  };

  const [tvScanOpen, setTvScanOpen] = useState(false);

  const confirmSignOut = () =>
    showAppDialog({
      title: 'Sign out?',
      message: 'You will need to sign in again to keep watching.',
      actions: [
        {label: 'Cancel'},
        {
          label: 'Sign out',
          variant: 'destructive',
          onPress: async () => {
            clearManagedServers();
            await signOut();
          },
        },
      ],
    });

  // iOS inset-grouped list: one rounded card, rows split by hairlines.
  let rowCount = 0;
  const row = (
    icon: React.ComponentProps<typeof MaterialIcons>['name'],
    title: string,
    onPress: () => void,
    tint?: string,
  ) => (
    <TVFocusable
      onPress={onPress}
      borderRadius={isTV ? 12 : 0}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        // TV: inset rows so the focus ring is not cut by the card corners.
        marginHorizontal: isTV ? 6 : 0,
        marginVertical: isTV ? 3 : 0,
        borderRadius: isTV ? 12 : 0,
        paddingHorizontal: 16,
        paddingVertical: 15,
        backgroundColor: 'transparent',
        borderTopWidth: rowCount++ === 0 ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: 'rgba(255,255,255,0.12)',
      }}>
      <MaterialIcons name={icon} size={22} color={tint || colors.onSurface} />
      <Text style={{color: tint || colors.onSurface, fontSize: 16, marginLeft: 14, flex: 1, fontWeight: '600'}}>
        {title}
      </Text>
      <MaterialIcons name="chevron-right" size={22} color={colors.onSurfaceVariant} />
    </TVFocusable>
  );

  return (
    <TVFocusGuide autoFocus trapFocusRight style={{flex: 1}}>
      <ScrollView
        focusable={false}
        style={{backgroundColor: colors.background}}
        contentContainerStyle={{padding: 20, paddingBottom: 60}}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14}}>
          <TVFocusable onPress={() => navigation.goBack()} borderRadius={22} style={{padding: 8, width: 42}}>
            <MaterialIcons name="arrow-back" size={26} color={colors.onBackground} />
          </TVFocusable>
          <Text style={{color: colors.onBackground, fontSize: 17, fontWeight: '700'}}>Manage profile</Text>
          <View style={{width: 42}} />
        </View>

        <LinearGradient
          colors={[`${color}55`, 'rgba(0,0,0,0)']}
          style={{borderRadius: 22, paddingVertical: 26, alignItems: 'center', marginBottom: 22}}>
          <TVFocusable onPress={changePhoto} borderRadius={56} style={{borderRadius: 56}}>
            <View>
              <Avatar
                name={profile?.display_name || user?.email}
                color={color}
                uri={localUri || profile?.avatar_url}
                size={112}
              />
              <View
                style={{
                  position: 'absolute',
                  right: -6,
                  bottom: -6,
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: RED,
                  borderWidth: 3,
                  borderColor: colors.background,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <MaterialIcons name="photo-camera" size={18} color="#fff" />
              </View>
            </View>
          </TVFocusable>
          <Text style={{color: colors.onBackground, fontSize: 24, fontWeight: '800', marginTop: 16}}>
            {profile?.display_name || 'CineHub user'}
          </Text>
          <Text style={{color: colors.onSurfaceVariant, fontSize: 14, marginTop: 2}}>{user?.email}</Text>
          <View style={{flexDirection: 'row', marginTop: 12}}>
            {isAdmin && (
              <View style={{paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, backgroundColor: 'rgba(229,9,20,0.18)', marginRight: 8}}>
                <Text style={{color: '#ff6b73', fontWeight: '800', fontSize: 12, letterSpacing: 1}}>ADMIN</Text>
              </View>
            )}
            {!!profile?.auth_provider && profile.auth_provider !== 'email' && (
              <View style={{paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)'}}>
                <Text style={{color: colors.onSurface, fontWeight: '700', fontSize: 12, textTransform: 'capitalize'}}>
                  {profile.auth_provider}
                </Text>
              </View>
            )}
          </View>
          <View style={{flexDirection: 'row', marginTop: 16}}>
            <TVFocusable
              onPress={changePhoto}
              borderRadius={20}
              style={{paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', marginRight: 8}}>
              <Text style={{color: '#fff', fontWeight: '700', fontSize: 13}}>Change photo</Text>
            </TVFocusable>
            {!!localUri && (
              <TVFocusable
                onPress={deletePhoto}
                borderRadius={20}
                style={{paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.06)'}}>
                <Text style={{color: colors.onSurfaceVariant, fontWeight: '700', fontSize: 13}}>Remove</Text>
              </TVFocusable>
            )}
          </View>
          <Text style={{color: colors.onSurfaceVariant, fontSize: 11, marginTop: 10}}>
            Photo is saved only on this device
          </Text>
        </LinearGradient>

        <View style={{backgroundColor: '#151517', borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.10)', padding: 16, marginBottom: 22}}>
        <Text style={{color: colors.onSurfaceVariant, fontSize: 12, marginBottom: 6, letterSpacing: 0.6, textTransform: 'uppercase'}}>Display name</Text>
        <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: 18}}>
          <TextInput
            value={name}
            onChangeText={setName}
            selectionColor={RED}
            cursorColor={RED}
            maxLength={30}
            style={{
              flex: 1,
              color: colors.onSurface,
              backgroundColor: colors.surfaceContainerHigh,
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: isTV ? 14 : 11,
              fontSize: isTV ? 18 : 15,
              marginRight: 10,
            }}
          />
          <TVFocusable
            onPress={saveName}
            disabled={!dirty || saving}
            borderRadius={12}
            style={{
              paddingHorizontal: 18,
              paddingVertical: 13,
              borderRadius: 12,
              backgroundColor: dirty ? RED : 'rgba(255,255,255,0.09)',
            }}>
            <Text style={{color: '#fff', fontWeight: '700'}}>{saving ? '…' : 'Save'}</Text>
          </TVFocusable>
        </View>

        <Text style={{color: colors.onSurfaceVariant, fontSize: 12, marginBottom: 8, letterSpacing: 0.6, textTransform: 'uppercase'}}>Avatar colour</Text>
        <View style={{flexDirection: 'row', flexWrap: 'wrap', marginBottom: 0}}>
          {AVATAR_COLORS.map(c => (
            <TVFocusable
              key={c}
              onPress={() => pickColor(c)}
              borderRadius={20}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: c,
                marginRight: 10,
                marginBottom: 10,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: color === c ? 3 : 0,
                borderColor: '#fff',
              }}>
              {color === c ? <MaterialIcons name="check" size={20} color="#fff" /> : <View />}
            </TVFocusable>
          ))}
        </View>

        </View>

        <View style={{backgroundColor: '#151517', borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.10)', overflow: 'hidden'}}>
        {isAdmin && row('admin-panel-settings', 'Admin Panel', () => navigation.navigate('AdminPanel'), '#ff6b73')}
        {row('support-agent', 'Support group', () => Linking.openURL(socialLinks.telegram))}
        {!isTV && row('tv', 'Sign in on a TV', () => setTvScanOpen(true))}
        {row('logout', 'Sign out', confirmSignOut, '#ff6b73')}
        </View>
        {tvScanOpen && <TvLinkScanner onClose={() => setTvScanOpen(false)} />}
      </ScrollView>
    </TVFocusGuide>
  );
};

export default Profile;
