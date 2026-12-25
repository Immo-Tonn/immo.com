import express, { Router } from 'express';
import { pageviewHandler } from '../controllers/pageviewController';
import { createRateLimiter } from '../middleware/rateLimit';

const router = Router();

/** Просмотры страниц: 120 запросов за 10 минут с одного IP (IP только в памяти лимитера). */
const pageviewRateLimit = createRateLimiter({ max: 120, windowMs: 10 * 60 * 1000 });

router.post(
  '/',
  pageviewRateLimit,
  express.text({ type: 'text/plain', limit: 1024 }),
  pageviewHandler,
);

export default router;
