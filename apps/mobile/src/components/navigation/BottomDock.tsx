import { BlurView } from 'expo-blur';
import { useRouter, useSegments } from 'expo-router';
import { useEffect, useState, type RefObject } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlobalTimerBar } from '@/components/exercise/GlobalTimerBar';
import { useTheme } from '@/hooks/use-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import {
  selectIsExerciseTimerRunning,
  useExerciseTimerStore,
} from '@/stores/exercise-timer.store';
import { TabBarButton } from './TabBarButton';
import type { TabBarProps } from './tab-bar-portal';
import { TAB_HEIGHT, TIMER_HEIGHT, destinations } from './constants';

function TimerReveal() {
  const height = useSharedValue(0);
  useEffect(() => {
    height.set(withTiming(TIMER_HEIGHT, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    }));
  }, [height]);
  const reveal = useAnimatedStyle(() => ({ height: height.get() }));

  // The dock is bottom-anchored, so its top edge and the timer rise together.
  return (
    <Animated.View style={[styles.reveal, reveal]}>
      <GlobalTimerBar />
    </Animated.View>
  );
}

export function BottomDock({
  tabs,
  target,
}: {
  tabs: TabBarProps | null;
  target: RefObject<View | null>;
}) {
  const { width } = useWindowDimensions();
  const segments = useSegments();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const running = useExerciseTimerStore(selectIsExerciseTimerRunning);
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [ready, setReady] = useState(false);

  const onTabs = segments[1] === '(tabs)';
  const showTabs = onTabs || segments[1] === 'exercise';
  if (!showTabs && !running) return null;
  const selected = tabs?.state.routes[tabs.state.index]?.name ?? 'index';
  const selectTab = ([name, , path]: (typeof destinations)[number]) => {
    const route = tabs?.state.routes.find((r) => r.name === name);
    if (!onTabs || !tabs || !route) {
      router.navigate(path);
      return;
    }
    const event = tabs.navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented && selected !== name)
      tabs.navigation.navigate(route.name, route.params);
  };
  const swipe = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .runOnJS(true)
    .onEnd(({ x }) => {
      const slotWidth = (width - insets.left - insets.right - 12) / destinations.length;
      const index = Math.max(
        0,
        Math.min(destinations.length - 1, Math.floor((x - 6) / slotWidth)),
      );
      selectTab(destinations[index]);
    });
  return (
    <View
      onLayout={() => setReady(true)}
      style={[
        styles.dock,
        {
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          borderColor: theme.border,
        },
      ]}
    >
      {ready ? (
        <BlurView
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          blurTarget={target}
          intensity={100}
          blurMethod="dimezisBlurView"
          blurReductionFactor={2}
          tint={dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
        />
      ) : (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.surface }]} />
      )}
      {running ? <TimerReveal /> : null}
      {showTabs ? (
        <GestureDetector gesture={swipe}>
          <View style={styles.tabs}>
            {destinations.map((item) => {
              const [name, label] = item;
              const route = tabs?.state.routes.find((r) => r.name === name);
              return (
                <TabBarButton
                  key={name}
                  label={label}
                  routeName={name}
                  isFocused={selected === name}
                  onPress={() => selectTab(item)}
                  onLongPress={() => {
                    if (route && onTabs)
                      tabs?.navigation.emit({ type: 'tabLongPress', target: route.key });
                  }}
                />
              );
            })}
          </View>
        </GestureDetector>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  reveal: { overflow: 'hidden' },
  dock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabs: { height: TAB_HEIGHT, flexDirection: 'row', paddingHorizontal: 6 },
});
