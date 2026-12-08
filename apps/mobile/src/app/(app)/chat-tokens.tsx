import { RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopUpCreditsSheet } from '@/components/chat/TopUpCreditsSheet';
import { ScreenAppBar } from '@/components/screen-app-bar';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Brand, Pressed, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  compactTokens,
  formatTokens,
  useMyChatCreditPurchases,
  useRefreshChatTokens,
} from '@/queries/chat-credits.queries';
import { storeNameOf } from '@/lib/store';
import { selectUser, useAuthStore } from '@/stores/auth.store';

const HAIRLINE = StyleSheet.hairlineWidth || 1;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export default function ChatTokensScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const user = useAuthStore(selectUser);
  const purchases = useMyChatCreditPurchases();
  const refresh = useRefreshChatTokens();
  const [buying, setBuying] = useState(false);

  // Purchased tokens plus the current premium allowance, if it hasn't expired.
  const premiumTokens =
    user?.premiumTokensExpireAt && new Date(user.premiumTokensExpireAt) > new Date()
      ? (user.premiumTokens ?? 0)
      : 0;
  const available = (user?.tokenBalance ?? 0) + premiumTokens;

  return (
    <TabScreen
      appBar={false}
      header={
        <ScreenAppBar
          title="Chat Tokens"
          right={
            <View style={styles.balance}>
              <ThemedText fontWeight="700" accessibilityLabel={`${formatTokens(available)} available`}>
                {compactTokens(available)}
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh balance"
                hitSlop={10}
                disabled={refresh.isPending}
                onPress={() => refresh.mutate()}
                style={({ pressed }) => pressed && Pressed}>
                {refresh.isPending ? (
                  <ActivityIndicator size="small" color={theme.text} />
                ) : (
                  <RefreshCw size={18} color={theme.text} />
                )}
              </Pressable>
            </View>
          }
        />
      }>
      <View style={styles.toolbar}>
        <ThemedText fontWeight="700" style={styles.sectionTitle}>
          History
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => setBuying(true)}
          style={({ pressed }) => [styles.buyButton, pressed && Pressed]}>
          <ThemedText fontWeight="700" style={styles.buyLabel}>
            Buy Tokens
          </ThemedText>
        </Pressable>
      </View>

      <FlatList
        data={purchases.data?.items ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.five }}
        refreshControl={
          <RefreshControl
            refreshing={purchases.isRefetching}
            onRefresh={() => void purchases.refetch()}
            tintColor={Brand.accent}
          />
        }
        ListEmptyComponent={
          purchases.isPending ? (
            <ActivityIndicator color={Brand.accent} style={styles.empty} />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              No token purchases yet.
            </ThemedText>
          )
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderBottomColor: theme.border }]}>
            <View style={styles.rowText}>
              <ThemedText fontWeight="700">+{formatTokens(item.tokens)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatDate(item.purchasedAt)} · {storeNameOf(item.store)}
              </ThemedText>
            </View>
            {item.refundedAt ? (
              <ThemedText type="small" style={styles.refunded}>
                Refunded
              </ThemedText>
            ) : null}
          </View>
        )}
      />

      <TopUpCreditsSheet
        visible={buying}
        title="Buy Tokens"
        subtitle="Add chat tokens to keep talking with your coach"
        onDismiss={() => setBuying(false)}
        onPurchased={() => setBuying(false)}
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  balance: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.three,
  },
  sectionTitle: { fontSize: 17 },
  buyButton: {
    backgroundColor: Brand.accent,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  buyLabel: { color: '#FFFFFF', fontSize: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    borderBottomWidth: HAIRLINE,
  },
  rowText: { flex: 1, gap: Spacing.half },
  refunded: { color: Brand.accent },
  empty: { marginTop: Spacing.five, textAlign: 'center' },
});
