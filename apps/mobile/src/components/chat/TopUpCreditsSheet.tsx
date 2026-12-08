import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import {
  PURCHASES_ERROR_CODE,
  type PurchasesError,
} from 'react-native-purchases';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/api/errors';
import { ThemedText } from '@/components/themed-text';
import { GOLD_INK, GoldCard } from '@/components/ui/GoldCard';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  formatTokens,
  useBuyChatCredits,
  useChatCreditPacks,
} from '@/queries/chat-credits.queries';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  /** Called after tokens were added, with how many. */
  onPurchased: (tokensGranted: number) => void;
  title?: string;
  subtitle?: string;
};

export function TopUpCreditsSheet({
  visible,
  onDismiss,
  onPurchased,
  title = 'Out of Tokens',
  subtitle = 'Top up chat tokens',
}: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const packs = useChatCreditPacks(visible);
  const buy = useBuyChatCredits();
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const sheetRef = useRef<TrueSheet>(null);

  // The parent drives this with `visible`; the native sheet is imperative.
  useEffect(() => {
    // Dismissing an already-closed sheet (after a swipe-down) rejects; ignore it.
    const sheet = sheetRef.current;
    (visible ? sheet?.present() : sheet?.dismiss())?.catch(() => {});
  }, [visible]);

  const purchase = async (option: NonNullable<typeof packs.data>[number]) => {
    setBuyingId(option.pkg.identifier);
    try {
      const result = await buy.mutateAsync(option.pkg);
      if (result.tokensGranted > 0) {
        onPurchased(result.tokensGranted);
      } else {
        // Paid, but RevenueCat hasn't reported it yet — the webhook will add
        // the tokens shortly.
        Alert.alert('Purchase received', 'Your tokens will appear in a moment.');
        onDismiss();
      }
    } catch (error) {
      const code = (error as Partial<PurchasesError> | undefined)?.code;
      if (code !== PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
        Alert.alert('Purchase failed', getErrorMessage(error, 'Something went wrong. Try again.'));
      }
    } finally {
      setBuyingId(null);
    }
  };

  const options = packs.data ?? [];

  return (
    <TrueSheet
      ref={sheetRef}
      detents={['auto']}
      dimmed
      dimmedDetentIndex={0}
      backgroundColor={theme.background}
      cornerRadius={28}
      onDidDismiss={onDismiss}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.four }]}>
          <View style={styles.header}>
            <ThemedText type="subtitle">{title}</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.copy}>
              {subtitle}
            </ThemedText>
          </View>

          {packs.isPending ? (
            <ActivityIndicator color={Brand.accent} style={styles.state} />
          ) : options.length === 0 ? (
            <ThemedText themeColor="textSecondary" style={[styles.copy, styles.state]}>
              {packs.isError
                ? getErrorMessage(packs.error, 'Couldn’t load top-ups. Try again later.')
                : 'Top-ups aren’t available right now. Try again later.'}
            </ThemedText>
          ) : (
            options.map((option) => {
              const busy = buyingId === option.pkg.identifier;
              return (
                <GoldCard
                  key={option.pkg.identifier}
                  icon={Sparkles}
                  title={formatTokens(option.tokens)}
                  subtitle={option.title !== formatTokens(option.tokens) ? option.title : undefined}
                  accessibilityLabel={`Buy ${formatTokens(option.tokens)} for ${option.pkg.product.priceString}`}
                  disabled={buyingId !== null}
                  onPress={() => void purchase(option)}
                  style={buyingId !== null && !busy && styles.dimmed}
                  trailing={
                    busy ? (
                      <ActivityIndicator color={GOLD_INK} />
                    ) : (
                      <ThemedText fontWeight="700" style={styles.price}>
                        {option.pkg.product.priceString}
                      </ThemedText>
                    )
                  }
                />
              );
            })
          )}

          <Pressable accessibilityRole="button" onPress={onDismiss} style={styles.dismiss}>
            <ThemedText themeColor="textSecondary">Not now</ThemedText>
          </Pressable>
        </View>
    </TrueSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: Spacing.four, paddingTop: Spacing.five, gap: Spacing.three },
  header: { gap: Spacing.one },
  copy: { fontSize: 15, lineHeight: 22 },
  state: { marginVertical: Spacing.four, textAlign: 'center' },
  price: { color: GOLD_INK, fontSize: 16 },
  dimmed: { opacity: 0.5 },
  dismiss: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
