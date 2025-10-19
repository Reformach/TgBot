import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { TelegramService } from './telegram/telegram.service';
import { AdminService } from './services/admin.service';
import 'dotenv/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
  }));

  // Добавляем админа если его нет
  const adminService = app.get(AdminService);
  const isAdminExists = await adminService.isAdmin('835538383');
  if (!isAdminExists) {
    try {
      await adminService.addAdmin({
        telegramId: '835538383',
        username: 'admin',
        firstName: 'Admin',
        lastName: 'User',
        isActive: true
      });
      console.log('✅ Админ добавлен в базу данных');
    } catch (error) {
      console.log('Админ уже существует или ошибка:', error.message);
    }
  }

  // Инициализируем TelegramService
  const telegramService = app.get(TelegramService);
  await telegramService.onModuleInit();

  console.log('Telegram bot is running in polling mode');
}
bootstrap();
