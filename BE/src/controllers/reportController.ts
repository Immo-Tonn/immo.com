import type { Request, Response } from 'express';
import {
  MAX_BODY,
  clean,
  cleanHost,
  describeBrowser,
  describeDevice,
  looksLikeBot,
  parseEvents,
  reportVisit,
  type VisitReport,
} from '../utils/visitReport';

/**
 * Принимает сводку визита от браузера (см. FE: features/visitReport) и передаёт её команде в Telegram.
 * Браузер шлёт только после согласия на сервис «Besuchsstatistik» (Usercentrics). Персональные данные
 * не принимаются и не передаются: ни IP, ни имена, ни содержимое форм. IP нужен только лимиту запросов
 * (в памяти) и нигде не сохраняется.
 */

/** Разрешённые источники запросов: только собственные страницы сайта. */
export const ALLOWED_ORIGINS = ['https://immo-tonn.com', 'https://www.immo-tonn.com'];
const LOCAL_DEV_ORIGIN = /^http:\/\/(([a-z0-9-]+\.)*localhost|127\.0\.0\.1)(:\d+)?$/;

export const originOk = (origin: string | undefined, production = process.env.NODE_ENV === 'production'): boolean => {
  if (!origin) return false; // сводки приходят только со своих страниц
  if (!production && LOCAL_DEV_ORIGIN.test(origin)) return true;
  return ALLOWED_ORIGINS.includes(origin);
};

export interface ReportDeps {
  report: (r: VisitReport) => Promise<void>;
}

export const createReportHandler =
  (deps: ReportDeps = { report: reportVisit }) =>
  async (req: Request, res: Response) => {
    if (!originOk(req.headers.origin)) return res.status(403).end();
    const ua = req.headers['user-agent'];
    if (looksLikeBot(ua)) return res.status(204).end(); // обычный ответ, чтобы боты не повторяли
    try {
      // Тело приходит как text/plain (простой CORS-запрос без preflight: надёжно при закрытии вкладки)
      const raw = typeof req.body === 'string' ? req.body : '';
      if (!raw || raw.length > MAX_BODY) return res.status(raw ? 413 : 400).end();
      const body = JSON.parse(raw) as Record<string, unknown>;
      const events = parseEvents(body.events);
      if (!events.length) return res.status(400).end();
      const duration =
        typeof body.duration === 'number' && Number.isFinite(body.duration)
          ? Math.min(Math.max(body.duration, 0), 86_400)
          : 0;
      await deps.report({
        events,
        part: body.part === 'more' ? 'more' : 'first',
        hot: body.hot === true,
        referrer: cleanHost(body.referrer),
        locale: clean(body.locale, 5),
        viewport: clean(body.viewport, 16),
        userAgent: describeBrowser(ua),
        device: describeDevice(ua),
        duration,
      });
    } catch {
      return res.status(400).end();
    }
    return res.status(204).end();
  };
