import { Body, Controller, Get, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AuthenticatedUser,
  ChatCreditPurchase,
  ChatCreditsConfig,
  ChatCreditsOffering,
  Paginated,
  RevenueCatOffering,
  VerifyChatCreditsResult,
} from '@fitness/types';
import {
  paginationQuerySchema,
  updateChatCreditsConfigSchema,
  type PaginationQueryOutput,
  type UpdateChatCreditsConfigInput,
} from '@fitness/validation';

import { Roles } from '../auth/roles.guard';
import { CurrentUser } from '../common/decorators';
import { ApiZodBody } from '../common/swagger';
import { zodPipe } from '../common/zod-validation.pipe';
import { ChatCreditsService } from './chat-credits.service';

@ApiTags('chat-credits')
@ApiBearerAuth('access-token')
@Controller('chat-credits')
export class ChatCreditsController {
  constructor(private readonly chatCredits: ChatCreditsService) {}

  @Get('offering')
  @ApiOperation({
    summary: 'Chat-credit top-up offering and credits per package',
  })
  getOffering(): Promise<ChatCreditsOffering> {
    return this.chatCredits.getOffering();
  }

  @Post('verify')
  @ApiOperation({
    summary:
      'Credit any new chat-credit purchases RevenueCat has for the current user',
  })
  verify(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<VerifyChatCreditsResult> {
    return this.chatCredits.reconcile(user.id);
  }

  @Get('purchases')
  @ApiOperation({ summary: 'The current user’s chat-token purchases' })
  listMyPurchases(
    @CurrentUser() user: AuthenticatedUser,
    @Query(zodPipe(paginationQuerySchema)) query: PaginationQueryOutput,
  ): Promise<Paginated<ChatCreditPurchase>> {
    return this.chatCredits.listUserPurchases(user.id, query);
  }

  @Get('admin/revenuecat-offerings')
  @Roles('admin')
  @ApiOperation({ summary: 'List RevenueCat offerings (admin only)' })
  listRevenueCatOfferings(): Promise<RevenueCatOffering[]> {
    return this.chatCredits.listRevenueCatOfferings();
  }

  @Get('admin/config')
  @Roles('admin')
  @ApiOperation({
    summary: 'Get chat-credit top-up configuration (admin only)',
  })
  getConfig(): Promise<ChatCreditsConfig> {
    return this.chatCredits.getConfig();
  }

  @Put('admin/config')
  @Roles('admin')
  @ApiOperation({
    summary: 'Set chat-credit top-up configuration (admin only)',
  })
  @ApiZodBody(updateChatCreditsConfigSchema)
  updateConfig(
    @Body(zodPipe(updateChatCreditsConfigSchema))
    body: UpdateChatCreditsConfigInput,
  ): Promise<ChatCreditsConfig> {
    return this.chatCredits.updateConfig(body);
  }

  @Get('admin/purchases')
  @Roles('admin')
  @ApiOperation({ summary: 'Chat-credit purchase history (admin only)' })
  listPurchases(
    @Query(zodPipe(paginationQuerySchema)) query: PaginationQueryOutput,
  ): Promise<Paginated<ChatCreditPurchase>> {
    return this.chatCredits.listPurchases(query);
  }
}
