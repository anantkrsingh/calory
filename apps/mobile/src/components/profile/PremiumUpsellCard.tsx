import { useRouter } from 'expo-router';
import { BadgeCheck, ChevronRight, Crown } from 'lucide-react-native';

import { GOLD_INK_SECONDARY, GoldCard } from '@/components/ui/GoldCard';
import { IAP_ENABLED } from '@/lib/purchases';
import { useIsPro } from '@/queries/purchases.queries';
import { selectUser, useAuthStore } from '@/stores/auth.store';

export function PremiumUpsellCard() {
  const router = useRouter();
  const user = useAuthStore(selectUser);
  const isPro = useIsPro();

  if (!IAP_ENABLED) return null;

  const planTitle = isPro
    ? user?.planName
      ? `${user.planName} - Active`
      : 'Calory Pro - Active'
    : 'Upgrade to Calory Pro';

  return (
    <GoldCard
      icon={isPro ? BadgeCheck : Crown}
      title={planTitle}
      subtitle={
        isPro
          ? 'Tap to manage your subscription & benefits'
          : 'AI diet plans, more AI coach access & priority support'
      }
      accessibilityLabel={isPro ? 'Calory Pro is active' : 'Upgrade to Calory Pro'}
      onPress={() => router.push('/premium')}
      trailing={<ChevronRight size={20} color={GOLD_INK_SECONDARY} strokeWidth={2} />}
    />
  );
}
