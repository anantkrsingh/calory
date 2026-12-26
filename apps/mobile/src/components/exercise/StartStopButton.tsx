import type { Exercise } from '@fitness/types';
import { Play } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Brand, Pressed } from '@/constants/theme';
import {
  selectIsExerciseTimerRunning,
  useExerciseTimerStore,
} from '@/stores/exercise-timer.store';

export function StartStopButton({ exercise }: { exercise: Exercise }) {
  const running = useExerciseTimerStore(selectIsExerciseTimerRunning);
  const start = useExerciseTimerStore((s) => s.start);
  if (running) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Start ' + exercise.name}
      onPress={() => start(exercise)}
      hitSlop={6}
      style={({ pressed }) => [styles.start, pressed && Pressed]}
    >
      <Play size={14} fill={Brand.ctaOutline} color={Brand.ctaOutline} />
      <ThemedText fontWeight="700" style={styles.label}>
        Start
      </ThemedText>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  start: {
    backgroundColor: Brand.ctaFill,
    borderRadius: 20,
    paddingHorizontal: 14,
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-end',
  },
  label: { color: Brand.ctaOutline, fontSize: 15 },
});
