import Svg, { Path } from 'react-native-svg';
import {
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Fit Crate navigation vectors, centered in a common 22-point viewBox.
const ICONS: Record<string, string> = {
  index: 'M2 9L11 2L20 9V20H14V13H8V20H2Z',
  build: 'M5 17L17 5M1 13L9 21M3 10L12 19M10 3L19 12M13 1L21 9',
  chat: 'M7 8H15M7 12H12M3 16Q-3 1 11 1Q21 1 21 10Q21 20 9 19L2 21Z',
  diets: 'M2 11Q3 20 11 20Q19 20 20 11ZM5 11Q3 3 11 6L13 11M11 6Q13 0 19 2L16 8',
  profile: 'M15 6a4 4 0 1 1-8 0a4 4 0 1 1 8 0M3 20Q3 13 11 13Q19 13 19 20Z',
};

type TabBarButtonProps = {
  onPress: (event: GestureResponderEvent) => void;
  onLongPress: (event: GestureResponderEvent) => void;
  isFocused: boolean;
  routeName: string;
  label: string;
  style?: StyleProp<ViewStyle>;
};

export function TabBarButton({
  onPress,
  onLongPress,
  isFocused,
  routeName,
  label,
  style,
}: TabBarButtonProps) {
  const theme = useTheme();
  const filled = isFocused && routeName === 'index';
  const color = isFocused ? Brand.accent : theme.textSecondary;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={isFocused ? { selected: true } : {}}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.item, style]}
    >
      <Svg width={22} height={22} viewBox="0 0 22 22" accessible={false}>
        <Path
          d={ICONS[routeName] ?? ICONS.index}
          fill={filled ? color : 'none'}
          stroke={filled ? 'none' : color}
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <ThemedText type="small" numberOfLines={1} style={[styles.label, { color }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.half,
    height: '100%',
    zIndex: 1,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
  },
});
