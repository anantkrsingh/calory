import type { PremiumOffering, User } from '@fitness/types';
import type { AxiosInstance } from 'axios';

import { http } from '@/api/http';
import { BaseService } from './base.service';

export interface SyncSubscriptionResult {
  success: boolean;
  isPro: boolean;
  user: User;
}

export class SubscriptionsService extends BaseService {
  constructor(client: AxiosInstance = http) {
    super('/subscriptions', client);
  }

  /** Which offering the paywall shows and each package's benefits. */
  async getOffering(): Promise<PremiumOffering> {
    const response = await this.client.get<PremiumOffering>(this.url('offering'));
    return response.data;
  }

  /** Asks the API to read the user's subscription from RevenueCat. */
  async sync(): Promise<SyncSubscriptionResult> {
    const response = await this.client.post<SyncSubscriptionResult>(
      this.url('sync'),
    );
    return response.data;
  }

  /**
   * Cancel or reset current subscription (used in dev test mode and account settings).
   */
  async cancel(): Promise<SyncSubscriptionResult> {
    const response = await this.client.post<SyncSubscriptionResult>(
      this.url('cancel'),
    );
    return response.data;
  }
}

export const subscriptionsService = new SubscriptionsService();
