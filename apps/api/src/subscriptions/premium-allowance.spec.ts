import type { PremiumPack } from '@fitness/types';

import { nextAllowance } from './premium-allowance';

const pack = {
  packageId: 'pkg',
  tokens: 1000,
  dietGenerations: 2,
  period: 'weekly',
  tokenExpiry: 'custom',
  tokenExpiryDays: 3,
} as PremiumPack;
const now = new Date('2026-01-01T00:00:00Z');
const day = 24 * 60 * 60 * 1000;
const pro = { premiumPackageId: 'pkg', planExpiresAt: null };

describe('nextAllowance', () => {
  it('refills when the period has ended, tokens expiring per the pack', () => {
    const next = nextAllowance({ ...pro, premiumPeriodEndsAt: now }, pack, now);
    expect(next).toEqual({
      premiumTokens: 1000,
      premiumTokensExpireAt: new Date(now.getTime() + 3 * day),
      dietGenerationsLeft: 2,
      premiumPeriodEndsAt: new Date(now.getTime() + 7 * day),
    });
  });

  it('keeps a running period unless forced, and never refills non-Pro users', () => {
    const running = {
      ...pro,
      premiumPeriodEndsAt: new Date(now.getTime() + day),
    };
    expect(nextAllowance(running, pack, now)).toBeNull();
    expect(nextAllowance(running, pack, now, true)).not.toBeNull();
    expect(
      nextAllowance(
        { ...running, premiumPeriodEndsAt: null, planExpiresAt: now },
        pack,
        now,
      ),
    ).toBeNull();
  });

  it('one-time: lasts the subscription term, refills once it renews', () => {
    const termEnd = new Date(now.getTime() + 30 * day);
    const oneTime = {
      ...pack,
      period: 'one_time',
      tokenExpiry: 'subscription_end',
    } as PremiumPack;
    const user = { ...pro, planExpiresAt: termEnd, premiumPeriodEndsAt: null };
    expect(nextAllowance(user, oneTime, now)).toMatchObject({
      premiumTokensExpireAt: termEnd,
      premiumPeriodEndsAt: termEnd,
    });
    // Mid-term: nothing to refill.
    expect(
      nextAllowance({ ...user, premiumPeriodEndsAt: termEnd }, oneTime, now),
    ).toBeNull();
  });
});
