import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cta, faq, shortAnswer, hero } from './content.ts';

const de = JSON.parse(readFileSync(new URL('../../shared/i18n/locales/de.json', import.meta.url), 'utf8'));
const seo = de.seo.immobilienbewertungMuenster;
const words = (s: string) => s.trim().split(/\s+/).length;

test('title и description в допустимых пределах', () => {
  assert.equal(seo.title, 'Immobilienbewertung Münster | Immo Tonn');
  assert.ok(seo.title.length <= 60, 'title ' + seo.title.length);
  assert.ok(seo.description.length >= 150 && seo.description.length <= 160, 'description ' + seo.description.length);
});

test('H1 как в задании', () => {
  assert.equal(hero.title, 'Immobilienbewertung in Münster: Was ist Ihre Immobilie wert?');
});

test('краткий ответ: 40–60 слов', () => {
  const n = words(shortAnswer.text);
  assert.ok(n >= 40 && n <= 60, 'слов: ' + n);
});

test('FAQ: ровно 6 вопросов, ответы по 2–4 предложения', () => {
  assert.equal(faq.items.length, 6);
  for (const i of faq.items) {
    const sentences = i.answer.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])/).length;
    assert.ok(sentences >= 2 && sentences <= 4, `${i.question}: ${sentences}`);
    assert.ok(i.question.endsWith('?'));
  }
});

test('Gutachter упоминается только как «мы не Gutachter» (и Gutachterausschuss)', () => {
  const all = JSON.stringify([hero, shortAnswer, cta, faq]);
  assert.ok(!/Gutachter(?!ausschuss)/.test(all), 'в hero/ответе/CTA/FAQ нет слова Gutachter');
});
