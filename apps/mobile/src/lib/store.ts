import { Platform } from 'react-native';

const STORE_NAMES: Record<string, string> = {
  app_store: 'App Store',
  mac_app_store: 'Mac App Store',
  play_store: 'Google Play',
  amazon: 'Amazon Appstore',
  stripe: 'Stripe',
  promotional: 'Calory',
};

/** Human name of a RevenueCat store id; this device's store when unknown. */
export function storeNameOf(store?: string): string {
  if (store && STORE_NAMES[store]) return STORE_NAMES[store];
  return Platform.OS === 'ios' ? 'App Store' : 'Google Play';
}

/** The store's own subscription page, for when RevenueCat gave no management URL. */
export function storeSubscriptionsUrl(store?: string): string {
  const isApple = store ? store.endsWith('app_store') : Platform.OS === 'ios';
  return isApple
    ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions';
}
