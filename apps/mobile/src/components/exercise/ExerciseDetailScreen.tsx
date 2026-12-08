import { SegmentedControl } from "@expo/ui/community/segmented-control";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  clamp,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getErrorMessage } from "@/api/errors";
import { ScreenAppBar } from "@/components/screen-app-bar";
import { TabScreen } from "@/components/tab-screen";
import { ThemedText } from "@/components/themed-text";
import RetryButton from "@/components/ui/RetryButton";
import { BottomTabInset, Brand, Spacing } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useExercise } from "@/queries/exercises.queries";

import { ExerciseInfo } from "./ExerciseInfo";
import { ExerciseReps } from "./ExerciseReps";
import { StartStopButton } from "./StartStopButton";

// Keeps the last bit of scroll content clear of the floating Start button.
const START_BUTTON_CLEARANCE = 76;

export function ExerciseDetailScreen() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const bottomInset = Spacing.four + insets.bottom + START_BUTTON_CLEARANCE;

  // Start button can be dragged anywhere inside the content area. Translation
  // is clamped so the button's layout origin never leaves [EDGE, 0]: up/left
  // only, since it rests in the bottom-right corner.
  const origin = useSharedValue({ x: 0, y: 0 });
  const offset = useSharedValue({ x: 0, y: 0 });
  const start = useSharedValue({ x: 0, y: 0 });
  const drag = Gesture.Pan()
    .minDistance(8)
    .onStart(() => {
      start.value = offset.value;
    })
    .onUpdate(({ translationX, translationY }) => {
      offset.value = {
        x: clamp(start.value.x + translationX, Spacing.four - origin.value.x, 0),
        y: clamp(start.value.y + translationY, Spacing.four - origin.value.y, 0),
      };
    });
  const dragStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: offset.value.x },
      { translateY: offset.value.y },
    ],
  }));

  const [activeTab, setActiveTab] = useState<"info" | "history">("info");

  const {
    data: exercise,
    isLoading,
    isError,
    error,
    refetch,
  } = useExercise(id);

  return (
    <TabScreen
      appBar={false}
      header={
        <>
          <ScreenAppBar title={exercise?.name ?? "Exercise"} />
          <View style={styles.segmentedRow}>
            <SegmentedControl
              values={["Info", "History"]}
              selectedIndex={activeTab === "info" ? 0 : 1}
              onValueChange={(value) =>
                setActiveTab(value === "Info" ? "info" : "history")
              }
              tintColor={Brand.accent}
              appearance={colorScheme}
              style={styles.segmentedControl}
            />
          </View>
        </>
      }
      contentStyle={styles.content}
    >
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={Brand.accent} />
        </View>
      ) : null}

      {isError ? (
        <View style={styles.centered}>
          <ThemedText fontWeight="700" style={styles.stateTitle}>
            Couldn’t load exercise
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.stateBody}>
            {getErrorMessage(error, "Check your connection and try again.")}
          </ThemedText>
          <RetryButton
            onPress={() => void refetch()}
            style={styles.stateButton}
          />
        </View>
      ) : null}

      {!isLoading && !isError && exercise ? (
        activeTab === "info" ? (
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: bottomInset }]}
            showsVerticalScrollIndicator={false}
          >
            <ExerciseInfo exercise={exercise} />
          </ScrollView>
        ) : (
          <ExerciseReps exerciseId={id} bottomInset={bottomInset} />
        )
      ) : null}

      {!isLoading && !isError && exercise ? (
        <GestureDetector gesture={drag}>
          <Animated.View
            onLayout={({ nativeEvent }) => {
              origin.value = { x: nativeEvent.layout.x, y: nativeEvent.layout.y };
            }}
            style={[
              styles.startButtonWrap,
              // Resting spot matches GlobalTimerBar's offset — this screen has
              // no tab bar to clear, but pressing Start hands off to that
              // globally-mounted bar, so undragged the two line up exactly.
              { bottom: insets.bottom + BottomTabInset + Spacing.three },
              dragStyle,
            ]}
          >
            <StartStopButton exercise={exercise} />
          </Animated.View>
        </GestureDetector>
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 0,
  },
  scroll: {
    gap: Spacing.four,
    padding: Spacing.four,
  },
  centered: {
    alignItems: "center",
    flex: 1,
    gap: Spacing.three,
    justifyContent: "center",
    padding: Spacing.four,
  },
  stateTitle: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: "center",
  },
  stateBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  stateButton: {
    marginTop: Spacing.two,
  },
  startButtonWrap: {
    position: "absolute",
    right: Spacing.four,
  },
  segmentedRow: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  segmentedControl: {
    width: "100%",
    height: 36,
  },
});
