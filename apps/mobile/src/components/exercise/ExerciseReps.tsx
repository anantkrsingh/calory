import type { ExerciseRepHistorySet } from "@fitness/types";
import { useRouter } from "expo-router";
import {
  Calendar,
  ChevronRight,
  Crown,
  History,
  Timer,
  Trophy,
} from "lucide-react-native";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Brand, Pressed, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useExerciseRepsHistory } from "@/queries/exercises.queries";

const HAIRLINE = StyleSheet.hairlineWidth || 1;

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor(
    (now.setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) /
      (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function formatDuration(seconds?: number): string | null {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s > 0 ? `${s}s` : ""}`;
}

// "8 reps @ 60 kg · 400 m" — skips missing parts without leaving stray separators.
function formatSet(set: ExerciseRepHistorySet): string {
  const load = [
    set.reps != null ? `${set.reps} reps` : null,
    set.weightKg != null ? `${set.weightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(" @ ");
  return [load, set.distanceM != null ? `${set.distanceM} m` : null]
    .filter(Boolean)
    .join(" · ");
}

type ExerciseRepsProps = {
  exerciseId: string | undefined;
  /** Space kept clear at the bottom of the list for the navigation and active timer. */
  bottomInset: number;
};

export function ExerciseReps({ exerciseId, bottomInset }: ExerciseRepsProps) {
  const router = useRouter();
  const theme = useTheme();
  const { data: repsHistory, isLoading: isLoadingHistory } =
    useExerciseRepsHistory(exerciseId);

  return (
    <View style={styles.root}>
      {/* Pinned: personal records + plan banner stay put while sessions scroll */}
      <View style={styles.pinned}>
      {repsHistory?.personalRecord ? (
        <View
          style={[
            styles.recordsCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}>
          <View style={styles.recordsHeader}>
            <Trophy size={18} color={Brand.accent} />
            <ThemedText fontWeight="700" style={styles.recordsTitle}>
              Personal records
            </ThemedText>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <ThemedText themeColor="textSecondary" style={styles.statLabel}>
                Max Weight
              </ThemedText>
              <ThemedText fontWeight="700" style={styles.statValue}>
                {repsHistory.personalRecord.bestWeightKg != null
                  ? `${repsHistory.personalRecord.bestWeightKg} kg`
                  : "—"}
              </ThemedText>
            </View>

            <View style={styles.statBox}>
              <ThemedText themeColor="textSecondary" style={styles.statLabel}>
                Max Reps
              </ThemedText>
              <ThemedText fontWeight="700" style={styles.statValue}>
                {repsHistory.personalRecord.bestReps != null
                  ? `${repsHistory.personalRecord.bestReps}`
                  : "—"}
              </ThemedText>
            </View>

            <View style={styles.statBox}>
              <ThemedText themeColor="textSecondary" style={styles.statLabel}>
                Est. 1RM
              </ThemedText>
              <ThemedText fontWeight="700" style={styles.statValue}>
                {repsHistory.personalRecord.bestEstimatedOneRepMaxKg != null
                  ? `${repsHistory.personalRecord.bestEstimatedOneRepMaxKg} kg`
                  : "—"}
              </ThemedText>
            </View>

            <View style={styles.statBox}>
              <ThemedText themeColor="textSecondary" style={styles.statLabel}>
                Total Sets
              </ThemedText>
              <ThemedText fontWeight="700" style={styles.statValue}>
                {repsHistory.totalSets}
              </ThemedText>
            </View>
          </View>
        </View>
      ) : null}

      {/* Plan Limitation Banner */}
      {repsHistory?.isLimitedByPlan ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/premium")}
          style={({ pressed }) => [
            styles.planLimitBanner,
            { backgroundColor: "rgba(239, 90, 36, 0.08)" },
            pressed && Pressed,
          ]}>
          <Crown size={18} color={Brand.accent} />
          <View style={styles.planLimitText}>
            <ThemedText fontWeight="700" style={styles.planLimitTitle}>
              Showing past {repsHistory.historyLimitDays} days of reps history
            </ThemedText>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.planLimitSubtitle}>
              Upgrade to Calory Pro for lifetime history & PR analytics
            </ThemedText>
          </View>
          <ChevronRight size={18} color={Brand.accent} />
        </Pressable>
      ) : null}
      </View>

      {/* Sessions — inverted so the newest sits at the bottom and older ones scroll up */}
      {isLoadingHistory ? (
        <View style={styles.historyLoading}>
          <ActivityIndicator color={Brand.accent} />
          <ThemedText themeColor="textSecondary" style={styles.loadingText}>
            Loading reps history…
          </ThemedText>
        </View>
      ) : repsHistory && repsHistory.sessions.length > 0 ? (
        <FlatList
          inverted
          data={repsHistory.sessions}
          keyExtractor={(session) => session.workoutId}
          // Inverted: paddingTop is the visual bottom.
          contentContainerStyle={[
            styles.sessionsList,
            { paddingTop: bottomInset },
          ]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: session }) => (
            <View
              style={[
                styles.sessionCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}>
              <View style={styles.sessionHeader}>
                <View style={styles.sessionDateRow}>
                  <Calendar size={14} color={Brand.accent} />
                  <ThemedText fontWeight="700" style={styles.sessionDate}>
                    {formatDate(session.date)}
                  </ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.sessionWorkoutName}>
                    · {session.workoutName}
                  </ThemedText>
                </View>
                {formatDuration(session.durationSec) ? (
                  <View style={styles.sessionDuration}>
                    <Timer size={12} color={theme.textSecondary} />
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatDuration(session.durationSec)}
                    </ThemedText>
                  </View>
                ) : null}
              </View>

              {/* Sets list */}
              <View style={styles.setsTable}>
                {session.sets.map((set, sIdx) => (
                  <View
                    key={set.setId}
                    style={[
                      styles.setRow,
                      sIdx > 0 && {
                        borderTopWidth: HAIRLINE,
                        borderTopColor: theme.border,
                      },
                    ]}>
                    <View style={styles.setNumberCol}>
                      <ThemedText
                        fontWeight="600"
                        style={styles.setNumber}>
                        Set {sIdx + 1}
                      </ThemedText>
                      {set.type !== "working" ? (
                        <ThemedText
                          type="small"
                          themeColor="textSecondary"
                          style={styles.setType}>
                          {set.type}
                        </ThemedText>
                      ) : null}
                    </View>

                    <View style={styles.setDetailsCol}>
                      <ThemedText fontWeight="700" style={styles.setMetrics}>
                        {formatSet(set)}
                      </ThemedText>

                      {set.volumeKg != null || set.estimatedOneRepMaxKg != null ? (
                        <ThemedText
                          type="small"
                          themeColor="textSecondary"
                          style={styles.setSubMetrics}>
                          {set.volumeKg != null ? `Vol: ${set.volumeKg} kg` : ""}
                          {set.estimatedOneRepMaxKg != null
                            ? ` · Est. 1RM: ${set.estimatedOneRepMaxKg} kg`
                            : ""}
                        </ThemedText>
                      ) : null}
                    </View>

                    {set.isPersonalRecord ? (
                      <View
                        style={[
                          styles.prBadge,
                          { backgroundColor: theme.recordBadge },
                        ]}>
                        <Trophy size={11} color={theme.recordBadgeText} />
                        <ThemedText
                          style={[
                            styles.prBadgeText,
                            { color: theme.recordBadgeText },
                          ]}>
                          PR
                        </ThemedText>
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          )}
        />
      ) : (
        <View style={styles.emptyHistory}>
          <View
            style={[
              styles.emptyIconWrap,
              { backgroundColor: theme.backgroundElement },
            ]}>
            <History size={36} color={theme.textSecondary} />
          </View>
          <ThemedText fontWeight="700" style={styles.emptyTitle}>
            No reps logged yet
          </ThemedText>
          <ThemedText
            themeColor="textSecondary"
            style={styles.emptySubtitle}>
            Tap Start to log your first set. Your reps, weight and
            personal records will show up here.
          </ThemedText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pinned: {
    gap: Spacing.three,
    padding: Spacing.four,
    paddingBottom: Spacing.two,
  },
  recordsCard: {
    borderRadius: 16,
    borderWidth: HAIRLINE,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  recordsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  recordsTitle: {
    fontSize: 15,
  },
  statsGrid: {
    flexDirection: "row",
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  statBox: {
    flex: 1,
    padding: Spacing.two,
    borderRadius: 10,
    backgroundColor: "rgba(150, 150, 150, 0.08)",
    alignItems: "center",
    gap: 2,
  },
  statLabel: {
    fontSize: 12,
  },
  statValue: {
    fontSize: 18,
    fontVariant: ["tabular-nums"],
  },
  planLimitBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.three,
    borderRadius: 14,
    gap: Spacing.two,
  },
  planLimitText: {
    flex: 1,
    gap: 2,
  },
  planLimitTitle: {
    fontSize: 13,
  },
  planLimitSubtitle: {
    fontSize: 12,
  },
  historyLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.six,
    gap: Spacing.two,
  },
  loadingText: {
    fontSize: 14,
  },
  sessionsList: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  sessionCard: {
    borderRadius: 16,
    borderWidth: HAIRLINE,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  sessionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: Spacing.one,
  },
  sessionDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  sessionDate: {
    fontSize: 14,
  },
  sessionWorkoutName: {
    fontSize: 13,
    flex: 1,
  },
  sessionDuration: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  setsTable: {
    gap: 0,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  setNumberCol: {
    minWidth: 60,
  },
  setNumber: {
    fontSize: 13,
  },
  setType: {
    fontSize: 12,
    textTransform: "capitalize",
  },
  setDetailsCol: {
    flex: 1,
    gap: 2,
  },
  setMetrics: {
    fontSize: 14,
    fontVariant: ["tabular-nums"],
  },
  setSubMetrics: {
    fontSize: 12,
  },
  prBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  prBadgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  emptyHistory: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.six,
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.two,
  },
  emptyTitle: {
    fontSize: 17,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
});
