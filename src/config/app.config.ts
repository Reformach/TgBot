// Устанавливаем переменные окружения напрямую
process.env.TELEGRAM_BOT_TOKEN = '7368161251:AAE6NX9ThWiU31Wo3lFNR6Ij2kB5a5Zyin0';
process.env.ADMIN_CHAT_ID = '835538383';
process.env.DATABASE_PATH = './database.sqlite';
process.env.PORT = '3000';
process.env.USE_WEBHOOK = 'false';

export const appConfig = {
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    adminChatId: process.env.ADMIN_CHAT_ID,
  },
  database: {
    path: process.env.DATABASE_PATH || './database.sqlite',
  },
  port: parseInt(process.env.PORT, 10) || 3000,
};

