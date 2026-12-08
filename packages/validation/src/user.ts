import { LIMITS } from './constants';
import { z } from 'zod';

import {
  activityLevelSchema,
  devicePlatformSchema,
  fitnessGoalSchema,
  sexSchema,
  unitSystemSchema,
} from './enums';
import { isoDateSchema, paginationQuerySchema } from './primitives';

export const userProfileSchema = z.object({
  displayName: z.string().trim().min(LIMITS.name.min).max(LIMITS.name.max),
  avatarUrl: z.url().optional(),
  dateOfBirth: isoDateSchema.optional(),
  sex: sexSchema.optional(),
  heightCm: z
    .number()
    .min(LIMITS.heightCm.min)
    .max(LIMITS.heightCm.max)
    .optional(),
  activityLevel: activityLevelSchema.optional(),
  fitnessGoals: z.array(fitnessGoalSchema).optional(),
});

export const userPreferencesSchema = z.object({
  units: unitSystemSchema.default('metric'),
  timezone: z.string().min(1).default('UTC'),
  notificationsEnabled: z.boolean().default(false),
});

export const updateProfileSchema = userProfileSchema.partial();

export const updatePreferencesSchema = userPreferencesSchema.partial();

export const updateUserSchema = z.object({
  profile: updateProfileSchema.optional(),
  preferences: updatePreferencesSchema.optional(),
});

export const requestEmailChangeSchema = z.object({
  email: z.email().trim().toLowerCase(),
});

export const verifyEmailChangeSchema = requestEmailChangeSchema.extend({
  code: z.string().min(1, 'OTP code is required'),
});

export const registerPushTokenSchema = z.object({
  token: z.string().min(1, 'Push token is required'),
  platform: devicePlatformSchema,
});

export const unregisterPushTokenSchema = z.object({
  token: z.string().min(1, 'Push token is required'),
});

export const adminUpdateUserSchema = updateUserSchema.extend({
  role: z.enum(['user', 'admin']).optional(),
  emailVerified: z.boolean().optional(),
  totalCredits: z.number().int().min(0).optional(),
  remainingCredits: z.number().int().min(0).optional(),
  premiumPackageId: z.string().trim().optional().nullable(),
  planName: z.string().trim().optional().nullable(),
  planExpiresAt: z.string().trim().optional().nullable(),
});

export type UserProfileInput = z.infer<typeof userProfileSchema>;
export type UserPreferencesInput = z.infer<typeof userPreferencesSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type RequestEmailChangeInput = z.infer<typeof requestEmailChangeSchema>;
export type VerifyEmailChangeInput = z.infer<typeof verifyEmailChangeSchema>;
export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
export type UnregisterPushTokenInput = z.infer<typeof unregisterPushTokenSchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;

/** Admin-only listing: search by email/display name on top of plain pagination. */
export const listUsersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().min(1).optional(),
});

export type ListUsersQueryInput = z.infer<typeof listUsersQuerySchema>;
