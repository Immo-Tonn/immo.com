import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculatorPath, parseCalculatorSource } from './source.ts';

test('допустимые значения from распознаются', () => {
  for (const s of ['hero', 'nav', 'wertermittlung', 'footer', 'immobilien', 'object', 'kontakt', 'bewertung-muenster']) {
    assert.equal(parseCalculatorSource(`?from=${s}`), s);
  }
});

test('прочее игнорируется', () => {
  for (const q of ['', '?', '?from=', '?from=evil', '?from=HERO', '?from=hero%20x',
    '?from=<script>', '?x=hero', undefined, null]) {
    assert.equal(parseCalculatorSource(q), undefined);
  }
  assert.equal(parseCalculatorSource('?a=1&from=nav'), 'nav');
});

test('ссылки содержат метку', () => {
  assert.equal(calculatorPath('hero'), '/immobilienbewertung-rechner?from=hero');
});
