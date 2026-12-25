// Проверка POST /api/email на mock-проверке капчи и mock-SMTP (nodemailer jsonTransport).
// Настоящая почта и Google не используются. Запуск: npm run test:email (сначала tsc → dist/)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const nodemailer = require('nodemailer');
const sec = require('../dist/utils/emailSecurity.js');
const { verifyRecaptcha } = require('../dist/utils/recaptcha.js');
const { createContactHandler } = require('../dist/controllers/emailController.js');
const { createRateLimiter, clientIp } = require('../dist/middleware/rateLimit.js');

const good = { name: 'Max Muster', email: 'max@example.com', phone: '+491701234567', message: 'Hallo, bitte um Rückruf', recaptchaToken: 'tok' };
const valid = body => sec.validateContactBody(body);
const code = body => { const r = valid(body); return r.ok ? 'ok' : r.code; };

// ---------- экранирование и письмо ----------
test('escapeHtml экранирует & < > " \'', () => {
  assert.equal(sec.escapeHtml(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
});

test('письмо: <script>, <a href>, кавычки не попадают в HTML как разметка', () => {
  const r = valid({ ...good, name: '<b>Eve</b>', message: '<script>alert(1)</script>\n<a href="https://evil.example">Klick</a> "q" \'s\'' });
  assert.ok(r.ok);
  const { html, text } = sec.buildEmail(r.data);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<a\s/i);
  assert.doesNotMatch(html, /<b>Eve/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;<br>&lt;a href=&quot;https:\/\/evil\.example&quot;&gt;Klick&lt;\/a&gt;/);
  assert.match(text, /<script>alert\(1\)<\/script>/); // text/plain — как есть, без разметки
});

test('переносы строк: после экранирования \\n → <br>, \\r\\n нормализуется', () => {
  const r = valid({ ...good, message: 'a\r\nb\rc\n<d>' });
  assert.ok(r.ok);
  assert.equal(r.data.message, 'a\nb\nc\n<d>');
  assert.match(sec.buildEmail(r.data).html, /a<br>b<br>c<br>&lt;d&gt;/);
});

test('\\r\\n в name не создаёт переносов (защита заголовков)', () => {
  const r = valid({ ...good, name: 'Eve\r\nBcc: victim@example.com' });
  assert.ok(r.ok);
  assert.equal(r.data.name, 'Eve Bcc: victim@example.com');
  assert.doesNotMatch(r.data.name, /[\r\n]/);
});

test('кликабельные ссылки не создаются автоматически', () => {
  const r = valid({ ...good, message: 'Siehe https://evil.example/login und www.evil.example' });
  assert.doesNotMatch(sec.buildEmail(r.data).html, /<a\s|href=/i);
});

// ---------- валидация ----------
test('валидное тело проходит; phone необязателен; лишние поля игнорируются', () => {
  assert.equal(code(good), 'ok');
  assert.equal(code({ ...good, phone: undefined }), 'ok');
  assert.equal(code({ ...good, phone: '' }), 'ok');
  const r = valid({ ...good, admin: true, __proto__x: 1, extra: 'x' });
  assert.ok(r.ok);
  assert.deepEqual(Object.keys(r.data).sort(), ['details', 'email', 'message', 'name', 'phone']);
});

test('только строки: числа, массивы, объекты, null отклоняются', () => {
  for (const v of [1, true, null, ['a'], { a: 1 }]) {
    assert.equal(code({ ...good, name: v }), 'invalid_name', JSON.stringify(v));
    assert.equal(code({ ...good, email: v }), 'invalid_email');
    if (v !== null) assert.equal(code({ ...good, message: v }), 'invalid_message');
  }
  assert.equal(code({ ...good, phone: 123 }), 'invalid_phone');
  for (const b of [null, undefined, 'str', 5, [], [good]]) assert.equal(code(b), 'invalid_body');
});

test('границы длин: name 100, email 254, phone 40, message 5000', () => {
  assert.equal(code({ ...good, name: 'a'.repeat(100) }), 'ok');
  assert.equal(code({ ...good, name: 'a'.repeat(101) }), 'invalid_name');
  assert.equal(code({ ...good, name: '   ' }), 'invalid_name');
  assert.equal(code({ ...good, phone: '1'.repeat(40) }), 'ok');
  assert.equal(code({ ...good, phone: '1'.repeat(41) }), 'invalid_phone');
  assert.equal(code({ ...good, message: 'm'.repeat(5000) }), 'ok');
  assert.equal(code({ ...good, message: 'm'.repeat(5001) }), 'invalid_message');
  assert.equal(code({ ...good, email: 'x'.repeat(65) + '@example.com' }), 'invalid_email'); // local > 64
  assert.equal(code({ ...good, email: 'a@' + 'b'.repeat(250) + '.de' }), 'invalid_email'); // > 254
});

test('email: строгий формат, инъекции в заголовки отклоняются', () => {
  for (const e of ['max@example.com', 'a.b+tag@sub.example.de', 'x_y-z@ex-ample.co.uk']) assert.equal(code({ ...good, email: e }), 'ok', e);
  for (const e of [
    'a@b.de\r\nBcc: x@y.de', 'a@b.de\nBcc: x@y.de', 'a@b.de,c@d.de', 'a b@c.de', '<a@b.de>', '"a"@b.de',
    'a@b', 'a@@b.de', '@b.de', 'a@.de', 'a..b@c.de', '.a@c.de', 'a@b.de;c', 'a@b.de>', "a'b@c.de", '',
  ]) assert.equal(code({ ...good, email: e }), 'invalid_email', JSON.stringify(e));
});

test('phone: только цифры и + ( ) - . / пробел', () => {
  assert.equal(code({ ...good, phone: '+49 (251) 123-45/6' }), 'ok');
  assert.equal(code({ ...good, phone: '123<script>' }), 'invalid_phone');
  assert.equal(code({ ...good, phone: '123\r\nBcc: x' }), 'invalid_phone');
});

// ---------- message необязателен ----------
test('message: отсутствует, null, пустая строка, пробелы и переводы строк — допустимо', () => {
  const noMsg = { ...good }; delete noMsg.message;
  for (const body of [noMsg, { ...good, message: null }, { ...good, message: '' }, { ...good, message: '   ' }, { ...good, message: ' \r\n\t \n ' }]) {
    const r = valid(body);
    assert.ok(r.ok, JSON.stringify(body.message));
    assert.equal(r.data.message, '');
  }
});
test('message: число, булево, массив, объект → invalid_message; 5001 символ → invalid_message; 5000 — ok', () => {
  for (const v of [5, 0, true, false, ['a'], {}, { a: 1 }]) assert.equal(code({ ...good, message: v }), 'invalid_message', JSON.stringify(v));
  assert.equal(code({ ...good, message: 'm'.repeat(5001) }), 'invalid_message');
  assert.equal(code({ ...good, message: 'm'.repeat(5000) }), 'ok');
  assert.equal(code({ ...good, message: ' '.repeat(6000) }), 'ok'); // только пробелы: после очистки пусто
});
test('пустое сообщение: в тексте и HTML «(keine Nachricht)», остальное письма не меняется', () => {
  const r = valid({ ...good, message: '  ' });
  const { subject, text, html } = sec.buildEmail(r.data);
  assert.equal(subject, 'Neue Kontaktanfrage');
  assert.match(text, /Nachricht:\n\(keine Nachricht\)/);
  assert.match(html, /Nachricht:<\/strong><br\/>\(keine Nachricht\)/);
  assert.equal((html.match(/keine Nachricht/g) ?? []).length, 1);
  assert.match(html, /Max Muster/); assert.match(text, /Telefon: \+491701234567/);
  assert.doesNotMatch(sec.buildEmail(valid(good).data).html, /keine Nachricht/);
});

// ---------- details ----------
test('details: таблица, значения экранируются, неизвестные ключи игнорируются', () => {
  const r = valid({ ...good, details: { livingArea: 80.5, district: '<img src=x onerror=1>', rangeMin: 282000, unknownKey: 'x' } });
  assert.ok(r.ok);
  assert.equal(r.data.details.length, 3);
  const { html, text } = sec.buildEmail(r.data);
  assert.match(html, /<table/);
  assert.match(html, /&lt;img src=x onerror=1&gt;/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /unknownKey/);
  assert.match(text, /Wohnfläche \(m²\): 80\.5/);
});

test('details: без поля — письмо без таблицы; плохая структура — invalid_details', () => {
  assert.doesNotMatch(sec.buildEmail(valid(good).data).html, /<table/);
  for (const d of [[1], 'x', 5, null, { district: { a: 1 } }, { district: ['a'] }, { lift: true }, { rooms: NaN }, { rooms: Infinity }, { district: 'x'.repeat(201) }]) {
    assert.equal(code({ ...good, details: d }), 'invalid_details', JSON.stringify(d));
  }
  const keys = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i === 0 ? 'district' : `k${i}`, 'v']));
  assert.equal(code({ ...good, details: keys(40) }), 'ok');
  assert.equal(code({ ...good, details: keys(41) }), 'invalid_details');
  assert.equal(code({ ...good, details: { district: 'x'.repeat(200) } }), 'ok');
});

// ---------- обработчик (fail closed, порядок проверок) ----------
const mkApp = (deps, limiter) => {
  const app = express();
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());
  const h = createContactHandler(deps);
  app.post('/api/email', limiter ?? ((q, s, n) => n()), (q, s) => void h(q, s));
  return app;
};
const servers = [];
const start = app => new Promise(r => { const s = app.listen(0, '127.0.0.1', () => { servers.push(s); r(`http://127.0.0.1:${s.address().port}/api/email`); }); });
after(() => servers.forEach(s => s.close()));
const post = (url, body, headers = {}) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }).then(async r => ({ status: r.status, json: await r.json().catch(() => null), headers: r.headers }));

// mock SMTP: nodemailer jsonTransport (сеть не используется)
const jsonSmtp = nodemailer.createTransport({ jsonTransport: true });
const mkDeps = (over = {}) => {
  const calls = { captcha: [], mail: [], order: [] };
  const deps = {
    captchaSecret: () => 'test-secret', mailbox: () => 'site@example.com',
    verifyCaptcha: async t => { calls.order.push('captcha'); calls.captcha.push(t); return 'ok'; },
    sendMail: async m => { calls.order.push('mail'); calls.mail.push(JSON.parse((await jsonSmtp.sendMail(m)).message)); },
    ...over,
  };
  return { deps, calls };
};

test('обратная совместимость: тело /kontakt → 200 и прежний формат ответа', async () => {
  const { deps, calls } = mkDeps(); const url = await start(mkApp(deps));
  const r = await post(url, good);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { message: 'Nachricht wurde erfolgreich versendet' });
  assert.equal(calls.mail.length, 1);
});

test('капча: нет токена / пустой / не строка → 400, письмо не уходит, Google не вызывается', async () => {
  const { deps, calls } = mkDeps(); const url = await start(mkApp(deps));
  for (const t of [undefined, '', '   ', null, 123, ['x'], { a: 1 }, 'x'.repeat(5000)]) {
    const r = await post(url, { ...good, recaptchaToken: t });
    assert.equal(r.status, 400, JSON.stringify(t)?.slice(0, 20));
    assert.equal(r.json.code, 'captcha_missing');
  }
  assert.equal((await post(url, '{}')).status, 400);
  assert.equal((await post(url, 'not json')).status, 400); // сломанный JSON отклоняет express
  assert.equal(calls.mail.length, 0); assert.equal(calls.captcha.length, 0);
});

test('капча: отказ Google → 403, ошибка/таймаут Google → 503, письма нет (fail closed)', async () => {
  for (const [outcome, status, c] of [['failed', 403, 'captcha_failed'], ['unavailable', 503, 'captcha_unavailable'], ['garbage', 503, 'captcha_unavailable']]) {
    const { deps, calls } = mkDeps({ verifyCaptcha: async () => outcome });
    const url = await start(mkApp(deps));
    const r = await post(url, good);
    assert.equal(r.status, status); assert.equal(r.json.code, c); assert.equal(calls.mail.length, 0);
  }
});

test('капча проверяется ПЕРВОЙ: при плохом теле и плохой капче ответ про капчу, письма нет', async () => {
  const { deps, calls } = mkDeps({ verifyCaptcha: async () => 'failed' }); const url = await start(mkApp(deps));
  const r = await post(url, { name: 5, email: 'bad', message: 1, recaptchaToken: 'tok' });
  assert.equal(r.status, 403); assert.equal(calls.mail.length, 0);
});

test('mock SMTP: заявка без message уходит (200) с «(keine Nachricht)»; капча по-прежнему первая', async () => {
  const { deps, calls } = mkDeps(); const url = await start(mkApp(deps));
  for (const message of [undefined, null, '', '   ']) {
    const body = { ...good, message }; if (message === undefined) delete body.message;
    const r = await post(url, body);
    assert.equal(r.status, 200, String(message));
    assert.deepEqual(r.json, { message: 'Nachricht wurde erfolgreich versendet' });
  }
  assert.equal(calls.mail.length, 4);
  for (const m of calls.mail) {
    assert.equal(m.subject, 'Neue Kontaktanfrage');
    assert.match(m.text, /\(keine Nachricht\)/); assert.match(m.html, /\(keine Nachricht\)/);
  }
  const bad = mkDeps({ verifyCaptcha: async () => 'failed' });
  const r2 = await post(await start(mkApp(bad.deps)), { ...good, message: undefined });
  assert.equal(r2.status, 403); assert.equal(bad.calls.mail.length, 0);
  const r3 = await post(url, { ...good, message: 5 });
  assert.equal(r3.status, 400); assert.equal(r3.json.code, 'invalid_message');
  assert.equal((await post(url, { ...good, message: 'm'.repeat(5001) })).status, 400);
});

test('капча прошла, но поля невалидны → 400 с кодом, письма нет', async () => {
  const { deps, calls } = mkDeps(); const url = await start(mkApp(deps));
  const r = await post(url, { ...good, email: 'a@b.de\r\nBcc: x@y.de' });
  assert.equal(r.status, 400); assert.equal(r.json.code, 'invalid_email');
  assert.deepEqual(Object.keys(r.json).sort(), ['code', 'message']);
  assert.equal(calls.mail.length, 0);
  assert.deepEqual(calls.order, ['captcha']);
});

test('не настроен секрет капчи или ящик → 500, письма нет', async () => {
  for (const over of [{ captchaSecret: () => undefined }, { mailbox: () => undefined }]) {
    const { deps, calls } = mkDeps(over); const url = await start(mkApp(deps));
    const r = await post(url, good);
    assert.equal(r.status, 500); assert.equal(calls.mail.length, 0); assert.equal(calls.captcha.length, 0);
  }
});

test('ошибка SMTP → 500 без внутренностей', async () => {
  const { deps } = mkDeps({ sendMail: async () => { throw Object.assign(new Error('connect ECONNREFUSED 10.0.0.1:587 user=secret'), { code: 'ECONNECTION' }); } });
  const url = await start(mkApp(deps));
  const r = await post(url, good);
  assert.equal(r.status, 500);
  assert.doesNotMatch(JSON.stringify(r.json), /ECONN|10\.0|secret/);
});

test('mock SMTP: заголовки письма не зависят от ввода, replyTo валиден, HTML экранирован, есть text/plain', async () => {
  const { deps, calls } = mkDeps(); const url = await start(mkApp(deps));
  const r = await post(url, { ...good, name: 'Eve\r\nBcc: victim@example.com\r\nSubject: PWNED', message: '<script>x</script><a href="https://evil.example">l</a>\nzeile2', details: { district: '<i>Mitte</i>' } });
  assert.equal(r.status, 200);
  const m = calls.mail[0];
  assert.equal(m.subject, 'Neue Kontaktanfrage');
  assert.match(JSON.stringify(m.from), /site@example\.com/);
  assert.match(JSON.stringify(m.to), /site@example\.com/);
  assert.match(JSON.stringify(m.replyTo), /max@example\.com/);
  assert.doesNotMatch(JSON.stringify([m.from, m.to, m.replyTo, m.subject]), /victim|PWNED|evil/);
  assert.equal(m.bcc, undefined); assert.equal(m.cc, undefined);
  assert.ok(m.text && m.html);
  assert.doesNotMatch(m.html, /<script|<a\s|<i>/i);
  assert.match(m.html, /zeile2/); assert.match(m.html, /<br>zeile2/);
  assert.match(m.html, /<table/);
});

test('логи не содержат секрет капчи, токен и тело заявки', async () => {
  const logs = []; const orig = { ...console };
  for (const k of ['log', 'warn', 'error']) console[k] = (...a) => logs.push(a.join(' '));
  try {
    const { deps } = mkDeps({ verifyCaptcha: async () => 'failed', sendMail: async () => { throw new Error('smtp down'); } });
    const url = await start(mkApp(deps));
    await post(url, { ...good, recaptchaToken: 'TOKEN-XYZ' });
    const ok = mkDeps({ sendMail: async () => { throw new Error('smtp down'); } });
    await post(await start(mkApp(ok.deps)), { ...good, message: 'GEHEIME-NACHRICHT' });
  } finally { Object.assign(console, orig); }
  const all = logs.join('\n');
  assert.doesNotMatch(all, /test-secret|TOKEN-XYZ|GEHEIME-NACHRICHT|max@example\.com/);
});

// ---------- реальная verifyRecaptcha против mock-сервера «Google» ----------
const mockGoogle = async handler => {
  const seen = [];
  const s = http.createServer((req, res) => { let b = ''; req.on('data', c => (b += c)); req.on('end', () => { seen.push({ method: req.method, body: b }); handler(req, res); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); servers.push(s);
  return { url: `http://127.0.0.1:${s.address().port}/siteverify`, seen };
};
test('verifyRecaptcha: success true → ok; success false → failed; секрет и токен уходят в body', async () => {
  const g1 = await mockGoogle((q, s) => s.writeHead(200, { 'content-type': 'application/json' }).end('{"success":true}'));
  assert.equal(await verifyRecaptcha('tk', 'sec', { url: g1.url }), 'ok');
  assert.match(g1.seen[0].body, /secret=sec/); assert.match(g1.seen[0].body, /response=tk/);
  const g2 = await mockGoogle((q, s) => s.writeHead(200, { 'content-type': 'application/json' }).end('{"success":false,"error-codes":["invalid-input-response"]}'));
  assert.equal(await verifyRecaptcha('tk', 'sec', { url: g2.url }), 'failed');
});
test('verifyRecaptcha fail closed: 500, не-JSON, success не true, таймаут, нет соединения', async () => {
  const mk = (status, body) => mockGoogle((q, s) => s.writeHead(status, { 'content-type': 'application/json' }).end(body));
  assert.equal(await verifyRecaptcha('t', 's', { url: (await mk(500, '{"success":true}')).url }), 'unavailable');
  assert.equal(await verifyRecaptcha('t', 's', { url: (await mk(200, 'oops')).url }), 'unavailable');
  assert.equal(await verifyRecaptcha('t', 's', { url: (await mk(200, '{"success":"true"}')).url }), 'failed');
  assert.equal(await verifyRecaptcha('t', 's', { url: (await mk(200, 'null')).url }), 'unavailable');
  const slow = await mockGoogle(() => {}); // никогда не отвечает
  assert.equal(await verifyRecaptcha('t', 's', { url: slow.url, timeoutMs: 300 }), 'unavailable');
  assert.equal(await verifyRecaptcha('t', 's', { url: 'http://127.0.0.1:1/x', timeoutMs: 300 }), 'unavailable');
});
test('сквозной: обработчик с реальной verifyRecaptcha и mock «Google»', async () => {
  const deny = await mockGoogle((q, s) => s.writeHead(200, { 'content-type': 'application/json' }).end('{"success":false}'));
  const down = await mockGoogle((q, s) => s.writeHead(502).end('bad gateway'));
  const okG = await mockGoogle((q, s) => s.writeHead(200, { 'content-type': 'application/json' }).end('{"success":true}'));
  for (const [g, status] of [[deny, 403], [down, 503], [okG, 200]]) {
    const { deps, calls } = mkDeps({ verifyCaptcha: t => verifyRecaptcha(t, 'test-secret', { url: g.url }) });
    const r = await post(await start(mkApp(deps)), good);
    assert.equal(r.status, status); assert.equal(calls.mail.length, status === 200 ? 1 : 0);
  }
});

// ---------- rate limit ----------
test('rate limit: 5 запросов за окно, 6-й → 429 + Retry-After; окно истекает; IP независимы', async () => {
  let t = 1_000_000; const lim = createRateLimiter({ max: 5, windowMs: 600_000, now: () => t });
  const { deps, calls } = mkDeps(); const url = await start(mkApp(deps, lim));
  const h = ip => ({ 'x-forwarded-for': `spoofed-${Math.random()}, ${ip}` }); // левая запись подделана, правую дописал nginx
  for (let i = 0; i < 5; i++) assert.equal((await post(url, good, h('1.1.1.1'))).status, 200);
  const blocked = await post(url, good, h('1.1.1.1'));
  assert.equal(blocked.status, 429); assert.equal(blocked.json.code, 'rate_limited');
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal(calls.mail.length, 5);
  assert.equal((await post(url, good, h('2.2.2.2'))).status, 200);
  t += 600_001;
  assert.equal((await post(url, good, h('1.1.1.1'))).status, 200);
});
test('clientIp: заголовкам верим только от приватного адреса, берём последнюю запись', () => {
  const req = (remote, headers = {}) => ({ socket: { remoteAddress: remote }, headers });
  assert.equal(clientIp(req('172.18.0.5', { 'x-forwarded-for': 'fake, 203.0.113.7' })), '203.0.113.7');
  assert.equal(clientIp(req('::ffff:172.18.0.5', { 'x-forwarded-for': '203.0.113.7' })), '203.0.113.7');
  assert.equal(clientIp(req('203.0.113.9', { 'x-forwarded-for': '1.2.3.4' })), '203.0.113.9'); // прямое подключение
  assert.equal(clientIp(req('172.18.0.5', {})), '172.18.0.5');
});
