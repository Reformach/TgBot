# Telegram Bot для управления заявками

Telegram бот на NestJS для создания и управления заявками на проекты.

## Функциональность

### Для пользователей:
- 📝 Создание заявок на проекты
- 📄 Добавление описания проекта
- 📅 Указание желательного срока выполнения
- 📋 Просмотр своих заявок

### Для администраторов:
- 📋 Просмотр всех заявок
- 🔄 Управление статусами заявок
- ✅ Завершение заявок
- ❌ Отклонение заявок
- 🗑️ Удаление заявок
- 📊 Статистика

## Установка и запуск

1. Установите зависимости:
```bash
npm install
```

2. Создайте файл `.env` в корне проекта:
```bash
# Создайте файл .env и добавьте следующие переменные:
TELEGRAM_BOT_TOKEN=your_bot_token_here
ADMIN_CHAT_ID=your_admin_chat_id_here
DATABASE_PATH=./database.sqlite
PORT=3000
USE_WEBHOOK=false
```

4. Запустите приложение:
```bash
# Режим разработки
npm run start:dev

# Продакшен
npm run build
npm run start:prod
```

## Настройка Telegram бота

1. Создайте бота через [@BotFather](https://t.me/botfather)
2. Получите токен бота
3. Узнайте свой chat_id (можно через [@userinfobot](https://t.me/userinfobot))
4. Добавьте эти данные в `.env`

## Настройка webhook (опционально)

Для продакшена рекомендуется использовать webhook вместо polling:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://yourdomain.com/webhook/telegram"}'
```

## Структура проекта

```
src/
├── config/          # Конфигурация приложения
├── entities/        # Сущности базы данных
├── services/        # Бизнес-логика
├── telegram/        # Telegram бот логика
├── webhook/         # Webhook контроллеры
├── keyboards/       # Inline клавиатуры
└── main.ts          # Точка входа
```

## База данных

Проект использует SQLite с TypeORM. База данных создается автоматически при первом запуске.

### Сущности:
- **Order** - заявки на проекты
- **Admin** - администраторы

## API Endpoints

- `POST /webhook/telegram` - Webhook для Telegram

## Команды бота

- `/start` - Главное меню
- `/help` - Справка

## Статусы заявок

- `pending` - Ожидает обработки
- `in_progress` - В работе
- `completed` - Завершена
- `cancelled` - Отклонена

