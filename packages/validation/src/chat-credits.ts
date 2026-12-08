import { z } from 'zod';

export const chatCreditProductSchema = z.object({
  productId: z.string().trim().min(1),
  storeIdentifier: z.string().trim().min(1),
  appId: z.string().trim().min(1).optional(),
  duration: z.string().trim().min(1).optional(),
});

export const chatCreditPackSchema = z.object({
  packageId: z.string().trim().min(1),
  packageLookupKey: z.string().trim().min(1),
  displayName: z.string().trim().optional(),
  tokens: z.number().int().positive('Tokens must be at least 1'),
  products: z.array(chatCreditProductSchema).min(1, 'Package has no products'),
});

/** `offeringId: null` clears the configuration (top-ups turned off). */
export const updateChatCreditsConfigSchema = z
  .object({
    offeringId: z.string().trim().min(1).nullable(),
    offeringLookupKey: z.string().trim().min(1).nullable(),
    packs: z.array(chatCreditPackSchema),
  })
  .refine((v) => v.offeringId === null || v.packs.length > 0, {
    message: 'Set tokens for at least one package',
    path: ['packs'],
  });

export type UpdateChatCreditsConfigInput = z.infer<typeof updateChatCreditsConfigSchema>;

export const premiumPackSchema = z.object({
  packageId: z.string().trim().min(1),
  packageLookupKey: z.string().trim().min(1),
  displayName: z.string().trim().optional(),
  products: z.array(chatCreditProductSchema).min(1, 'Package has no products'),
  tokens: z.number().int().min(0),
  dietGenerations: z.number().int().min(0),
  period: z.enum(['weekly', 'monthly', 'one_time']),
  tokenExpiry: z.enum(['weekly', 'monthly', 'custom', 'subscription_end']),
  tokenExpiryDays: z.number().int().positive().optional(),
}).refine((v) => v.tokenExpiry !== 'custom' || v.tokenExpiryDays, {
  message: 'Set the custom token expiry days',
  path: ['tokenExpiryDays'],
});

export const updatePremiumConfigSchema = z
  .object({
    offeringId: z.string().trim().min(1).nullable(),
    offeringLookupKey: z.string().trim().min(1).nullable(),
    packs: z.array(premiumPackSchema),
    freeRepsHistoryDays: z.number().int().positive().nullable(),
    freeDietGenerations: z.number().int().min(0),
    freeDietPeriod: z.enum(['weekly', 'monthly', 'one_time']),
  })
  .refine((v) => v.offeringId === null || v.packs.length > 0, {
    message: 'Set benefits for at least one package',
    path: ['packs'],
  });

export type UpdatePremiumConfigInput = z.infer<typeof updatePremiumConfigSchema>;
