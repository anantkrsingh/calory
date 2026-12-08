"use server";

import type { PremiumConfig } from "@fitness/types";
import type { UpdatePremiumConfigInput } from "@fitness/validation";
import { revalidatePath } from "next/cache";

import { ApiError, apiFetch } from "@/lib/api";

export async function savePremiumConfigAction(
  input: UpdatePremiumConfigInput,
): Promise<{ error?: string }> {
  try {
    await apiFetch<PremiumConfig>("/subscriptions/admin/config", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  } catch (error) {
    return { error: error instanceof ApiError ? error.message : "Could not save." };
  }
  revalidatePath("/premium");
  return {};
}
