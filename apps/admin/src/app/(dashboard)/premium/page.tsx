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
    <div className="admin-page space-y-6">
      <h1>Premium</h1>
      <PremiumConfigForm
        config={config}
        offerings={offeringsResult.offerings}
        offeringsError={offeringsResult.error}
      />
    </div>
  );
}
