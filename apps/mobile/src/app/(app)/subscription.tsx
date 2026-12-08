import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenAppBar } from '@/components/screen-app-bar';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { GOLD_INK, GOLD_INK_SECONDARY, GoldFill } from '@/components/ui/GoldCard';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { Brand, Pressed, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { storeNameOf, storeSubscriptionsUrl } from '@/lib/store';
import { AuthQueries } from '@/queries/auth.queries';
import { compactTokens } from '@/queries/chat-credits.queries';
import { useIsPro } from '@/queries/purchases.queries';
import { subscriptionsService } from '@/services/subscriptions.service';
import { selectUser, useAuthStore } from '@/stores/auth.store';

const HAIRLINE = StyleSheet.hairlineWidth || 1;

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

export default function SubscriptionScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === 'dark';
  const queryClient = useQueryClient();
  const user = useAuthStore(selectUser);
  const isPro = useIsPro();
  const cancelSheetRef = useRef<TrueSheet>(null);

  // Pull the latest store, renewal and allowance state from RevenueCat.
  const sync = useMutation({
    mutationFn: () => subscriptionsService.sync(),
    onSuccess: (result) => {
      useAuthStore.getState().setUser(result.user);
      queryClient.setQueryData(AuthQueries.keys.me(), result.user);
    },
  });
  const { mutate: runSync } = sync;
  useEffect(() => runSync(), [runSync]);

  const store = storeNameOf(user?.premiumStore);
  const endsOn = formatDate(user?.planExpiresAt);
  const tokensValid =
    user?.premiumTokensExpireAt && new Date(user.premiumTokensExpireAt) > new Date();
  const refillsOn =
    user?.premiumPeriodEndsAt && new Date(user.premiumPeriodEndsAt).getFullYear() < 9000
      ? formatDate(user.premiumPeriodEndsAt)
      : null;

  const status = !isPro
    ? 'Not active'
    : user?.premiumWillRenew === false
      ? endsOn
        ? `Cancelled · ends ${endsOn}`
        : 'Cancelled'
      : endsOn
        ? `Renews ${endsOn}`
        : 'Active';

  const rows: [string, string][] = [
    ['Status', status],
    ['Billed through', store],
    [
      'AI coach tokens',
      tokensValid
        ? `${compactTokens(user?.premiumTokens ?? 0)} left · until ${formatDate(user?.premiumTokensExpireAt)}`
        : '0 left',
    ],
    ['Diet plans', `${user?.dietGenerationsLeft ?? 0} left`],
    ...(refillsOn ? ([['Allowance refills', refillsOn]] as [string, string][]) : []),
  ];

  const openStore = () => {
    cancelSheetRef.current?.dismiss().catch(() => {});
    void Linking.openURL(user?.premiumManagementUrl ?? storeSubscriptionsUrl(user?.premiumStore));
  };

  return (
    <TabScreen appBar={false} header={<ScreenAppBar title="Manage Subscription" />}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={sync.isPending}
            onRefresh={() => runSync()}
            tintColor={Brand.accent}
          />
        }
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.five }]}>
        <View style={styles.hero}>
          <GoldFill />
          <ThemedText type="small" fontWeight="700" style={{ color: GOLD_INK_SECONDARY }}>
            CURRENT PLAN
          </ThemedText>
          <ThemedText fontWeight="700" style={[styles.planName, { color: GOLD_INK }]}>
            {user?.planName ?? 'Calory Pro'}
          </ThemedText>
          <ThemedText style={{ color: GOLD_INK_SECONDARY }}>{status}</ThemedText>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {rows.map(([label, value], index) => (
            <View
              key={label}
              style={[
                styles.row,
                index < rows.length - 1 && {
                  borderBottomWidth: HAIRLINE,
                  borderBottomColor: theme.border,
                },
              ]}>
              <ThemedText themeColor="textSecondary">{label}</ThemedText>
              <ThemedText fontWeight="700" style={styles.value}>
                {value}
              </ThemedText>
            </View>
          ))}
        </View>

        {isPro ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void cancelSheetRef.current?.present()}
            style={({ pressed }) => [styles.cancel, pressed && Pressed]}>
            <ThemedText fontWeight="700" style={styles.cancelLabel}>
              Cancel Subscription
            </ThemedText>
          </Pressable>
        ) : null}
      </ScrollView>

      <TrueSheet
        ref={cancelSheetRef}
        detents={['auto']}
        dimmed
        backgroundColor={theme.background}
        cornerRadius={28}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.four }]}>
          <ThemedText type="subtitle">Cancel Subscription</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.sheetCopy}>
            Your subscription is managed by {store}. Go to {store} to cancel your subscription.
          </ThemedText>
          <PrimaryButton
            label={`Open ${store}`}
            onPress={openStore}
            textStyle={{ color: isDark ? '#FFFFFF' : '#000000' }}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => void cancelSheetRef.current?.dismiss()}
            style={styles.dismiss}>
            <ThemedText themeColor="textSecondary">Not now</ThemedText>
          </Pressable>
        </View>
      </TrueSheet>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.four, paddingTop: Spacing.four },
  hero: {
    borderRadius: 20,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: Spacing.four,
    gap: Spacing.one,
  },
  planName: { fontSize: 24, lineHeight: 30 },
  card: { borderRadius: 16, borderCurve: 'continuous', borderWidth: HAIRLINE, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  value: { flexShrink: 1, textAlign: 'right' },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  cancelLabel: { color: Brand.accent },
  sheet: { padding: Spacing.four, paddingTop: Spacing.five, gap: Spacing.three },
  sheetCopy: { fontSize: 15, lineHeight: 22 },
  dismiss: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
