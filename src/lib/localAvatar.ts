import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import {create} from 'zustand';
import {mainStorage} from './storage/StorageService';

/**
 * The profile photo lives ONLY on this device (app document directory).
 * Nothing is uploaded; signing in on another device shows the colour/letter
 * (or the Google/Discord picture) instead.
 */
const key = (uid: string) => `local-avatar:${uid}`;

interface LocalAvatarState {
  uri: string | null;
  load: (uid: string | undefined | null) => Promise<void>;
  pick: (uid: string) => Promise<boolean>;
  remove: (uid: string) => Promise<void>;
}

const safeDelete = async (uri?: string | null) => {
  if (!uri) {
    return;
  }
  try {
    await FileSystem.deleteAsync(uri, {idempotent: true});
  } catch {
    // ignore
  }
};

const useLocalAvatar = create<LocalAvatarState>((set, get) => ({
  uri: null,

  load: async uid => {
    if (!uid) {
      set({uri: null});
      return;
    }
    const saved = mainStorage.getString(key(uid)) ?? null;
    if (!saved) {
      set({uri: null});
      return;
    }
    try {
      const info = await FileSystem.getInfoAsync(saved);
      set({uri: info.exists ? saved : null});
    } catch {
      set({uri: null});
    }
  },

  pick: async uid => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'image/*',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets?.[0]) {
      return false;
    }
    const asset = res.assets[0];
    const ext = (asset.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const dest = `${FileSystem.documentDirectory}avatar-${uid}-${Date.now()}.${ext}`;
    await FileSystem.copyAsync({from: asset.uri, to: dest});
    const old = get().uri;
    mainStorage.setString(key(uid), dest);
    set({uri: dest});
    await safeDelete(old);
    await safeDelete(asset.uri);
    return true;
  },

  remove: async uid => {
    const old = get().uri;
    mainStorage.delete(key(uid));
    set({uri: null});
    await safeDelete(old);
  },
}));

export default useLocalAvatar;
