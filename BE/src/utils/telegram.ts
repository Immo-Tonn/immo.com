/**
 * Сообщения в Telegram-чат команды (только сервер). Ошибки и отсутствие настроек молча игнорируются:
 * отправка никогда не должна мешать сайту. Токен не пишется в лог.
 *
 * Переменные окружения (на сервере, в .env; НЕ в репозитории):
 *  - TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID                    бот и чат (обязательны для отправки)
 *  - TELEGRAM_ACTIVITY_BOT_TOKEN, TELEGRAM_ACTIVITY_CHAT_ID  необязательно: отдельный бот/чат для визитов
 *  - TELEGRAM_DRY_RUN=1                                      ничего не отправлять, текст — в лог (для теста)
 */
export type TelegramChannel = 'activity';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW: Record<TelegramChannel, number> = { activity: 25 };
const sent: Record<TelegramChannel, number[]> = { activity: [] };

const target = (): { token: string; chatId: string } | null => {
  const token =
    process.env.TELEGRAM_ACTIVITY_BOT_TOKEN?.trim() || process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId =
    process.env.TELEGRAM_ACTIVITY_CHAT_ID?.trim() || process.env.TELEGRAM_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
};

/** Отправляет текст (не длиннее 3800 символов). true — Telegram принял (или текст записан в лог в тестовом режиме). */
export const sendTelegram = async (
  channel: TelegramChannel,
  text: string,
): Promise<boolean> => {
  try {
    const body = text.slice(0, 3800);
    if (!body) return false;
    if (process.env.TELEGRAM_DRY_RUN === '1') {
      console.log(`[telegram:${channel}]\n${body}`);
      return true;
    }
    const to = target();
    if (!to) return false;
    const now = Date.now();
    sent[channel] = sent[channel].filter(t => now - t < WINDOW_MS);
    if (sent[channel].length >= MAX_PER_WINDOW[channel]) return false; // защита чата от потока сообщений
    sent[channel].push(now);
    const res = await fetch(`https://api.telegram.org/bot${to.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: to.chatId,
        text: body,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(3500),
    });
    return res.ok;
  } catch {
    return false; // без токена и текста в логе
  }
};

/** Для тестов: сбросить счётчики. */
export const resetTelegramLimits = () => {
  sent.activity = [];
};
