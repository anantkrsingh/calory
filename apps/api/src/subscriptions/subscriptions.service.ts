import {
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { toUser } from '@fitness/db';
import type {
  PremiumConfig,
  PremiumPack,
  PremiumOffering,
  PremiumPeriod,
  User,
} from '@fitness/types';
import type { UpdatePremiumConfigInput } from '@fitness/validation';

import { ChatCreditsService } from '../chat-credits/chat-credits.service';
import { PrismaService } from '../prisma/prisma.service';
import { isPro, nextAllowance, premiumPacks } from './premium-allowance';

export interface SyncSubscriptionResponse {
  success: boolean;
  isPro: boolean;
  user: User;
}

export interface RevenueCatWebhookEvent {
  type: string;
  app_user_id?: string;
  original_app_user_id?: string;
}

export interface RevenueCatWebhookPayload {
  event?: RevenueCatWebhookEvent;
}

interface RcSubscription {
  product_id: string | null;
  gives_access: boolean;
  current_period_ends_at: number | null;
  store?: string | null;
  management_url?: string | null;
  auto_renewal_status?: string | null;
}

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatCredits: ChatCreditsService,
  ) {}

  async getConfig(): Promise<PremiumConfig> {
    const row = await this.prisma.appSettings.findFirst();
    return {
      offeringId: row?.premiumOfferingId ?? null,
      offeringLookupKey: row?.premiumOfferingLookupKey ?? null,
      packs: (row?.premiumPacks ?? []) as PremiumPack[],
      freeRepsHistoryDays: row?.freeRepsHistoryDays ?? null,
      freeDietGenerations: row?.freeDietGenerations ?? 1,
      freeDietPeriod: (row?.freeDietPeriod ?? 'one_time') as PremiumPeriod,
    };
  }

  /** Public slice of the config for the app's paywall. */
  async getOffering(): Promise<PremiumOffering> {
    const config = await this.getConfig();
    return {
      offeringLookupKey: config.offeringLookupKey,
      packs: config.packs.map(
        ({
          packageLookupKey,
          tokens,
          dietGenerations,
          period,
          tokenExpiry,
          tokenExpiryDays,
        }) => ({
          packageLookupKey,
          tokens,
          dietGenerations,
          period,
          tokenExpiry,
          ...(tokenExpiryDays ? { tokenExpiryDays } : {}),
        }),
      ),
      freeRepsHistoryDays: config.freeRepsHistoryDays,
    };
  }

  async updateConfig(input: UpdatePremiumConfigInput): Promise<PremiumConfig> {
    const data = {
      premiumOfferingId: input.offeringId,
      premiumOfferingLookupKey: input.offeringLookupKey,
      premiumPacks: input.offeringId ? input.packs : [],
      freeRepsHistoryDays: input.freeRepsHistoryDays,
      freeDietGenerations: input.freeDietGenerations,
      freeDietPeriod: input.freeDietPeriod,
    };
    const current = await this.prisma.appSettings.findFirst();
    if (current) {
      await this.prisma.appSettings.update({ where: { id: current.id }, data });
    } else {
      await this.prisma.appSettings.create({
        data: { freeChatsLimit: 5, aiPrompts: [], ...data },
      });
    }
    return this.getConfig();
  }

  /**
   * Reads the user's subscriptions from RevenueCat (never the client) and
   * activates the configured package of the active one. A new or changed
   * package starts a fresh allowance period immediately.
   */
  async sync(userId: string): Promise<SyncSubscriptionResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const packs = await premiumPacks(this.prisma);
    const packByProduct = new Map(
      packs.flatMap((pack) =>
        pack.products.map((p) => [p.productId, pack] as const),
      ),
    );

    const list = await this.chatCredits.revenueCat<{ items: RcSubscription[] }>(
      `/customers/${encodeURIComponent(userId)}/subscriptions?limit=100`,
    );
    const active = (list?.items ?? [])
      .filter(
        (sub) =>
          sub.gives_access &&
          sub.product_id &&
          packByProduct.has(sub.product_id),
      )
      .sort(
        (a, b) =>
          (b.current_period_ends_at ?? Infinity) -
          (a.current_period_ends_at ?? Infinity),
      )[0];

    let row = user;
    if (active) {
      const pack = packByProduct.get(active.product_id!)!;
      const subscription = {
        premiumPackageId: pack.packageId,
        planName: pack.displayName ?? pack.packageLookupKey,
        planExpiresAt: active.current_period_ends_at
          ? new Date(active.current_period_ends_at)
          : null,
        premiumStore: active.store ?? null,
        premiumManagementUrl: active.management_url ?? null,
        premiumWillRenew: active.auto_renewal_status
          ? active.auto_renewal_status !== 'will_not_renew'
          : null,
      };
      const allowance = nextAllowance(
        { ...user, ...subscription },
        pack,
        new Date(),
        // New/changed package, or a one-time allowance whose term renewed.
        user.premiumPackageId !== pack.packageId ||
          (pack.period === 'one_time' &&
            (subscription.planExpiresAt?.getTime() ?? 0) >
              (user.planExpiresAt?.getTime() ?? 0)),
      );
      row = await this.prisma.user.update({
        where: { id: userId },
        data: { ...subscription, ...allowance },
      });
      this.logger.log(
        `Premium "${subscription.planName}" active for ${userId}`,
      );
    } else if (user.premiumStore && isPro(user)) {
      // Store-billed premium with nothing active left in RevenueCat: it
      // expired or was refunded. Admin grants (no store) are left alone.
      row = await this.prisma.user.update({
        where: { id: userId },
        data: {
          planExpiresAt: new Date(),
          premiumWillRenew: false,
          premiumTokens: 0,
          dietGenerationsLeft: 0,
        },
      });
      this.logger.log(`Premium revoked for ${userId} (no active subscription)`);
    }

    return { success: true, isPro: isPro(row), user: toUser(row) };
  }

  /** Resets the user to free (dev/testing and support). */
  async cancel(userId: string): Promise<SyncSubscriptionResponse> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        premiumPackageId: null,
        planName: null,
        planExpiresAt: null,
        premiumTokens: 0,
        dietGenerationsLeft: 0,
        premiumPeriodEndsAt: null,
        premiumStore: null,
        premiumManagementUrl: null,
        premiumWillRenew: null,
      },
    });
    this.logger.log(`Subscription reset for user ${userId}`);
    return { success: true, isPro: false, user: toUser(user) };
  }

  async handleWebhook(
    payload: RevenueCatWebhookPayload,
    authHeader?: string,
  ): Promise<{ received: boolean }> {
    const webhookSecret = process.env.REVENUECAT_WEBHOOK_AUTH_HEADER;
    if (webhookSecret && authHeader !== webhookSecret) {
      this.logger.warn('Unauthorized RevenueCat webhook attempt');
      throw new UnauthorizedException('Invalid webhook authorization');
    }

    const event = payload?.event;
    const targetUserId = event?.app_user_id || event?.original_app_user_id;
    if (!event || !targetUserId) return { received: true };

    const user = await this.prisma.user.findFirst({
      where: { OR: [{ id: targetUserId }, { email: targetUserId }] },
    });
    if (!user) {
      this.logger.warn(`User ${targetUserId} not found for webhook event`);
      return { received: true };
    }

    // The payload isn't trusted: both handlers re-read RevenueCat themselves.
    // RevenueCat is re-read rather than trusting the payload: `sync` for
    // subscriptions (renewals, cancels, expiry, refunds), `reconcile` for
    // token packs (purchases and refunds, which arrive as CANCELLATION).
    switch (event.type) {
      case 'TEST':
        break;
      case 'NON_RENEWING_PURCHASE':
        await this.chatCredits.reconcile(user.id);
        break;
      case 'CANCELLATION':
      case 'REFUND_REVERSED':
        await this.chatCredits.reconcile(user.id);
        await this.sync(user.id);
        break;
      default:
        // INITIAL_PURCHASE, RENEWAL, PRODUCT_CHANGE, UNCANCELLATION,
        // EXPIRATION, BILLING_ISSUE, SUBSCRIPTION_PAUSED, SUBSCRIPTION_EXTENDED…
        await this.sync(user.id);
    }
    return { received: true };
  }
}
