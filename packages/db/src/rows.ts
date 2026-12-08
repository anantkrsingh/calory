import type {
  AppSettings,
  BodyMeasurement,
  ChatCreditPurchase,
  ChatConversation,
  ChatMessage,
  DailyMealLog,
  DailySteps,
  Exercise,
  Goal,
  NotificationCampaign,
  NotificationDelivery,
  PortionFood,
  Prisma,
  Routine,
  RoutineDay,
  RoutineDayExercise,
  SupportTicket,
  User,
  Workout,
  DailyQuote,
} from '@prisma/client';

/**
 * Prisma's generated model types collide by name with the wire contracts in
 * `@fitness/types` (`User` means two different things). Re-exporting them with a
 * `Row` suffix keeps both importable in the same file without aliasing at every
 * call site, and makes "this is a database shape" explicit.
 */
export type UserRow = User;
export type ExerciseRow = Exercise;
export type WorkoutRow = Workout;
export type RoutineRow = Routine;
export type BodyMeasurementRow = BodyMeasurement;
export type DailyStepsRow = DailySteps;
export type GoalRow = Goal;
export type AppSettingsRow = AppSettings;
export type DailyQuoteRow = DailyQuote;
export type RoutineDayRow = RoutineDay;
export type RoutineDayExerciseRow = RoutineDayExercise;
export type ChatConversationRow = ChatConversation;
export type ChatMessageRow = ChatMessage;
export type DailyMealLogRow = DailyMealLog;
export type NotificationCampaignRow = NotificationCampaign;
export type NotificationDeliveryRow = NotificationDelivery;
export type PortionFoodRow = PortionFood;
export type SupportTicketRow = SupportTicket;

/**
 * `days`/`exercises` are normalized into their own collections now (see the
 * schema comment on `WorkoutRoutine.days`), so assembling one full routine
 * needs this include everywhere it's read — single-sourced here rather than
 * repeated (and risking drifting order) at each call site.
 */
export const WORKOUT_ROUTINE_INCLUDE = {
  days: {
    orderBy: { order: 'asc' },
    include: { exercises: { orderBy: { order: 'asc' } } },
  },
} satisfies Prisma.WorkoutRoutineInclude;

export type WorkoutRoutineRow = Prisma.WorkoutRoutineGetPayload<{
  include: typeof WORKOUT_ROUTINE_INCLUDE;
}>;

/** Same reasoning as `WORKOUT_ROUTINE_INCLUDE`, one level deeper (days →
 * meals → items). */
export const DIET_PLAN_INCLUDE = {
  days: {
    orderBy: { order: 'asc' },
    include: {
      meals: {
        orderBy: { order: 'asc' },
        include: { items: { orderBy: { order: 'asc' } } },
      },
    },
  },
} satisfies Prisma.DietPlanInclude;

export type DietPlanRow = Prisma.DietPlanGetPayload<{
  include: typeof DIET_PLAN_INCLUDE;
}>;

export const SUPPORT_TICKET_ADMIN_INCLUDE = {
  user: { select: { email: true, profile: true } },
} satisfies Prisma.SupportTicketInclude;

export type SupportTicketAdminRow = Prisma.SupportTicketGetPayload<{
  include: typeof SUPPORT_TICKET_ADMIN_INCLUDE;
}>;

export type {
  AiPromptConfig as AiPromptConfigComposite,
  BodyMeasurements as BodyMeasurementsComposite,
  Citation as CitationComposite,
  PushToken as PushTokenComposite,
  RoutineExercise as RoutineExerciseComposite,
  RoutineSet as RoutineSetComposite,
  UserPreferences as UserPreferencesComposite,
  UserProfile as UserProfileComposite,
  WorkoutExercise as WorkoutExerciseComposite,
  WorkoutSet as WorkoutSetComposite,
  WorkoutStats as WorkoutStatsComposite,
} from '@prisma/client';
export type ChatCreditPurchaseRow = ChatCreditPurchase;
