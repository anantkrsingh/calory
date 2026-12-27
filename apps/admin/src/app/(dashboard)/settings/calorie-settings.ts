import type { CalorieConfig } from "@fitness/types";
import {
  ActivityLevel, ExerciseCategory, FitnessGoal,
  DEFAULT_ACTIVITY_MULTIPLIERS, DEFAULT_CATEGORY_METS, DEFAULT_GOAL_ADJUSTMENTS,
  DEFAULT_KCAL_PER_STEP_PER_KG, DEFAULT_SECONDS_PER_SET, DEFAULT_REST_SECONDS,
  DEFAULT_REST_MET_FRACTION, DEFAULT_MIN_INTAKE,
} from "@fitness/types";

type ScalarKey = Exclude<keyof CalorieConfig, "categoryMets" | "activityMultipliers" | "goalAdjustments">;
type CalorieTarget =
  | { group: "categoryMets"; key: ExerciseCategory }
  | { group: "activityMultipliers"; key: ActivityLevel }
  | { group: "goalAdjustments"; key: FitnessGoal }
  | { group: "constants"; key: ScalarKey };

export type CalorieSetting = CalorieTarget & {
  id: string;
  label: string;
  fallback: number;
  min: number;
  max: number;
  integer?: boolean;
  hint?: string;
};

const humanize = (key: string) => key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());
const metHints: Record<ExerciseCategory, string> = {
  [ExerciseCategory.Strength]: "Compendium: resistance training, squats/deadlift",
  [ExerciseCategory.Cardio]: "Compendium: aerobic, general",
  [ExerciseCategory.Duration]: "Compendium: home exercise, general",
  [ExerciseCategory.Reps]: "Compendium: calisthenics, moderate effort",
};

const constant = (key: ScalarKey, label: string, fallback: number, min: number, max: number, integer = false, hint?: string): CalorieSetting =>
  ({ group: "constants", key, id: `constants.${key}`, label, fallback, min, max, integer, hint });

export const CALORIE_GROUPS: { title: string; fields: CalorieSetting[] }[] = [
  { title: "Exercise MET", fields: Object.values(ExerciseCategory).map(key => ({
    group: "categoryMets", key, id: `categoryMets.${key}`, label: humanize(key), fallback: DEFAULT_CATEGORY_METS[key], min: 1, max: 20, hint: metHints[key],
  })) },
  { title: "Activity multipliers", fields: Object.values(ActivityLevel).map(key => ({
    group: "activityMultipliers", key, id: `activityMultipliers.${key}`, label: humanize(key), fallback: DEFAULT_ACTIVITY_MULTIPLIERS[key], min: 1, max: 3,
  })) },
  { title: "Goal adjustments", fields: Object.values(FitnessGoal).map(key => ({
    group: "goalAdjustments", key, id: `goalAdjustments.${key}`, label: humanize(key), fallback: DEFAULT_GOAL_ADJUSTMENTS[key], min: -0.5, max: 0.5, hint: "Fraction of TDEE added or removed (−0.2 = 20% deficit).",
  })) },
  { title: "Other constants", fields: [
    constant("kcalPerStepPerKg", "kcal per step per kg", DEFAULT_KCAL_PER_STEP_PER_KG, 0, 0.01),
    constant("secondsPerSet", "Seconds per set", DEFAULT_SECONDS_PER_SET, 5, 600, true),
    constant("defaultRestSeconds", "Default rest (seconds)", DEFAULT_REST_SECONDS, 0, 600, true),
    constant("restMetFraction", "Rest MET fraction", DEFAULT_REST_MET_FRACTION, 0, 1, false, "Share of the working MET rate burned during rest."),
    constant("minIntakeMale", "Minimum intake (male)", DEFAULT_MIN_INTAKE.male, 800, 4000, true),
    constant("minIntakeFemale", "Minimum intake (female)", DEFAULT_MIN_INTAKE.female, 800, 4000, true),
  ] },
];

export function findCalorieSetting(id: string) {
  return CALORIE_GROUPS.flatMap(group => group.fields).find(field => field.id === id);
}

export function calorieOverride(config: CalorieConfig | undefined, field: CalorieSetting): number | undefined {
  switch (field.group) {
    case "categoryMets": return config?.categoryMets?.[field.key];
    case "activityMultipliers": return config?.activityMultipliers?.[field.key];
    case "goalAdjustments": return config?.goalAdjustments?.[field.key];
    case "constants": return config?.[field.key];
  }
}

function setMapOverride<K extends string>(map: Partial<Record<K, number>> | undefined, key: K, value: number | undefined) {
  const next: Partial<Record<K, number>> = { ...map };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

/** Replace exactly one override in the latest server config. Undefined resets
 * that field to its engine default; numeric zero remains a real override. */
export function setCalorieOverride(config: CalorieConfig | undefined, field: CalorieSetting, value: number | undefined): CalorieConfig {
  switch (field.group) {
    case "categoryMets": return { ...config, categoryMets: setMapOverride(config?.categoryMets, field.key, value) };
    case "activityMultipliers": return { ...config, activityMultipliers: setMapOverride(config?.activityMultipliers, field.key, value) };
    case "goalAdjustments": return { ...config, goalAdjustments: setMapOverride(config?.goalAdjustments, field.key, value) };
    case "constants": return { ...config, [field.key]: value };
  }
}
