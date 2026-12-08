import type {
  ChatCreditPurchase,
  ChatCreditsOffering,
  Paginated,
  VerifyChatCreditsResult,
} from '@fitness/types';
import type { AxiosInstance } from 'axios';

import { http } from '@/api/http';
import { BaseService } from './base.service';

export class ChatCreditsService extends BaseService {
  constructor(client: AxiosInstance = http) {
    super('/chat-credits', client);
  }

  /** Which RevenueCat offering sells top-ups, and credits per package. */
  async getOffering(): Promise<ChatCreditsOffering> {
    const response = await this.client.get<ChatCreditsOffering>(this.url('offering'));
    return response.data;
  }

  /** The user's own top-up history, newest first. */
  async purchases(page = 1): Promise<Paginated<ChatCreditPurchase>> {
    const response = await this.client.get<Paginated<ChatCreditPurchase>>(
      this.url('purchases'),
      { params: { page, limit: 50 } },
    );
    return response.data;
  }

  /** Asks the API to credit any new top-up purchases RevenueCat has on file. */
  async verify(): Promise<VerifyChatCreditsResult> {
    const response = await this.client.post<VerifyChatCreditsResult>(this.url('verify'));
    return response.data;
  }
}

export const chatCreditsService = new ChatCreditsService();
