import type { NextFunction, Request, Response } from 'express';

/**
 * Простой лимит запросов на IP (в памяти процесса, без зависимостей).
 * Подходит для одного экземпляра backend; при перезапуске счётчики сбрасываются.
 */

const isPrivate = (ip: string): boolean =>
  /^(::1|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fc|fd|fe80)/i.test(
    ip.replace(/^::ffff:/i, ''),
  );

/**
 * IP клиента. Заголовок X-Forwarded-For учитывается ТОЛЬКО если соединение пришло с
 * локального/приватного адреса (nginx-контейнер в docker-сети): тогда берётся ПОСЛЕДНЯЯ запись
 * (её дописал nginx через $proxy_add_x_forwarded_for; левые записи клиент мог подделать).
 * Прямое подключение с публичного адреса (например, на открытый порт 3000) заголовкам не верит.
 */
export const clientIp = (req: Request): string => {
  const remote = (req.socket?.remoteAddress ?? '').replace(/^::ffff:/i, '');
  if (remote && isPrivate(remote)) {
    const xff = req.headers['x-forwarded-for'];
    const raw = Array.isArray(xff) ? xff.join(',') : xff;
    const last = raw?.split(',').pop()?.trim();
    if (last) return last;
    const real = req.headers['x-real-ip'];
    if (typeof real === 'string' && real.trim()) return real.trim();
  }
  return remote || 'unknown';
};

export interface RateLimitOptions {
  max: number;
  windowMs: number;
  maxKeys?: number;
  now?: () => number;
}

export const createRateLimiter = ({
  max,
  windowMs,
  maxKeys = 10_000,
  now = Date.now,
}: RateLimitOptions) => {
  const hits = new Map<string, number[]>();

  const prune = (t: number) => {
    for (const [k, list] of hits) {
      const fresh = list.filter(x => t - x < windowMs);
      if (fresh.length) hits.set(k, fresh);
      else hits.delete(k);
    }
  };

  return (req: Request, res: Response, next: NextFunction) => {
    const t = now();
    if (hits.size >= maxKeys) prune(t);
    const key = clientIp(req);
    const list = (hits.get(key) ?? []).filter(x => t - x < windowMs);
    if (list.length >= max) {
      const retry = Math.max(1, Math.ceil((windowMs - (t - list[0]!)) / 1000));
      res.set('Retry-After', String(retry));
      return res.status(429).json({
        message: 'Zu viele Anfragen. Bitte versuchen Sie es später erneut.',
        code: 'rate_limited',
      });
    }
    list.push(t);
    hits.set(key, list);
    next();
  };
};

/** Контактная форма: 5 запросов за 10 минут с одного IP. */
export const contactRateLimit = createRateLimiter({
  max: 5,
  windowMs: 10 * 60 * 1000,
});
