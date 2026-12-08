import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  Dimensions,
  Image,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Pressed, Spacing } from '@/constants/theme';

const EDGE_GRADIENT = ['#FFF4C2', '#E8B33D', '#9A6A08'] as const;
const FILL_GRADIENT = ['#F9DE8B', '#E8B33D', '#C38A16'] as const;
const GRAIN = require('@/assets/images/grain.png');

/** Text/icon colour on the gold fill — use it for `trailing` content too. */
export const GOLD_INK = '#3D2A04';
export const GOLD_INK_SECONDARY = '#5E4511';

/** The gold fill → frosted blur → film grain stack, filling its (clipping)
 * parent. Shared by the card below and the Pro avatar. */
export function GoldFill() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={FILL_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <BlurView intensity={24} tint="light" style={StyleSheet.absoluteFill} />
      {/* Oversized tile sheet, clipped by the parent: Image won't reliably
          stretch to an absolutely-positioned box on its own. */}
      <Image source={GRAIN} resizeMode="repeat" style={styles.grain} />
    </View>
  );
}

type GoldCardProps = {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  /** Right-hand slot: a chevron, a price, a spinner. */
  trailing?: ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Gold-edged premium card (Calory Pro upsell, token packs). */
export function GoldCard({
  icon: Icon,
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
  disabled,
  style,
}: GoldCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && Pressed, style]}>
      <LinearGradient
        colors={EDGE_GRADIENT}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.border}>
        <View style={styles.inner}>
          <GoldFill />

          <Icon size={22} color={GOLD_INK} />
          <View style={styles.textBlock}>
            <ThemedText fontWeight="700" style={[styles.title, { color: GOLD_INK }]}>
              {title}
            </ThemedText>
            {subtitle ? (
              <ThemedText style={[styles.subtitle, { color: GOLD_INK_SECONDARY }]}>
                {subtitle}
              </ThemedText>
            ) : null}
          </View>
          {trailing}
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  border: {
    paddingTop: 1.5,
    paddingHorizontal: Spacing.half,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: 12,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: Spacing.three,
  },
  grain: {
    width: Dimensions.get('window').width,
    height: 400,
    opacity: 0.35,
  },
  textBlock: {
    flex: 1,
    gap: Spacing.half,
  },
  title: {
    fontSize: 16,
    lineHeight: 21,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
});
