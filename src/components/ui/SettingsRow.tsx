import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, {ReactNode} from 'react';
import {findNodeHandle, Platform, Pressable, StyleSheet, View} from 'react-native';
import {useM3Colors} from '../../theme/M3PaletteContext';
import {isTV} from '../../lib/tv';
import {TVFocusable} from '../tv';
import AppText from './Text';
import {rippleColor} from './rippleColor';

import useTVNavigationStore from '../../lib/zustand/tvNavigationStore';
import {useSafeIsNavFocused} from '../../lib/tv/useTVNavFocusMemory';

// iOS Settings style: each icon sits in a small coloured rounded tile.
const TILE_COLORS = ['#E50914', '#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#5E5CE6', '#FF375F'];
const tileColor = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TILE_COLORS[h % TILE_COLORS.length];
};

interface SettingsRowProps {
  title: string;
  description?: string;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  onPress?: () => void;
  onFocus?: () => void;
  trailing?: ReactNode;
  divider?: boolean;
  hasTVPreferredFocus?: boolean;
}

const SettingsRow = React.forwardRef<View, SettingsRowProps>(({
  title,
  description,
  icon,
  onPress,
  onFocus,
  trailing,
  divider = true,
  hasTVPreferredFocus,
}: SettingsRowProps, ref) => {
  const colors = useM3Colors();
  const internalRowRef = React.useRef<View>(null);
  const rowRef = (ref as React.RefObject<View>) || internalRowRef;
  const [rowHandle, setRowHandle] = React.useState<number | null>(null);
  const isNavFocused = useSafeIsNavFocused();

  const onLayout = React.useCallback(() => {
    if (rowRef.current) {
      const handle = findNodeHandle(rowRef.current);
      setRowHandle(handle);
      if (hasTVPreferredFocus && handle && isNavFocused) {
        useTVNavigationStore.getState().setActiveScreenFocusHandle(handle);
      }
    }
  }, [rowRef, hasTVPreferredFocus, isNavFocused]);

  const handleFocus = React.useCallback(() => {
    if (rowRef.current) {
      const handle = findNodeHandle(rowRef.current);
      if (handle) {
        useTVNavigationStore.getState().setActiveScreenFocusHandle(handle);
      }
    }
    onFocus?.();
  }, [onFocus, rowRef]);

  const renderContent = (isFocused: boolean) => (
    <View
      className="min-h-14 flex-row items-center px-4 py-2.5"
      style={{
        backgroundColor: isFocused
          ? colors.surfaceContainerHighest
          : 'transparent',
        borderRadius: isFocused ? 12 : 0,
      }}>
      {divider && !isFocused ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: icon ? 60 : 16,
            right: 0,
            bottom: 0,
            height: StyleSheet.hairlineWidth,
            backgroundColor: 'rgba(255,255,255,0.12)',
          }}
        />
      ) : null}
      {icon ? (
        <View
          className="mr-3.5 items-center justify-center"
          style={{
            backgroundColor: tileColor(icon),
            borderRadius: 8,
            height: 32,
            width: 32,
          }}>
          <MaterialCommunityIcons
            name={icon}
            size={19}
            color="#FFFFFF"
            pointerEvents="none"
          />
        </View>
      ) : null}
      <View className="mr-3 flex-1">
        <AppText role="bodyLarge" className="text-m3-on-surface">
          {title}
        </AppText>
        {description ? (
          <AppText
            role="bodySmall"
            className="mt-1 text-m3-on-surface-variant">
            {description}
          </AppText>
        ) : null}
      </View>
      {trailing ??
        (onPress ? (
          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color={colors.onSurfaceVariant}
            pointerEvents="none"
          />
        ) : null)}
    </View>
  );

  if (isTV && onPress) {
    return (
      <TVFocusable
        ref={rowRef}
        onLayout={onLayout}
        onPress={onPress}
        onFocus={handleFocus}
        hasTVPreferredFocus={hasTVPreferredFocus}
        nextFocusRight={rowHandle}
        focusScale={1.02}
        borderRadius={12}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={{width: '100%'}}>
        {({focused}) => renderContent(focused)}
      </TVFocusable>
    );
  }

  if (!onPress) {
    return renderContent(false);
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      // Ripple keeps playing after a quick tap, unlike a pressed-state
      // opacity change that flips back before it can be seen.
      android_ripple={{color: rippleColor(colors.onSurface)}}
      style={({pressed}) => ({
        backgroundColor:
          pressed && Platform.OS !== 'android'
            ? colors.surfaceContainerHighest
            : 'transparent',
      })}>
      {renderContent(false)}
    </Pressable>
  );
});

export default React.memo(SettingsRow);
