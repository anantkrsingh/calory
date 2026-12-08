import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { ChatCreditsController } from './chat-credits.controller';
import { ChatCreditsService } from './chat-credits.service';

@Module({
  imports: [PrismaModule],
  controllers: [ChatCreditsController],
  providers: [ChatCreditsService],
  exports: [ChatCreditsService],
})
export class ChatCreditsModule {}
