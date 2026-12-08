import type { Id, IsoDateTime } from './common';

export interface ChatCreditProduct {
  /** RevenueCat product id (`prod…`). */
  productId: string;
  /** App Store / Play Store product identifier. */
  storeIdentifier: string;
  appId?: string;
  /** ISO-8601 subscription duration (e.g. `P1M`); absent for one-time products. */
  duration?: string;
}

export interface ChatCreditPack {
  packageId: string;
  packageLookupKey: string;
  displayName?: string;
  tokens: number;
  products: ChatCreditProduct[];
}

/** Admin-side configuration of the chat-credit top-up offering. */
export interface ChatCreditsConfig {
  offeringId: string | null;
  offeringLookupKey: string | null;
  packs: ChatCreditPack[];
}

/** What the app needs to sell top-ups: which RevenueCat offering to load,
 * and how many tokens each of its packages grants. */
export interface ChatCreditsOffering {
  offeringLookupKey: string | null;
  packs: { packageLookupKey: string; displayName?: string; tokens: number }[];
}

export interface ChatCreditPurchase {
  id: Id;
  userId: Id;
  /** Present on admin listings. */
  userEmail?: string;
  revenueCatPurchaseId: string;
  storeTransactionId?: string;
  productId: string;
  storeIdentifier?: string;
  packageLookupKey?: string;
  tokens: number;
  revenueUsd?: number;
  store?: string;
  environment: string;
  purchasedAt: IsoDateTime;
  refundedAt?: IsoDateTime;
  createdAt: IsoDateTime;
}

export interface VerifyChatCreditsResult {
  /** Tokens granted by this call (0 when nothing new was found). */
  tokensGranted: number;
  /** Purchased tokens left after this call. */
  tokenBalance: number;
}

/** A RevenueCat offering as the admin dropdown shows it. */
export interface RevenueCatOffering {
  id: string;
  lookupKey: string;
  displayName: string;
  isCurrent: boolean;
  packages: {
    id: string;
    lookupKey: string;
    displayName: string;
    products: ChatCreditProduct[];
  }[];
}

export type PremiumPeriod = 'weekly' | 'monthly' | 'one_time';
export type PremiumTokenExpiry = 'weekly' | 'monthly' | 'custom' | 'subscription_end';

/** Benefits one subscription package grants every cap period. */
export interface PremiumPack {
  packageId: string;
  packageLookupKey: string;
  displayName?: string;
  products: ChatCreditProduct[];
  tokens: number;
  dietGenerations: number;
  /** `one_time`: granted once per subscription term, refilled on renewal. */
  period: PremiumPeriod;
  tokenExpiry: PremiumTokenExpiry;
  /** Only for `tokenExpiry: 'custom'`. */
  tokenExpiryDays?: number;
}

export interface PremiumConfig {
  offeringId: string | null;
  offeringLookupKey: string | null;
  packs: PremiumPack[];
  /** Reps-history days free users see; null = unlimited. */
  freeRepsHistoryDays: number | null;
  /** Diet generations free users get per `freeDietPeriod` (one_time = lifetime). */
  freeDietGenerations: number;
  freeDietPeriod: PremiumPeriod;
}

/** What the paywall needs: which offering to show and each package's benefits. */
export interface PremiumOffering {
  offeringLookupKey: string | null;
  packs: Pick<
    PremiumPack,
    'packageLookupKey' | 'tokens' | 'dietGenerations' | 'period' | 'tokenExpiry' | 'tokenExpiryDays'
  >[];
  freeRepsHistoryDays: number | null;
}
