import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnUI,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { CircularProgressRing } from '@/components/ui/CircularProgressRing';
import { Brand } from '@/constants/theme';

// Match the walking points in head, torso, leg and arm order. A few points
// overlap at rest so the original 30-dot silhouette stays intact.
const body = [
  [112, 52],
  [112, 60],
  [120, 52],
  [120, 60],
  [96, 108],
  [104, 108],
  [104, 100],
  [112, 100],
  [104, 92],
  [112, 92],
  [104, 84],
  [112, 84],
  [104, 76],
  [112, 76],
];
const backLeg = [
  [96, 116],
  [96, 124],
  [96, 124],
  [88, 132],
  [80, 140],
  [72, 148],
  [112, 84],
  [120, 92],
  [120, 92],
  [128, 100],
];
const frontLeg = [
  [104, 116],
  [112, 124],
  [112, 124],
  [112, 132],
  [120, 140],
  [120, 148],
  [96, 84],
  [88, 84],
  [80, 92],
  [80, 100],
];
const restingPose = [...body, ...backLeg, ...frontLeg];
const mirroredPose = [...body, ...frontLeg, ...backLeg];

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Round caps give each short segment a circular footprint. Updating one path
// keeps the whole walking cycle on the UI thread.
function walkingPose(phase: number, motion: number, reversed: boolean) {
  'worklet';
  const rest = reversed ? mirroredPose : restingPose;
  let index = 0;
  function dot(x: number, y: number) {
    const [rx, ry] = rest[index++];
    const px = rx + motion * (x - rx);
    const py = ry + motion * (y - ry);
    return `M${px.toFixed(2)} ${py.toFixed(2)}h0.01`;
  }
  function limb(x: number, y: number, endX: number, endY: number, count: number) {
    let path = '';
    for (let i = 1; i <= count; i++) {
      path += dot(x + ((endX - x) * i) / count, y + ((endY - y) * i) / count);
    }
    return path;
  }

  // Rise over the planted foot, then settle as the next heel touches down.
  const hip = 105 + 2.5 * Math.cos(phase * 2);
  let path = '';
  for (let i = 0; i < 2; i++) {
    path += dot(110 + 8 * i, hip - 54) + dot(110 + 8 * i, hip - 46);
  }
  for (let i = 0; i < 5; i++) {
    path += dot(96 + 2 * i, hip - 8 * i) + dot(104 + 2 * i, hip - 8 * i);
  }

  for (const side of [-1, 1]) {
    const stride = side * Math.cos(phase);
    const lift = Math.max(0, -side * Math.sin(phase));
    const ankleX = 100 + 21 * stride - 5 * lift;
    const ankleY = 148 - 11 * lift;
    // Solve the knee position for two fixed-length leg segments.
    const dx = ankleX - 100;
    const dy = ankleY - hip;
    const bend = Math.sqrt(Math.max(0, (24 * 24) / (dx * dx + dy * dy) - 0.25));
    const kneeX = 100 + dx / 2 + bend * dy;
    const kneeY = hip + dy / 2 - bend * dx;
    path += limb(100, hip, kneeX, kneeY, 3);
    path += limb(kneeX, kneeY, ankleX, ankleY, 3);

    // Each arm swings opposite its leg, with a slight bend at the elbow.
    const angle = -0.65 * stride - 0.32;
    const elbowX = 108 + 17 * Math.sin(angle);
    const elbowY = hip - 32 + 17 * Math.cos(angle);
    path += limb(108, hip - 32, elbowX, elbowY, 2);
    path += limb(
      elbowX,
      elbowY,
      elbowX + 17 * Math.sin(angle + 0.8),
      elbowY + 17 * Math.cos(angle + 0.8),
      2,
    );
  }
  return path;
}

function WalkingDots({ walking }: { walking: boolean }) {
  const phase = useSharedValue(0);
  const motion = useSharedValue(0);
  const reversed = useSharedValue(false);

  useEffect(() => {
    runOnUI((active: boolean) => {
      'worklet';
      cancelAnimation(phase);
      const angle = phase.get();
      if (active) {
        phase.set(
          withRepeat(
            withTiming(angle + 2 * Math.PI, {
              duration: 1150,
              easing: Easing.linear,
            }),
            -1,
          ),
        );
        motion.set(withTiming(1, { duration: 160 }));
      } else if (motion.get() > 0) {
        // Settle toward the closest stride, without swapping feet mid-transition.
        if (motion.get() === 1) reversed.set(Math.cos(angle) < 0);
        motion.set(withTiming(0, { duration: 280, easing: Easing.inOut(Easing.cubic) }));
      }
    })(walking);
  }, [walking, phase, motion, reversed]);

  useEffect(
    () => () => {
      cancelAnimation(phase);
      cancelAnimation(motion);
    },
    [phase, motion],
  );

  const props = useAnimatedProps(() => ({
    d: walkingPose(phase.get(), motion.get(), reversed.get()),
  }));
  return (
    <Svg width={194} height={194} viewBox="0 0 200 200">
      <AnimatedPath
        animatedProps={props}
        stroke={Brand.teal}
        strokeWidth={6.8}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

type DayProgressProps = {
  loading: boolean;
  steps: number;
  goal: number;
  resetting: boolean;
  onReset: () => void;
};

export function DayProgress({ loading, steps, goal, resetting, onReset }: DayProgressProps) {
  const reducedMotion = useReducedMotion();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={loading ? 'Loading day' : 'Daily steps'}
      accessibilityState={{ busy: loading }}
      accessibilityValue={loading ? undefined : { text: steps + ' of ' + goal + ' steps' }}
    >
      <CircularProgressRing
        value={resetting || loading ? 0 : steps}
        target={goal}
        size={194}
        strokeWidth={12}
        color={Brand.teal}
        animate
        onReset={resetting ? onReset : undefined}
        icon={<WalkingDots walking={loading && !resetting && !reducedMotion} />}
      />
    </View>
  );
}
