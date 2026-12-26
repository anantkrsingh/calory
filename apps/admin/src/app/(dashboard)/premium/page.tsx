import type { PremiumConfig, RevenueCatOffering } from "@fitness/types";
import type { Metadata } from "next";

import { ApiError, apiFetch } from "@/lib/api";

import { PremiumConfigForm } from "./config-form";

export const metadata: Metadata = { title: "Premium — Fitness Admin" };

export default async function PremiumPage() {
  const [config, offeringsResult] = await Promise.all([
    apiFetch<PremiumConfig>("/subscriptions/admin/config"),
    apiFetch<RevenueCatOffering[]>("/chat-credits/admin/revenuecat-offerings").then(
      (offerings) => ({ offerings, error: null }),
      (error: unknown) => ({
        offerings: [] as RevenueCatOffering[],
        error: error instanceof ApiError ? error.message : "Could not load RevenueCat offerings.",
      }),
    ),
  ]);

  return (
    <div className="admin-page space-y-8">
      <div>
        <h1 className="text-xl font-semibold text-neutral-900">Premium</h1>
        <p className="text-sm text-neutral-500">
          What each subscription grants. Tokens and diet generations refill every cap period
          while the subscription is active; unused ones don’t carry over.
        </p>
      </div>
      <PremiumConfigForm
        config={config}
        offerings={offeringsResult.offerings}
        offeringsError={offeringsResult.error}
      />
    </div>
  );
}
