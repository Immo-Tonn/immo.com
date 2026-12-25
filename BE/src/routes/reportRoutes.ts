import express, { Router } from 'express';
import { createReportHandler } from '../controllers/reportController';
import { createRateLimiter } from '../middleware/rateLimit';
import { MAX_BODY } from '../utils/visitReport';

const router = Router();

/** Сводки визитов: 20 запросов за 10 минут с одного IP. */
const reportRateLimit = createRateLimiter({ max: 20, windowMs: 10 * 60 * 1000 });

router.post(
  '/',
  reportRateLimit,
  // text/plain: браузер шлёт простым запросом (без preflight), JSON-парсер приложения его не трогает
  express.text({ type: 'text/plain', limit: MAX_BODY + 1 }),
  (req, res) => {
    void createReportHandler()(req, res);
  },
);

export default router;
