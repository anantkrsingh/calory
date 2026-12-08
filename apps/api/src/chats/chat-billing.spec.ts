import { ChatsService } from './chats.service';

/** In-memory user row; updateMany honours the `gt`/`lt` guards chargeReply uses. */
function makeService(start: {
  remainingCredits: number;
  tokenBalance: number;
  premiumTokens?: number;
  premiumTokensExpireAt?: Date;
}) {
  const user = {
    premiumTokens: 0,
    premiumTokensExpireAt: new Date(0),
    ...start,
  };
  const prisma = {
    user: {
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, { gt?: number; lt?: number }>;
          data: Record<string, unknown>;
        }) => {
          const matches = Object.entries(where)
            .filter(([key]) => key !== 'id')
            .every(([key, cond]) => {
              const value = user[key as keyof typeof user] as number;
              return (
                (cond.gt === undefined || value > cond.gt) &&
                (cond.lt === undefined || value < cond.lt)
              );
            });
          if (!matches) return Promise.resolve({ count: 0 });
          if (data.remainingCredits) user.remainingCredits -= 1;
          const premium = data.premiumTokens as { decrement: number } | number;
          if (typeof premium === 'object')
            user.premiumTokens -= premium.decrement;
          if (premium === 0) user.premiumTokens = 0;
          if (data.tokenBalance === 0) user.tokenBalance = 0;
          return Promise.resolve({ count: 1 });
        },
      ),
      update: jest.fn(
        ({ data }: { data: { tokenBalance?: { decrement: number } } }) => {
          if (data.tokenBalance)
            user.tokenBalance -= data.tokenBalance.decrement;
          return Promise.resolve(user);
        },
      ),
    },
  };
  const service = new ChatsService(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    () => null,
    (() => null) as never,
  );
  const charge = (tokens: number) =>
    (
      service as unknown as {
        chargeReply: (id: string, t: number) => Promise<void>;
      }
    ).chargeReply('u1', tokens);
  return { user, charge };
}

describe('ChatsService.chargeReply', () => {
  it('spends a message credit first and leaves tokens untouched', async () => {
    const { user, charge } = makeService({
      remainingCredits: 1,
      tokenBalance: 10_000,
    });
    await charge(2_500);
    expect(user).toMatchObject({ remainingCredits: 0, tokenBalance: 10_000 });
  });

  it('deducts the reply’s tokens once message credits are gone', async () => {
    const { user, charge } = makeService({
      remainingCredits: 0,
      tokenBalance: 10_000,
    });
    await charge(2_500);
    expect(user).toMatchObject({ remainingCredits: 0, tokenBalance: 7_500 });
  });

  it('floors the balance at zero when a reply costs more than is left', async () => {
    const { user, charge } = makeService({
      remainingCredits: 0,
      tokenBalance: 1_000,
    });
    await charge(2_500);
    expect(user.tokenBalance).toBe(0);
  });

  it('spends unexpired premium tokens before credits and purchased tokens', async () => {
    const { user, charge } = makeService({
      remainingCredits: 1,
      tokenBalance: 10_000,
      premiumTokens: 2_000,
      premiumTokensExpireAt: new Date(Date.now() + 60_000),
    });
    await charge(2_500);
    expect(user).toMatchObject({
      premiumTokens: 0,
      remainingCredits: 1,
      tokenBalance: 10_000,
    });
  });

  it('skips expired premium tokens', async () => {
    const { user, charge } = makeService({
      remainingCredits: 1,
      tokenBalance: 0,
      premiumTokens: 2_000,
      premiumTokensExpireAt: new Date(Date.now() - 1),
    });
    await charge(500);
    expect(user).toMatchObject({ premiumTokens: 2_000, remainingCredits: 0 });
  });
});
