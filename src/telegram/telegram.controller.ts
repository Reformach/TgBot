import { Controller } from '@nestjs/common';

@Controller('telegram')
export class TelegramController {
  // Контроллер теперь не нужен, так как вся логика в TelegramService
  // с использованием node-telegram-bot-api
}