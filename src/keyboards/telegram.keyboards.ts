import { InlineKeyboardMarkup, InlineKeyboardButton } from 'typegram';

export class TelegramKeyboards {
  static getMainMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '📝 Создать заявку', callback_data: 'create_order' },
          { text: '📋 Мои заявки', callback_data: 'my_orders' }
        ],
        [
          { text: 'ℹ️ Помощь', callback_data: 'help' }
        ]
      ]
    };
  }

  static getOrderCreationMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '✅ Отправить заявку', callback_data: 'submit_order' },
          { text: '❌ Отменить', callback_data: 'cancel_order' }
        ]
      ]
    };
  }

  static getAfterOrderCreationMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '🏠 Главное меню', callback_data: 'start_main' },
          { text: '➕ Новая заявка', callback_data: 'create_order' }
        ]
      ]
    };
  }

  static getAdminMainMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '📋 Все заявки', callback_data: 'admin_all_orders' },
          { text: '⏳ Ожидают', callback_data: 'admin_pending_orders' }
        ],
        [
          { text: '🔄 В работе', callback_data: 'admin_in_progress_orders' },
          { text: '✅ Завершенные', callback_data: 'admin_completed_orders' }
        ]
      ]
    };
  }

  static getOrderManagementKeyboard(orderId: number): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '🔄 Взять в работу', callback_data: `take_order_${orderId}` },
          { text: '✅ Завершить', callback_data: `complete_order_${orderId}` }
        ],
        [
          { text: '❌ Отклонить', callback_data: `reject_order_${orderId}` },
          { text: '🗑️ Удалить', callback_data: `delete_order_${orderId}` }
        ],
        [
          { text: '🔙 Назад', callback_data: 'admin_all_orders' }
        ]
      ]
    };
  }

  static getBackToAdminMenu(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '🔙 Главное меню', callback_data: 'admin_main_menu' }
        ]
      ]
    };
  }

  static getOrderListKeyboard(orders: any[], prefix: string): InlineKeyboardMarkup {
    // Убираем кнопки перехода по заявкам — оставим только подсказку
    return {
      inline_keyboard: [
        [ { text: '🏠 Главное меню', callback_data: 'admin_main_menu' } ]
      ]
    };
  }

  static getOrderDetailKeyboard(orderId: number): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '🔄 Взять в работу', callback_data: `take_order_${orderId}` },
          { text: '✅ Завершить', callback_data: `complete_order_${orderId}` }
        ],
        [
          { text: '❌ Отклонить', callback_data: `reject_order_${orderId}` },
          { text: '🗑️ Удалить', callback_data: `delete_order_${orderId}` }
        ],
        [
          { text: '📋 Все заявки', callback_data: 'admin_all_orders' },
          { text: '🏠 Главное меню', callback_data: 'admin_main_menu' }
        ]
      ]
    };
  }

  static getQuickOrderKeyboard(orderId: number): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [
          { text: '⚙️ Изменить статус', callback_data: `view_order_${orderId}` },
          { text: '🏠 Главное меню', callback_data: 'admin_main_menu' }
        ]
      ]
    };
  }

  static getConfirmationKeyboard(action: string, orderId: number): InlineKeyboardMarkup {
    const actionTexts = {
      'take': 'взять в работу',
      'complete': 'завершить',
      'reject': 'отклонить',
      'delete': 'удалить'
    };

    const actionText = actionTexts[action] || action;

    return {
      inline_keyboard: [
        [
          { text: `✅ Да, ${actionText}`, callback_data: `confirm_${action}_${orderId}` },
          { text: '❌ Отмена', callback_data: `cancel_${action}_${orderId}` }
        ],
        [
          { text: '🔙 Назад к заявке', callback_data: `view_order_${orderId}` }
        ]
      ]
    };
  }

  static getEmptyKeyboard(): InlineKeyboardMarkup {
    return {
      inline_keyboard: []
    };
  }

  static getUserOrdersListKeyboard(orders: any[]): InlineKeyboardMarkup {
    // Убираем кнопки — оставим только возврат в меню
    return { inline_keyboard: [ [ { text: '🏠 Главное меню', callback_data: 'start_main' } ] ] };
  }

  static getUserOrderDetailKeyboard(): InlineKeyboardMarkup {
    return {
      inline_keyboard: [
        [ { text: '🏠 Главное меню', callback_data: 'start_main' } ]
      ]
    };
  }
}

