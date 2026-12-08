import type { PremiumPack, PremiumPeriod } from '@fitness/types';

import type { PrismaService } from '../prisma/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { weekly: 7, monthly: 30 } as const;

interface AllowanceUser {
  premiumPackageId: string | null;
  planExpiresAt: Date | null;
  premiumPeriodEndsAt: Date | null;
}

export function isPro(
  user: Pick<AllowanceUser, 'premiumPackageId' | 'planExpiresAt'>,
  now = new Date(),
): boolean {
  return Boolean(
    user.premiumPackageId && (!user.planExpiresAt || user.planExpiresAt > now),
  );
}

/** Stands in for "never" where a date column needs a value. */
export const FOREVER = new Date('9999-12-31T00:00:00Z');

function daysFrom(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/** When an allowance granted now for `period` runs out. `one_time` lasts the
 * subscription term (`termEndsAt`), or forever without one. */
export function periodEnd(
  period: PremiumPeriod,
  now: Date,
  termEndsAt: Date | null = null,
): Date {
  if (period === 'one_time') return termEndsAt ?? FOREVER;
  return daysFrom(now, PERIOD_DAYS[period] ?? 30);
}

function tokenExpiry(
  pack: PremiumPack,
  now: Date,
  termEndsAt: Date | null,
  refillAt: Date,
): Date {
  switch (pack.tokenExpiry) {
    case 'weekly':
      return daysFrom(now, 7);
    case 'monthly':
      return daysFrom(now, 30);
    case 'custom':
      return pack.tokenExpiryDays
        ? daysFrom(now, pack.tokenExpiryDays)
        : refillAt;
    case 'subscription_end':
      return termEndsAt ?? FOREVER;
    default:
      // Saved before `tokenExpiry` existed.
      return pack.tokenExpiryDays
        ? daysFrom(now, pack.tokenExpiryDays)
        : refillAt;
  }
}

/** A fresh period's allowance, or null when the current one is still running. */
export function nextAllowance(
  user: AllowanceUser,
  pack: PremiumPack | undefined,
  now = new Date(),
  force = false,
) {
  if (!pack || !isPro(user, now)) return null;
  if (!force && user.premiumPeriodEndsAt && user.premiumPeriodEndsAt > now)
    return null;
  const refillAt = periodEnd(pack.period, now, user.planExpiresAt);
  return {
    premiumTokens: pack.tokens,
    premiumTokensExpireAt: tokenExpiry(pack, now, user.planExpiresAt, refillAt),
    dietGenerationsLeft: pack.dietGenerations,
    premiumPeriodEndsAt: refillAt,
  };
}

export async function premiumPacks(
  prisma: PrismaService,
): Promise<PremiumPack[]> {
  const settings = await prisma.appSettings.findFirst({
    select: { premiumPacks: true },
  });
  return (settings?.premiumPacks ?? []) as PremiumPack[];
}

/**
 * Refills a subscriber's tokens and diet generations when their cap period
 * has ended (lazily, on use — no cron). `force` starts a new period now,
 * e.g. on a new purchase or package change.
 */
export async function refreshAllowance(
  prisma: PrismaService,
  userId: string,
  force = false,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      premiumPackageId: true,
      planExpiresAt: true,
      premiumPeriodEndsAt: true,
    },
  });
  if (!user?.premiumPackageId) return;
  const pack = (await premiumPacks(prisma)).find(
    (p) => p.packageId === user.premiumPackageId,
  );
  const data = nextAllowance(user, pack, new Date(), force);
  if (data) await prisma.user.update({ where: { id: userId }, data });
}

/**
 * Spends one diet generation: from the subscriber's period allowance, or
 * from the free allowance (`AppSettings.freeDietGenerations` per
 * `freeDietPeriod`, refilled lazily). Returns the bucket spent, or null when
 * none is left.
 */
export async function spendDietGeneration(
  prisma: PrismaService,
  userId: string,
): Promise<'premium' | 'free' | null> {
  await refreshAllowance(prisma, userId);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      premiumPackageId: true,
      planExpiresAt: true,
      freeDietsResetAt: true,
    },
  });
  if (!user) return null;

  if (isPro(user)) {
    const spent = await prisma.user.updateMany({
      where: { id: userId, dietGenerationsLeft: { gt: 0 } },
      data: { dietGenerationsLeft: { decrement: 1 } },
    });
    return spent.count > 0 ? 'premium' : null;
  }

  const now = new Date();
  if (!user.freeDietsResetAt || user.freeDietsResetAt <= now) {
    const settings = await prisma.appSettings.findFirst({
      select: { freeDietGenerations: true, freeDietPeriod: true },
    });
    await prisma.user.update({
      where: { id: userId },
      data: {
        freeDietsLeft: settings?.freeDietGenerations ?? 1,
        freeDietsResetAt: periodEnd(
          (settings?.freeDietPeriod ?? 'one_time') as PremiumPeriod,
          now,
        ),
      },
    });
  }
  const spent = await prisma.user.updateMany({
    where: { id: userId, freeDietsLeft: { gt: 0 } },
    data: { freeDietsLeft: { decrement: 1 } },
  });
  return spent.count > 0 ? 'free' : null;
}

/** Gives back a generation `spendDietGeneration` took (generation failed to start). */
export async function refundDietGeneration(
  prisma: PrismaService,
  userId: string,
  bucket: 'premium' | 'free',
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data:
      bucket === 'premium'
        ? { dietGenerationsLeft: { increment: 1 } }
        : { freeDietsLeft: { increment: 1 } },
  });
}
