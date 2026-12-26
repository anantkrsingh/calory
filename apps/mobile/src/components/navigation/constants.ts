import { useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  selectIsExerciseTimerRunning,
  useExerciseTimerStore,
} from '@/stores/exercise-timer.store';

export const TAB_HEIGHT = 56;
export const TIMER_HEIGHT = 72;

export function useDockInset() {
  const segments = useSegments();
  const running = useExerciseTimerStore(selectIsExerciseTimerRunning);
  const { bottom } = useSafeAreaInsets();
  return (
    bottom +
    (segments[1] === '(tabs)' || segments[1] === 'exercise' ? TAB_HEIGHT : 0) +
    (running ? TIMER_HEIGHT : 0)
  );
}

export const destinations = [
  ['index', 'Home', '/'],
  ['build', 'Build', '/build'],
  ['chat', 'Chat', '/chat'],
  ['diets', 'Diets', '/diets'],
  ['profile', 'Profile', '/profile'],
] as const;
