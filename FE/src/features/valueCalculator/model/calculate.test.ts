// Запуск: npm run test:calc   (встроенный node:test, без зависимостей)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate, validateInput, yearFactor, type CalcInput } from './calculate.ts';
import * as cfg from './config.ts';

const NOW = 2026;
const apt: CalcInput = {
  type: 'apartment', district: 'mitte', area: 80, rooms: 3, yearBuilt: 1995,
  floor: 1, lift: false, condition: 'wellKept', energy: 'c', heating: 'gas', features: [],
};
const house: CalcInput = {
  type: 'house', district: 'roxel', area: 140, rooms: 5, yearBuilt: 1995,
  plot: 450, condition: 'wellKept', energy: 'c', heating: 'gas', features: [],
};
const ok = (i: CalcInput) => {
  const r = calculate(i, NOW);
  assert.ok(r.ok);
  return r.result;
};

test('нейтральные поправки дают базу × площадь', () => {
  const r = ok(apt);
  assert.equal(r.value, 4000 * 80);
  assert.equal(r.pricePerSqm, 4000);
});

test('диапазон ±12 % и округление до 1 000 €', () => {
  const r = ok(apt); // 320 000
  assert.equal(r.min, 282000); // 281 600 → 282 000
  assert.equal(r.max, 358000); // 358 400 → 358 000
  assert.equal(r.min % 1000, 0);
  assert.equal(r.max % 1000, 0);
});

test('базовые значения по типам объекта', () => {
  assert.equal(ok(house).value, 4100 * 140);
  assert.equal(ok({ ...house, type: 'doubleHouse' }).value, 4260 * 140);
});

test('границы года постройки', () => {
  assert.equal(yearFactor(1945), 0.92);
  assert.equal(yearFactor(1946), 0.9);
  assert.equal(yearFactor(2015), 1.1);
});

test('состояние, энергокласс и отопление влияют в нужную сторону', () => {
  const base = ok(apt).value;
  assert.ok(ok({ ...apt, condition: 'needsRenovation' }).value < base);
  assert.ok(ok({ ...apt, condition: 'new' }).value > base);
  assert.ok(ok({ ...apt, energy: 'h' }).value < base);
  assert.ok(ok({ ...apt, heating: 'heatPump' }).value > base);
});

test('особенности: сад не учитывается у квартиры, балкон — учитывается', () => {
  const base = ok(apt).value;
  assert.equal(ok({ ...apt, features: ['garden'] }).value, base);
  assert.ok(ok({ ...apt, features: ['balcony'] }).value > base);
  assert.ok(ok({ ...house, features: ['garden'] }).value > ok(house).value);
  // дубликаты не умножаются дважды
  assert.equal(ok({ ...apt, features: ['balcony', 'balcony'] }).value, ok({ ...apt, features: ['balcony'] }).value);
});

test('этаж и лифт', () => {
  const upper = { ...apt, floor: 4 };
  assert.ok(ok({ ...upper, lift: true }).value > ok({ ...upper, lift: false }).value);
  assert.ok(ok({ ...apt, floor: 0 }).value < ok({ ...apt, floor: 1 }).value);
});

test('площадь участка влияет только у дома', () => {
  assert.ok(ok({ ...house, plot: 200 }).value < ok({ ...house, plot: 800 }).value);
});

test('суммарная поправка ограничена предохранителем', () => {
  const worst = ok({
    ...apt, yearBuilt: 1960, condition: 'needsRenovation', energy: 'h', heating: 'electric', floor: 0,
  });
  assert.ok(worst.pricePerSqm >= Math.round(4000 * cfg.TOTAL_FACTOR_LIMITS.min / 10) * 10);
});

test('валидация: площадь 0, отрицательная, NaN, слишком большая', () => {
  for (const area of [0, -5, NaN, Infinity, 100000]) {
    assert.deepEqual(validateInput({ ...apt, area }, NOW).area, true, String(area));
  }
  assert.deepEqual(validateInput(apt, NOW), {});
});

test('валидация: нереальный год и комнаты', () => {
  assert.ok(validateInput({ ...apt, yearBuilt: 1700 }, NOW).year);
  assert.ok(validateInput({ ...apt, yearBuilt: 2100 }, NOW).year);
  assert.ok(validateInput({ ...apt, yearBuilt: 1990.5 }, NOW).year);
  assert.equal(validateInput({ ...apt, yearBuilt: 2028 }, NOW).year, undefined); // новостройка
  assert.ok(validateInput({ ...apt, rooms: 0 }, NOW).rooms);
  assert.ok(validateInput({ ...apt, rooms: 2.5 }, NOW).rooms);
});

test('валидация: участок обязателен у дома, этаж — у квартиры', () => {
  assert.ok(validateInput({ ...house, plot: undefined }, NOW).plot);
  assert.ok(validateInput({ ...house, plot: 0 }, NOW).plot);
  assert.ok(validateInput({ ...apt, floor: undefined }, NOW).floor);
  assert.ok(validateInput({ ...apt, floor: -1 }, NOW).floor);
});

test('при ошибке ввода расчёт не выполняется', () => {
  const r = calculate({ ...apt, area: 0 }, NOW);
  assert.equal(r.ok, false);
});

test('крайние допустимые значения считаются без ошибок', () => {
  const small = ok({ ...apt, area: cfg.LIMITS.areaApartment.min, rooms: 1, yearBuilt: 1800, floor: 0 });
  const large = ok({ ...house, area: cfg.LIMITS.areaHouse.max, plot: cfg.LIMITS.plot.max });
  assert.ok(small.min > 0 && small.max > small.min);
  assert.ok(large.max > large.min);
});

test('каждый район и вариант настроен в конфигурации', () => {
  for (const d of cfg.DISTRICTS) assert.ok(cfg.DISTRICT_FACTOR[d] > 0, d);
  for (const c of cfg.ENERGY_CLASSES) assert.ok(cfg.ENERGY_FACTOR[c] > 0, c);
  for (const h of cfg.HEATINGS) assert.ok(cfg.HEATING_FACTOR[h] > 0, h);
  for (const c of cfg.CONDITIONS) assert.ok(cfg.CONDITION_FACTOR[c] > 0, c);
  for (const t of cfg.PROPERTY_TYPES) assert.ok(cfg.BASE_PRICE_PER_SQM[t] > 0, t);
});

import { buildLeadMessage } from './leadMessage.ts';
test('текст заявки содержит параметры и диапазон, без HTML', () => {
  const r = ok(apt);
  const L = {
    types: { apartment: 'Wohnung' }, districts: { mitte: 'Mitte' }, conditions: { wellKept: 'Gepflegt' },
    energy: { c: 'C' }, heatings: { gas: 'Gas' }, features: { balcony: 'Balkon / Terrasse' },
  };
  const m = buildLeadMessage({ ...apt, features: ['balcony'] }, r, L, 'de', '2026-12-02');
  assert.match(m, /Objektart: Wohnung/);
  assert.match(m, /Wohnfläche: 80 m²/);
  assert.match(m, /Berechnete Spanne: .*282\.000 € – .*358\.000 €/);
  assert.match(m, /Besonderheiten: Balkon \/ Terrasse/);
  assert.doesNotMatch(m, /[<>\n]/);
});
