// Проверка /api/report (визиты → Telegram): очистка данных, Origin, боты, лимит, формат сообщения.
// Telegram не вызывается: TELEGRAM_DRY_RUN / mock report. Запуск: npm run test:report (сначала tsc → dist/)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const v = require('../dist/utils/visitReport.js');
const { sendTelegram, resetTelegramLimits } = require('../dist/utils/telegram.js');
const { createReportHandler, originOk } = require('../dist/controllers/reportController.js');
const { createRateLimiter } = require('../dist/middleware/rateLimit.js');

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const ORIGIN = 'https://immo-tonn.com';

test('cleanPath: без query/hash, только путь', () => {
  assert.equal(v.cleanPath('/wertermittlung?email=a@b.de#x'), '/wertermittlung');
  assert.equal(v.cleanPath('https://evil.com/'), '');
  assert.equal(v.cleanPath(5), '');
});
test('cleanHost: только домен', () => {
  assert.equal(v.cleanHost('Google.com'), 'google.com');
  assert.equal(v.cleanHost('x.com/path?q=1'), '');
});
test('clean: e-mail и query вырезаются', () => {
  assert.equal(v.clean('max@example.com', 50), '[e-mail]');
  assert.equal(v.clean('https://a.de/x?token=1', 50), 'https://a.de/x');
});
test('describeBrowser/Device: семейство и тип, не полный UA', () => {
  assert.equal(v.describeBrowser(IPHONE), 'Safari · iOS');
  assert.equal(v.describeDevice(IPHONE), 'Смартфон');
  assert.equal(v.describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Chrome/120 Safari/537'), 'Компьютер');
  assert.equal(v.describeDevice('Mozilla/5.0 (iPad; CPU OS 17_0)'), 'Планшет');
});
test('looksLikeBot', () => {
  assert.ok(v.looksLikeBot('Googlebot/2.1'));
  assert.ok(v.looksLikeBot(undefined));
  assert.ok(!v.looksLikeBot(IPHONE));
});
test('parseEvents: лишнее отбрасывается, максимум 40', () => {
  const ev = v.parseEvents([{ k: 'page', v: '/a?x=1', at: 3 }, { k: 'evil', v: 'x' }, { k: 'contact', v: 'Telefon', at: 9 }, 'junk']);
  assert.deepEqual(ev.map(e => [e.kind, e.value]), [['page', '/a'], ['contact', 'Telefon']]);
  assert.equal(v.parseEvents(Array.from({ length: 100 }, () => ({ k: 'page', v: '/x', at: 1 }))).length, 40);
});
test('buildVisitMessage: формат, без IP', () => {
  const msg = v.buildVisitMessage({
    events: [{ kind: 'page', value: '/', at: 0 }, { kind: 'contact', value: 'Telefon', at: 40 }],
    part: 'first', hot: true, referrer: 'google.com', locale: 'de', viewport: '390x844',
    userAgent: 'Safari · iOS', device: 'Смартфон', duration: 75,
  });
  assert.match(msg, /^🔥 Визит на сайте immo-tonn\.com/);
  assert.match(msg, /Откуда: google\.com/);
  assert.match(msg, /Страниц: 1 · на сайте 1 мин 15 с/);
  assert.match(msg, /40 с ✉️ нажали: Telefon/);
  assert.match(msg, /Устройство: Смартфон · Safari · iOS · 390x844/);
});
test('sendTelegram: dry-run и без настроек', async () => {
  delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_CHAT_ID;
  delete process.env.TELEGRAM_ACTIVITY_BOT_TOKEN; delete process.env.TELEGRAM_ACTIVITY_CHAT_ID;
  delete process.env.TELEGRAM_DRY_RUN;
  assert.equal(await sendTelegram('activity', 'x'), false);
  process.env.TELEGRAM_DRY_RUN = '1';
  const log = console.log; console.log = () => {};
  try { assert.equal(await sendTelegram('activity', 'x'), true); } finally { console.log = log; delete process.env.TELEGRAM_DRY_RUN; }
  resetTelegramLimits();
});
test('originOk', () => {
  assert.ok(originOk(ORIGIN, true));
  assert.ok(originOk('https://www.immo-tonn.com', true));
  assert.ok(!originOk('https://evil.com', true));
  assert.ok(!originOk(undefined, true));
  assert.ok(!originOk('http://localhost:5173', true));
  assert.ok(originOk('http://localhost:5173', false));
});

// ---------- HTTP ----------
const reports = [];
const app = express();
app.use(express.json());
app.post('/r', createRateLimiter({ max: 1000, windowMs: 60_000 }), express.text({ type: 'text/plain', limit: 6001 }),
  (req, res) => createReportHandler({ report: async r => { reports.push(r); } })(req, res));
const server = http.createServer(app);
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const app2 = express();
app2.post('/r', createRateLimiter({ max: 3, windowMs: 60_000 }), express.text({ type: 'text/plain', limit: 6001 }),
  (req, res) => createReportHandler({ report: async () => {} })(req, res));
const server2 = http.createServer(app2);
await new Promise(r => server2.listen(0, r));
const port2 = server2.address().port;
after(() => { server.close(); server2.close(); });

const post = (body, headers = {}, p = port) => new Promise((resolve, reject) => {
  const data = typeof body === 'string' ? body : JSON.stringify(body);
  const req = http.request({ port: p, path: '/r', method: 'POST', headers: { 'Content-Type': 'text/plain', 'User-Agent': IPHONE, Origin: ORIGIN, ...headers } },
    res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
  req.on('error', reject); req.end(data);
});
const ok = { events: [{ k: 'page', v: '/?utm=1', at: 0 }], part: 'first', hot: false, referrer: 'google.com', locale: 'de', viewport: '390x844', duration: 12 };

test('HTTP: нормальный визит → 204, данные очищены', async () => {
  process.env.NODE_ENV = 'production';
  assert.equal(await post(ok), 204);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].events[0].value, '/');
  assert.equal(reports[0].device, 'Смартфон');
  assert.equal(reports[0].userAgent, 'Safari · iOS');
});
test('HTTP: чужой Origin → 403, бот → 204 без отчёта, мусор → 400', async () => {
  const n = reports.length;
  assert.equal(await post(ok, { Origin: 'https://evil.com' }), 403);
  assert.equal(await post(ok, { 'User-Agent': 'Googlebot/2.1' }), 204);
  assert.equal(reports.length, n);
  assert.equal(await post('not json'), 400);
});
test('HTTP: после лимита → 429', async () => {
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push(await post(ok, {}, port2));
  assert.ok(codes.includes(429), String(codes));
});
