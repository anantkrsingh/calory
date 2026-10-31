import type { Exercise } from "@fitness/types";
import { Image } from "expo-image";
import { Dumbbell, Heart } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Brand, Pressed, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { muscleGroupLabel } from "@/lib/muscle-groups";
import { useToggleExerciseFavorite } from "@/queries/exercises.queries";

const HAIRLINE = StyleSheet.hairlineWidth || 1;

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function ExerciseInfo({ exercise }: { exercise: Exercise }) {
  const theme = useTheme();
  const toggleFavorite = useToggleExerciseFavorite();

  return (
    <>
    <View
      style={[
        styles.thumbWrap,
        { backgroundColor: theme.backgroundElement },
      ]}
    >
      {exercise.thumbnail ? (
        <Image
          source={{ uri: exercise.thumbnail }}
          style={styles.thumb}
          contentFit="contain"
          transition={150}
        />
      ) : (
        <Dumbbell
          color={theme.textSecondary}
          size={40}
          strokeWidth={1.5}
        />
      )}
    </View>

    <View style={styles.titleBlock}>
      <View style={styles.titleRow}>
        <ThemedText fontWeight="700" style={styles.name}>
          {exercise.name}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            exercise.isFavorite
              ? "Remove from favourites"
              : "Add to favourites"
          }
          accessibilityState={{ selected: exercise.isFavorite }}
          hitSlop={8}
          disabled={toggleFavorite.isPending}
          onPress={() => toggleFavorite.mutate(exercise)}
          style={({ pressed }) => [
            styles.favoriteButton,
            pressed && Pressed,
          ]}>
          {toggleFavorite.isPending ? (
            <ActivityIndicator
              color={exercise.isFavorite ? Brand.accent : theme.textSecondary}
              size="small"
            />
          ) : (
            <Heart
              color={exercise.isFavorite ? Brand.accent : theme.textSecondary}
              fill={exercise.isFavorite ? Brand.accent : "transparent"}
              size={22}
              strokeWidth={2}
            />
          )}
        </Pressable>
      </View>
      {exercise.instructions ? (
        <ThemedText
          themeColor="textSecondary"
          fontWeight="400"
          style={styles.instructions}>
          {exercise.instructions}
        </ThemedText>
      ) : null}
    </View>

    <View style={styles.badgeRow}>
      <Badge label={capitalize(exercise.category)} />
      <Badge label={capitalize(exercise.equipment)} />
    </View>

        {exercise.images.length > 0 ? (
          <Section title="Gallery">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.galleryScroll}
              contentContainerStyle={styles.galleryRow}
            >
              {exercise.images.map((uri, index) => (
                <View
                  key={`${uri}-${index}`}
                  style={[
                    styles.galleryItem,
                    { backgroundColor: theme.backgroundElement },
                  ]}
                >
                  <Image
                    source={{ uri }}
                    style={styles.galleryImage}
                    contentFit="cover"
                    transition={150}
                  />
                </View>
              ))}
            </ScrollView>
          </Section>
        ) : null}

        <Section title="Primary muscles">
          <View style={styles.badgeRow}>
            {exercise.primaryMuscles.map((muscle) => (
              <Badge key={muscle} label={muscleGroupLabel(muscle)} emphasis />
            ))}
          </View>
        </Section>

        {exercise.secondaryMuscles.length > 0 ? (
          <Section title="Secondary muscles">
            <View style={styles.badgeRow}>
              {exercise.secondaryMuscles.map((muscle) => (
                <Badge key={muscle} label={muscleGroupLabel(muscle)} />
              ))}
            </View>
          </Section>
        ) : null}

        {exercise.instructionSteps.length > 0 ? (
          <Section title="Steps">
            <View style={styles.stepsList}>
              {exercise.instructionSteps.map((step, index) => (
                <View key={step.id} style={styles.step}>
                  <View
                    style={[
                      styles.stepBadge,
                      { backgroundColor: "rgba(239, 90, 36, 0.12)" },
                    ]}
                  >
                    <ThemedText
                      fontWeight="700"
                      style={[styles.stepBadgeLabel, { color: theme.accentText }]}
                    >
                      {index + 1}
                    </ThemedText>
                  </View>
                  <View style={styles.stepBody}>
                    <ThemedText style={styles.stepText}>
                      {step.text}
                    </ThemedText>
                    {step.image ? (
                      <View style={styles.stepImageWrap}>
                        <Image
                          source={{ uri: step.image }}
                          style={styles.stepImage}
                          contentFit="contain"
                          transition={150}
                        />
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </Section>
        ) : null}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText fontWeight="700" style={styles.sectionTitle}>
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

function Badge({
  label,
  emphasis = false,
}: {
  label: string;
  emphasis?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: emphasis
            ? "rgba(239, 90, 36, 0.12)"
            : theme.backgroundElement,
          borderColor: emphasis ? Brand.accent : theme.border,
        },
      ]}
    >
      <ThemedText
        fontWeight="700"
        style={[styles.badgeLabel, emphasis && { color: theme.accentText }]}
      >
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  titleBlock: {
    gap: Spacing.one,
  },
  titleRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.two,
  },
  favoriteButton: {
    alignItems: "center",
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  thumbWrap: {
    alignItems: "center",
    aspectRatio: 16 / 10,
    borderCurve: "continuous",
    borderRadius: 20,
    justifyContent: "center",
    overflow: "hidden",
    width: "100%",
  },
  thumb: {
    height: "100%",
    width: "100%",
  },
  name: {
    flex: 1,
    fontSize: 24,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  galleryScroll: {
    marginHorizontal: -Spacing.four,
  },
  galleryRow: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  galleryItem: {
    borderCurve: "continuous",
    borderRadius: 16,
    height: 140,
    overflow: "hidden",
    width: 200,
  },
  galleryImage: {
    height: "100%",
    width: "100%",
  },
  stepsList: {
    gap: Spacing.three,
  },
  step: {
    flexDirection: "row",
    gap: Spacing.three,
  },
  stepBadge: {
    alignItems: "center",
    borderRadius: 13,
    height: 26,
    justifyContent: "center",
    marginTop: 2,
    width: 26,
  },
  stepBadgeLabel: {
    fontSize: 13,
    lineHeight: 16,
  },
  stepBody: {
    flex: 1,
    gap: Spacing.two,
  },
  stepText: {
    fontSize: 15,
    lineHeight: 22,
  },
  stepImageWrap: {
    alignItems: "center",
    aspectRatio: 16 / 9,
    borderCurve: "continuous",
    borderRadius: 14,
    justifyContent: "center",
    overflow: "hidden",
    width: "100%",
  },
  stepImage: {
    height: "100%",
    width: "100%",
    borderRadius: 14,
  },
  badge: {
    borderCurve: "continuous",
    borderRadius: 999,
    borderWidth: HAIRLINE,
    paddingHorizontal: Spacing.three,
    paddingVertical: 6,
  },
  badgeLabel: {
    fontSize: 13,
    lineHeight: 16,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  instructions: {
    fontSize: 15,
  },
});
