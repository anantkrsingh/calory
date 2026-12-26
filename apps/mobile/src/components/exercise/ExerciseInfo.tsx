import type { Exercise } from '@fitness/types';
import { Image } from 'expo-image';
import { Dumbbell, Maximize2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { muscleGroupLabel } from '@/lib/muscle-groups';
import { dumbbellLunge } from './dumbbell-lunge';
import { StartStopButton } from './StartStopButton';

function LungeGuide() {
  return (
    <View style={styles.guide}>
      <View style={styles.drawing}>
        <SvgXml xml={dumbbellLunge} width="100%" height="100%" />
      </View>
      <View style={styles.captions}>
        {['Start', 'Lower'].map((label) => (
          <ThemedText key={label} themeColor="textSecondary" fontWeight="700" style={styles.caption}>
            {label}
          </ThemedText>
        ))}
      </View>
    </View>
  );
}

export function ExerciseInfo({ exercise }: { exercise: Exercise }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState<string | null>(null);
  const lunge = /^dumbbell lunges?$/i.test(exercise.name.trim());
  const images = [
    ...new Set(
      [
        exercise.thumbnail,
        ...exercise.images,
        ...exercise.instructionSteps.map((s) => s.image),
      ].filter((uri): uri is string => !!uri),
    ),
  ];
  const hero = lunge ? 'lunge' : images[0];
  const gallery = images.filter(
    (uri) => uri !== hero && !exercise.instructionSteps.some((step) => step.image === uri),
  );
  const muscles = [
    ['Primary', exercise.primaryMuscles, Brand.accent],
    ['Secondary', exercise.secondaryMuscles, Brand.teal],
  ] as const;
  const hasMuscles = muscles.some(([, groups]) => groups.length);
  return (
    <>
      <Pressable
        disabled={!hero}
        accessibilityRole="button"
        accessibilityLabel={'Expand ' + exercise.name + ' movement guide'}
        onPress={() => setExpanded(hero)}
        style={styles.hero}
      >
        {lunge ? (
          <LungeGuide />
        ) : hero ? (
          <Image source={{ uri: hero }} contentFit="contain" style={styles.photo} />
        ) : (
          <Dumbbell color={theme.textSecondary} size={52} />
        )}
        {hero ? (
          <View style={styles.expand}>
            <Maximize2 color="#FFFFFF" size={18} />
          </View>
        ) : null}
      </Pressable>
      <View style={styles.muscles}>
        <View style={styles.heading}>
          <ThemedText fontWeight="700" style={styles.title}>
            {hasMuscles ? 'Muscles worked' : 'Exercise details'}
          </ThemedText>
          <StartStopButton exercise={exercise} />
        </View>
        {muscles.map(([label, groups, color]) =>
          groups.length ? (
            <View key={label} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <ThemedText themeColor="textSecondary" fontWeight="400" style={styles.label}>
                {label}
              </ThemedText>
              <ThemedText fontWeight="700" style={styles.body}>
                {groups.map(muscleGroupLabel).join(', ')}
              </ThemedText>
            </View>
          ) : null,
        )}
      </View>
      {exercise.instructionSteps.length || exercise.instructions ? (
        <View style={[styles.instructions, { borderColor: theme.backgroundSelected }]}>
          <ThemedText fontWeight="700" style={styles.title}>
            How to do it
          </ThemedText>
          {exercise.instructionSteps.map((step, i) => (
            <View key={step.id} style={styles.step}>
              <ThemedText fontWeight="700" themeColor="accentText" style={styles.number}>
                {String(i + 1).padStart(2, '0')}
              </ThemedText>
              <View style={styles.stepBody}>
                <ThemedText fontWeight="400" style={styles.text}>
                  {step.text}
                </ThemedText>
                {step.image ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Expand step ' + (i + 1)}
                    onPress={() => setExpanded(step.image ?? null)}
                  >
                    <Image
                      source={{ uri: step.image }}
                      contentFit="contain"
                      style={styles.stepImage}
                    />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
          {exercise.instructions ? (
            <ThemedText fontWeight="400" style={styles.text}>
              {exercise.instructions}
            </ThemedText>
          ) : null}
        </View>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary" style={styles.meta}>
        {[exercise.category, exercise.equipment].map((v) => v.replaceAll('_', ' ')).join(' · ')}
      </ThemedText>
      {gallery.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.gallery}
        >
          {gallery.map((uri, i) => (
            <Pressable
              key={uri}
              accessibilityRole="button"
              accessibilityLabel={'Expand image ' + (i + 1)}
              onPress={() => setExpanded(uri)}
            >
              <Image source={{ uri }} style={styles.thumb} contentFit="contain" />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {expanded ? (
        <Modal visible statusBarTranslucent onRequestClose={() => setExpanded(null)} animationType="fade">
          <View
            style={{
              flex: 1,
              backgroundColor: theme.background,
              paddingTop: insets.top + 8,
              paddingRight: insets.right,
              paddingBottom: insets.bottom,
              paddingLeft: insets.left,
            }}
          >
            <Pressable
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close guide"
              onPress={() => setExpanded(null)}
            >
              <X color={theme.text} />
            </Pressable>
            <View style={styles.viewer}>
              {expanded === 'lunge' ? (
                <LungeGuide />
              ) : (
                <Image
                  source={{ uri: expanded }}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                />
              )}
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}
const styles = StyleSheet.create({
  hero: {
    aspectRatio: 353 / 236,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  guide: { width: '100%' },
  drawing: { aspectRatio: 353 / 201 },
  captions: { flexDirection: 'row', paddingBottom: 10, paddingTop: 3 },
  caption: {
    width: '44%',
    marginLeft: '2%',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
  },
  photo: { width: '100%', height: '100%' },
  expand: {
    position: 'absolute',
    top: 9,
    right: 9,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  muscles: { gap: 6 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 21, lineHeight: 27, letterSpacing: -0.6, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 5, alignSelf: 'center' },
  label: { width: '28%', fontSize: 15, lineHeight: 21 },
  body: { flex: 1, lineHeight: 21 },
  stepBody: { flex: 1 },
  instructions: { borderTopWidth: 1, paddingTop: 14, gap: 14 },
  step: { flexDirection: 'row' },
  number: { minWidth: 38, lineHeight: 22 },
  text: { lineHeight: 22 },
  stepImage: { height: 150, marginTop: 8, borderRadius: 12 },
  meta: { textTransform: 'capitalize' },
  gallery: { gap: 10 },
  thumb: { width: 125, height: 96, borderRadius: 12 },
  viewer: { flex: 1, justifyContent: 'center' },
  close: { alignSelf: 'flex-end', padding: 16 },
});
