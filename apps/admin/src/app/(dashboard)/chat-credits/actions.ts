"use server";

import type { ChatCreditsConfig } from "@fitness/types";
import type { UpdateChatCreditsConfigInput } from "@fitness/validation";
import { revalidatePath } from "next/cache";

import { ApiError, apiFetch } from "@/lib/api";

export async function saveChatCreditsConfigAction(
  input: UpdateChatCreditsConfigInput,
): Promise<{ error?: string }> {
  try {
    await apiFetch<ChatCreditsConfig>("/chat-credits/admin/config", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  } catch (error) {
    return { error: error instanceof ApiError ? error.message : "Could not save." };
  }
  revalidatePath("/chat-credits");
  return {};
}
