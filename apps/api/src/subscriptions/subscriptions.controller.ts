import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type {
  AuthenticatedUser,
  PremiumConfig,
  PremiumOffering,
} from '@fitness/types';
import {
  updatePremiumConfigSchema,
  type UpdatePremiumConfigInput,
} from '@fitness/validation';

import { Roles } from '../auth/roles.guard';
import { CurrentUser, Public } from '../common/decorators';
import { ApiZodBody } from '../common/swagger';
import { zodPipe } from '../common/zod-validation.pipe';
import {
  SubscriptionsService,
  type RevenueCatWebhookPayload,
  type SyncSubscriptionResponse,
} from './subscriptions.service';

@ApiTags('subscriptions')
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Post('sync')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Activate the premium package of the user’s active RevenueCat subscription',
  })
  @ApiResponse({ status: 200, description: 'Updated user profile' })
  sync(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SyncSubscriptionResponse> {
    return this.subscriptionsService.sync(user.id);
  }

  @Get('offering')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Premium offering and benefits per package' })
  getOffering(): Promise<PremiumOffering> {
    return this.subscriptionsService.getOffering();
  }

  @Get('admin/config')
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Premium package benefits (admin only)' })
  getConfig(): Promise<PremiumConfig> {
    return this.subscriptionsService.getConfig();
  }

  @Put('admin/config')
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Set premium package benefits (admin only)' })
  @ApiZodBody(updatePremiumConfigSchema)
  updateConfig(
    @Body(zodPipe(updatePremiumConfigSchema)) body: UpdatePremiumConfigInput,
  ): Promise<PremiumConfig> {
    return this.subscriptionsService.updateConfig(body);
  }

  @Post('cancel')
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Cancel or reset current subscription (Development / Testing / Customer Service)',
  })
  @ApiResponse({
    status: 200,
    description: 'Subscription reset and plan set to free',
  })
  cancel(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SyncSubscriptionResponse> {
    return this.subscriptionsService.cancel(user.id);
  }

  @Post('webhook')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Incoming server-to-server webhook from RevenueCat',
  })
  @ApiResponse({ status: 200, description: 'Webhook received' })
  webhook(
    @Body() payload: RevenueCatWebhookPayload,
    @Headers('authorization') authHeader?: string,
  ): Promise<{ received: boolean }> {
    return this.subscriptionsService.handleWebhook(payload, authHeader);
  }
}
