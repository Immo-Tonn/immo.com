import type { Request, Response } from 'express';
import { originOk } from './reportController';
import { looksLikeBot } from '../utils/visitReport';
import { enabled, markDirty, record, store } from '../utils/dailySummary';

/**
 * Просмотр страницы для ежедневной сводки (без согласия, только счётчики).
 * Тело: {"p": "/путь", "r": "домен источника", "e": true} (text/plain). Ни IP, ни User-Agent
 * не сохраняются: User-Agent нужен только чтобы отбросить ботов.
 */
export const pageviewHandler = (req: Request, res: Response) => {
  if (!originOk(req.headers.origin)) return res.status(403).end();
  if (!enabled() || looksLikeBot(req.headers['user-agent'])) return res.status(204).end();
  try {
    const raw = typeof req.body === 'string' ? req.body : '';
    if (!raw || raw.length > 500) return res.status(400).end();
    const b = JSON.parse(raw) as Record<string, unknown>;
    if (!record(store, { path: b.p, referrer: b.r, entry: b.e })) return res.status(400).end();
    markDirty();
  } catch {
    return res.status(400).end();
  }
  return res.status(204).end();
};
