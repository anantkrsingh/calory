import type {
  AppSettings,
  CalorieConfig,
  ChatCreditPurchase,
  Citation,
  LoggedPortion,
  PortionFood,
  BodyMeasurement,
  ChatConversation,
  ChatMessage,
  DailyQuote,
  DailySteps,
  DietPlan,
  Exercise,
  ExerciseLogFields,
  Goal,
  NotificationCampaign,
  NotificationDelivery,
  NotificationDeliveryCounts,
  Routine,
  SupportTicket,
  User,
  Workout,
  WorkoutRoutine,
  WorkoutSummary,
} from '@fitness/types';

import type {
  AppSettingsRow,
  ChatCreditPurchaseRow,
  CitationComposite,
  DailyMealLogRow,
  PortionFoodRow,
  BodyMeasurementRow,
  ChatConversationRow,
  ChatMessageRow,
  DailyQuoteRow,
  DailyStepsRow,
  DietPlanRow,
  ExerciseRow,
  GoalRow,
  NotificationCampaignRow,
  NotificationDeliveryRow,
  RoutineRow,
  SupportTicketAdminRow,
  SupportTicketRow,
  UserRow,
  WorkoutRoutineRow,
  WorkoutRow,
} from './rows';

/**
 * Prisma hands back `Date` objects and nullable columns; the wire contracts in
 * `@fitness/types` use ISO strings and optional properties. These mappers are the
 * single place that translation happens, so a controller can never leak a `Date`
 * or a `null` the mobile app is not typed for.
 */

const iso = (value: Date): string => value.toISOString();
const isoOrUndefined = (value: Date | null): string | undefined =>
  value === null ? undefined : value.toISOString();
const orUndefined = <T>(value: T | null): T | undefined =>
  value === null ? undefined : value;

/** Strips `undefined` entries so the result matches `Partial<Record<...>>`. */
function compact<T extends Record<string, unknown>>(input: T): T {
  const output = {} as T;
  for (const [key, value] of Object.entries(input)) {
    if (value !== null && value !== undefined) {
      output[key as keyof T] = value as T[keyof T];
    }
  }
  return output;
}

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    emailVerified: row.emailVerified,
    role: row.role,
    authProviders: row.linkedAccounts?.length
      ? Array.from(new Set(row.linkedAccounts.map((account) => account.provider)))
      : undefined,
    profile: compact({
      displayName: row.profile.displayName,
      avatarUrl: orUndefined(row.profile.avatarUrl),
      dateOfBirth: orUndefined(row.profile.dateOfBirth),
      sex: orUndefined(row.profile.sex),
      heightCm: orUndefined(row.profile.heightCm),
      activityLevel: orUndefined(row.profile.activityLevel),
      fitnessGoals: row.profile.fitnessGoals?.length
        ? row.profile.fitnessGoals
        : undefined,
    }) as User['profile'],
    preferences: {
      units: row.preferences.units,
      timezone: row.preferences.timezone,
      notificationsEnabled: row.preferences.notificationsEnabled,
    },
    totalCredits: row.totalCredits ?? 5,
    remainingCredits: row.remainingCredits ?? 5,
    tokenBalance: row.tokenBalance ?? 0,
    premiumPackageId: orUndefined(row.premiumPackageId),
    planName: orUndefined(row.planName),
    planExpiresAt: isoOrUndefined(row.planExpiresAt),
    premiumTokens: row.premiumTokens ?? 0,
    premiumTokensExpireAt: isoOrUndefined(row.premiumTokensExpireAt ?? null),
    dietGenerationsLeft: row.dietGenerationsLeft ?? 0,
    premiumPeriodEndsAt: isoOrUndefined(row.premiumPeriodEndsAt ?? null),
    premiumStore: orUndefined(row.premiumStore ?? null),
    premiumManagementUrl: orUndefined(row.premiumManagementUrl ?? null),
    premiumWillRenew: orUndefined(row.premiumWillRenew ?? null),
    lifetimeInputTokens: row.lifetimeInputTokens ?? 0,
    lifetimeOutputTokens: row.lifetimeOutputTokens ?? 0,
    lifetimeTotalTokens: row.lifetimeTotalTokens ?? 0,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

/** Exercises created before `logFields` existed have none stored — read back
 * as "nothing applies" rather than erroring. Also the merge base when
 * patching `logFields` on a row that predates it (see `ExercisesService.update`). */
export const DEFAULT_LOG_FIELDS: ExerciseLogFields = {
  reps: 'hidden',
  weightKg: 'hidden',
  sets: 'hidden',
  durationSec: 'hidden',
  distanceM: 'hidden',
};

/** `isFavorite` is contextual to the requesting user, so it's never on the
 * row itself — pass whether the caller has this exercise in their favorites. */
export function toExercise(row: ExerciseRow, isFavorite = false): Exercise {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    primaryMuscles: row.primaryMuscles,
    secondaryMuscles: row.secondaryMuscles,
    equipment: row.equipment,
    instructions: orUndefined(row.instructions),
    instructionSteps: row.instructionSteps
      .map((step) => ({
        id: step.id,
        order: step.order,
        text: step.text,
        image: orUndefined(step.image),
      }))
      .sort((a, b) => a.order - b.order),
    thumbnail: orUndefined(row.thumbnail),
    images: row.images ?? [],
    createdBy: row.createdById,
    isCustom: row.isCustom,
    isFavorite,
    logFields: row.logFields ?? DEFAULT_LOG_FIELDS,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    status: row.status,
    startedAt: iso(row.startedAt),
    completedAt: isoOrUndefined(row.completedAt),
    durationSec: orUndefined(row.durationSec),
    exercises: row.exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      order: exercise.order,
      restSeconds: orUndefined(exercise.restSeconds),
      notes: orUndefined(exercise.notes),
      sets: exercise.sets.map((set) => ({
        id: set.id,
        order: set.order,
        type: set.type,
        reps: orUndefined(set.reps),
        weightKg: orUndefined(set.weightKg),
        durationSec: orUndefined(set.durationSec),
        distanceM: orUndefined(set.distanceM),
        rpe: orUndefined(set.rpe),
        completed: set.completed,
        notes: orUndefined(set.notes),
      })),
    })),
    stats: {
      totalSets: row.stats.totalSets,
      completedSets: row.stats.completedSets,
      totalVolumeKg: row.stats.totalVolumeKg,
      totalReps: row.stats.totalReps,
      totalDistanceM: row.stats.totalDistanceM,
      totalDurationSec: row.stats.totalDurationSec,
    },
    notes: orUndefined(row.notes),
    routineId: orUndefined(row.routineId),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

/** List projection — drops the set tree, which dominates the payload size. */
export function toWorkoutSummary(row: WorkoutRow): WorkoutSummary {
  const workout = toWorkout(row);
  return {
    id: workout.id,
    name: workout.name,
    status: workout.status,
    startedAt: workout.startedAt,
    completedAt: workout.completedAt,
    durationSec: workout.durationSec,
    exerciseCount: workout.exercises.length,
    stats: workout.stats,
  };
}

export function toRoutine(row: RoutineRow): Routine {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    description: orUndefined(row.description),
    targetMuscles: row.targetMuscles,
    exercises: row.exercises.map((exercise) => ({
      id: exercise.id,
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exerciseName,
      order: exercise.order,
      restSeconds: orUndefined(exercise.restSeconds),
      notes: orUndefined(exercise.notes),
      sets: exercise.sets.map((set) => ({
        id: set.id,
        order: set.order,
        type: set.type,
        targetReps: orUndefined(set.targetReps),
        targetWeightKg: orUndefined(set.targetWeightKg),
        targetDurationSec: orUndefined(set.targetDurationSec),
        targetDistanceM: orUndefined(set.targetDistanceM),
      })),
    })),
    estimatedDurationSec: orUndefined(row.estimatedDurationSec),
    isArchived: row.isArchived,
    lastPerformedAt: isoOrUndefined(row.lastPerformedAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toBodyMeasurement(row: BodyMeasurementRow): BodyMeasurement {
  return {
    id: row.id,
    userId: row.userId,
    recordedAt: iso(row.recordedAt),
    weightKg: orUndefined(row.weightKg),
    bodyFatPercentage: orUndefined(row.bodyFatPercentage),
    measurements: compact({
      neck: row.measurements.neck,
      chest: row.measurements.chest,
      waist: row.measurements.waist,
      hips: row.measurements.hips,
      leftArm: row.measurements.leftArm,
      rightArm: row.measurements.rightArm,
      leftThigh: row.measurements.leftThigh,
      rightThigh: row.measurements.rightThigh,
      leftCalf: row.measurements.leftCalf,
      rightCalf: row.measurements.rightCalf,
    }) as BodyMeasurement['measurements'],
    photoUrls: row.photoUrls,
    notes: orUndefined(row.notes),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toDailySteps(row: DailyStepsRow): DailySteps {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    steps: row.steps,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toSupportTicket(
  row: SupportTicketRow | SupportTicketAdminRow,
): SupportTicket {
  const adminRow = row as SupportTicketAdminRow;

  return {
    id: row.id,
    userId: row.userId,
    userEmail: adminRow.user?.email,
    userDisplayName: adminRow.user?.profile.displayName,
    subject: row.subject,
    message: row.message,
    status: row.status,
    attachments: row.attachments.map((attachment) =>
      compact({
        url: attachment.url,
        publicId: attachment.publicId,
        resourceType: attachment.resourceType,
        bytes: attachment.bytes,
        format: attachment.format,
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
        width: attachment.width,
        height: attachment.height,
      }) as SupportTicket['attachments'][number],
    ),
    timeline: (row.timeline ?? []).map((event) =>
      compact({
        id: event.id,
        type: event.type,
        actorRole: event.actorRole,
        actorId: event.actorId,
        actorName: event.actorName,
        message: event.message,
        fromStatus: event.fromStatus,
        toStatus: event.toStatus,
        attachments: event.attachments.map((attachment) =>
          compact({
            url: attachment.url,
            publicId: attachment.publicId,
            resourceType: attachment.resourceType,
            bytes: attachment.bytes,
            format: attachment.format,
            originalName: attachment.originalName,
            mimeType: attachment.mimeType,
            width: attachment.width,
            height: attachment.height,
          }) as SupportTicket['attachments'][number],
        ),
        createdAt: iso(event.createdAt),
      }) as SupportTicket['timeline'][number],
    ),
    adminNote: orUndefined(row.adminNote),
    reviewedById: orUndefined(row.reviewedById),
    reviewedAt: isoOrUndefined(row.reviewedAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

/** Prisma stores the per-key overrides as lists (composite types have fixed
 * fields); the engine wants them keyed. Entries with no key are dropped. */
function toKeyed<T, K extends string>(
  entries: readonly T[] | null | undefined,
  key: (entry: T) => K | null | undefined,
  value: (entry: T) => number,
): Partial<Record<K, number>> | undefined {
  if (!entries || entries.length === 0) return undefined;

  const result: Partial<Record<K, number>> = {};
  for (const entry of entries) {
    const name = key(entry);
    if (name) result[name] = value(entry);
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function toCalorieConfig(
  row: AppSettingsRow['calorieConfig'] | undefined,
): CalorieConfig | undefined {
  if (!row) return undefined;

  const config: CalorieConfig = {
    ...(toKeyed(row.categoryMets, (e) => e.category, (e) => e.met)
      ? { categoryMets: toKeyed(row.categoryMets, (e) => e.category, (e) => e.met) }
      : {}),
    ...(toKeyed(row.activityMultipliers, (e) => e.activityLevel, (e) => e.multiplier)
      ? {
          activityMultipliers: toKeyed(
            row.activityMultipliers,
            (e) => e.activityLevel,
            (e) => e.multiplier,
          ),
        }
      : {}),
    ...(toKeyed(row.goalAdjustments, (e) => e.goal, (e) => e.adjustment)
      ? {
          goalAdjustments: toKeyed(
            row.goalAdjustments,
            (e) => e.goal,
            (e) => e.adjustment,
          ),
        }
      : {}),
    ...(row.kcalPerStepPerKg != null ? { kcalPerStepPerKg: row.kcalPerStepPerKg } : {}),
    ...(row.secondsPerSet != null ? { secondsPerSet: row.secondsPerSet } : {}),
    ...(row.defaultRestSeconds != null
      ? { defaultRestSeconds: row.defaultRestSeconds }
      : {}),
    ...(row.restMetFraction != null ? { restMetFraction: row.restMetFraction } : {}),
    ...(row.minIntakeMale != null ? { minIntakeMale: row.minIntakeMale } : {}),
    ...(row.minIntakeFemale != null ? { minIntakeFemale: row.minIntakeFemale } : {}),
  };

  return Object.keys(config).length > 0 ? config : undefined;
}

export function toPortionFood(row: PortionFoodRow): PortionFood {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    ...(row.gramsPerUnit != null ? { gramsPerUnit: row.gramsPerUnit } : {}),
    calories: row.calories,
    proteinG: row.proteinG,
    fatG: row.fatG,
    carbsG: row.carbsG,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

/** `DailyMealLog.extraItems` → the wire contract. */
export function toLoggedPortions(
  rows: DailyMealLogRow['extraItems'] | null | undefined,
): LoggedPortion[] {
  if (!rows) return [];

  return rows.map((row) => ({
    id: row.id,
    ...(row.portionId ? { portionId: row.portionId } : {}),
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    calories: row.calories,
    proteinG: row.proteinG,
    fatG: row.fatG,
    carbsG: row.carbsG,
    loggedAt: iso(row.loggedAt),
  }));
}

/** `DietMeal.citations` / `ChatMessage.citations` → the wire contract. */
export function toCitations(
  rows: CitationComposite[] | null | undefined,
): Citation[] {
  if (!rows) return [];
  return rows.map((row) => ({ title: row.title, url: row.url }));
}

export function toAppSettings(row: AppSettingsRow): AppSettings {
  const calorieConfig = toCalorieConfig(row.calorieConfig);

  return {
    id: row.id,
    freeChatsLimit: row.freeChatsLimit,
    ...(calorieConfig ? { calorieConfig } : {}),
    aiPrompts: row.aiPrompts
      .filter(
        (prompt): prompt is typeof prompt & { promptCategory: NonNullable<typeof prompt.promptCategory> } =>
          Boolean(prompt.promptCategory),
      )
      .map((prompt) => ({
        promptCategory: prompt.promptCategory,
        prompt: prompt.prompt,
        provider: orUndefined(prompt.provider),
        model: orUndefined(prompt.model),
      })),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toDailyQuote(row: DailyQuoteRow): DailyQuote {
  return {
    id: row.id,
    date: row.date,
    quoteOfTheDay: row.quoteOfTheDay,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toWorkoutRoutine(row: WorkoutRoutineRow): WorkoutRoutine {
  return {
    id: row.id,
    userId: row.userId,
    status: row.status,
    dailyCalorieTarget: orUndefined(row.dailyCalorieTarget),
    summary: orUndefined(row.summary),
    days: row.days.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      status: day.status,
      targetCaloriesBurned: day.targetCaloriesBurned,
      // Absent on routines generated before these fields existed.
      caloriesFromRunning: day.caloriesFromRunning ?? 0,
      caloriesFromExercises: day.caloriesFromExercises ?? 0,
      stepsTarget: day.stepsTarget ?? 0,
      runningDistanceKm: orUndefined(day.runningDistanceKm),
      runningDurationMin: orUndefined(day.runningDurationMin),
      focus: day.focus,
      exercises: day.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.exerciseName,
        sets: exercise.sets,
        reps: orUndefined(exercise.reps),
        durationSec: orUndefined(exercise.durationSec),
        restSeconds: orUndefined(exercise.restSeconds),
        estimatedCalories: exercise.estimatedCalories ?? 0,
        citations: toCitations(exercise.citations),
      })),
    })),
    error: orUndefined(row.error),
    generatedAt: isoOrUndefined(row.generatedAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toDietPlan(row: DietPlanRow): DietPlan {
  return {
    id: row.id,
    userId: row.userId,
    status: row.status,
    summary: orUndefined(row.summary),
    dietTypes: row.dietTypes,
    cuisine: row.cuisine,
    exclude: row.exclude,
    mealsPerDay: row.mealsPerDay,
    days: row.days.map((day) => ({
      dayOfWeek: day.dayOfWeek,
      targetCalories: day.targetCalories,
      targetProteinG: orUndefined(day.targetProteinG),
      targetFatG: orUndefined(day.targetFatG),
      targetCarbsG: orUndefined(day.targetCarbsG),
      meals: day.meals.map((meal) => ({
        id: meal.id,
        name: meal.name,
        totalCalories: meal.totalCalories,
        totalProteinG: meal.totalProteinG,
        totalFatG: meal.totalFatG,
        totalCarbsG: meal.totalCarbsG,
        citations: toCitations(meal.citations),
        items: meal.items.map((item) => ({
          id: item.id,
          name: item.name,
          description: orUndefined(item.description),
          calories: item.calories,
          proteinG: item.proteinG,
          fatG: item.fatG,
          carbsG: item.carbsG,
        })),
      })),
    })),
    error: orUndefined(row.error),
    generatedAt: isoOrUndefined(row.generatedAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toGoal(row: GoalRow): Goal {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    title: row.title,
    targetValue: row.targetValue,
    startValue: row.startValue,
    currentValue: row.currentValue,
    unit: row.unit,
    deadline: orUndefined(row.deadline),
    status: row.status,
    achievedAt: isoOrUndefined(row.achievedAt),
    exerciseId: orUndefined(row.exerciseId),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toChatConversation(row: ChatConversationRow): ChatConversation {
  return {
    id: row.id,
    userId: row.userId,
    title: orUndefined(row.title),
    messageCount: row.messageCount,
    lastMessageAt: isoOrUndefined(row.lastMessageAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role,
    content: row.content,
    citations: toCitations(row.citations),
    inputTokens: orUndefined(row.inputTokens),
    outputTokens: orUndefined(row.outputTokens),
    totalTokens: orUndefined(row.totalTokens),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

/** `counts` comes from a separate groupBy aggregate — see `notifications.service.ts`. */
export function toNotificationCampaign(
  row: NotificationCampaignRow,
  counts: NotificationDeliveryCounts,
): NotificationCampaign {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    targetType: row.targetType,
    targetUserIds: row.targetUserIds.length > 0 ? row.targetUserIds : undefined,
    targetPlatform: row.targetPlatform,
    status: row.status,
    scheduledAt: isoOrUndefined(row.scheduledAt),
    sentAt: isoOrUndefined(row.sentAt),
    error: orUndefined(row.error),
    recipientCount: row.recipientCount,
    createdByEmail: row.createdByEmail,
    counts,
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toNotificationDelivery(
  row: NotificationDeliveryRow,
): NotificationDelivery {
  return {
    id: row.id,
    campaignId: row.campaignId,
    userId: row.userId,
    userEmail: row.userEmail,
    userDisplayName: row.userDisplayName,
    pushToken: row.pushToken,
    platform: orUndefined(row.platform),
    status: row.status,
    errorCode: orUndefined(row.errorCode),
    errorMessage: orUndefined(row.errorMessage),
    sentAt: isoOrUndefined(row.sentAt),
    deliveredAt: isoOrUndefined(row.deliveredAt),
    failedAt: isoOrUndefined(row.failedAt),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toChatCreditPurchase(
  row: ChatCreditPurchaseRow & { user?: { email: string } | null },
): ChatCreditPurchase {
  return {
    id: row.id,
    userId: row.userId,
    ...(row.user ? { userEmail: row.user.email } : {}),
    revenueCatPurchaseId: row.revenueCatPurchaseId,
    storeTransactionId: orUndefined(row.storeTransactionId),
    productId: row.productId,
    storeIdentifier: orUndefined(row.storeIdentifier),
    packageLookupKey: orUndefined(row.packageLookupKey),
    tokens: row.tokens,
    revenueUsd: orUndefined(row.revenueUsd),
    store: orUndefined(row.store),
    environment: row.environment,
    purchasedAt: iso(row.purchasedAt),
    refundedAt: isoOrUndefined(row.refundedAt ?? null),
    createdAt: iso(row.createdAt),
  };
}
