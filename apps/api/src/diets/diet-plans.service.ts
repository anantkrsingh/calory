import { randomUUID } from 'node:crypto';

import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DIET_PLAN_INCLUDE, toDietPlan, toLoggedPortions } from '@fitness/db';
import { DayOfWeek } from '@fitness/types';
import type {
  DietPlan,
  DietPlanPreferences,
  Id,
  IsoDate,
  TodayDiet,
} from '@fitness/types';
import type {
  GenerateDietPlanInput,
  LogPortionInput,
  MarkDietItemsTakenInput,
  RemovePortionInput,
} from '@fitness/validation';

import { resolveDietCuisine } from './geo-cuisine';
import {
  refundDietGeneration,
  spendDietGeneration,
} from '../subscriptions/premium-allowance';
import { PrismaService } from '../prisma/prisma.service';
import { DietPlanQueue } from '../queues/diet-plan.queue';

const WEEKDAYS: DayOfWeek[] = [
  DayOfWeek.Sunday,
  DayOfWeek.Monday,
  DayOfWeek.Tuesday,
  DayOfWeek.Wednesday,
  DayOfWeek.Thursday,
  DayOfWeek.Friday,
  DayOfWeek.Saturday,
];

/** ISO date (`YYYY-MM-DD`) → weekday, matching `DietPlanDay.dayOfWeek`. */
function dayOfWeekOf(date: IsoDate): DayOfWeek {
  const jsDay = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return WEEKDAYS[jsDay] ?? DayOfWeek.Sunday;
}

@Injectable()
export class DietPlansService {
  private readonly logger = new Logger(DietPlansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: DietPlanQueue,
  ) {}

  /**
   * Never auto-triggered (unlike `WorkoutRoutineService.requestGeneration`
   * at registration) — a diet plan only exists once the user asks for one,
   * via the "Create my diet plan" button or the chat agent's tool call, both
   * of which land on `regenerate` below whether or not they already have one.
   */
  async requestGeneration(
    userId: Id,
    preferences: DietPlanPreferences,
  ): Promise<DietPlan | null> {
    try {
      const plan = await this.prisma.dietPlan.create({
        data: { userId, status: 'generating', ...preferences },
        include: DIET_PLAN_INCLUDE,
      });

      const job = await this.queue.generate({
        userId,
        dietPlanId: plan.id,
        preferences,
      });

      if (!job) {
        await this.prisma.dietPlan.update({
          where: { id: plan.id },
          data: { status: 'failed', error: 'Could not queue generation job' },
        });
        return null;
      }

      // Only retire the previous plan once the new job is safely queued.
      await this.prisma.dietPlan.updateMany({
        where: {
          userId,
          id: { not: plan.id },
          status: { in: ['generating', 'active'] },
        },
        data: { status: 'superseded' },
      });

      return toDietPlan(plan);
    } catch (error) {
      this.logger.error(
        `Could not request diet plan generation for ${userId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  /**
   * `input.cuisine` is only ever set by an explicit user/chat-agent choice —
   * when omitted, it's resolved here from `clientIp` (see `resolveDietCuisine`)
   * so every generated plan has a concrete cuisine, never "unset".
   */
  async regenerate(
    userId: Id,
    input: GenerateDietPlanInput,
    clientIp: string | undefined,
  ): Promise<DietPlan> {
    const preferences: DietPlanPreferences = {
      dietTypes: input.dietTypes,
      cuisine: input.cuisine ?? resolveDietCuisine(clientIp),
      exclude: input.exclude,
      mealsPerDay: input.mealsPerDay,
    };

    const bucket = await spendDietGeneration(this.prisma, userId);
    if (!bucket) {
      throw new HttpException(
        'You’ve used all your diet plan generations for now.',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const plan = await this.requestGeneration(userId, preferences);
    if (!plan) {
      await refundDietGeneration(this.prisma, userId, bucket);
      throw new ServiceUnavailableException(
        'Could not start diet plan generation, please try again',
      );
    }
    return plan;
  }

  /**
   * Edits one weekday of the user's active plan in place — the chat coach's
   * write path (swap a meal, add/remove an item, retarget a day's macros),
   * as opposed to `regenerate`'s full AI rewrite of the whole week (which is
   * still what a diet-type/cuisine/exclusion change needs, since those live
   * on the plan itself, not per day). `meals`, when given, fully replaces
   * that day's meal list (same delete-then-recreate convention as
   * `DietPlanProcessor.replaceDays`, just scoped to one day); omitted fields
   * are left as they are.
   */
  async updateDay(
    userId: Id,
    dayOfWeek: DayOfWeek,
    patch: {
      targetCalories?: number;
      targetProteinG?: number;
      targetFatG?: number;
      targetCarbsG?: number;
      meals?: {
        name: string;
        items: {
          name: string;
          description?: string;
          calories: number;
          proteinG: number;
          fatG: number;
          carbsG: number;
        }[];
      }[];
    },
  ): Promise<DietPlan> {
    const planRow = await this.prisma.dietPlan.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });
    if (!planRow) throw new NotFoundException('No active diet plan to edit');

    const day = await this.prisma.dietDay.findFirst({
      where: { dietPlanId: planRow.id, dayOfWeek },
    });
    if (!day) {
      throw new NotFoundException(
        `${dayOfWeek} isn't part of the current diet plan`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      if (patch.meals) {
        const existingMeals = await tx.dietMeal.findMany({
          where: { dayId: day.id },
          select: { id: true },
        });
        const mealIds = existingMeals.map((m) => m.id);
        if (mealIds.length > 0) {
          await tx.dietMealItem.deleteMany({
            where: { mealId: { in: mealIds } },
          });
          await tx.dietMeal.deleteMany({ where: { dayId: day.id } });
        }
      }

      await tx.dietDay.update({
        where: { id: day.id },
        data: {
          ...(patch.targetCalories != null
            ? { targetCalories: patch.targetCalories }
            : {}),
          ...(patch.targetProteinG != null
            ? { targetProteinG: patch.targetProteinG }
            : {}),
          ...(patch.targetFatG != null ? { targetFatG: patch.targetFatG } : {}),
          ...(patch.targetCarbsG != null
            ? { targetCarbsG: patch.targetCarbsG }
            : {}),
          ...(patch.meals
            ? {
                meals: {
                  create: patch.meals.map((meal, mealIndex) => {
                    const totals = meal.items.reduce(
                      (acc, item) => ({
                        calories: acc.calories + item.calories,
                        proteinG: acc.proteinG + item.proteinG,
                        fatG: acc.fatG + item.fatG,
                        carbsG: acc.carbsG + item.carbsG,
                      }),
                      { calories: 0, proteinG: 0, fatG: 0, carbsG: 0 },
                    );

                    return {
                      order: mealIndex,
                      name: meal.name,
                      totalCalories: totals.calories,
                      totalProteinG: totals.proteinG,
                      totalFatG: totals.fatG,
                      totalCarbsG: totals.carbsG,
                      items: {
                        create: meal.items.map((item, itemIndex) => ({
                          order: itemIndex,
                          name: item.name,
                          description: item.description ?? null,
                          calories: item.calories,
                          proteinG: item.proteinG,
                          fatG: item.fatG,
                          carbsG: item.carbsG,
                        })),
                      },
                    };
                  }),
                },
              }
            : {}),
        },
      });
    });

    return this.findCurrent(userId);
  }

  /** The newest plan that is still generating, active or failed. */
  async findCurrent(userId: Id): Promise<DietPlan> {
    const plan = await this.prisma.dietPlan.findFirst({
      where: { userId, status: { in: ['generating', 'active', 'failed'] } },
      orderBy: { createdAt: 'desc' },
      include: DIET_PLAN_INCLUDE,
    });

    if (!plan) throw new NotFoundException('No diet plan yet');

    return toDietPlan(plan);
  }

  /** Today's slice of the active plan, layered with which items the user has
   * actually marked taken on this calendar date. */
  async getToday(userId: Id, date: IsoDate): Promise<TodayDiet> {
    const [planRow, log] = await Promise.all([
      this.prisma.dietPlan.findFirst({
        where: { userId, status: { in: ['generating', 'active', 'failed'] } },
        orderBy: { createdAt: 'desc' },
        include: DIET_PLAN_INCLUDE,
      }),
      this.prisma.dailyMealLog.findUnique({
        where: { userId_date: { userId, date } },
      }),
    ]);

    const takenItemIds = log?.takenItemIds ?? [];
    const extraItems = toLoggedPortions(log?.extraItems);

    if (!planRow || planRow.status !== 'active') {
      return {
        planStatus: planRow?.status ?? null,
        date,
        takenItemIds,
        extraItems,
      };
    }

    const plan = toDietPlan(planRow);
    const day = plan.days.find((d) => d.dayOfWeek === dayOfWeekOf(date));

    return { planStatus: plan.status, date, day, takenItemIds, extraItems };
  }

  /**
   * Marks one item taken/untaken for `date`, or — with no `itemId` — every
   * item in the meal at once. Read-modify-write on `DailyMealLog`, same
   * convention `ExercisesService` uses for `User.favoriteExerciseIds`.
   */
  async markTaken(
    userId: Id,
    date: IsoDate,
    input: MarkDietItemsTakenInput,
  ): Promise<TodayDiet> {
    const planRow = await this.prisma.dietPlan.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
      include: DIET_PLAN_INCLUDE,
    });
    if (!planRow) throw new NotFoundException('No active diet plan');

    const day = planRow.days.find((d) => d.dayOfWeek === dayOfWeekOf(date));
    const meal = day?.meals.find((m) => m.id === input.mealId);
    if (!meal) {
      throw new NotFoundException(`Meal not found in today's plan`);
    }

    if (input.itemId && !meal.items.some((item) => item.id === input.itemId)) {
      throw new NotFoundException(`Item not found in that meal`);
    }

    const targetIds = input.itemId
      ? [input.itemId]
      : meal.items.map((item) => item.id);

    const log = await this.prisma.dailyMealLog.findUnique({
      where: { userId_date: { userId, date } },
    });
    const current = new Set(log?.takenItemIds ?? []);
    for (const id of targetIds) {
      if (input.taken) current.add(id);
      else current.delete(id);
    }

    await this.prisma.dailyMealLog.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, takenItemIds: Array.from(current) },
      update: { takenItemIds: Array.from(current) },
    });

    return this.getToday(userId, date);
  }
  /**
   * Logs an off-plan food by household portion. Macros are read from the
   * catalogue here, never taken from the request — the client sends only what
   * was eaten and how much, so a tampered body cannot invent nutrition.
   *
   * Values are snapshotted onto the entry, so an admin retuning the catalogue
   * later never rewrites what someone already logged.
   */
  async logPortion(
    userId: Id,
    date: IsoDate,
    input: LogPortionInput,
  ): Promise<TodayDiet> {
    const food = await this.prisma.portionFood.findUnique({
      where: { id: input.portionId },
    });
    if (!food || !food.isActive) {
      throw new NotFoundException('That food is not available');
    }

    const scale = (per: number): number => Math.round(per * input.quantity);

    const entry = {
      id: randomUUID(),
      portionId: food.id,
      name: food.name,
      unit: food.unit,
      quantity: input.quantity,
      calories: scale(food.calories),
      proteinG: scale(food.proteinG),
      fatG: scale(food.fatG),
      carbsG: scale(food.carbsG),
      loggedAt: new Date(),
    };

    const log = await this.prisma.dailyMealLog.findUnique({
      where: { userId_date: { userId, date } },
    });

    // Mongo scalar/composite arrays only support a full replace via Prisma,
    // same read-modify-write convention as `takenItemIds`.
    await this.prisma.dailyMealLog.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, takenItemIds: [], extraItems: [entry] },
      update: { extraItems: [...(log?.extraItems ?? []), entry] },
    });

    return this.getToday(userId, date);
  }

  /** Removes one off-plan entry. Unknown ids are a no-op rather than an error,
   * so a double-tap on a slow connection cannot fail. */
  async removePortion(
    userId: Id,
    date: IsoDate,
    input: RemovePortionInput,
  ): Promise<TodayDiet> {
    const log = await this.prisma.dailyMealLog.findUnique({
      where: { userId_date: { userId, date } },
    });

    if (log) {
      await this.prisma.dailyMealLog.update({
        where: { id: log.id },
        data: {
          extraItems: log.extraItems.filter(
            (item) => item.id !== input.entryId,
          ),
        },
      });
    }

    return this.getToday(userId, date);
  }
}
