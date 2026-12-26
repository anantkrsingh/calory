import { Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { weekdayName } from '@/lib/date';

type Props = {
  dates: string[];
  today: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
};
export function WeekCaloriesStrip({ dates, today, selectedDate, onSelectDate }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.week}>
      {dates.map((date) => {
        const selected = date === selectedDate;
        const disabled = date > today;
        const label = weekdayName(date);
        const color = selected ? Brand.ctaOutline : theme.textSecondary;
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityLabel={label + ', ' + date}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onSelectDate(date)}
            style={[styles.day, selected && styles.selected]}
          >
            <ThemedText fontWeight="700" style={[styles.label, { color }]}>
              {label[0]}
            </ThemedText>
            <ThemedText
              fontWeight="700"
              style={[styles.number, { color: disabled || selected ? color : theme.text }]}
            >
              {Number(date.slice(-2))}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  week: { flexDirection: 'row', alignSelf: 'stretch', gap: 8 },
  day: {
    flex: 1,
    minHeight: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 30,
  },
  selected: { backgroundColor: Brand.accent },
  label: { fontSize: 12, lineHeight: 18 },
  number: { fontSize: 18, lineHeight: 25 },
});
