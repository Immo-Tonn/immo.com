// Ежедневная сводка: подсчёт, формат, расписание, HTTP. Telegram не вызывается.
// Запуск: npm run test:summary (сначала tsc → dist/)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const s = require('../dist/utils/dailySummary.js');
const { pageviewHandler } = require('../dist/controllers/pageviewController.js');

// 25.12.2026 10:00 по Берлину = 09:00 UTC
const T = new Date('2026-12-25T09:00:00Z');

test('berlinDate/berlinHour учитывают часовой пояс', () => {
  assert.equal(s.berlinDate(new Date('2026-12-25T23:30:00Z')), '2026-12-26');
  assert.equal(s.berlinHour(new Date('2026-12-25T07:00:00Z')), 8);
});

test('record: путь без query, источник только у заходов', () => {
  const st = s.createStore();
  assert.ok(s.record(st, { path: '/?utm=1', referrer: 'www.google.com', entry: true }, T));
  assert.ok(s.record(st, { path: '/wertermittlung', entry: false }, T));
  assert.ok(s.record(st, { path: '/kontakt', referrer: '', entry: true }, T));
  assert.ok(!s.record(st, { path: 'https://evil.com' }, T));
  const d = st.days['2026-12-25'];
  assert.equal(d.views, 3);
  assert.equal(d.entries, 2);
  assert.deepEqual(d.pages, { '/': 1, '/wertermittlung': 1, '/kontakt': 1 });
  assert.deepEqual(d.sources, { 'google.com': 1, [s.DIRECT]: 1 });
});

test('record: свой домен как источник = напрямую', () => {
  const st = s.createStore();
  s.record(st, { path: '/', referrer: 'immo-tonn.com', entry: true }, T);
  assert.deepEqual(st.days['2026-12-25'].sources, { [s.DIRECT]: 1 });
});

test('buildSummary: формат и пустой день', () => {
  const st = s.createStore();
  for (let i = 0; i < 3; i++) s.record(st, { path: '/', referrer: 'google.com', entry: true }, T);
  s.record(st, { path: '/wertermittlung' }, T);
  const msg = s.buildSummary('2026-12-25', st.days['2026-12-25']);
  assert.match(msg, /^📊 Сводка за 25\.12\.2026 — immo-tonn\.com/);
  assert.match(msg, /Заходов на сайт: 3/);
  assert.match(msg, /Просмотров страниц: 4/);
  assert.match(msg, / {3}3 · \/\n/);
  assert.match(msg, /3 · google\.com/);
  assert.doesNotMatch(msg, /Safari|iPhone|IP/);
  assert.equal(s.buildSummary('2026-12-24', undefined), '📊 Сводка за 24.12.2026 — immo-tonn.com\nПосещений не было.');
});

test('dueDate: после часа отправки — за вчера и только один раз', () => {
  const st = s.createStore();
  st.lastSent = '2026-12-23';
  assert.equal(s.dueDate(st, new Date('2026-12-25T06:00:00Z'), 8), null); // 07:00 Берлин
  assert.equal(s.dueDate(st, new Date('2026-12-25T07:05:00Z'), 8), '2026-12-24');
  st.lastSent = '2026-12-24';
  assert.equal(s.dueDate(st, new Date('2026-12-25T20:00:00Z'), 8), null);
});

test('flushDay: отправляет, чистит старые дни; при ошибке отправки ничего не теряет', async () => {
  const st = s.createStore();
  s.record(st, { path: '/', entry: true }, new Date('2026-12-24T09:00:00Z'));
  s.record(st, { path: '/', entry: true }, T);
  assert.equal(await s.flushDay(st, '2026-12-24', async () => false), false);
  assert.ok(st.days['2026-12-24']);
  const sent = [];
  assert.equal(await s.flushDay(st, '2026-12-24', async t => (sent.push(t), true)), true);
  assert.equal(sent.length, 1);
  assert.equal(st.lastSent, '2026-12-24');
  assert.equal(st.days['2026-12-24'], undefined);
  assert.ok(st.days['2026-12-25']); // сегодняшний день не тронут
});

test('много разных путей: не больше 300 ключей', () => {
  const st = s.createStore();
  for (let i = 0; i < 400; i++) s.record(st, { path: `/x${i}` }, T);
  assert.ok(Object.keys(st.days['2026-12-25'].pages).length <= 301);
});

// ---------- HTTP ----------
const app = express();
app.post('/pv', express.text({ type: 'text/plain', limit: 1024 }), pageviewHandler);
const server = http.createServer(app);
await new Promise(r => server.listen(0, r));
const port = server.address().port;
after(() => server.close());
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1';
const post = (body, headers = {}) => new Promise((resolve, reject) => {
  const req = http.request({ port, path: '/pv', method: 'POST', headers: { 'Content-Type': 'text/plain', 'User-Agent': UA, Origin: 'https://immo-tonn.com', ...headers } },
    res => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
  req.on('error', reject); req.end(typeof body === 'string' ? body : JSON.stringify(body));
});

test('HTTP: выключено (без DAILY_SUMMARY) — 204 и ничего не считается', async () => {
  process.env.NODE_ENV = 'production';
  delete process.env.DAILY_SUMMARY;
  assert.equal(await post({ p: '/', e: true }), 204);
  assert.equal(Object.keys(s.store.days).length, 0);
});
test('HTTP: включено — считает; чужой Origin 403; бот 204 без счёта; мусор 400', async () => {
  process.env.DAILY_SUMMARY = '1';
  assert.equal(await post({ p: '/', r: 'google.com', e: true }), 204);
  const total = () => Object.values(s.store.days).reduce((n, d) => n + d.views, 0);
  assert.equal(total(), 1);
  assert.equal(await post({ p: '/' }, { Origin: 'https://evil.com' }), 403);
  assert.equal(await post({ p: '/' }, { 'User-Agent': 'Googlebot/2.1' }), 204);
  assert.equal(total(), 1);
  assert.equal(await post('nope'), 400);
  assert.equal(await post({ p: 'x' }), 400);
  delete process.env.DAILY_SUMMARY;
});
