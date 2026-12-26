import { useRouter, usePathname } from 'expo-router';
import { Clock, Square } from 'lucide-react-native';
import { useState, useEffect } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { CircularProgressRing } from '@/components/ui/CircularProgressRing';
import { TIMER_HEIGHT } from '@/components/navigation/constants';
import { Brand, Pressed } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { todayIsoDate } from '@/lib/date';
import { useTodayRoutine } from '@/queries/workout-routines.queries';
import { useExerciseTimerStore } from '@/stores/exercise-timer.store';

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function GlobalTimerBar() {
  const router = useRouter();
  const pathname = usePathname();
  const exercise = useExerciseTimerStore((s) => s.exercise);
  const startedAt = useExerciseTimerStore((s) => s.startedAt);
  const stop = useExerciseTimerStore((s) => s.stop);
  const { data } = useTodayRoutine(todayIsoDate());
  const plan = data?.exercises.find((e) => e.exerciseId === exercise?.id && !e.isCompleted);
  const target = plan?.durationSec ?? 0;
  const [elapsed, setElapsed] = useState(() =>
    startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0,
  );
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 370;
  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(
      () => setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000))),
      250,
    );
    return () => clearInterval(id);
  }, [startedAt]);
  if (!exercise) return null;
  return (
    <View style={[styles.bar, { borderColor: theme.border }, compact && styles.compact]}>
      <CircularProgressRing
        value={target ? elapsed : elapsed % 60}
        target={target || 60}
        size={compact ? 36 : 44}
        strokeWidth={4}
        color={Brand.teal}
        icon={<Clock color={theme.text} size={20} />}
      />
      <Pressable
        style={styles.copy}
        accessibilityRole="button"
        accessibilityLabel={'View ' + exercise.name}
        disabled={pathname === '/exercise/' + exercise.id}
        onPress={() =>
          router.navigate({ pathname: '/exercise/[id]', params: { id: exercise.id } })
        }
      >
        <ThemedText fontWeight="700" numberOfLines={1} style={styles.name}>
          {exercise.name}
        </ThemedText>
        <ThemedText type="small" numberOfLines={1} themeColor="textSecondary">
          {plan ? 'Set ' + (plan.completedSets + 1) + ' of ' + plan.sets : 'In progress'}
        </ThemedText>
      </Pressable>
      <View style={compact ? styles.stacked : styles.time}>
        <ThemedText maxFontSizeMultiplier={1.2} fontWeight="700" style={styles.elapsed}>
          {formatTime(elapsed)}
        </ThemedText>
        {target > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            / {formatTime(target)}
          </ThemedText>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Stop ' + exercise.name}
        onPress={stop}
        style={({ pressed }) => [styles.stop, pressed && Pressed]}
      >
        <Square size={14} color={Brand.ctaOutline} fill={Brand.ctaOutline} />
        <ThemedText fontWeight="700" maxFontSizeMultiplier={1.2} style={styles.label}>
          Stop
        </ThemedText>
      </Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  bar: {
    height: TIMER_HEIGHT,
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compact: { marginHorizontal: 10, gap: 8 },
  copy: { flex: 1 },
  name: { fontSize: 17, lineHeight: 22 },
  time: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  stacked: { alignItems: 'center' },
  elapsed: { fontSize: 25, lineHeight: 30, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  stop: {
    minHeight: 44,
    paddingHorizontal: 15,
    borderRadius: 24,
    backgroundColor: Brand.accent,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: { color: Brand.ctaOutline },
});
