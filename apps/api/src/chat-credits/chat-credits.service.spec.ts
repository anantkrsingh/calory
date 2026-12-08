import { ChatCreditsService } from './chat-credits.service';

const settings = {
  chatCreditsOfferingId: 'ofrng1',
  chatCreditsOfferingLookupKey: 'chat_credits',
  chatCreditPacks: [
    {
      packageId: 'pkg1',
      packageLookupKey: 'credits_50',
      displayName: null,
      tokens: 50,
      products: [
        { productId: 'prod50', storeIdentifier: 'credits_50', appId: null },
      ],
    },
  ],
};

const purchase = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  product_id: 'prod50',
  purchased_at: 1_700_000_000_000,
  status: 'owned',
  environment: 'sandbox',
  store: 'play_store',
  store_purchase_identifier: `GPA.${id}`,
  ...overrides,
});

function makeService() {
  const credited = new Set<string>();
  const refunded = new Set<string>();
  const prisma = {
    appSettings: { findFirst: jest.fn().mockResolvedValue(settings) },
    chatCreditPurchase: {
      // Mirrors the unique index on revenueCatPurchaseId.
      create: jest.fn(
        ({ data }: { data: { revenueCatPurchaseId: string } }) => {
          if (credited.has(data.revenueCatPurchaseId)) {
            return Promise.reject(
              Object.assign(new Error('dup'), { code: 'P2002' }),
            );
          }
          credited.add(data.revenueCatPurchaseId);
          return Promise.resolve(data);
        },
      ),
      findUnique: jest.fn(
        ({ where }: { where: { revenueCatPurchaseId: string } }) =>
          Promise.resolve(
            credited.has(where.revenueCatPurchaseId)
              ? {
                  id: where.revenueCatPurchaseId,
                  tokens: 50,
                  refundedAt: refunded.has(where.revenueCatPurchaseId)
                    ? new Date()
                    : null,
                }
              : null,
          ),
      ),
      // Refund marks by row id (= purchase id here); un-refund matches none.
      updateMany: jest.fn(({ where }: { where: { id?: string } }) => {
        if (!where.id || refunded.has(where.id))
          return Promise.resolve({ count: 0 });
        refunded.add(where.id);
        return Promise.resolve({ count: 1 });
      }),
    },
    user: {
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findUnique: jest.fn().mockResolvedValue({ tokenBalance: 0 }),
    },
  };
  const env = {
    REVENUECAT_SECRET_KEY: 'sk_test',
    REVENUECAT_PROJECT_ID: 'proj1',
  };
  const service = new ChatCreditsService(prisma as never, env as never);
  return { service, prisma };
}

function mockPurchases(items: unknown[]) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ items, next_page: null }),
  }) as never;
}

describe('ChatCreditsService.reconcile', () => {
  it('tokens owned, configured purchases once and skips the rest', async () => {
    const { service, prisma } = makeService();
    mockPurchases([
      purchase('p1'),
      purchase('p2', { status: 'refunded' }),
      purchase('p3', { product_id: 'prod_subscription' }),
    ]);

    const first = await service.reconcile('user1');
    expect(first.tokensGranted).toBe(50);
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user1' },
      data: {
        tokenBalance: { increment: 50 },
      },
    });

    // Same purchase reported again (webhook after the app's verify call).
    const second = await service.reconcile('user1');
    expect(second.tokensGranted).toBe(0);
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
  });

  it('takes the tokens back once when a credited purchase is refunded', async () => {
    const { service, prisma } = makeService();
    mockPurchases([purchase('p1')]);
    await service.reconcile('user1');

    mockPurchases([purchase('p1', { status: 'refunded' })]);
    await service.reconcile('user1');
    await service.reconcile('user1');

    expect(prisma.user.update).toHaveBeenCalledTimes(2);
    expect(prisma.user.update).toHaveBeenLastCalledWith({
      where: { id: 'user1' },
      data: { tokenBalance: { decrement: 50 } },
    });
  });

  it('treats an unknown RevenueCat customer as no purchases', async () => {
    const { service } = makeService();
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 404 }) as never;

    await expect(service.reconcile('user1')).resolves.toMatchObject({
      tokensGranted: 0,
    });
  });
});
