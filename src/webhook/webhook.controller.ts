import { Controller, Post, Body, Logger } from '@nestjs/common';

@Controller('webhook')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  @Post('telegram')
  async handleTelegramWebhook(@Body() body: any): Promise<void> {
    try {
      this.logger.debug('Received webhook:', JSON.stringify(body, null, 2));
      // Webhook обработка теперь встроена в Telegraf
    } catch (error) {
      this.logger.error('Error processing webhook:', error);
    }
  }
}
