import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Brand, Pressed } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

type PrimaryButtonTone = "default" | "danger";

const TONE_COLORS: Record<
  PrimaryButtonTone,
  { frame: string; fill: string; text: string }
> = {
  default: {
    frame: Brand.ctaOutline,
    fill: Brand.ctaFill,
    text: Brand.ctaOutline,
  },
  danger: { frame: Brand.ctaOutline, fill: Brand.accent, text: "#FFFFFF" },
};

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Swaps the label for a spinner and blocks presses. */
  loading?: boolean;
  accessibilityLabel?: string;
  tone?: PrimaryButtonTone;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
};

/** The "Get started" pill — an ink frame doubling as the outline around a filled sage disc. */
export default function PrimaryButton({
  label,
  onPress,
  disabled: disabledProp = false,
  loading = false,
  accessibilityLabel,
  tone = "default",
  style,
  textStyle,
}: PrimaryButtonProps) {
  const isDark = useColorScheme() === "dark";
  const disabled = disabledProp || loading;
  const colors = TONE_COLORS[tone];
  const frameColor = isDark
    ? tone === "danger"
      ? colors.fill
      : Brand.teal
    : colors.frame;
  const fillColor = isDark ? "#000000E3" : colors.fill;
  const labelStyle = StyleSheet.flatten<TextStyle>([
    styles.text,
    { color: colors.text },
    textStyle,
  ]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, busy: loading }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.frame,
        { backgroundColor: frameColor },
        disabled && styles.disabled,
        pressed && !disabled && Pressed,
        style,
      ]}
    >
      <View style={[styles.fill, { backgroundColor: fillColor }]}>
        {loading ? (
          <ActivityIndicator color={labelStyle.color} />
        ) : (
          <ThemedText fontWeight="bold" style={labelStyle}>
            {label}
          </ThemedText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 999,
    padding: 3,
    paddingBottom: 6,
    paddingHorizontal: 4,
  },
  disabled: {
    opacity: 0.5,
  },
  fill: {
    height: 58,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  text: {
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
});
