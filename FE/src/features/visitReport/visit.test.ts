import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Visit, classifyLink, pathOnly, type Payload } from './visit.ts';

const make = () => {
  let t = 1_000_000;
  const sent: { p: Payload; urgent: boolean }[] = [];
  const v = new Visit({
    now: () => t,
    send: (p, urgent) => sent.push({ p, urgent }),
    referrer: () => 'google.com',
    locale: () => 'de',
    viewport: () => '390x844',
  });
  return { v, sent, tick: (s: number) => (t += s * 1000) };
};

test('pathOnly: без query и hash', () => {
  assert.equal(pathOnly('/wertermittlung?email=a@b.de#x'), '/wertermittlung');
  assert.equal(pathOnly('https://x.de'), '');
});

test('classifyLink', () => {
  assert.deepEqual(classifyLink('tel:+4925162560763', 'immo-tonn.com'), { kind: 'contact', value: 'Telefon' });
  assert.deepEqual(classifyLink('mailto:info@immo-tonn.com', 'immo-tonn.com'), { kind: 'contact', value: 'E-Mail' });
  assert.deepEqual(classifyLink('https://www.instagram.com/immo_tonn/', 'immo-tonn.com'), { kind: 'contact', value: 'Instagram' });
  assert.deepEqual(classifyLink('https://wa.me/49174', 'immo-tonn.com'), { kind: 'contact', value: 'WhatsApp' });
  assert.deepEqual(classifyLink('https://example.org/a?x=1', 'immo-tonn.com'), { kind: 'link', value: 'example.org' });
  assert.equal(classifyLink('https://www.immo-tonn.com/x', 'immo-tonn.com'), null);
  assert.equal(classifyLink('/kontakt', 'immo-tonn.com'), null);
  assert.equal(classifyLink('javascript:void(0)', 'immo-tonn.com'), null);
});

test('один короткий просмотр (<5 с) не отправляется', () => {
  const { v, sent, tick } = make();
  v.page('/');
  tick(2);
  v.flush();
  assert.equal(sent.length, 0);
});

test('визит: страницы, затем flush — одно сообщение', () => {
  const { v, sent, tick } = make();
  v.page('/');
  tick(10);
  v.page('/wertermittlung?x=1');
  tick(30);
  v.flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.p.part, 'first');
  assert.deepEqual(sent[0]!.p.events.map(e => [e.k, e.v, e.at]), [['page', '/', 0], ['page', '/wertermittlung', 10]]);
  assert.equal(sent[0]!.urgent, false);
  v.flush(); // повторный flush ничего не шлёт
  assert.equal(sent.length, 1);
});

test('клик по контакту — срочно (🔥), повтор того же контакта игнорируется', () => {
  const { v, sent, tick } = make();
  v.page('/');
  tick(40);
  assert.equal(v.click('contact', 'Telefon'), true);
  assert.equal(v.click('contact', 'Telefon'), false);
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.urgent, true);
  assert.equal(sent[0]!.p.hot, true);
  assert.equal(sent[0]!.p.events[1]!.at, 40);
});

test('продолжение: после первого сообщения уходят только новые события', () => {
  const { v, sent, tick } = make();
  v.page('/');
  tick(40);
  v.click('contact', 'Telefon');
  tick(20);
  v.page('/kontakt');
  tick(10);
  v.flush();
  assert.equal(sent.length, 2);
  assert.equal(sent[1]!.p.part, 'more');
  assert.deepEqual(sent[1]!.p.events.map(e => e.v), ['/kontakt']);
});

test('после 30 минут простоя — новый визит, хвост старого уходит отдельно', () => {
  const { v, sent, tick } = make();
  v.page('/');
  tick(60);
  v.page('/a');
  tick(31 * 60);
  v.page('/b');
  assert.equal(sent.length, 1); // старый визит
  assert.equal(sent[0]!.p.events.length, 2);
  tick(10);
  v.flush();
  assert.equal(sent.length, 2);
  assert.equal(sent[1]!.p.part, 'first');
  assert.deepEqual(sent[1]!.p.events.map(e => e.v), ['/b']);
});

test('не больше 40 событий', () => {
  const { v, sent, tick } = make();
  for (let i = 0; i < 60; i++) { v.page(`/p${i}`); tick(1); }
  v.flush();
  assert.equal(sent[0]!.p.events.length, 40);
});

test('discard: после отзыва согласия ничего не уходит', () => {
  const { v, sent, tick } = make();
  v.page('/');
  tick(20);
  v.discard();
  v.flush();
  assert.equal(sent.length, 0);
});
