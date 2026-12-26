import { Bookmark, ChevronLeft } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDockInset } from '@/components/navigation/constants';
import { useTheme } from '@/hooks/use-theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/api/errors';

import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import RetryButton from '@/components/ui/RetryButton';
import { Brand, Spacing } from '@/constants/theme';

import { useExercise, useToggleExerciseFavorite } from '@/queries/exercises.queries';

import { ExerciseInfo } from './ExerciseInfo';
import { ExerciseReps } from './ExerciseReps';
import { StartStopButton } from './StartStopButton';

export function ExerciseDetailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const toggle = useToggleExerciseFavorite();
  const bottomInset = useDockInset() + 20;
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [activeTab, setActiveTab] = useState<'info' | 'history'>('info');

  const { data: exercise, isLoading, isError, error, refetch } = useExercise(id);

  return (
    <TabScreen
      appBar={false}
      header={
        <View style={{ paddingTop: insets.top }}>
          <View style={styles.header}>
            <Pressable
              style={styles.icon}
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            >
              <ChevronLeft size={26} color={theme.text} />
            </Pressable>
            <ThemedText fontWeight="700" numberOfLines={2} style={styles.title}>
              {exercise?.name ?? 'Exercise'}
            </ThemedText>
            <Pressable
              style={styles.icon}
              accessibilityRole="button"
              accessibilityLabel={
                exercise?.isFavorite ? 'Remove from favourites' : 'Add to favourites'
              }
              accessibilityState={{ selected: exercise?.isFavorite }}
              disabled={!exercise || toggle.isPending}
              onPress={() => exercise && toggle.mutate(exercise)}
            >
              <Bookmark
                size={23}
                color={exercise?.isFavorite ? Brand.accent : theme.text}
                fill={exercise?.isFavorite ? Brand.accent : 'transparent'}
              />
            </Pressable>
          </View>
          <View style={[styles.tabs, { borderColor: theme.backgroundSelected }]}>
            {(['info', 'history'] as const).map((tab) => (
              <Pressable
                key={tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === tab }}
                onPress={() => setActiveTab(tab)}
                style={[
                  styles.tab,
                  { borderColor: activeTab === tab ? Brand.accent : 'transparent' },
                ]}
              >
                <ThemedText
                  fontWeight="700"
                  themeColor={activeTab === tab ? 'text' : 'textSecondary'}
                >
                  {tab === 'info' ? 'Info' : 'History'}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </View>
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
            {getErrorMessage(error, 'Check your connection and try again.')}
          </ThemedText>
          <RetryButton onPress={() => void refetch()} style={styles.stateButton} />
        </View>
      ) : null}

      {!isLoading && !isError && exercise ? (
        activeTab === 'info' ? (
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: bottomInset }]}
            showsVerticalScrollIndicator={false}
          >
            <ExerciseInfo exercise={exercise} />
          </ScrollView>
        ) : (
          <>
            <View style={styles.historyAction}>
              <StartStopButton exercise={exercise} />
            </View>
            <ExerciseReps exerciseId={id} bottomInset={bottomInset} />
          </>
        )
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 0,
  },
  scroll: {
    gap: 16,
    padding: 20,
    paddingTop: 16,
  },
  centered: {
    alignItems: 'center',
    flex: 1,
    gap: Spacing.three,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  stateTitle: {
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  stateButton: {
    marginTop: Spacing.two,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, minHeight: 48 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 23, lineHeight: 28, letterSpacing: -0.7, textAlign: 'center' },
  tabs: { flexDirection: 'row', marginHorizontal: 20, borderBottomWidth: 1 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 50,
    borderBottomWidth: 3,
  },
  historyAction: { paddingHorizontal: 20, paddingTop: 8 },
});
