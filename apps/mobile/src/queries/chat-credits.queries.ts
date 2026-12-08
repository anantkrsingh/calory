import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PurchasesPackage } from 'react-native-purchases';

import { fetchOfferings, IAP_ENABLED, purchasePackage } from '@/lib/purchases';
import { AuthQueries } from '@/queries/auth.queries';
import { chatCreditsService } from '@/services/chat-credits.service';
import { useAuthStore } from '@/stores/auth.store';

/** 50000 → "50,000 tokens". */
export const formatTokens = (tokens: number) =>
  `${tokens.toLocaleString('en-US')} tokens`;

/** 120000 → "120k", 1500000 → "1.5M". */
export function compactTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${+(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${+(tokens / 1_000).toFixed(1)}k`;
  return String(tokens);
}

export type ChatCreditPackOption = {
  pkg: PurchasesPackage;
  tokens: number;
  title: string;
};

const keys = {
  packs: ['chat-credits', 'packs'] as const,
  purchases: ['chat-credits', 'purchases'] as const,
};

/** The user's own top-up history. */
export function useMyChatCreditPurchases() {
  return useQuery({
    queryKey: keys.purchases,
    queryFn: () => chatCreditsService.purchases(),
  });
}

/** Re-checks RevenueCat for new top-ups/refunds, then reloads balance and history. */
export function useRefreshChatTokens() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => chatCreditsService.verify(),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: AuthQueries.keys.me() });
      void queryClient.invalidateQueries({ queryKey: keys.purchases });
    },
  });
}

/** Top-up packs: the admin-configured offering's packages, priced by the store. */
export function useChatCreditPacks(enabled: boolean) {
  return useQuery({
    queryKey: keys.packs,
    enabled: IAP_ENABLED && enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<ChatCreditPackOption[]> => {
      const [config, offerings] = await Promise.all([
        chatCreditsService.getOffering(),
        fetchOfferings(),
      ]);
      const offering = config.offeringLookupKey
        ? offerings?.all[config.offeringLookupKey]
        : undefined;
      if (!offering) return [];

      return config.packs
        .map((pack) => {
          const pkg = offering.availablePackages.find(
            (candidate) => candidate.identifier === pack.packageLookupKey,
          );
          return pkg
            ? { pkg, tokens: pack.tokens, title: pack.displayName ?? formatTokens(pack.tokens) }
            : null;
        })
        .filter((option): option is ChatCreditPackOption => option !== null)
        .sort((a, b) => a.tokens - b.tokens);
    },
  });
}

/** Buys a pack, then has the API verify it with RevenueCat and add the tokens. */
export function useBuyChatCredits() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (pkg: PurchasesPackage) => {
      await purchasePackage(pkg);
      return chatCreditsService.verify();
    },
    onSuccess: (result) => {
      const user = useAuthStore.getState().user;
      if (user) {
        useAuthStore.getState().setUser({
          ...user,
          tokenBalance: result.tokenBalance,
        });
      }
      void queryClient.invalidateQueries({ queryKey: AuthQueries.keys.me() });
      void queryClient.invalidateQueries({ queryKey: keys.purchases });
    },
  });
}
