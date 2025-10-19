import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { databaseConfig } from './config/database.config';
import { Order } from './entities/order.entity';
import { Admin } from './entities/admin.entity';
import { OrderService } from './services/order.service';
import { AdminService } from './services/admin.service';
import { TelegramService } from './telegram/telegram.service';
import { TelegramController } from './telegram/telegram.controller';
import { WebhookController } from './webhook/webhook.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(databaseConfig),
    TypeOrmModule.forFeature([Order, Admin]),
  ],
  controllers: [TelegramController, WebhookController],
  providers: [OrderService, AdminService, TelegramService],
})
export class AppModule {}
