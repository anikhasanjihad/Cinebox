import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import React, {useState} from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  findNodeHandle,
} from 'react-native';
import {BlurView} from 'expo-blur';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {settingsStorage} from '../../lib/storage';
import {useM3Colors} from '../../theme/M3PaletteContext';
import AppText from '../ui/Text';
import PressableScale from '../ui/PressableScale';
import {AnimatedTabIcon, type AnimatedTabIconName} from './AnimatedTabIcon';
import {isTV} from '../../lib/tv/constants';
import {useTVFocusBorderColor} from '../../lib/tv/useTVFocusBorderColor';

// Netflix bottom bar: pure black, white active tab, grey inactive tabs.
const NETFLIX_ACTIVE = '#FFFFFF';
const NETFLIX_INACTIVE = '#8C8C8C';

const TAB_ICONS: Record<string, AnimatedTabIconName> = {
  HomeStack: 'home',
  SearchStack: 'search',
  WatchListStack: 'watchlist',
  LiveTv: 'livetv',
  DownloadsStack: 'download',
  SettingsStack: 'settings',
};

interface TabButtonProps {
  routeKey: string;
  routeName: string;
  isFocused: boolean;
  label: string;
  icon: AnimatedTabIconName;
  accessibilityLabel?: string;
  isNavigationRail: boolean;
  showLabels: boolean;
  colors: any;
  onPress: () => void;
  onLongPress: () => void;
}

import {TVFocusable} from '../tv';

import useTVNavigationStore, {
  selectRailFocusHandle,
} from '../../lib/zustand/tvNavigationStore';

const useRailFocusHandle = isTV
  ? () => useTVNavigationStore(selectRailFocusHandle)
  : () => null;

const StreamingTabButton = ({
  routeKey,
  isFocused,
  label,
  icon,
  accessibilityLabel,
  isNavigationRail,
  showLabels,
  colors,
  onPress,
  onLongPress,
}: TabButtonProps) => {
  const focusBorderColor = useTVFocusBorderColor();
  const railFocusHandle = useRailFocusHandle();
  const tabRef = React.useRef<View>(null);
  const [tabHandle, setTabHandle] = useState<number | null>(null);

  if (isTV) {
    return (
      <TVFocusable
        ref={tabRef}
        registerScreenFocus={false}
        onLayout={() => {
          if (tabRef.current) {
            setTabHandle(findNodeHandle(tabRef.current));
          }
        }}
        nextFocusLeft={tabHandle}
        nextFocusRight={railFocusHandle ?? undefined}
        key={routeKey}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        onPress={onPress}
        onLongPress={onLongPress}
        focusScale={1.08}
        showFocusBorder={false}
        style={{
          alignItems: 'center',
          height: showLabels ? 72 : 56,
          justifyContent: 'center',
          minWidth: 48,
          width: 88,
          marginVertical: 4,
        }}>
        {({focused}) => (
          <>
            <View
              pointerEvents="none"
              style={{
                alignItems: 'center',
                backgroundColor: isFocused
                  ? colors.secondaryContainer
                  : focused
                    ? colors.surfaceContainerHighest
                    : 'transparent',
                borderColor: focused ? focusBorderColor : 'transparent',
                borderWidth: focused ? 2.5 : 0,
                borderRadius: 16,
                height: 34,
                justifyContent: 'center',
                overflow: 'hidden',
                width: 58,
              }}>
              <AnimatedTabIcon
                name={icon}
                active={isFocused || focused}
                color={
                  isFocused
                    ? colors.onSecondaryContainer
                    : focused
                      ? colors.onSurface
                      : colors.onSurfaceVariant
                }
                size={24}
              />
            </View>
            {showLabels ? (
              <AppText
                role={
                  isFocused || focused ? 'labelMediumEmphasized' : 'labelMedium'
                }
                numberOfLines={1}
                style={{
                  color:
                    isFocused || focused
                      ? colors.onSurface
                      : colors.onSurfaceVariant,
                  marginTop: 4,
                  textAlign: 'center',
                  fontWeight: focused ? '700' : isFocused ? '600' : '400',
                }}>
                {label}
              </AppText>
            ) : null}
          </>
        )}
      </TVFocusable>
    );
  }

  return (
    <PressableScale
      key={routeKey}
      accessibilityRole="button"
      accessibilityState={isFocused ? {selected: true} : {}}
      accessibilityLabel={accessibilityLabel}
      pressedScale={0.9}
      onLongPress={onLongPress}
      onPress={onPress}
      style={{
        alignItems: 'center',
        flex: isNavigationRail ? undefined : 1,
        height: isNavigationRail
          ? showLabels
            ? 72
            : 56
          : showLabels
            ? 58
            : 42,
        justifyContent: 'center',
        minWidth: 48,
        width: isNavigationRail ? 88 : undefined,
      }}>
      <View
        pointerEvents="none"
        style={{
          alignItems: 'center',
          // Bottom bar follows iOS: no pill, the active tab is just tinted.
          // The side rail on big screens keeps its pill, like the iPad sidebar.
          backgroundColor:
            isFocused && isNavigationRail
              ? colors.secondaryContainer
              : 'transparent',
          borderRadius: 16,
          height: 34,
          justifyContent: 'center',
          overflow: 'hidden',
          width: 58,
        }}>
        <AnimatedTabIcon
          name={icon}
          active={isFocused}
          color={
            isNavigationRail
              ? isFocused
                ? colors.onSecondaryContainer
                : colors.onSurfaceVariant
              : isFocused
                ? NETFLIX_ACTIVE
                : NETFLIX_INACTIVE
          }
          size={isNavigationRail ? 24 : 26}
        />
      </View>
      {showLabels ? (
        <AppText
          role={isFocused ? 'labelMediumEmphasized' : 'labelMedium'}
          numberOfLines={1}
          adjustsFontSizeToFit={!isNavigationRail}
          minimumFontScale={0.75}
          style={{
            width: isNavigationRail ? undefined : '100%',
            color: isFocused
              ? isNavigationRail
                ? colors.onSurface
                : NETFLIX_ACTIVE
              : isNavigationRail
                ? colors.onSurfaceVariant
                : NETFLIX_INACTIVE,
            fontSize: isNavigationRail ? undefined : 10.5,
            letterSpacing: isNavigationRail ? undefined : 0.1,
            marginTop: isNavigationRail ? 4 : 1,
            textAlign: 'center',
            fontWeight: isFocused ? '600' : '500',
          }}>
          {label}
        </AppText>
      ) : null}
    </PressableScale>
  );
};

const StreamingTabBar = ({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) => {
  const colors = useM3Colors();
  const insets = useSafeAreaInsets();
  const {width: windowWidth, height: windowHeight} = useWindowDimensions();
  const isNavigationRail = isTV || Math.min(windowWidth, windowHeight) >= 600;
  const showLabels = settingsStorage.showTabBarLabels();
  const bottomBarPadding = Math.max(insets.bottom, 8);
  const activeTabKey = state.routes[state.index]?.key ?? null;

  React.useLayoutEffect(() => {
    if (isTV) useTVNavigationStore.getState().setActiveTabKey(activeTabKey);
  }, [activeTabKey]);

  return (
    <View
      style={{
        // Bottom bar is frosted glass (iOS style): blur + faint dark tint.
        backgroundColor: isNavigationRail
          ? colors.surfaceContainerHigh
          : 'rgba(10,10,10,0.72)',
        overflow: 'hidden',
        borderRightColor: isNavigationRail ? colors.outlineVariant : undefined,
        borderRightWidth: isNavigationRail ? StyleSheet.hairlineWidth : 0,
        // iOS tab bars are separated from the content by a hairline.
        borderTopColor: 'rgba(255,255,255,0.12)',
        borderTopWidth: isNavigationRail ? 0 : StyleSheet.hairlineWidth,
        height: isNavigationRail ? '100%' : undefined,
        paddingBottom: isNavigationRail
          ? Math.max(insets.bottom, 12)
          : bottomBarPadding,
        paddingLeft: isNavigationRail ? insets.left : 4,
        paddingRight: 4,
        paddingTop: isNavigationRail ? Math.max(insets.top, 16) : 6,
        width: isNavigationRail ? 96 + insets.left : undefined,
      }}>
      {!isNavigationRail && (
        <BlurView
          pointerEvents="none"
          intensity={60}
          tint="dark"
          style={StyleSheet.absoluteFill}
        />
      )}
      <View
        style={{
          alignItems: isNavigationRail ? 'center' : undefined,
          flex: isNavigationRail ? 1 : undefined,
          flexDirection: isNavigationRail ? 'column' : 'row',
          gap: isNavigationRail ? 8 : undefined,
          height: isNavigationRail ? undefined : showLabels ? 58 : 42,
        }}>
        {state.routes.map((route, index) => {
          const descriptor = descriptors[route.key];
          const focused = state.index === index;
          const label =
            typeof descriptor.options.tabBarLabel === 'string'
              ? descriptor.options.tabBarLabel
              : typeof descriptor.options.title === 'string'
                ? descriptor.options.title
                : route.name;
          const icon = TAB_ICONS[route.name] ?? 'home';

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              if (settingsStorage.isHapticFeedbackEnabled()) {
                ReactNativeHapticFeedback.trigger('effectTick', {
                  enableVibrateFallback: true,
                  ignoreAndroidSystemSettings: false,
                });
              }
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <StreamingTabButton
              key={route.key}
              routeKey={route.key}
              routeName={route.name}
              isFocused={focused}
              label={label}
              icon={icon}
              accessibilityLabel={descriptor.options.tabBarAccessibilityLabel}
              isNavigationRail={isNavigationRail}
              showLabels={showLabels}
              colors={colors}
              onPress={onPress}
              onLongPress={() =>
                navigation.emit({type: 'tabLongPress', target: route.key})
              }
            />
          );
        })}
      </View>
    </View>
  );
};

export default StreamingTabBar;
