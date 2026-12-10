import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, Image, Pressable, ScrollView, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useQuery} from '@tanstack/react-query';
import type {HomeStackParamList} from '../App';
import type {Post} from '../lib/providers/types';
import {isTmdbLink, openTmdbPost} from '../lib/tmdbHome';
import {
  MOODS,
  defaultMoodForNow,
  fetchMoodPosts,
  getMood,
  poolFromRows,
  type CatalogRow,
  type MoodId,
} from '../lib/moodReel';
import useContentStore from '../lib/zustand/contentStore';
import {useM3Colors} from '../theme/M3PaletteContext';
import {isTV} from '../lib/tv/constants';
import {TVFocusable} from './tv';
import AppText from './ui/Text';
import Slider from './Slider';

const GOLD = '#F2C46D';
const SCALE = isTV ? 1.25 : 1;
/** How many picks rotate in the Tonight's Pick card, and how long each stays. */
const PICK_COUNT = 6;
const SLIDE_MS = 5000;

/** Small right-pointing play triangle, the app's signature mark. */
const Triangle = ({size = 8, color}: {size?: number; color: string}) => (
  <View
    pointerEvents="none"
    style={{
      borderBottomColor: 'transparent',
      borderBottomWidth: size / 2 + 1,
      borderLeftColor: color,
      borderLeftWidth: size + 2,
      borderTopColor: 'transparent',
      borderTopWidth: size / 2 + 1,
      height: 0,
      width: 0,
    }}
  />
);

/**
 * Home section: pick a mood, get one "Tonight's Pick" and a row of matches,
 * or let "Surprise me" choose. With a TMDB key the matches come from TMDB.
 * Without one (server mode) they come from the selected server's own catalog
 * rows, passed in as `rows`.
 */
const MoodReel = ({
  apiKey,
  rows,
}: {
  apiKey?: string;
  rows?: CatalogRow[];
}) => {
  const colors = useM3Colors();
  const navigation =
    useNavigation<NativeStackNavigationProp<HomeStackParamList>>();
  const providerValue = useContentStore(state => state.provider?.value);
  const [moodId, setMoodId] = useState<MoodId>(() => defaultMoodForNow());
  const mood = getMood(moodId);

  const useTmdb = !!apiKey;
  const {data: tmdbPosts = [], isLoading: tmdbLoading} = useQuery<
    Post[],
    Error
  >({
    queryKey: ['moodReel', apiKey, moodId],
    queryFn: ({signal}) => fetchMoodPosts(apiKey as string, mood, signal),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
    enabled: useTmdb,
  });
  const serverPosts = useMemo(
    () => (useTmdb || !rows ? [] : poolFromRows(rows, mood)),
    [useTmdb, rows, mood],
  );
  const posts = useTmdb ? tmdbPosts : serverPosts;
  const isLoading = useTmdb ? tmdbLoading : false;

  // A shuffled handful of picks per mood load; the card slides through them.
  const picks = useMemo(() => {
    const pool = [...posts];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, PICK_COUNT);
  }, [posts]);
  const [pickIndex, setPickIndex] = useState(0);
  const activeIndex = pickIndex < picks.length ? pickIndex : 0;
  const pick = picks[activeIndex] ?? null;
  const rest = useMemo(() => {
    const others = posts.filter(
      post => !picks.some(item => item.link === post.link),
    );
    return others.length >= 4 ? others : posts;
  }, [posts, picks]);

  // Restart from the first pick whenever a new set loads.
  useEffect(() => {
    setPickIndex(0);
  }, [picks]);

  // Auto-slide. The timer restarts after every change, so tapping a dot gives
  // that pick a full interval before it moves on.
  useEffect(() => {
    if (picks.length < 2) {
      return;
    }
    const timer = setTimeout(
      () => setPickIndex((activeIndex + 1) % picks.length),
      SLIDE_MS,
    );
    return () => clearTimeout(timer);
  }, [picks.length, activeIndex]);

  // Slide-in: the new pick glides in from the right while fading up.
  const [slide] = useState(() => new Animated.Value(1));
  useEffect(() => {
    slide.setValue(0);
    Animated.timing(slide, {
      toValue: 1,
      duration: 480,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [slide, activeIndex, picks]);

  const open = useCallback(
    (post: Post) => {
      if (isTmdbLink(post.link)) {
        void openTmdbPost(navigation, post);
        return;
      }
      navigation.navigate('Info', {
        link: post.link,
        provider: post.provider || providerValue,
        poster: post.image,
      } as never);
    },
    [navigation, providerValue],
  );

  // "Surprise me": the label flips through a few titles like a slot machine,
  // then opens the one it lands on.
  const [spinTitle, setSpinTitle] = useState<string | null>(null);
  const spinTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (spinTimer.current) {
        clearInterval(spinTimer.current);
      }
    },
    [],
  );
  const surprise = useCallback(() => {
    if (spinTimer.current || posts.length === 0) {
      return;
    }
    const target = posts[Math.floor(Math.random() * posts.length)];
    let ticks = 0;
    spinTimer.current = setInterval(() => {
      ticks += 1;
      if (ticks >= 8) {
        if (spinTimer.current) {
          clearInterval(spinTimer.current);
          spinTimer.current = null;
        }
        setSpinTitle(null);
        open(target);
        return;
      }
      setSpinTitle(posts[Math.floor(Math.random() * posts.length)].title);
    }, 110);
  }, [posts, open]);

  return (
    <View style={{paddingTop: 20}}>
      <View
        style={{
          alignItems: 'center',
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: 16,
        }}>
        <Triangle size={9 * SCALE} color={colors.primary} />
        <AppText
          role="titleMediumEmphasized"
          style={{color: colors.onSurface, fontSize: 17 * SCALE}}>
          What is your mood tonight?
        </AppText>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          gap: 10,
          paddingHorizontal: 16,
          paddingVertical: 14,
        }}>
        {MOODS.map(item => {
          const selected = item.id === moodId;
          return (
            <TVFocusable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.label} mood`}
              accessibilityState={{selected}}
              onPress={() => setMoodId(item.id)}
              borderRadius={22}
              focusScale={1.06}
              style={{
                backgroundColor: selected
                  ? colors.primary
                  : colors.surfaceContainerHigh,
                borderRadius: 22,
                paddingHorizontal: 18 * SCALE,
                paddingVertical: 10 * SCALE,
              }}>
              <AppText
                role="labelLargeEmphasized"
                style={{
                  color: selected ? colors.onPrimary : colors.onSurface,
                  fontSize: 14 * SCALE,
                }}>
                {item.label}
              </AppText>
            </TVFocusable>
          );
        })}
      </ScrollView>

      {pick ? (
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel={`Tonight's pick: ${pick.title}`}
          onPress={() => open(pick)}
          borderRadius={24}
          focusScale={1.02}
          style={{
            backgroundColor: colors.surfaceContainerHigh,
            borderRadius: 24,
            marginHorizontal: 16,
            overflow: 'hidden',
          }}>
          <Image
            source={{uri: pick.image}}
            blurRadius={28}
            resizeMode="cover"
            style={{
              height: '100%',
              opacity: isTV ? 0.45 : 0.28,
              position: 'absolute',
              width: '100%',
            }}
          />
          <Animated.View
            style={{
              flexDirection: 'row',
              gap: 16,
              opacity: slide,
              padding: 14,
              transform: [
                {
                  translateX: slide.interpolate({
                    inputRange: [0, 1],
                    outputRange: [56, 0],
                  }),
                },
              ],
            }}>
            <Image
              source={{uri: pick.image}}
              resizeMode="cover"
              style={{
                backgroundColor: colors.surfaceContainerHighest,
                borderRadius: 16,
                height: 150 * SCALE,
                width: 100 * SCALE,
              }}
            />
            <View style={{flex: 1, justifyContent: 'center'}}>
              <AppText
                role="labelMediumEmphasized"
                style={{
                  color: GOLD,
                  fontSize: 12 * SCALE,
                  letterSpacing: 1.2,
                }}>
                TONIGHT'S PICK
              </AppText>
              <AppText
                role="titleLargeEmphasized"
                numberOfLines={2}
                style={{
                  color: colors.onSurface,
                  fontSize: 21 * SCALE,
                  lineHeight: 27 * SCALE,
                  marginTop: 4,
                }}>
                {pick.title}
              </AppText>
              <AppText
                role="bodyMedium"
                numberOfLines={2}
                style={{
                  color: colors.onSurfaceVariant,
                  fontSize: 13 * SCALE,
                  marginTop: 4,
                }}>
                {mood.hint}
              </AppText>
              <View
                style={{
                  alignItems: 'center',
                  alignSelf: 'flex-start',
                  backgroundColor: colors.primary,
                  borderRadius: 20,
                  flexDirection: 'row',
                  gap: 8,
                  marginTop: 12,
                  paddingHorizontal: 18 * SCALE,
                  paddingVertical: 9 * SCALE,
                }}>
                <AppText
                  role="labelLargeEmphasized"
                  style={{color: colors.onPrimary, fontSize: 14 * SCALE}}>
                  Enter
                </AppText>
                <Triangle size={8 * SCALE} color={colors.onPrimary} />
              </View>
            </View>
          </Animated.View>
          {picks.length > 1 ? (
            <View
              style={{
                alignItems: 'center',
                flexDirection: 'row',
                gap: 6,
                justifyContent: 'center',
                paddingBottom: 12,
              }}>
              {picks.map((item, index) => (
                <Pressable
                  key={item.link}
                  accessibilityRole="button"
                  accessibilityLabel={`Show pick ${index + 1}`}
                  focusable={false}
                  hitSlop={8}
                  onPress={() => setPickIndex(index)}
                  style={{
                    backgroundColor:
                      index === activeIndex
                        ? colors.primary
                        : 'rgba(255,255,255,0.28)',
                    borderRadius: 3,
                    height: 6,
                    width: index === activeIndex ? 20 : 6,
                  }}
                />
              ))}
            </View>
          ) : null}
        </TVFocusable>
      ) : null}

      <View style={{paddingHorizontal: 16, paddingTop: 12}}>
        <TVFocusable
          accessibilityRole="button"
          accessibilityLabel="Surprise me"
          disabled={posts.length === 0}
          onPress={surprise}
          borderRadius={22}
          focusScale={1.04}
          style={{
            alignItems: 'center',
            alignSelf: 'flex-start',
            borderColor: GOLD,
            borderRadius: 22,
            borderWidth: 1.5,
            flexDirection: 'row',
            gap: 8,
            maxWidth: '100%',
            paddingHorizontal: 18 * SCALE,
            paddingVertical: 9 * SCALE,
          }}>
          <AppText
            role="labelLargeEmphasized"
            numberOfLines={1}
            style={{color: GOLD, flexShrink: 1, fontSize: 14 * SCALE}}>
            {spinTitle ?? 'Surprise me'}
          </AppText>
          <Triangle size={8 * SCALE} color={GOLD} />
        </TVFocusable>
      </View>

      <Slider
        isLoading={isLoading}
        title={`${mood.label} Reel`}
        posts={rest}
        filter={useTmdb ? `tmdb:mood-${mood.id}` : 'recent'}
        providerValue={providerValue}
        scrollKey={`mood-${mood.id}`}
      />
    </View>
  );
};

export default React.memo(MoodReel);
