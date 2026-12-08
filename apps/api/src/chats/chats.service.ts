import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import {
  paginate,
  toCalorieConfig,
  toChatConversation,
  toChatMessage,
  toSkipTake,
  type ChatConversationRow,
} from '@fitness/db';
import { resolveModelConfig, resolvePrompt } from '@fitness/ai';
import type {
  AskQuestionPayload,
  ChatConversation,
  ChatConversationDetail,
  ChatMessage,
  Citation,
  Id,
  Paginated,
} from '@fitness/types';
import {
  ASK_QUESTION_MARKER,
  ChatMessageRole,
  LlmProvider,
  PromptCategory,
  WorkoutStatus,
  bmiCategory,
  calculateBmi,
  energyProfile,
  yearsSince,
} from '@fitness/types';
import {
  dayOfWeekSchema,
  dietCuisineSchema,
  dietTypeSchema,
  equipmentSchema,
  exerciseQuerySchema,
  generateDietPlanSchema,
  muscleGroupSchema,
  routineDayStatusSchema,
  type ChatMessageQueryInput,
  type ChatQueryInput,
  type CreateChatInput,
  type GenerateDietPlanInput,
  type SendChatMessageInput,
  type UpdateChatInput,
} from '@fitness/validation';
import {
  generateObject,
  generateText,
  stepCountIs,
  streamText,
  tool,
  type LanguageModel,
} from 'ai';
import { z } from 'zod';

import {
  AI_MODEL_RESOLVER,
  AI_SEARCH_TOOL_RESOLVER,
  requireModel,
  type AiModelResolver,
  type AiSearchToolResolver,
} from '../ai/ai.module';
import { LIMITS } from '../config/constants';
import { DietPlansService } from '../diets/diet-plans.service';
import { ExercisesService } from '../exercises/exercises.service';
import { refreshAllowance } from '../subscriptions/premium-allowance';
import { PrismaService } from '../prisma/prisma.service';
import { WorkoutRoutineService } from '../routines/workout-routine.service';
import {
  buildChatWorkflow,
  buildUserProfileContext,
  buildChatCategorizationPrompt,
  buildFinalWorkflowInstruction,
  buildWorkflowPlannerPrompt,
  chatCategorizationSchema,
  chatWorkflowPlanSchema,
  deterministicChatCategorization,
  enforceChatCitationPolicy,
  type ChatCategorization,
  type ChatProfileSnapshot,
  type ChatWorkflow,
  type ChatWorkflowPlan,
} from './chat-workflow';

const TITLE_MAX = LIMITS.chatTitle.max;
const ASK_QUESTION_TOOL = 'askQuestion';
// getUserDetails/getCurrentRoutine/getCurrentDietPlan/listExercises, an edit
// (routine or diet), then (optionally) askQuestion or a final answer.
const MAX_AGENT_STEPS = 10;
const DIET_SAVE_CONFIRM_RE =
  /\b(yes|yeah|yep|ok|okay|confirm|confirmed|do it|go ahead|looks good|save it|save this|update it)\b/i;
const DIET_SAVE_DECLINE_RE = /\b(no|nope|don't|dont|cancel|stop|not now)\b/i;
const MAX_CHAT_CITATIONS = 4;
const DEFAULT_WORKOUT_HISTORY_LIMIT = 8;
export const CHAT_PRIVACY_POLICY_VERSION = '2026-10-15';
const MAX_WORKOUT_HISTORY_LIMIT = 15;
const DEFAULT_WORKOUT_HISTORY_DAYS = 90;

function titleFromContent(content: string): string {
  const trimmed = content.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= TITLE_MAX) return trimmed;
  return `${trimmed.slice(0, TITLE_MAX - 1).trimEnd()}…`;
}

function buildAssistantContent(event: {
  text: string;
  content: readonly unknown[];
}): string {
  const isAskQuestionCall = (part: unknown): part is { input: unknown } =>
    typeof part === 'object' &&
    part !== null &&
    (part as { type?: unknown }).type === 'tool-call' &&
    (part as { toolName?: unknown }).toolName === ASK_QUESTION_TOOL;

  const questionCall = event.content.find(isAskQuestionCall);

  const lead = event.text.trim();
  if (!questionCall) return lead;

  const payload = questionCall.input as AskQuestionPayload;
  const json = JSON.stringify(payload);
  return lead
    ? `${lead}\n${ASK_QUESTION_MARKER}${json}`
    : `${ASK_QUESTION_MARKER}${json}`;
}

function confirmsDietSave(content: string): boolean {
  return (
    DIET_SAVE_CONFIRM_RE.test(content) && !DIET_SAVE_DECLINE_RE.test(content)
  );
}

function dedupeSearchSources(sources: readonly unknown[]): Citation[] {
  const byUrl = new Map<string, Citation>();
  for (const source of sources) {
    if (typeof source !== 'object' || source === null) continue;
    const { sourceType, url, title } = source as Record<string, unknown>;
    if (sourceType !== 'url' || typeof url !== 'string' || byUrl.has(url)) {
      continue;
    }
    byUrl.set(url, {
      title: typeof title === 'string' && title.trim() ? title.trim() : url,
      url,
    });
    if (byUrl.size >= MAX_CHAT_CITATIONS) break;
  }
  return Array.from(byUrl.values());
}

function mergeCitations(
  primary: readonly Citation[],
  secondary: readonly Citation[],
): Citation[] {
  const byUrl = new Map<string, Citation>();
  for (const citation of [...primary, ...secondary]) {
    if (byUrl.has(citation.url)) continue;
    byUrl.set(citation.url, citation);
    if (byUrl.size >= MAX_CHAT_CITATIONS) break;
  }
  return Array.from(byUrl.values());
}

@Injectable()
export class ChatsService {
  private readonly logger = new Logger(ChatsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly workoutRoutines: WorkoutRoutineService,
    private readonly exercises: ExercisesService,
    private readonly dietPlans: DietPlansService,
    @Inject(AI_MODEL_RESOLVER) private readonly resolveModel: AiModelResolver,
    @Inject(AI_SEARCH_TOOL_RESOLVER)
    private readonly resolveSearchTool: AiSearchToolResolver,
  ) {}

  async getPrivacyAcceptance(userId: Id) {
    return this.prisma.chatPrivacyAcceptance.findUnique({ where: { userId } });
  }

  async acceptPrivacyPolicy(userId: Id) {
    return this.prisma.chatPrivacyAcceptance.upsert({
      where: { userId },
      create: { userId, policyVersion: CHAT_PRIVACY_POLICY_VERSION },
      update: {
        policyVersion: CHAT_PRIVACY_POLICY_VERSION,
        acceptedAt: new Date(),
      },
    });
  }

  async list(
    userId: Id,
    query: ChatQueryInput,
  ): Promise<Paginated<ChatConversation>> {
    const where = { userId };
    const { skip, take } = toSkipTake(query);

    const [rows, total] = await Promise.all([
      this.prisma.chatConversation.findMany({
        where,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.chatConversation.count({ where }),
    ]);

    return paginate(rows.map(toChatConversation), query, total);
  }

  async findById(userId: Id, id: Id): Promise<ChatConversationDetail> {
    const conversation = await this.getOwned(userId, id);
    const messages = await this.prisma.chatMessage.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'asc' },
      take: LIMITS.chatContextMessages,
    });

    return {
      ...toChatConversation(conversation),
      messages: messages.map(toChatMessage),
    };
  }

  async listMessages(
    userId: Id,
    conversationId: Id,
    query: ChatMessageQueryInput,
  ): Promise<Paginated<ChatMessage>> {
    await this.getOwned(userId, conversationId);

    const where = { conversationId };
    const { skip, take } = toSkipTake(query);

    const [rows, total] = await Promise.all([
      this.prisma.chatMessage.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.chatMessage.count({ where }),
    ]);

    return paginate(rows.map(toChatMessage), query, total);
  }

  async create(userId: Id, input: CreateChatInput): Promise<ChatConversation> {
    const row = await this.prisma.chatConversation.create({
      data: {
        userId,
        ...(input.title ? { title: input.title } : {}),
      },
    });

    return toChatConversation(row);
  }

  async update(
    userId: Id,
    id: Id,
    input: UpdateChatInput,
  ): Promise<ChatConversation> {
    await this.getOwned(userId, id);

    const row = await this.prisma.chatConversation.update({
      where: { id },
      data: { title: input.title },
    });

    return toChatConversation(row);
  }

  async remove(userId: Id, id: Id): Promise<void> {
    await this.getOwned(userId, id);

    await this.prisma.chatMessage.deleteMany({ where: { conversationId: id } });
    await this.prisma.chatConversation.delete({ where: { id } });
  }

  private userDetailsTool(userId: Id) {
    return tool({
      description:
        'This user’s profile: age, sex, height, weight, BMI, activity level, ' +
        'fitness goals, plus their computed BMR, TDEE and daily calorie ' +
        'target. Call before guessing any of these — never estimate calorie ' +
        'figures yourself, quote the ones returned here.',
      inputSchema: z.object({}),
      execute: async () => {
        const user = await this.prisma.user.findUnique({
          where: { id: userId },
        });
        if (!user) throw new Error('User no longer exists');

        const latest = await this.prisma.bodyMeasurement.findFirst({
          where: { userId },
          orderBy: { recordedAt: 'desc' },
        });

        const heightCm = user.profile.heightCm ?? null;
        const weightKg = latest?.weightKg ?? null;
        const ageYears = user.profile.dateOfBirth
          ? yearsSince(user.profile.dateOfBirth)
          : null;
        const bmi =
          heightCm && weightKg ? calculateBmi(heightCm, weightKg) : null;

        const settings = await this.prisma.appSettings.findFirst();
        const energy = energyProfile(
          {
            weightKg,
            heightCm,
            ageYears,
            sex: user.profile.sex ?? null,
            activityLevel: user.profile.activityLevel ?? null,
            fitnessGoals: user.profile.fitnessGoals,
          },
          toCalorieConfig(settings?.calorieConfig),
        );

        return {
          displayName: user.profile.displayName,
          ageYears,
          sex: user.profile.sex ?? null,
          heightCm,
          weightKg,
          activityLevel: user.profile.activityLevel ?? null,
          fitnessGoals: user.profile.fitnessGoals,
          bmi,
          bmiCategory: bmi ? bmiCategory(bmi) : null,
          // Computed server-side — quote these rather than inventing figures.
          bmr: energy.bmr,
          tdee: energy.tdee,
          targetCalories: energy.targetCalories,
          units: user.preferences.units,
        };
      },
    });
  }

  private askQuestionTool() {
    return tool({
      description:
        'Ask a short multiple-choice question (2-5 options) when you need ' +
        'the user to decide something instead of guessing. Ends your turn ' +
        '— no other text alongside it; their tap is their next message.',
      inputSchema: z.object({
        question: z.string().trim().min(1).max(200),
        options: z.array(z.string().trim().min(1).max(60)).min(2).max(5),
        allowMultiple: z.boolean().optional(),
      }),
    });
  }

  private getCurrentRoutineTool(userId: Id) {
    return tool({
      description:
        'This user’s current AI-generated weekly workout routine (status, ' +
        'days, exercises). Call before discussing or editing it.',
      inputSchema: z.object({}),
      execute: async () => {
        try {
          return await this.workoutRoutines.findCurrent(userId);
        } catch {
          return {
            status: 'none',
            message:
              'This user has no workout routine yet — one is generated ' +
              'automatically after signup, or they can trigger it from the ' +
              'app’s home screen.',
          };
        }
      },
    });
  }

  private listExercisesTool(userId: Id) {
    return tool({
      description:
        'Search the exercise catalogue for valid exerciseId values. Call ' +
        'before updateRoutineDay — never invent an id.',
      inputSchema: z.object({
        search: z.string().trim().min(1).max(120).optional(),
        muscleGroup: muscleGroupSchema.optional(),
        equipment: equipmentSchema.optional(),
      }),
      execute: async ({ search, muscleGroup, equipment }) => {
        const page = await this.exercises.list(
          userId,
          exerciseQuerySchema.parse({
            search,
            muscleGroup,
            equipment,
            limit: 40,
          }),
        );
        return page.items.map((exercise) => ({
          exerciseId: exercise.id,
          name: exercise.name,
          category: exercise.category,
          primaryMuscles: exercise.primaryMuscles,
          equipment: exercise.equipment,
        }));
      },
    });
  }

  private getWorkoutHistoryTool(userId: Id) {
    return tool({
      description:
        'Recent completed workout history with exercises, completed sets, reps, ' +
        'weights, volume, and recent set history. Call for questions like ' +
        '"my exercise history", "reps history", progress, personal training ' +
        'history, or how to build a muscle based on what the user has done.',
      inputSchema: z.object({
        exerciseName: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .optional()
          .describe(
            'Optional exercise or muscle text to filter by, e.g. shoulder, bench, squat.',
          ),
        days: z.number().int().min(7).max(365).optional(),
        limit: z
          .number()
          .int()
          .min(1)
          .max(MAX_WORKOUT_HISTORY_LIMIT)
          .optional(),
      }),
      execute: async ({ exerciseName, days, limit }) => {
        const since = new Date();
        since.setDate(since.getDate() - (days ?? DEFAULT_WORKOUT_HISTORY_DAYS));
        const normalizedSearch = exerciseName?.trim().toLowerCase();
        const take = limit ?? DEFAULT_WORKOUT_HISTORY_LIMIT;

        const workouts = await this.prisma.workout.findMany({
          where: {
            userId,
            status: WorkoutStatus.Completed,
            startedAt: { gte: since },
          },
          orderBy: { startedAt: 'desc' },
          take: Math.min(MAX_WORKOUT_HISTORY_LIMIT, Math.max(take, 1)),
        });

        const exerciseMap = new Map<
          string,
          {
            exerciseId: string;
            exerciseName: string;
            workouts: number;
            completedSets: number;
            totalReps: number;
            totalVolumeKg: number;
            bestReps?: number;
            bestWeightKg?: number;
            latestAt?: string;
            recentSets: {
              date: string;
              reps?: number;
              weightKg?: number;
              durationSec?: number;
              distanceM?: number;
              rpe?: number;
            }[];
          }
        >();

        const recentWorkouts = workouts.map((workout) => {
          const exercises = workout.exercises
            .filter((exercise) => {
              if (!normalizedSearch) return true;
              return exercise.exerciseName
                .toLowerCase()
                .includes(normalizedSearch);
            })
            .map((exercise) => {
              const completedSets = exercise.sets.filter(
                (set) => set.completed,
              );
              const totalReps = completedSets.reduce(
                (sum, set) => sum + (set.reps ?? 0),
                0,
              );
              const totalVolumeKg = completedSets.reduce(
                (sum, set) =>
                  sum +
                  (set.weightKg != null && set.reps != null
                    ? set.weightKg * set.reps
                    : 0),
                0,
              );

              const entry = exerciseMap.get(exercise.exerciseId) ?? {
                exerciseId: exercise.exerciseId,
                exerciseName: exercise.exerciseName,
                workouts: 0,
                completedSets: 0,
                totalReps: 0,
                totalVolumeKg: 0,
                recentSets: [],
              };
              entry.workouts += 1;
              entry.completedSets += completedSets.length;
              entry.totalReps += totalReps;
              entry.totalVolumeKg += totalVolumeKg;
              entry.latestAt ??= workout.startedAt.toISOString();

              for (const set of completedSets) {
                if (set.reps != null) {
                  entry.bestReps = Math.max(entry.bestReps ?? 0, set.reps);
                }
                if (set.weightKg != null) {
                  entry.bestWeightKg = Math.max(
                    entry.bestWeightKg ?? 0,
                    set.weightKg,
                  );
                }
                if (entry.recentSets.length < 8) {
                  entry.recentSets.push({
                    date: workout.startedAt.toISOString(),
                    ...(set.reps != null ? { reps: set.reps } : {}),
                    ...(set.weightKg != null ? { weightKg: set.weightKg } : {}),
                    ...(set.durationSec != null
                      ? { durationSec: set.durationSec }
                      : {}),
                    ...(set.distanceM != null
                      ? { distanceM: set.distanceM }
                      : {}),
                    ...(set.rpe != null ? { rpe: set.rpe } : {}),
                  });
                }
              }
              exerciseMap.set(exercise.exerciseId, entry);

              return {
                exerciseId: exercise.exerciseId,
                exerciseName: exercise.exerciseName,
                completedSets: completedSets.length,
                totalReps,
                totalVolumeKg,
                sets: completedSets.map((set) => ({
                  order: set.order,
                  ...(set.reps != null ? { reps: set.reps } : {}),
                  ...(set.weightKg != null ? { weightKg: set.weightKg } : {}),
                  ...(set.durationSec != null
                    ? { durationSec: set.durationSec }
                    : {}),
                  ...(set.distanceM != null
                    ? { distanceM: set.distanceM }
                    : {}),
                  ...(set.rpe != null ? { rpe: set.rpe } : {}),
                })),
              };
            });

          return {
            workoutId: workout.id,
            name: workout.name,
            startedAt: workout.startedAt.toISOString(),
            completedAt: workout.completedAt?.toISOString(),
            durationSec: workout.durationSec,
            stats: workout.stats,
            exercises,
          };
        });

        const filteredWorkouts = recentWorkouts.filter(
          (workout) => workout.exercises.length > 0,
        );

        return {
          rangeDays: days ?? DEFAULT_WORKOUT_HISTORY_DAYS,
          filter: exerciseName ?? null,
          workoutCount: filteredWorkouts.length,
          recentWorkouts: filteredWorkouts,
          exerciseHistory: Array.from(exerciseMap.values()).sort(
            (a, b) => b.completedSets - a.completedSets,
          ),
        };
      },
    });
  }

  private updateRoutineDayTool(userId: Id) {
    return tool({
      description:
        'Edit one weekday of the user’s active routine (exercises, focus, ' +
        'step target, or make it rest). `exercises`, if given, fully ' +
        'replaces that day’s list — include every exercise it should end ' +
        'up with, not just the changed one. Ids from listExercises. Ask ' +
        'via askQuestion first if it’s ambiguous which day/exercise is meant.',
      inputSchema: z.object({
        dayOfWeek: dayOfWeekSchema,
        status: routineDayStatusSchema.optional(),
        focus: z.string().trim().min(1).max(120).optional(),
        stepsTarget: z.number().int().nonnegative().optional(),
        exercises: z
          .array(
            z.object({
              exerciseId: z.string(),
              sets: z.number().int().positive(),
              reps: z.number().int().positive().optional(),
              durationSec: z.number().int().positive().optional(),
              restSeconds: z.number().int().positive().optional(),
              estimatedCalories: z.number().int().positive().optional(),
            }),
          )
          .max(30)
          .optional(),
      }),
      execute: async ({ dayOfWeek, ...patch }) =>
        this.workoutRoutines.updateDay(userId, dayOfWeek, patch),
    });
  }

  private getCurrentDietPlanTool(userId: Id) {
    return tool({
      description:
        'This user’s current AI-generated weekly diet plan (status, diet ' +
        'type, cuisine, excluded foods, days, meals). Call before ' +
        'discussing or editing it.',
      inputSchema: z.object({}),
      execute: async () => {
        try {
          return await this.dietPlans.findCurrent(userId);
        } catch {
          return {
            status: 'none',
            message:
              'This user has no diet plan yet — they can create one from ' +
              'the app’s Diet tab, or you can call regenerateDietPlan to ' +
              'make one now.',
          };
        }
      },
    });
  }

  private updateDietDayTool(userId: Id) {
    return tool({
      description:
        'Edit one weekday of the user’s active diet plan — retarget its ' +
        'calories/macros, or replace its meals. `meals`, if given, fully ' +
        'replaces that day’s meal list — include every meal it should end ' +
        'up with (with every one of its items), not just the changed one. ' +
        'Use this for a single-day change (swap a meal, add a snack, drop ' +
        'an item); for a plan-wide change (diet type, cuisine, excluded ' +
        'foods, meals per day) use regenerateDietPlan instead. Ask via ' +
        'askQuestion first if it’s ambiguous which day/meal is meant.',
      inputSchema: z.object({
        dayOfWeek: dayOfWeekSchema,
        targetCalories: z.number().int().nonnegative().optional(),
        targetProteinG: z.number().int().nonnegative().optional(),
        targetFatG: z.number().int().nonnegative().optional(),
        targetCarbsG: z.number().int().nonnegative().optional(),
        meals: z
          .array(
            z.object({
              name: z.string().trim().min(1).max(80),
              items: z
                .array(
                  z.object({
                    name: z.string().trim().min(1).max(120),
                    description: z.string().trim().min(1).max(120).optional(),
                    calories: z.number().int().nonnegative(),
                    proteinG: z.number().int().nonnegative(),
                    fatG: z.number().int().nonnegative(),
                    carbsG: z.number().int().nonnegative(),
                  }),
                )
                .min(1)
                .max(6),
            }),
          )
          .max(6)
          .optional(),
      }),
      execute: async ({ dayOfWeek, ...patch }) =>
        this.dietPlans.updateDay(userId, dayOfWeek, patch),
    });
  }

  private regenerateDietPlanTool(userId: Id, latestUserContent: string) {
    return tool({
      description:
        'Rebuild the user’s ENTIRE weekly diet plan with new preferences ' +
        '— diet type, cuisine, excluded foods and/or meals per day. Use ' +
        'this for a plan-wide change ("make me vegan", "switch to Italian ' +
        'food", "5 meals a day instead of 4") or a first-time plan, not a ' +
        'single-day edit (use updateDietDay for that). Any field left ' +
        'unset keeps what the user currently has, or a sensible default ' +
        'for a first plan — call this with whatever they told you rather ' +
        'than interrogating them field by field. Only ask first — with ' +
        'askQuestion, one specific thing, never several bundled into one ' +
        'message — when a field is genuinely ambiguous (e.g. "change my ' +
        'diet" with no hint which way). Before calling this tool, the ' +
        'latest user reply must clearly confirm saving the 7-day plan to ' +
        'their Diets list after you ask "Should I update this in your ' +
        'Diets list?". If not confirmed yet, use askQuestion first.',
      inputSchema: z.object({
        dietTypes: z.array(dietTypeSchema).min(1).max(3).optional(),
        cuisine: dietCuisineSchema.optional(),
        exclude: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
        mealsPerDay: z.number().int().min(2).max(6).optional(),
      }),
      execute: async (input) => {
        if (!confirmsDietSave(latestUserContent)) {
          return {
            status: 'needs_confirmation',
            message:
              'Ask the user to confirm before saving: "Should I update this in your Diets list?"',
          };
        }

        const current = await this.dietPlans
          .findCurrent(userId)
          .catch(() => null);

        const merged: GenerateDietPlanInput = generateDietPlanSchema.parse({
          dietTypes: input.dietTypes ?? current?.dietTypes,
          cuisine: input.cuisine ?? current?.cuisine,
          exclude: input.exclude ?? current?.exclude,
          mealsPerDay: input.mealsPerDay ?? current?.mealsPerDay,
        });

        // No request/IP available from a chat tool call — fine, since
        // `cuisine` only falls back to IP-resolution when still unset after
        // merging with the current plan, which only happens for a brand new
        // plan where the model also didn't specify one.
        return this.dietPlans.regenerate(userId, merged, undefined);
      },
    });
  }

  private async profileSnapshot(userId: Id): Promise<ChatProfileSnapshot> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const latest = await this.prisma.bodyMeasurement.findFirst({
      where: { userId },
      orderBy: { recordedAt: 'desc' },
    });
    const currentDietPlan = await this.prisma.dietPlan.findFirst({
      where: { userId, status: { in: ['active', 'generating'] } },
      orderBy: { createdAt: 'desc' },
      select: {
        dietTypes: true,
        cuisine: true,
        exclude: true,
        mealsPerDay: true,
      },
    });

    return {
      displayName: user.profile.displayName ?? null,
      ageYears: user.profile.dateOfBirth
        ? yearsSince(user.profile.dateOfBirth)
        : null,
      sex: user.profile.sex ?? null,
      heightCm: user.profile.heightCm ?? null,
      weightKg: latest?.weightKg ?? null,
      activityLevel: user.profile.activityLevel ?? null,
      fitnessGoals: user.profile.fitnessGoals,
      dietTypes: currentDietPlan?.dietTypes ?? [],
      dietCuisine: currentDietPlan?.cuisine ?? null,
      dietExclusions: currentDietPlan?.exclude ?? [],
      mealsPerDay: currentDietPlan?.mealsPerDay ?? null,
    };
  }

  private deterministicPlan(workflow: ChatWorkflow): ChatWorkflowPlan {
    const responseMode =
      workflow.state === 'needs_profile_input'
        ? 'ask_profile_question'
        : workflow.intent === 'personalized_plan' ||
            workflow.intent === 'personalized_edit'
          ? 'edit_or_generate'
          : 'answer';

    return {
      workflowState: workflow.state,
      responseMode,
      requiredToolNames:
        workflow.state === 'ready_for_personalized_answer'
          ? workflow.requiresDietPreferences
            ? ['getUserDetails', 'getCurrentDietPlan']
            : ['getUserDetails']
          : [],
      assumptions: [],
      answerOutline:
        workflow.state === 'needs_profile_input'
          ? [`Ask for ${workflow.missingProfileFields[0]}.`]
          : ['Answer briefly within Fit Crate scope.'],
    };
  }

  private async planWorkflow(
    model: LanguageModel,
    content: string,
    workflow: ChatWorkflow,
    categorization: ChatCategorization,
  ): Promise<ChatWorkflowPlan> {
    try {
      const result = await generateObject({
        model,
        schema: chatWorkflowPlanSchema,
        system:
          'Create a compact execution plan for a fitness chat reply. ' +
          'Respect the provided workflow exactly.',
        prompt: buildWorkflowPlannerPrompt(content, workflow, categorization),
      });
      return result.object;
    } catch (error) {
      this.logger.warn(
        `Chat workflow planner failed; using deterministic fallback: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return this.deterministicPlan(workflow);
    }
  }

  private async categorizeChat(
    fallbackModel: LanguageModel,
    content: string,
    workflow: ChatWorkflow,
    prompts:
      | {
          promptCategory: string;
          prompt: string;
          provider?: LlmProvider | null;
          model?: string | null;
        }[]
      | undefined,
  ): Promise<ChatCategorization> {
    const fallback = deterministicChatCategorization(content, workflow);
    if (fallback.category === 'personal_data' && !fallback.citationsRequired) {
      return fallback;
    }
    const modelConfig = resolveModelConfig(
      PromptCategory.ChatCategorization,
      prompts,
    );
    const model = this.resolveModel(modelConfig) ?? fallbackModel;

    try {
      const result = await generateObject({
        model,
        schema: chatCategorizationSchema,
        system: resolvePrompt(PromptCategory.ChatCategorization, prompts),
        prompt: buildChatCategorizationPrompt(content, workflow),
        providerOptions: { openai: { reasoningEffort: 'low' } },
      });

      if (result.object.safe === false) {
        return { ...result.object, citationsRequired: false };
      }

      // The classifier distinguishes saved-data retrieval from advice; keywords
      // such as "weight" alone must not force citations back on.
      return enforceChatCitationPolicy(content, result.object);
    } catch (error) {
      this.logger.warn(
        `Chat categorization failed; using deterministic fallback: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return fallback;
    }
  }

  private async searchChatCitations(
    model: LanguageModel,
    modelConfig: Parameters<AiSearchToolResolver>[0],
    content: string,
    categorization: ChatCategorization,
  ): Promise<Citation[]> {
    if (!categorization.safe || !categorization.citationsRequired) return [];

    const searchTool = this.resolveSearchTool(modelConfig);
    if (!searchTool) return [];

    try {
      const result = await generateText({
        model,
        prompt:
          'Use web search to find 2-4 reliable sources for this fitness, ' +
          'nutrition, healthy weight, calorie, or diet-plan question. ' +
          'Prefer medical, nutrition, government, university, or other ' +
          `reputable sources. User question: ${content}`,
        tools: { webSearch: searchTool },
        stopWhen: stepCountIs(3),
        providerOptions: { openai: { reasoningEffort: 'low' } },
      });

      return dedupeSearchSources(result.steps.flatMap((step) => step.sources));
    } catch (error) {
      this.logger.warn(
        `Chat citation search failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return [];
    }
  }

  /**
   * Bills one reply, in order: the reply's tokens from the premium allowance
   * (it expires, so it goes first), a free message credit, then the reply's
   * tokens from the purchased balance. Conditional updates keep two
   * concurrent replies from both spending the last of a bucket.
   */
  private async chargeReply(userId: Id, totalTokens: number): Promise<void> {
    const usedPremium = await this.prisma.user.updateMany({
      where: {
        id: userId,
        premiumTokens: { gt: 0 },
        premiumTokensExpireAt: { gt: new Date() },
      },
      data: { premiumTokens: { decrement: totalTokens } },
    });
    if (usedPremium.count > 0) {
      await this.prisma.user.updateMany({
        where: { id: userId, premiumTokens: { lt: 0 } },
        data: { premiumTokens: 0 },
      });
      return;
    }

    const usedCredit = await this.prisma.user.updateMany({
      where: { id: userId, remainingCredits: { gt: 0 } },
      data: { remainingCredits: { decrement: 1 } },
    });
    if (usedCredit.count > 0 || totalTokens <= 0) return;

    await this.prisma.user.update({
      where: { id: userId },
      data: { tokenBalance: { decrement: totalTokens } },
    });
    // The last reply can cost more than what was left; absorb the overdraft
    // rather than carrying a negative balance into the next top-up.
    await this.prisma.user.updateMany({
      where: { id: userId, tokenBalance: { lt: 0 } },
      data: { tokenBalance: 0 },
    });
  }

  async streamReply(
    userId: Id,
    conversationId: Id,
    input: SendChatMessageInput,
  ) {
    const acceptance = await this.getPrivacyAcceptance(userId);
    if (
      !acceptance ||
      acceptance.policyVersion !== CHAT_PRIVACY_POLICY_VERSION
    ) {
      throw new HttpException(
        'Chat privacy policy acceptance is required.',
        HttpStatus.FORBIDDEN,
      );
    }
    const settings = await this.prisma.appSettings.findFirst();
    const modelConfig = resolveModelConfig(
      PromptCategory.UserChat,
      settings?.aiPrompts,
    );
    const model = requireModel(this.resolveModel(modelConfig));
    const conversation = await this.getOwned(userId, conversationId);

    await refreshAllowance(this.prisma, userId);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    const hasPremiumTokens =
      user.premiumTokens > 0 &&
      (user.premiumTokensExpireAt?.getTime() ?? 0) > Date.now();
    if (
      !hasPremiumTokens &&
      (user.remainingCredits ?? 0) < 1 &&
      (user.tokenBalance ?? 0) <= 0
    ) {
      throw new HttpException(
        'You’re out of chat credits. Top up tokens to keep chatting with your coach.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const now = new Date();
    const userMessageRow = await this.prisma.chatMessage.create({
      data: {
        conversationId,
        role: ChatMessageRole.User,
        content: input.content,
      },
    });

    const shouldSetTitle = !conversation.title;
    await this.prisma.chatConversation.update({
      where: { id: conversationId },
      data: {
        messageCount: { increment: 1 },
        lastMessageAt: now,
        ...(shouldSetTitle ? { title: titleFromContent(input.content) } : {}),
      },
    });

    const [history, profile] = await Promise.all([
      this.prisma.chatMessage.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'desc' },
        take: LIMITS.chatContextMessages,
      }),
      this.profileSnapshot(userId),
    ]);

    const workflow = buildChatWorkflow(input.content, profile);
    const categorization = await this.categorizeChat(
      model,
      input.content,
      workflow,
      settings?.aiPrompts,
    );
    const searchCitations = await this.searchChatCitations(
      model,
      modelConfig,
      input.content,
      categorization,
    );
    const citations =
      categorization.safe && categorization.citationsRequired
        ? mergeCitations(workflow.citations, searchCitations)
        : [];
    const responseWorkflow: ChatWorkflow = { ...workflow, citations };
    const workflowPlan = await this.planWorkflow(
      model,
      input.content,
      responseWorkflow,
      categorization,
    );

    const messages = history
      .reverse()
      .filter((message) => message.role !== ChatMessageRole.System)
      .map((message) => {
        // Strip the askQuestion marker+JSON back down to plain text so the
        // model doesn't see its own wire-format output as a prior turn.
        const lead = (
          message.content.split(ASK_QUESTION_MARKER)[0] ?? ''
        ).trim();
        return {
          role: message.role as 'user' | 'assistant',
          content:
            message.id === userMessageRow.id
              ? buildFinalWorkflowInstruction(
                  responseWorkflow,
                  categorization,
                  workflowPlan,
                  lead || message.content,
                )
              : lead || '(asked a clarifying question)',
        };
      });

    const system = [
      resolvePrompt(PromptCategory.UserChat, settings?.aiPrompts),
      buildUserProfileContext(profile),
    ].join('\n\n');

    const result = streamText({
      model,
      system,
      messages,
      tools: {
        getUserDetails: this.userDetailsTool(userId),
        getCurrentRoutine: this.getCurrentRoutineTool(userId),
        listExercises: this.listExercisesTool(userId),
        getWorkoutHistory: this.getWorkoutHistoryTool(userId),
        updateRoutineDay: this.updateRoutineDayTool(userId),
        getCurrentDietPlan: this.getCurrentDietPlanTool(userId),
        updateDietDay: this.updateDietDayTool(userId),
        regenerateDietPlan: this.regenerateDietPlanTool(userId, input.content),
        [ASK_QUESTION_TOOL]: this.askQuestionTool(),
      },
      stopWhen: stepCountIs(MAX_AGENT_STEPS),
      onFinish: async (event) => {
        const content = buildAssistantContent(event);
        if (!content) return;

        const inputTokens = event.totalUsage.inputTokens ?? 0;
        const outputTokens = event.totalUsage.outputTokens ?? 0;
        const totalTokens =
          event.totalUsage.totalTokens ?? inputTokens + outputTokens;
        this.logger.log(
          `Chat reply for user ${userId} (conversation ${conversationId}): ` +
            `${inputTokens} input + ${outputTokens} output = ${totalTokens} tokens, ` +
            `intent=${workflow.intent}, state=${workflow.state}, ` +
            `safe=${categorization.safe}, citationsRequired=${categorization.citationsRequired}, ` +
            `citations=${citations.length}`,
        );

        await this.prisma.chatMessage.create({
          data: {
            conversationId,
            role: ChatMessageRole.Assistant,
            content,
            citations,
            inputTokens,
            outputTokens,
            totalTokens,
          },
        });

        await this.prisma.chatConversation.update({
          where: { id: conversationId },
          data: {
            messageCount: { increment: 1 },
            lastMessageAt: new Date(),
          },
        });

        await this.prisma.user.update({
          where: { id: userId },
          data: {
            lifetimeInputTokens: { increment: inputTokens },
            lifetimeOutputTokens: { increment: outputTokens },
            lifetimeTotalTokens: { increment: totalTokens },
          },
        });
        await this.chargeReply(userId, totalTokens);
      },
    });

    return {
      userMessage: toChatMessage(userMessageRow),
      result,
    };
  }

  private async getOwned(userId: Id, id: Id): Promise<ChatConversationRow> {
    const conversation = await this.prisma.chatConversation.findUnique({
      where: { id },
    });

    if (!conversation || conversation.userId !== userId) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }
}
