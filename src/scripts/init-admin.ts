import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { AdminService } from '../services/admin.service';

async function initAdmin() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const adminService = app.get(AdminService);

  const telegramId = process.argv[2];
  const username = process.argv[3] || null;
  const firstName = process.argv[4] || null;
  const lastName = process.argv[5] || null;

  if (!telegramId) {
    console.log('Использование: npm run init-admin <telegram_id> [username] [first_name] [last_name]');
    process.exit(1);
  }

  try {
    const admin = await adminService.addAdmin({
      telegramId,
      username,
      firstName,
      lastName,
      isActive: true
    });

    console.log(`✅ Администратор успешно добавлен:`);
    console.log(`ID: ${admin.id}`);
    console.log(`Telegram ID: ${admin.telegramId}`);
    console.log(`Username: ${admin.username || 'не указан'}`);
    console.log(`Имя: ${admin.firstName || 'не указано'}`);
    console.log(`Фамилия: ${admin.lastName || 'не указана'}`);
  } catch (error) {
    console.error('❌ Ошибка при добавлении администратора:', error.message);
  }

  await app.close();
}

initAdmin();

