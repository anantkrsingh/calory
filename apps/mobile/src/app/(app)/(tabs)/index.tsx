import { DEFAULT_DAILY_STEPS_GOAL } from '@/constants/app';
import type { TodayRoutineExercise } from '@fitness/types';
import { useRouter } from 'expo-router';
import { Bell, ChevronDown, Footprints } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDockInset } from '@/components/navigation/constants';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { CitationsSheet, type CitationsSheetRef } from '@/components/ui/CitationsSheet';
import { DaySummary } from '@/components/home/DaySummary';
import { useExerciseTimerStore } from '@/stores/exercise-timer.store';
import { useTheme } from '@/hooks/use-theme';
import { DayProgress } from '@/components/home/DayProgress';
import { NamePromptSheet, type NamePromptSheetRef } from '@/components/home/NamePromptSheet';
import { RoutineGeneratingCard } from '@/components/home/RoutineGeneratingCard';
import { TodayExerciseRow } from '@/components/home/TodayExerciseRow';
import { WeekCaloriesStrip } from '@/components/home/WeekCaloriesStrip';
import {
  WeekProgressSheet,
  type WeekProgressSheetRef,
} from '@/components/home/WeekProgressSheet';
import { ErrorState } from '@/components/ui/ErrorState';
import { PermissionRationaleModal } from '@/components/ui/PermissionRationaleModal';
import { Brand, Spacing } from '@/constants/theme';
import { useRegisterPushNotifications } from '@/hooks/use-register-push-notifications';
import { useStepsTracker } from '@/hooks/use-steps-tracker';
import { currentWeekDates, todayIsoDate, weekdayName } from '@/lib/date';
import { useTodayQuote } from '@/queries/quotes.queries';
import { useTodayRoutine, useWeekCalories } from '@/queries/workout-routines.queries';
import { selectUser, useAuthStore } from '@/stores/auth.store';

const RECONCILE_REFETCH_DELAY_MS = 5000;
const MAX_RECONCILE_REFETCHES = 4;

export default function HomeScreen() {
  const theme = useTheme();
  const activeId = useExerciseTimerStore((s) => s.exercise?.id);
  const router = useRouter();
  const dockInset = useDockInset();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(selectUser);
  const weekProgressSheetRef = useRef<WeekProgressSheetRef>(null);
  const namePromptSheetRef = useRef<NamePromptSheetRef>(null);
  const citationsSheetRef = useRef<CitationsSheetRef>(null);
  const today = useState(todayIsoDate)[0];
  const weekDates = useState(currentWeekDates)[0];
  const [selectedDate, setSelectedDate] = useState(today);
  const [resetDate, setResetDate] = useState<string | null>(null);
  const selectDay = useCallback(
    (date: string) => {
      if (date === selectedDate) return;
      setResetDate(date);
      setSelectedDate(date);
    },
    [selectedDate],
  );
  const finishReset = useCallback(() => {
    setResetDate((current) => (current === selectedDate ? null : current));
  }, [selectedDate]);
  const isSelectedToday = selectedDate === today;
  const { data: quote, refetch: refetchQuote } = useTodayQuote();
  const {
    data: routine,
    error: routineError,
    isError: isRoutineError,
    refetch: refetchRoutine,
    isLoading: isRoutineLoading,
  } = useTodayRoutine(selectedDate);
  const {
    data: weekCalories,
    error: weekCaloriesError,
    isError: isWeekCaloriesError,
    refetch: refetchWeekCalories,
  } = useWeekCalories(weekDates[0], weekDates[6]);
  const notificationPermissionPrompt = useRegisterPushNotifications();
  const {
    steps: liveSteps,
    permissionPrompt: activityPermissionPrompt,
    deniedConfirmation: activityDeniedConfirmation,
  } = useStepsTracker(notificationPermissionPrompt.completed);
  const routineReconcileAttemptsRef = useRef(0);

  // Some social providers may not share a name for an account. If the profile
  // is still blank after onboarding, ask for it here.
  useEffect(() => {
    const isAppleAccount = user?.authProviders?.includes('apple') ?? false;
    if (user && !isAppleAccount && !user.profile.displayName?.trim()) {
      namePromptSheetRef.current?.present();
    }
  }, [user]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchQuote(), refetchRoutine(), refetchWeekCalories()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchQuote, refetchRoutine, refetchWeekCalories]);

  const stepsGoal = routine?.day?.stepsTarget ?? DEFAULT_DAILY_STEPS_GOAL;
  const steps = isSelectedToday ? liveSteps : (routine?.stepsToday ?? 0);
  const burned = routine?.caloriesBurned ?? 0;
  const target = routine?.day?.targetCaloriesBurned ?? 0;
  const exercisesHeading = isSelectedToday
    ? 'Up next'
    : `${weekdayName(selectedDate)}’s Exercises`;

  // Finished exercises sink to the bottom, otherwise original order is kept.
  const todaysExercises = useMemo(
    () =>
      [...(routine?.exercises ?? [])].sort(
        (a, b) => Number(a.isCompleted) - Number(b.isCompleted),
      ),
    [routine?.exercises],
  );
  const done = todaysExercises.filter((e) => e.isCompleted).length;
  const visibleExercises = todaysExercises.filter(
    (e) => !isSelectedToday || e.exerciseId !== activeId,
  );
  const remaining = visibleExercises.filter((e) => !e.isCompleted).length;
  const dateLabel = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const isRoutineReconciling =
    routine?.routineStatus === 'active' &&
    (!routine.day || (routine.day.status !== 'rest' && routine.exercises.length === 0));

  useEffect(() => {
    if (!isRoutineReconciling) {
      routineReconcileAttemptsRef.current = 0;
      return;
    }
    if (routineReconcileAttemptsRef.current >= MAX_RECONCILE_REFETCHES) return;

    const timeout = setTimeout(() => {
      routineReconcileAttemptsRef.current += 1;
      void refetchRoutine();
      void refetchWeekCalories();
    }, RECONCILE_REFETCH_DELAY_MS);

    return () => clearTimeout(timeout);
  }, [isRoutineReconciling, refetchRoutine, refetchWeekCalories]);

  // Treated as one data unit on screen — surface a single error/retry rather
  // than one per query, even though the two queries are independent.
  const loadingDay = isRoutineLoading || isRoutineReconciling;
  const hasLoadError = isRoutineError || isWeekCaloriesError;
  const loadError = routineError ?? weekCaloriesError;
  const retryLoad = useCallback(() => {
    void refetchRoutine();
    void refetchWeekCalories();
  }, [refetchRoutine, refetchWeekCalories]);

  const openExercise = useCallback(
    (exercise: TodayRoutineExercise) => {
      router.push({
        pathname: '/exercise/[id]',
        params: { id: exercise.exerciseId },
      });
    },
    [router],
  );

  const showExerciseCitations = useCallback((exercise: TodayRoutineExercise) => {
    citationsSheetRef.current?.present(exercise.citations, exercise.exerciseName);
  }, []);

  return (
    <TabScreen appBar={false} contentStyle={[styles.content, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: dockInset + 12 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void onRefresh();
            }}
            tintColor={Brand.accent}
            colors={[Brand.accent]}
          />
        }
      >
        <View style={styles.heading}>
          <ThemedText fontWeight="700" style={styles.title}>
            {isSelectedToday ? 'Today' : weekdayName(selectedDate)}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View weekly progress"
            style={styles.date}
            onPress={() => weekProgressSheetRef.current?.present()}
          >
            <ThemedText themeColor="textSecondary" fontWeight="400" style={styles.dateText}>
              {dateLabel}
            </ThemedText>
            <ChevronDown size={18} color={theme.textSecondary} />
          </Pressable>
        </View>
        {routine?.routineStatus === 'generating' ? (
          <RoutineGeneratingCard />
        ) : hasLoadError ? (
          <ErrorState
            title="Couldn’t load today’s data"
            error={loadError}
            onRetry={retryLoad}
          />
        ) : (
          <>
            <WeekCaloriesStrip
              dates={weekDates}
              today={today}
              selectedDate={selectedDate}
              onSelectDate={selectDay}
            />

            <View style={styles.dayContent}>
              <View>
                <DayProgress
                  loading={loadingDay}
                  steps={steps}
                  goal={stepsGoal}
                  resetting={resetDate !== null}
                  onReset={finishReset}
                />
                {!loadingDay ? (
                  <DaySummary
                    steps={steps}
                    goal={stepsGoal}
                    burned={burned}
                    target={target}
                    done={done}
                    total={todaysExercises.length}
                  />
                ) : null}
              </View>
              {!loadingDay ? (
                <>
                  {routine?.day?.status === 'rest' ? (
                    <View style={styles.section}>
                      <ThemedText fontWeight="700" style={styles.sectionTitle}>
                        {exercisesHeading}
                      </ThemedText>
                      <ThemedText themeColor="textSecondary" style={styles.emptyBody}>
                        Rest day — recover and get ready for tomorrow.
                      </ThemedText>
                    </View>
                  ) : null}

                  {visibleExercises.length > 0 ? (
                    <View style={styles.section}>
                      <View style={styles.heading}>
                        <ThemedText fontWeight="700" style={styles.sectionTitle}>
                          {remaining ? exercisesHeading : 'Completed'}
                        </ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {remaining} left
                        </ThemedText>
                      </View>
                      <View style={styles.list}>
                        {visibleExercises.map((exercise) => (
                          <TodayExerciseRow
                            key={exercise.exerciseId}
                            exercise={exercise}
                            onPress={openExercise}
                            onShowCitations={showExerciseCitations}
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}
                </>
              ) : null}
            </View>
          </>
        )}
        {quote &&
        !loadingDay &&
        !refreshing &&
        !hasLoadError &&
        routine?.routineStatus !== 'generating' ? (
          <View style={styles.quote}>
            <ThemedText type="default" fontWeight="500" style={styles.text}>
              {quote.quoteOfTheDay}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      <WeekProgressSheet ref={weekProgressSheetRef} days={weekCalories ?? []} today={today} />

      <NamePromptSheet ref={namePromptSheetRef} />
      <CitationsSheet ref={citationsSheetRef} />
      <PermissionRationaleModal
        visible={activityPermissionPrompt.visible}
        icon={Footprints}
        title="Allow activity tracking?"
        body="Fit Crate uses your device step count to log daily footsteps, update your step ring, and keep calorie progress accurate. We only read steps for your fitness progress."
        allowLabel="Allow"
        denyLabel="Deny"
        onAllow={activityPermissionPrompt.allow}
        onDeny={activityPermissionPrompt.deny}
        onRequestClose={activityPermissionPrompt.close}
      />
      <PermissionRationaleModal
        visible={activityDeniedConfirmation.visible}
        icon={Footprints}
        title="Activity tracking is off"
        body="You will not be able to log your daily footsteps automatically while activity tracking is denied. You can allow it later from Profile > Notifications & permissions."
        allowLabel="Allow now"
        denyLabel="Got it"
        onAllow={activityDeniedConfirmation.allow}
        onDeny={activityDeniedConfirmation.close}
        onRequestClose={activityDeniedConfirmation.close}
      />
      <PermissionRationaleModal
        visible={notificationPermissionPrompt.visible}
        icon={Bell}
        title="Allow notifications?"
        body="Fit Crate uses notifications for workout reminders, progress updates, and important plan alerts. You can turn them off later in settings."
        allowLabel="Allow"
        denyLabel="Deny"
        loading={notificationPermissionPrompt.loading}
        onAllow={notificationPermissionPrompt.allow}
        onDeny={notificationPermissionPrompt.deny}
        onRequestClose={notificationPermissionPrompt.close}
        onDismiss={notificationPermissionPrompt.onDismiss}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    alignItems: 'flex-start',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  quote: {
    alignSelf: 'stretch',
    alignItems: 'flex-start',
    gap: Spacing.one,
    maxWidth: '90%',
  },
  text: {
    textAlign: 'left',
    fontSize: 18,
    lineHeight: 26,
  },
  dayContent: {
    alignSelf: 'stretch',
    gap: Spacing.four,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  title: { fontSize: 34, lineHeight: 42, letterSpacing: -1.35, flexShrink: 1 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  dateText: { fontSize: 15 },
  section: {
    alignSelf: 'stretch',
    gap: Spacing.two,
  },
  sectionTitle: {
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.6,
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    gap: 0,
  },
});
