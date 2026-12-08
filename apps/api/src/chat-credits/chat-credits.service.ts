import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { paginate, toChatCreditPurchase, toSkipTake } from '@fitness/db';
import type {
  ChatCreditPurchase,
  ChatCreditsConfig,
  ChatCreditsOffering,
  Paginated,
  RevenueCatOffering,
  VerifyChatCreditsResult,
} from '@fitness/types';
import type {
  PaginationQueryOutput,
  UpdateChatCreditsConfigInput,
} from '@fitness/validation';

import { ENV, type Env } from '../config/env.module';
import { PrismaService } from '../prisma/prisma.service';

const REVENUECAT_API = 'https://api.revenuecat.com';
// ponytail: 10 pages × 100 purchases per reconcile; raise if a user ever has more.
const MAX_PURCHASE_PAGES = 10;

interface RcList<T> {
  items: T[];
  next_page: string | null;
}

interface RcProduct {
  id: string;
  store_identifier: string;
  app_id?: string | null;
  subscription?: { duration?: string | null } | null;
}

interface RcOffering {
  id: string;
  lookup_key: string;
  display_name: string;
  is_current: boolean;
  packages?: RcList<{
    id: string;
    lookup_key: string;
    display_name: string;
    products?: RcList<{ product: RcProduct | null }>;
  }>;
}

interface RcPurchase {
  id: string;
  product_id: string;
  purchased_at: number;
  status: 'owned' | 'refunded';
  environment: string;
  store?: string | null;
  store_purchase_identifier?: string | number | null;
  revenue_in_usd?: { gross?: number | null } | null;
}

@Injectable()
export class ChatCreditsService {
  private readonly logger = new Logger(ChatCreditsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** GETs a RevenueCat v2 path (or a `next_page` path it returned). `null` on 404. */
  async revenueCat<T>(path: string): Promise<T | null> {
    const key = this.env.REVENUECAT_SECRET_KEY;
    if (!key || !this.env.REVENUECAT_PROJECT_ID) {
      throw new ServiceUnavailableException(
        'RevenueCat is not configured (REVENUECAT_SECRET_KEY / REVENUECAT_PROJECT_ID).',
      );
    }
    const url = path.startsWith('/v2/')
      ? `${REVENUECAT_API}${path}`
      : `${REVENUECAT_API}/v2/projects/${this.env.REVENUECAT_PROJECT_ID}${path}`;

    const response = await fetch(url, {
      headers: { authorization: `Bearer ${key}`, accept: 'application/json' },
    });
    if (response.status === 404) return null;
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      this.logger.error(`RevenueCat ${response.status} on ${path}: ${body}`);
      throw new ServiceUnavailableException('RevenueCat request failed.');
    }
    return (await response.json()) as T;
  }

  private settingsRow() {
    return this.prisma.appSettings.findFirst();
  }

  /** Every offering in the project with its packages and store products. */
  async listRevenueCatOfferings(): Promise<RevenueCatOffering[]> {
    const list = await this.revenueCat<RcList<RcOffering>>(
      '/offerings?expand=items.package.product&limit=100',
    );
    return (list?.items ?? []).map((offering) => ({
      id: offering.id,
      lookupKey: offering.lookup_key,
      displayName: offering.display_name,
      isCurrent: offering.is_current,
      packages: (offering.packages?.items ?? []).map((pkg) => ({
        id: pkg.id,
        lookupKey: pkg.lookup_key,
        displayName: pkg.display_name,
        products: (pkg.products?.items ?? [])
          .map((item) => item.product)
          .filter((product): product is RcProduct => Boolean(product?.id))
          .map((product) => ({
            productId: product.id,
            storeIdentifier: product.store_identifier,
            ...(product.app_id ? { appId: product.app_id } : {}),
            ...(product.subscription?.duration
              ? { duration: product.subscription.duration }
              : {}),
          })),
      })),
    }));
  }

  async getConfig(): Promise<ChatCreditsConfig> {
    const row = await this.settingsRow();
    return {
      offeringId: row?.chatCreditsOfferingId ?? null,
      offeringLookupKey: row?.chatCreditsOfferingLookupKey ?? null,
      packs: (row?.chatCreditPacks ?? []).map((pack) => ({
        packageId: pack.packageId,
        packageLookupKey: pack.packageLookupKey,
        ...(pack.displayName ? { displayName: pack.displayName } : {}),
        tokens: pack.tokens,
        products: pack.products.map((product) => ({
          productId: product.productId,
          storeIdentifier: product.storeIdentifier,
          ...(product.appId ? { appId: product.appId } : {}),
        })),
      })),
    };
  }

  async updateConfig(
    input: UpdateChatCreditsConfigInput,
  ): Promise<ChatCreditsConfig> {
    const data = {
      chatCreditsOfferingId: input.offeringId,
      chatCreditsOfferingLookupKey: input.offeringLookupKey,
      chatCreditPacks: input.offeringId ? input.packs : [],
    };
    const current = await this.settingsRow();
    if (current) {
      await this.prisma.appSettings.update({ where: { id: current.id }, data });
    } else {
      await this.prisma.appSettings.create({
        data: { freeChatsLimit: 5, aiPrompts: [], ...data },
      });
    }
    return this.getConfig();
  }

  /** The slice of the config the app needs to show and buy top-ups. */
  async getOffering(): Promise<ChatCreditsOffering> {
    const config = await this.getConfig();
    return {
      offeringLookupKey: config.offeringLookupKey,
      packs: config.packs.map(({ packageLookupKey, displayName, tokens }) => ({
        packageLookupKey,
        ...(displayName ? { displayName } : {}),
        tokens,
      })),
    };
  }

  /**
   * Credits every chat-credit purchase RevenueCat has on file for the user
   * that we haven't credited yet. RevenueCat is the source of truth — the
   * client only says "check now" — and the unique `revenueCatPurchaseId`
   * makes concurrent calls (app + webhook) grant each purchase exactly once.
   */
  async reconcile(userId: string): Promise<VerifyChatCreditsResult> {
    const config = await this.getConfig();
    const packByProduct = new Map(
      config.packs.flatMap((pack) =>
        pack.products.map(
          (product) => [product.productId, { pack, product }] as const,
        ),
      ),
    );

    let tokensGranted = 0;
    if (packByProduct.size > 0) {
      let path: string | null =
        `/customers/${encodeURIComponent(userId)}/purchases?limit=100`;
      for (let page = 0; path && page < MAX_PURCHASE_PAGES; page += 1) {
        const list: RcList<RcPurchase> | null =
          await this.revenueCat<RcList<RcPurchase>>(path);
        for (const purchase of list?.items ?? []) {
          const match = packByProduct.get(purchase.product_id);
          if (!match) continue;
          if (purchase.status === 'refunded') {
            await this.refund(userId, purchase.id);
            continue;
          }
          if (
            await this.grant(
              userId,
              purchase,
              match.pack,
              match.product.storeIdentifier,
            )
          ) {
            tokensGranted += match.pack.tokens;
          }
        }
        path = list?.next_page ?? null;
      }
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { tokenBalance: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return { tokensGranted, tokenBalance: user.tokenBalance };
  }

  /** Records the purchase and adds its tokens. `false` if already credited. */
  private async grant(
    userId: string,
    purchase: RcPurchase,
    pack: ChatCreditsConfig['packs'][number],
    storeIdentifier: string,
  ): Promise<boolean> {
    try {
      await this.prisma.chatCreditPurchase.create({
        data: {
          userId,
          revenueCatPurchaseId: purchase.id,
          storeTransactionId:
            purchase.store_purchase_identifier != null
              ? String(purchase.store_purchase_identifier)
              : null,
          productId: purchase.product_id,
          storeIdentifier,
          packageLookupKey: pack.packageLookupKey,
          tokens: pack.tokens,
          revenueUsd: purchase.revenue_in_usd?.gross ?? null,
          store: purchase.store ?? null,
          environment: purchase.environment,
          purchasedAt: new Date(purchase.purchased_at),
        },
      });
    } catch (error) {
      // Unique violation: already credited — unless its refund was reversed.
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const restored = await this.prisma.chatCreditPurchase.updateMany({
        where: { revenueCatPurchaseId: purchase.id, refundedAt: { not: null } },
        data: { refundedAt: null },
      });
      if (restored.count === 0) return false;
    }

    // ponytail: no multi-document transaction (Mongo); if this write fails
    // after the row above, the purchase is recorded but uncredited — fix by
    // hand from the admin purchase history.
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        tokenBalance: { increment: pack.tokens },
      },
    });
    this.logger.log(
      `Granted ${pack.tokens} chat tokens to ${userId} (purchase ${purchase.id})`,
    );
    return true;
  }

  /** Takes back a refunded purchase's tokens, once. */
  private async refund(userId: string, revenueCatPurchaseId: string) {
    const row = await this.prisma.chatCreditPurchase.findUnique({
      where: { revenueCatPurchaseId },
    });
    if (!row || row.refundedAt) return;
    const marked = await this.prisma.chatCreditPurchase.updateMany({
      where: {
        id: row.id,
        OR: [{ refundedAt: null }, { refundedAt: { isSet: false } }],
      },
      data: { refundedAt: new Date() },
    });
    if (marked.count === 0) return;
    await this.prisma.user.update({
      where: { id: userId },
      data: { tokenBalance: { decrement: row.tokens } },
    });
    // Tokens already spent can't be clawed back past zero.
    await this.prisma.user.updateMany({
      where: { id: userId, tokenBalance: { lt: 0 } },
      data: { tokenBalance: 0 },
    });
    this.logger.log(
      `Refunded ${row.tokens} chat tokens from ${userId} (purchase ${revenueCatPurchaseId})`,
    );
  }

  /** The user's own top-ups, newest first. */
  async listUserPurchases(
    userId: string,
    query: PaginationQueryOutput,
  ): Promise<Paginated<ChatCreditPurchase>> {
    const { skip, take } = toSkipTake(query);
    const where = { userId };
    const [rows, total] = await Promise.all([
      this.prisma.chatCreditPurchase.findMany({
        where,
        skip,
        take,
        orderBy: { purchasedAt: 'desc' },
      }),
      this.prisma.chatCreditPurchase.count({ where }),
    ]);
    return paginate(rows.map(toChatCreditPurchase), query, total);
  }

  async listPurchases(
    query: PaginationQueryOutput,
  ): Promise<Paginated<ChatCreditPurchase>> {
    const { skip, take } = toSkipTake(query);
    const [rows, total] = await Promise.all([
      this.prisma.chatCreditPurchase.findMany({
        skip,
        take,
        orderBy: { purchasedAt: 'desc' },
        include: { user: { select: { email: true } } },
      }),
      this.prisma.chatCreditPurchase.count(),
    ]);
    return paginate(rows.map(toChatCreditPurchase), query, total);
  }
}
