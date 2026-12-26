import { Dumbbell, Flame } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SummaryProps = {
  steps: number;
  goal: number;
  burned: number;
  target: number;
  done: number;
  total: number;
};
export function DaySummary({ steps, goal, burned, target, done, total }: SummaryProps) {
  const theme = useTheme();
  const left = Math.max(0, goal - steps);
  return (
    <View style={styles.summary}>
      <ThemedText fontWeight="700" style={styles.count}>
        {steps.toLocaleString()}
      </ThemedText>
      <ThemedText fontWeight="400" themeColor="textSecondary">
        {goal > 0
          ? goal.toLocaleString() +
            ' step goal   ·   ' +
            (left ? left.toLocaleString() + ' to go' : 'Goal reached')
          : 'Steps'}
      </ThemedText>
      <View style={[styles.stats, { backgroundColor: theme.surface }]}>
        <View style={styles.metric}>
          <View style={styles.row}>
            <Flame size={21} color={Brand.accent} />
            <ThemedText type="small" themeColor="textSecondary">
              Burned
            </ThemedText>
          </View>
          <View style={styles.row}>
            <ThemedText fontWeight="700" style={styles.value}>
              {Math.round(burned)}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.detail}>
              {target > 0 ? '/ ' + Math.round(target) + ' ' : ''}kcal
            </ThemedText>
          </View>
        </View>
        <View style={[styles.metric, { borderLeftWidth: 1, borderColor: theme.border }]}>
          <View style={styles.row}>
            <Dumbbell size={21} color={Brand.teal} />
            <ThemedText type="small" themeColor="textSecondary">
              Exercises
            </ThemedText>
          </View>
          <View style={styles.row}>
            <ThemedText fontWeight="700" style={styles.value}>
              {done}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.detail}>
              / {total} done
            </ThemedText>
          </View>
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  summary: { alignItems: 'center' },
  count: { fontSize: 58, lineHeight: 70, letterSpacing: -2 },
  stats: {
    marginTop: 22,
    alignSelf: 'stretch',
    borderRadius: 20,
    flexDirection: 'row',
    paddingVertical: 14,
  },
  metric: { flex: 1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  value: { fontSize: 24, lineHeight: 30 },
  detail: { fontSize: 13, lineHeight: 18 },
});
