import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as TelegramBot from 'node-telegram-bot-api';
import { appConfig } from '../config/app.config';
import { OrderService } from '../services/order.service';
import { AdminService } from '../services/admin.service';
import { Order, OrderStatus } from '../entities/order.entity';
import { TelegramKeyboards } from '../keyboards/telegram.keyboards';

@Injectable()
export class TelegramService implements OnModuleInit {
  private readonly logger = new Logger(TelegramService.name);
  private bot: TelegramBot;
  private userStates = new Map<string, any>();

  constructor(
    private readonly orderService: OrderService,
    private readonly adminService: AdminService,
  ) {}

  async onModuleInit() {
    if (!appConfig.telegram.botToken) {
      this.logger.error('TELEGRAM_BOT_TOKEN is not set');
      return;
    }

    this.bot = new TelegramBot(appConfig.telegram.botToken, { polling: true });
    this.setupBotHandlers();
    this.logger.log('Telegram bot initialized');
  }

  private setupBotHandlers() {
    // Команда возврата в меню
    this.bot.onText(/^\/(start|menu)$/i, async (msg) => {
      const chatId = msg.chat.id.toString();
      const user = msg.from;
      // Сбрасываем ожидание ввода номера
      this.userStates.delete(`${chatId}:awaitingOrderNumber`);
      await this.handleStart(chatId, user);
    });
    // Команда /start
    this.bot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id.toString();
      const user = msg.from;
      await this.handleStart(chatId, user);
    });

    // Команда /help
    this.bot.onText(/\/help/, async (msg) => {
      const chatId = msg.chat.id.toString();
      await this.sendHelpMessage(chatId);
    });

    // Обработка callback запросов
    this.bot.on('callback_query', async (callbackQuery) => {
      const chatId = callbackQuery.message?.chat.id.toString();
      const data = callbackQuery.data;
      const user = callbackQuery.from;

      if (!chatId || !data || !user) return;

      await this.processCallbackData(chatId, data, user);
      
      // Отвечаем на callback query
      await this.bot.answerCallbackQuery(callbackQuery.id);
    });

    // Обработка текстовых сообщений
    this.bot.on('message', async (msg) => {
      if (msg.text?.startsWith('/')) return; // Команды обрабатываются отдельно

      const chatId = msg.chat.id.toString();
      const text = msg.text;
      const user = msg.from;

      if (!chatId || !text || !user) return;

      // Проверяем состояние пользователя
      const userState = this.userStates.get(chatId);

      if (userState) {
        await this.handleUserState(chatId, text, user, userState);
        return;
      }

      // Для админов: открыть заявку по номеру (#123 или 123) только после показа списка
      const isAdmin = await this.adminService.isAdmin(chatId);
      if (isAdmin) {
        const adminAwaitingNumber = this.userStates.get(`${chatId}:awaitingOrderNumber`);
        const match = text.match(/^#?(\d{1,10})$/);
        if (adminAwaitingNumber && match) {
          this.userStates.delete(`${chatId}:awaitingOrderNumber`);
          const orderId = parseInt(match[1], 10);
          const order = await this.orderService.findById(orderId);
          if (order) {
            // Показываем быстрый просмотр с двумя кнопками
            const message = `📋 <b>Заявка #${order.id}</b>\n\n` +
                           `📝 <b>Проект:</b> ${order.projectName}\n` +
                           `📊 <b>Статус:</b> ${this.getStatusEmoji(order.status)} ${this.getStatusText(order.status)}`;
            await this.sendMessage(chatId, message, TelegramKeyboards.getQuickOrderKeyboard(order.id));
            return;
          } else {
            await this.sendMessage(chatId, '❌ Заявка не найдена. Отправьте номер из списка еще раз.');
            return;
          }
        }
      }

      // Для пользователя: открыть свою заявку по номеру только после показа списка
      if (!isAdmin) {
        const userAwaiting = this.userStates.get(`${chatId}:awaitingUserOrderNumber`);
        const match = text.match(/^#?(\d{1,10})$/);
        if (userAwaiting && match) {
          this.userStates.delete(`${chatId}:awaitingUserOrderNumber`);
          const index = parseInt(match[1], 10);
          const idMap: number[] = this.userStates.get(`${chatId}:userOrderIndexMap`) || [];
          const orderId = idMap[index - 1];
          const order = orderId ? await this.orderService.findById(orderId) : null;
          if (order && order.customerTelegramId === chatId) {
            const displayNum = await this.getUserOrderDisplayNumber(chatId, order.id);
            const msg = `📋 <b>Моя заявка #${displayNum}</b>\n\n` +
                        `📝 <b>Проект:</b> ${order.projectName}\n` +
                        `📄 <b>Описание:</b> ${order.description || 'Не указано'}\n` +
                        `📅 <b>Желательный срок:</b> ${this.formatDate(order.desiredDeadline)}\n` +
                        `📊 <b>Статус:</b> ${this.getStatusEmoji(order.status)} ${this.getStatusText(order.status)}\n` +
                        `🆔 <i>Внутренний ID: #${order.id}</i>`;
            await this.sendMessage(chatId, msg, TelegramKeyboards.getUserOrderDetailKeyboard());
            return;
          } else {
            await this.sendMessage(chatId, '❌ Заявка не найдена или не принадлежит вам.');
            return;
          }
        }
      }
    });

    // Обработка ошибок
    this.bot.on('error', (error) => {
      this.logger.error('Bot error:', error);
    });
  }

  async handleStart(chatId: string, user: any, messageId?: number): Promise<void> {
    const isAdmin = await this.adminService.isAdmin(chatId);
    
    if (isAdmin) {
      await this.sendMessage(
        chatId,
        '👋 Добро пожаловать в панель администратора!\n\nВыберите действие:',
        TelegramKeyboards.getAdminMainMenu(),
        messageId
      );
    } else {
      await this.sendMessage(
        chatId,
        '👋 Добро пожаловать!\n\nЯ помогу вам создать заявку на проект. Выберите действие:',
        TelegramKeyboards.getMainMenu(),
        messageId
      );
    }
    // Сбрасываем ожидание ввода номера при возврате в меню
    this.userStates.delete(`${chatId}:awaitingOrderNumber`);
  }

  async handleCreateOrder(chatId: string, messageId?: number): Promise<void> {
    this.userStates.set(chatId, {
      step: 'project_name',
      orderData: {}
    });

    await this.sendMessage(
      chatId,
      '📝 Создание новой заявки\n\nВведите название проекта:',
      undefined,
      messageId
    );
  }

  async handleProjectName(chatId: string, projectName: string): Promise<void> {
    const state = this.userStates.get(chatId);
    if (!state) return;

    state.orderData.projectName = projectName;
    state.step = 'description';
    this.userStates.set(chatId, state);

    await this.sendMessage(
      chatId,
      '📝 Введите описание проекта (или отправьте "-" чтобы пропустить):'
    );
  }

  async handleDescription(chatId: string, description: string): Promise<void> {
    const state = this.userStates.get(chatId);
    if (!state) return;

    state.orderData.description = description === '-' ? null : description;
    state.step = 'deadline';
    this.userStates.set(chatId, state);

    await this.sendMessage(
      chatId,
      '📅 Введите желательный срок выполнения в формате ДД.ММ.ГГГГ (или отправьте "-" чтобы пропустить):'
    );
  }

  async handleDeadline(chatId: string, deadline: string, user: any): Promise<void> {
    const state = this.userStates.get(chatId);
    if (!state) return;

    let deadlineDate = null;
    if (deadline !== '-') {
      try {
        const [day, month, year] = deadline.split('.');
        deadlineDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      } catch (error) {
        await this.sendMessage(chatId, '❌ Неверный формат даты. Попробуйте еще раз:');
        return;
      }
    }

    state.orderData.desiredDeadline = deadlineDate;
    state.step = 'confirm';
    this.userStates.set(chatId, state);

    const orderData = state.orderData;
    const confirmText = this.formatOrderConfirmation(orderData);

    await this.sendMessage(
      chatId,
      `📋 Подтвердите данные заявки:\n\n${confirmText}`,
      TelegramKeyboards.getOrderCreationMenu()
    );
  }

  async handleSubmitOrder(chatId: string, user: any, messageId?: number): Promise<void> {
    const state = this.userStates.get(chatId);
    if (!state) return;

    const orderData: Partial<Order> = {
      ...state.orderData,
      customerTelegramId: chatId,
      customerUsername: user.username,
      customerFirstName: user.first_name,
      customerLastName: user.last_name,
      status: OrderStatus.PENDING
    };

    try {
      const order = await this.orderService.createOrder(orderData);
      this.userStates.delete(chatId);

    await this.sendMessage(
      chatId,
      `✅ Заявка #${order.id} успешно создана!\n\nМы свяжемся с вами в ближайшее время.`,
      TelegramKeyboards.getAfterOrderCreationMenu(),
      messageId
    );

      // Уведомляем админов
      await this.notifyAdminsAboutNewOrder(order);

    } catch (error) {
      this.logger.error('Error creating order:', error);
      await this.sendMessage(chatId, '❌ Произошла ошибка при создании заявки. Попробуйте позже.');
    }
  }

  async handleCancelOrder(chatId: string, messageId?: number): Promise<void> {
    this.userStates.delete(chatId);
    await this.sendMessage(
      chatId,
      '❌ Создание заявки отменено.',
      TelegramKeyboards.getMainMenu(),
      messageId
    );
  }

  async handleAdminOrders(chatId: string, status?: OrderStatus, messageId?: number): Promise<void> {
    const orders = status 
      ? await this.orderService.getOrdersByStatus(status)
      : await this.orderService.findAll();

    if (orders.length === 0) {
      await this.sendMessage(
        chatId,
        '📭 Заявок не найдено.',
        TelegramKeyboards.getBackToAdminMenu(),
        messageId
      );
      return;
    }

    const statusText = this.getStatusText(status);
    const message = `📋 ${statusText} заявки:\n\n${orders.map(order => 
      `#${order.id} - ${order.projectName}\nСтатус: ${this.getStatusEmoji(order.status)} ${this.getStatusTextForListItem(order.status)}\nДата: ${this.formatDate(order.createdAt)}`
    ).join('\n\n')}\n\n🔢 Отправьте номер заявки (например, 5 или #5), чтобы открыть быстрый просмотр.`;

    await this.sendMessage(chatId, message, TelegramKeyboards.getOrderListKeyboard(orders, 'admin'), messageId);

    // Разрешаем ввод номера заявки из списка
    this.userStates.set(`${chatId}:awaitingOrderNumber`, { fromList: true });
  }

  async handleOrderAction(chatId: string, action: string, orderId: number, messageId?: number): Promise<void> {
    try {
      const order = await this.orderService.findById(orderId);
      if (!order) {
        await this.sendMessage(chatId, '❌ Заявка не найдена.');
        return;
      }

      // Показываем подтверждение
      const actionTexts = {
        'take': 'взять в работу',
        'complete': 'завершить',
        'reject': 'отклонить',
        'delete': 'удалить'
      };

      const actionText = actionTexts[action] || action;
      const confirmMessage = `⚠️ <b>Подтверждение действия</b>\n\n` +
                           `Вы действительно хотите <b>${actionText}</b> заявку #${orderId}?\n\n` +
                           `📝 <b>Проект:</b> ${order.projectName}\n` +
                           `👤 <b>Клиент:</b> ${order.customerFirstName} ${order.customerLastName || ''}\n\n` +
                           `Выберите действие:`;

      await this.sendMessage(
        chatId,
        confirmMessage,
        TelegramKeyboards.getConfirmationKeyboard(action, orderId),
        messageId
      );

    } catch (error) {
      this.logger.error('Error handling order action:', error);
      await this.sendMessage(chatId, '❌ Произошла ошибка при обработке заявки.');
    }
  }

  async confirmOrderAction(chatId: string, action: string, orderId: number, messageId?: number): Promise<void> {
    try {
      const order = await this.orderService.findById(orderId);
      if (!order) {
        await this.sendMessage(chatId, '❌ Заявка не найдена.');
        return;
      }

      switch (action) {
        case 'take':
          await this.orderService.updateStatus(orderId, OrderStatus.IN_PROGRESS, chatId);
          await this.sendMessage(
            chatId,
            `✅ <b>Заявка #${orderId} взята в работу!</b>\n\nСтатус изменен на "В работе".`,
            TelegramKeyboards.getEmptyKeyboard(),
            messageId
          );
          await this.notifyCustomerAboutStatusChange(order, OrderStatus.IN_PROGRESS);
          break;
        case 'complete':
          await this.orderService.updateStatus(orderId, OrderStatus.COMPLETED, chatId);
          await this.sendMessage(
            chatId,
            `✅ <b>Заявка #${orderId} завершена!</b>\n\nСтатус изменен на "Завершена".`,
            TelegramKeyboards.getEmptyKeyboard(),
            messageId
          );
          await this.notifyCustomerAboutStatusChange(order, OrderStatus.COMPLETED);
          break;
        case 'reject':
          await this.orderService.updateStatus(orderId, OrderStatus.CANCELLED, chatId);
          await this.sendMessage(
            chatId,
            `❌ <b>Заявка #${orderId} отклонена!</b>\n\nСтатус изменен на "Отклонена".`,
            TelegramKeyboards.getEmptyKeyboard(),
            messageId
          );
          await this.notifyCustomerAboutStatusChange(order, OrderStatus.CANCELLED);
          break;
        case 'delete':
          await this.orderService.deleteOrder(orderId);
          await this.sendMessage(
            chatId,
            `🗑️ <b>Заявка #${orderId} удалена!</b>\n\nЗаявка полностью удалена из базы данных.`,
            TelegramKeyboards.getEmptyKeyboard(),
            messageId
          );
          break;
        default:
          return;
      }

    } catch (error) {
      this.logger.error('Error confirming order action:', error);
      await this.sendMessage(chatId, '❌ Произошла ошибка при обработке заявки.');
    }
  }

  async cancelOrderAction(chatId: string, action: string, orderId: number, messageId?: number): Promise<void> {
    try {
      const order = await this.orderService.findById(orderId);
      if (!order) {
        await this.sendMessage(chatId, '❌ Заявка не найдена.');
        return;
      }

      const actionTexts = {
        'take': 'взятие в работу',
        'complete': 'завершение',
        'reject': 'отклонение',
        'delete': 'удаление'
      };

      const actionText = actionTexts[action] || action;

      await this.sendMessage(
        chatId,
        `❌ <b>Действие отменено</b>\n\n${actionText.charAt(0).toUpperCase() + actionText.slice(1)} заявки #${orderId} отменено.`,
        TelegramKeyboards.getOrderDetailKeyboard(orderId),
        messageId
      );

    } catch (error) {
      this.logger.error('Error canceling order action:', error);
      await this.sendMessage(chatId, '❌ Произошла ошибка при обработке заявки.');
    }
  }

  async showOrderDetails(chatId: string, order: Order, messageId?: number): Promise<void> {
    const message = `📋 <b>Заявка #${order.id}</b>\n\n` +
                   `📝 <b>Проект:</b> ${order.projectName}\n` +
                   `👤 <b>Клиент:</b> ${order.customerFirstName} ${order.customerLastName || ''}\n` +
                   `📱 <b>Telegram:</b> @${order.customerUsername || 'не указан'}\n` +
                   `📄 <b>Описание:</b> ${order.description || 'Не указано'}\n` +
                   `📅 <b>Желательный срок:</b> ${this.formatDate(order.desiredDeadline)}\n` +
                   `📊 <b>Статус:</b> ${this.getStatusEmoji(order.status)} ${this.getStatusText(order.status)}\n` +
                   `📅 <b>Создана:</b> ${this.formatDate(order.createdAt)}\n\n` +
                   `💡 Выберите действие:`;

    await this.sendMessage(
      chatId,
      message,
      TelegramKeyboards.getOrderDetailKeyboard(order.id),
      messageId
    );
  }

  private async processCallbackData(chatId: string, data: string, user: any, messageId?: number): Promise<void> {
    const isAdmin = await this.adminService.isAdmin(chatId);

    if (isAdmin) {
      await this.handleAdminCallbacks(chatId, data, user, messageId);
    } else {
      await this.handleUserCallbacks(chatId, data, user, messageId);
    }
  }

  private async handleUserCallbacks(chatId: string, data: string, user: any, messageId?: number): Promise<void> {
    switch (data) {
      case 'create_order':
        await this.handleCreateOrder(chatId, messageId);
        break;
      case 'start_main':
        await this.handleStart(chatId, user, messageId);
        break;
      case 'my_orders':
        await this.sendUserOrders(chatId, messageId);
        break;
      case 'help':
        await this.sendHelpMessage(chatId, messageId);
        break;
      case 'submit_order':
        await this.handleSubmitOrder(chatId, user, messageId);
        break;
      case 'cancel_order':
        await this.handleCancelOrder(chatId, messageId);
        break;
      default:
        if (data.startsWith('user_view_order_')) {
          const orderId = parseInt(data.replace('user_view_order_', ''));
          const order = await this.orderService.findById(orderId);
          if (order && order.customerTelegramId === chatId) {
            const msg = `📋 <b>Моя заявка #${order.id}</b>\n\n` +
                        `📝 <b>Проект:</b> ${order.projectName}\n` +
                        `📄 <b>Описание:</b> ${order.description || 'Не указано'}\n` +
                        `📅 <b>Желательный срок:</b> ${this.formatDate(order.desiredDeadline)}\n` +
                        `📊 <b>Статус:</b> ${this.getStatusEmoji(order.status)} ${this.getStatusText(order.status)}`;
            await this.sendMessage(chatId, msg, TelegramKeyboards.getUserOrderDetailKeyboard(), messageId);
          } else {
            await this.sendMessage(chatId, '❌ Заявка не найдена.', undefined, messageId);
          }
        }
        break;
    }
  }

  private async handleAdminCallbacks(chatId: string, data: string, user: any, messageId?: number): Promise<void> {
    switch (data) {
      case 'admin_main_menu':
        await this.handleStart(chatId, user, messageId);
        break;
      case 'admin_all_orders':
        await this.handleAdminOrders(chatId, undefined, messageId);
        break;
      case 'admin_pending_orders':
        await this.handleAdminOrders(chatId, OrderStatus.PENDING, messageId);
        break;
      case 'admin_in_progress_orders':
        await this.handleAdminOrders(chatId, OrderStatus.IN_PROGRESS, messageId);
        break;
      case 'admin_completed_orders':
        await this.handleAdminOrders(chatId, OrderStatus.COMPLETED, messageId);
        break;
      case 'admin_statistics':
        await this.sendAdminStatistics(chatId, messageId);
        break;
      default:
        // Обработка действий с заявками
        if (data.startsWith('take_order_')) {
          const orderId = parseInt(data.replace('take_order_', ''));
          await this.handleOrderAction(chatId, 'take', orderId, messageId);
        } else if (data.startsWith('complete_order_')) {
          const orderId = parseInt(data.replace('complete_order_', ''));
          await this.handleOrderAction(chatId, 'complete', orderId, messageId);
        } else if (data.startsWith('reject_order_')) {
          const orderId = parseInt(data.replace('reject_order_', ''));
          await this.handleOrderAction(chatId, 'reject', orderId, messageId);
        } else if (data.startsWith('delete_order_')) {
          const orderId = parseInt(data.replace('delete_order_', ''));
          await this.handleOrderAction(chatId, 'delete', orderId, messageId);
        } else if (data.startsWith('view_order_')) {
          const orderId = parseInt(data.replace('view_order_', ''));
          const order = await this.orderService.findById(orderId);
          if (order) {
            await this.showOrderDetails(chatId, order, messageId);
          } else {
            await this.sendMessage(chatId, '❌ Заявка не найдена.');
          }
        }
        // Обработка подтверждений
        else if (data.startsWith('confirm_take_')) {
          const orderId = parseInt(data.replace('confirm_take_', ''));
          await this.confirmOrderAction(chatId, 'take', orderId, messageId);
        } else if (data.startsWith('confirm_complete_')) {
          const orderId = parseInt(data.replace('confirm_complete_', ''));
          await this.confirmOrderAction(chatId, 'complete', orderId, messageId);
        } else if (data.startsWith('confirm_reject_')) {
          const orderId = parseInt(data.replace('confirm_reject_', ''));
          await this.confirmOrderAction(chatId, 'reject', orderId, messageId);
        } else if (data.startsWith('confirm_delete_')) {
          const orderId = parseInt(data.replace('confirm_delete_', ''));
          await this.confirmOrderAction(chatId, 'delete', orderId, messageId);
        }
        // Обработка отмен
        else if (data.startsWith('cancel_take_')) {
          const orderId = parseInt(data.replace('cancel_take_', ''));
          await this.cancelOrderAction(chatId, 'take', orderId, messageId);
        } else if (data.startsWith('cancel_complete_')) {
          const orderId = parseInt(data.replace('cancel_complete_', ''));
          await this.cancelOrderAction(chatId, 'complete', orderId, messageId);
        } else if (data.startsWith('cancel_reject_')) {
          const orderId = parseInt(data.replace('cancel_reject_', ''));
          await this.cancelOrderAction(chatId, 'reject', orderId, messageId);
        } else if (data.startsWith('cancel_delete_')) {
          const orderId = parseInt(data.replace('cancel_delete_', ''));
          await this.cancelOrderAction(chatId, 'delete', orderId, messageId);
        }
        break;
    }
  }

  private async handleUserState(chatId: string, text: string, user: any, userState: any): Promise<void> {
    switch (userState.step) {
      case 'project_name':
        await this.handleProjectName(chatId, text);
        break;
      case 'description':
        await this.handleDescription(chatId, text);
        break;
      case 'deadline':
        await this.handleDeadline(chatId, text, user);
        break;
    }
  }

  private async sendMessage(chatId: string, text: string, keyboard?: any, messageId?: number): Promise<void> {
    try {
      const options: any = {
        parse_mode: 'HTML'
      };

      if (keyboard) {
        options.reply_markup = keyboard;
      }

      if (messageId) {
        // Редактируем существующее сообщение
        await this.bot.editMessageText(text, {
          chat_id: chatId,
          message_id: messageId,
          parse_mode: 'HTML',
          reply_markup: keyboard
        });
      } else {
        // Отправляем новое сообщение
        await this.bot.sendMessage(chatId, text, options);
      }
    } catch (error) {
      this.logger.error(`Error sending message to ${chatId}:`, error);
    }
  }

  private formatOrderConfirmation(orderData: any): string {
    return `📝 <b>Название:</b> ${orderData.projectName}\n` +
           `📄 <b>Описание:</b> ${orderData.description || 'Не указано'}\n` +
           `📅 <b>Срок:</b> ${this.formatDate(orderData.desiredDeadline)}`;
  }

  private getStatusText(status?: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING: return 'Ожидающие';
      case OrderStatus.IN_PROGRESS: return 'В работе';
      case OrderStatus.COMPLETED: return 'Завершенные';
      case OrderStatus.CANCELLED: return 'Отклоненные';
      default: return 'Все';
    }
  }

  private getStatusEmoji(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING: return '⏳';
      case OrderStatus.IN_PROGRESS: return '🔄';
      case OrderStatus.COMPLETED: return '✅';
      case OrderStatus.CANCELLED: return '❌';
    }
  }

  private getStatusTextForListItem(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.PENDING: return 'ожидает';
      case OrderStatus.IN_PROGRESS: return 'в работе';
      case OrderStatus.COMPLETED: return 'завершен';
      case OrderStatus.CANCELLED: return 'отклонен';
    }
  }

  private formatDate(value: any): string {
    if (!value) return 'Не указан';
    try {
      const d = value instanceof Date ? value : new Date(value);
      if (isNaN(d.getTime())) return 'Не указан';
      return d.toLocaleDateString('ru-RU');
    } catch {
      return 'Не указан';
    }
  }

  private async getUserOrderDisplayNumber(chatId: string, orderId: number): Promise<number> {
    const idMap: number[] = this.userStates.get(`${chatId}:userOrderIndexMap`);
    if (Array.isArray(idMap) && idMap.length > 0) {
      const idx = idMap.indexOf(orderId);
      if (idx !== -1) return idx + 1;
    }
    // Fallback: build mapping from current user orders
    const all = await this.orderService.findAll();
    const my = all.filter(o => o.customerTelegramId === chatId);
    const idx = my.findIndex(o => o.id === orderId);
    return idx === -1 ? orderId : idx + 1;
  }

  private async notifyAdminsAboutNewOrder(order: Order): Promise<void> {
    const message = `🆕 <b>Новая заявка #${order.id}</b>\n\n` +
                   `📝 <b>Проект:</b> ${order.projectName}\n` +
                   `👤 <b>Клиент:</b> ${order.customerFirstName} ${order.customerLastName || ''}\n` +
                   `📱 <b>Telegram:</b> @${order.customerUsername || 'не указан'}\n` +
                   `📄 <b>Описание:</b> ${order.description || 'Не указано'}\n` +
                   `📅 <b>Желательный срок:</b> ${this.formatDate(order.desiredDeadline)}\n\n` +
                   `💡 Выберите действие:`;

    try {
      await this.sendMessage(
        appConfig.telegram.adminChatId, 
        message, 
        TelegramKeyboards.getOrderDetailKeyboard(order.id)
      );
    } catch (error) {
      this.logger.error('Error notifying admin:', error);
    }
  }

  private async notifyCustomerAboutStatusChange(order: Order, newStatus: OrderStatus): Promise<void> {
    const statusTexts = {
      [OrderStatus.IN_PROGRESS]: 'взята в работу',
      [OrderStatus.COMPLETED]: 'завершена',
      [OrderStatus.CANCELLED]: 'отклонена'
    };

    const statusText = statusTexts[newStatus] || 'изменена';
    const emoji = this.getStatusEmoji(newStatus);

    const message = `${emoji} <b>Статус заявки изменен</b>\n\n` +
                   `Ваша заявка #${order.id} "${order.projectName}" ${statusText}.\n\n` +
                   `📊 <b>Новый статус:</b> ${emoji} ${this.getStatusText(newStatus)}\n\n` +
                   `Спасибо за использование нашего сервиса!`;

    try {
      await this.sendMessage(order.customerTelegramId, message);
    } catch (error) {
      this.logger.error('Error notifying customer:', error);
    }
  }

  private async sendHelpMessage(chatId: string, messageId?: number): Promise<void> {
    const helpText = `ℹ️ <b>Помощь</b>\n\n` +
                    `Этот бот поможет вам создать заявку на проект.\n\n` +
                    `📝 <b>Как создать заявку:</b>\n` +
                    `1. Нажмите "Создать заявку"\n` +
                    `2. Введите название проекта\n` +
                    `3. Добавьте описание (необязательно)\n` +
                    `4. Укажите желательный срок (необязательно)\n` +
                    `5. Подтвердите данные\n\n` +
                    `📋 <b>Команды:</b>\n` +
                    `/menu - Главное меню\n` +
                    `/help - Эта справка\n\n` +
                    `После создания заявки мы свяжемся с вами в ближайшее время!`;

    await this.sendMessage(chatId, helpText, undefined, messageId);
  }

  private async sendUserOrders(chatId: string, messageId?: number): Promise<void> {
    const orders = await this.orderService.findAll();
    const myOrders = orders.filter(o => o.customerTelegramId === chatId);

    if (myOrders.length === 0) {
      await this.sendMessage(chatId, '📭 У вас пока нет заявок.', TelegramKeyboards.getMainMenu(), messageId);
      return;
    }

    // Формируем нумерацию с 1 для пользователя
    const indexToOrderIds = myOrders.map(o => o.id);
    const message = `📋 <b>Мои заявки (${myOrders.length})</b>\n\n` +
                    myOrders.map((o, idx) => `${idx + 1}. ${o.projectName} (${this.getStatusEmoji(o.status)} ${this.getStatusTextForListItem(o.status)})`).join('\n') +
                    `\n\n🔢 Отправьте номер из списка (например, 1), чтобы открыть детали.`;

    await this.sendMessage(chatId, message, TelegramKeyboards.getUserOrdersListKeyboard(myOrders), messageId);

    // Разрешаем ввод номера только после списка
    this.userStates.set(`${chatId}:awaitingUserOrderNumber`, { fromList: true });
    this.userStates.set(`${chatId}:userOrderIndexMap`, indexToOrderIds);
  }

  private async sendAdminStatistics(chatId: string, messageId?: number): Promise<void> {
    await this.sendMessage(
      chatId,
      '📊 Функция статистики будет добавлена в следующей версии.',
      undefined,
      messageId
    );
  }

  getUserState(chatId: string): any {
    return this.userStates.get(chatId);
  }
}