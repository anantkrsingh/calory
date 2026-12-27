"use server";

import type { AppSettings } from "@fitness/types";
import { aiPromptConfigSchema, updateSettingsSchema, type UpdateSettingsInput } from "@fitness/validation";
import { revalidatePath } from "next/cache";

import { ApiError, apiFetch } from "@/lib/api";
import { findCalorieSetting, setCalorieOverride } from "./calorie-settings";

export interface SettingsState {
  error?: string;
  success?: boolean;
}

const read = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export async function updateSettingsAction(
  _prevState: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  try {
    let payload: UpdateSettingsInput;
    switch (read(formData, "kind")) {
      case "freeChats": {
        const raw = read(formData, "value").trim();
        const value = Number(raw);
        if (!raw || !Number.isSafeInteger(value) || value < 0) return { error: "Enter a non-negative whole number." };
        payload = { freeChatsLimit: value };
        break;
      }
      case "prompt": {
        const provider = read(formData, "provider") || undefined;
        const model = provider ? read(formData, "model").trim() || undefined : undefined;
        const parsed = aiPromptConfigSchema.safeParse({
          promptCategory: read(formData, "category"),
          prompt: read(formData, "prompt"),
          provider,
          model,
        });
        if (!parsed.success) return { error: "Invalid AI feature configuration." };
        // The API replaces this array. Read the current settings rather than
        // trusting a stale client snapshot of unrelated prompt categories.
        const current = await apiFetch<AppSettings>("/settings");
        payload = { aiPrompts: [...current.aiPrompts.filter(entry => entry.promptCategory !== parsed.data.promptCategory), parsed.data] };
        break;
      }
      case "calorie": {
        const field = findCalorieSetting(read(formData, "field"));
        if (!field) return { error: "Unknown calorie setting." };
        const raw = read(formData, "value").trim();
        const value = raw === "" ? undefined : Number(raw);
        if (value !== undefined && (!Number.isFinite(value) || value < field.min || value > field.max || (field.integer && !Number.isInteger(value)))) {
          return { error: `Enter ${field.integer ? "a whole number" : "a number"} between ${field.min} and ${field.max}, or leave blank for the default.` };
        }
        const current = await apiFetch<AppSettings>("/settings");
        payload = { calorieConfig: setCalorieOverride(current.calorieConfig, field, value) };
        break;
      }
      default: return { error: "Unknown setting." };
    }
    const checked = updateSettingsSchema.safeParse(payload);
    if (!checked.success) return { error: "Invalid settings configuration." };
    await apiFetch<AppSettings>("/settings", {
      method: "PATCH",
      body: JSON.stringify(checked.data),
    });
  } catch (error) {
    return { error: error instanceof ApiError ? error.message : "Could not save settings." };
  }

  revalidatePath("/settings");
  return { success: true };
}
