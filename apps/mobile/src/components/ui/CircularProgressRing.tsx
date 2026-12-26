import { useEffect, type ReactNode } from 'react';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type CircularProgressRingProps = {
  value: number;
  target: number;
  size?: number;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
  color?: string;
  animate?: boolean;
  onReset?: () => void;
  /** Rendered centered inside the ring, e.g. a Flame or Footprints icon. */
  icon?: ReactNode;
};

export function CircularProgressRing({
  value,
  target,
  size = 108,
  strokeWidth = 16,
  style,
  color = Brand.accent,
  animate = false,
  onReset,
  icon,
}: CircularProgressRingProps) {
  const theme = useTheme();
  const progress = target > 0 ? Math.min(Math.max(value / target, 0), 1) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const fill = useSharedValue(animate ? 0 : progress);
  useEffect(() => {
    if (!animate) return;
    if (onReset) {
      fill.set(
        withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) }, (finished) => {
          if (finished) runOnJS(onReset)();
        }),
      );
    } else {
      fill.set(withTiming(progress, { duration: 420, easing: Easing.out(Easing.cubic) }));
    }
  }, [animate, fill, onReset, progress]);
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - fill.get()),
    opacity: fill.get() > 0 ? 1 : 0,
  }));
  const ProgressCircle = animate ? AnimatedCircle : Circle;
  const center = size / 2;

  return (
    <View style={[styles.container, style]}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.backgroundSelected}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <G rotation={-90} origin={`${center}, ${center}`}>
            <ProgressCircle
              cx={center}
              cy={center}
              r={radius}
              stroke={color}
              strokeWidth={strokeWidth}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circumference} ${circumference}`}
              {...(animate
                ? { animatedProps }
                : { strokeDashoffset: circumference * (1 - progress) })}
            />
          </G>
        </Svg>

        {icon ? (
          <View style={styles.iconOverlay} pointerEvents="none">
            {icon}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  iconOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
