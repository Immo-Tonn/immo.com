// Запуск: npm run test:calc   (встроенный node:test, без зависимостей)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate, parkingFactor, validateInput, yearFactor, type CalcInput } from './calculate.ts';
import * as cfg from './config.ts';

const NOW = 2026;
import { de } from './deLabels.ts';
const LX = {
  options: de.options, kitchens: de.kitchens, cellars: de.cellars,
  erbbaurecht: de.erbbau, occupancies: de.occupancies,
  servicings: de.servicings, garageTypes: de.garageTypes, parkingKinds: de.parkingKinds,
  commercialTypes: de.commercialTypes,
};
const apt: CalcInput = {
  type: 'apartment', district: 'mitte', area: 80, rooms: 3, yearBuilt: 1995,
  floor: 1, lift: false, condition: 'wellKept', energy: 'c', heating: 'gas', options: [],
};
const house: CalcInput = {
  type: 'house', district: 'roxel', area: 140, rooms: 5, yearBuilt: 1995,
  plot: 450, condition: 'wellKept', energy: 'c', heating: 'gas', options: [],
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

test('диапазон из конфигурации (−6 % / +6 %) и округление до 1 000 €', () => {
  const r = ok(apt); // 320 000
  assert.equal(r.min, 301000); // 300 800 → 301 000
  assert.equal(r.max, 339000); // 339 200 → 339 000
  assert.equal(r.mid, 320000);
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

test('опции: сад не учитывается у квартиры, балкон — учитывается', () => {
  const base = ok(apt).value;
  assert.equal(ok({ ...apt, options: ['garden'] }).value, base);
  assert.ok(ok({ ...apt, options: ['balcony'] }).value > base);
  assert.ok(ok({ ...house, options: ['garden'] }).value > ok(house).value);
  // дубликаты не умножаются дважды
  assert.equal(ok({ ...apt, options: ['balcony', 'balcony'] }).value, ok({ ...apt, options: ['balcony'] }).value);
});

test('опции, неприменимые к типу, игнорируются (лоджия у дома, Einliegerwohnung у квартиры)', () => {
  assert.equal(ok({ ...house, options: ['loggia'] }).value, ok(house).value);
  assert.equal(ok({ ...apt, options: ['grannyFlat', 'saunaPool'] }).value, ok(apt).value);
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
  for (const t of cfg.PROPERTY_TYPES.filter(cfg.isResidential)) assert.ok(cfg.BASE_PRICE_PER_SQM[t] > 0, t);
});

import { buildLeadMessage, sanitizeDistrictOther } from './leadMessage.ts';
test('текст заявки содержит параметры и диапазон, без HTML', () => {
  const r = ok(apt);
  const L = {
    types: { apartment: 'Wohnung' }, districts: { mitte: 'Mitte' }, conditions: { wellKept: 'Gepflegt' },
    energy: { c: 'C' }, heatings: { gas: 'Gas' },
    ...LX,
  };
  const m = buildLeadMessage({ ...apt, options: ['balcony'] }, r, L, 'de', '2026-12-02');
  assert.match(m, /Objektart: Wohnung/);
  assert.match(m, /Wohnfläche: 80 m²/);
  assert.match(m, /Berechnete Spanne: .*301\.000 € – .*339\.000 €/);
  assert.match(m, /Optionen: Balkon/);
  assert.doesNotMatch(m, /[<>\n]/);
});

const ALL_OPTIONS = Object.keys(cfg.OPTION_FACTOR) as cfg.Option[];
const ALL_PARKING = { parkingSpace: 4, garage: 4, undergroundGarage: 4, carport: 4 };
const PLUS = ALL_OPTIONS.filter(o => cfg.OPTION_FACTOR[o] > 1);
const labels = (extra: Record<string, Record<string, string>> = {}) => ({
  types: { apartment: 'Wohnung', house: 'Einfamilienhaus' },
  districts: { mitte: 'Mitte', other: 'Anderer Stadtteil' },
  conditions: { wellKept: 'Gepflegt' }, energy: { c: 'C' }, heatings: { gas: 'Gas' },
  ...LX, ...extra,
});

test('суммарная поправка за опции ограничена потолком сверху', () => {
  const all = ok({ ...house, options: PLUS, kitchen: 'fitted', bathrooms: 4, cellar: 'full', parking: ALL_PARKING });
  assert.ok(all.optionsFactorRaw > cfg.OPTIONS_TOTAL_LIMITS.max, 'сырое значение выше потолка');
  assert.equal(all.optionsFactor, cfg.OPTIONS_TOTAL_LIMITS.max);
  // при потолке цена = база × потолок (остальные поправки нейтральны)
  assert.ok(Math.abs(all.value - 4100 * 140 * cfg.OPTIONS_TOTAL_LIMITS.max * 1.0) < 1e-6);
});

test('суммарная поправка за опции ограничена потолком снизу', () => {
  const input: CalcInput = {
    ...apt, options: ['listed'], kitchen: 'none', cellar: 'none', occupancy: 'rented',
  };
  // с заглушками сырое значение (≈0.885) выше минимума 0.85 — на время теста поднимаем минимум
  const saved = cfg.OPTIONS_TOTAL_LIMITS.min;
  cfg.OPTIONS_TOTAL_LIMITS.min = 0.9;
  try {
    const r = ok(input);
    assert.ok(r.optionsFactorRaw < 0.9, 'сырое значение ниже потолка');
    assert.equal(r.optionsFactor, 0.9);
    assert.ok(Math.abs(r.value - 4000 * 80 * 0.9) < 1e-6);
  } finally {
    cfg.OPTIONS_TOTAL_LIMITS.min = saved;
  }
  assert.ok(ok(input).optionsFactor >= saved);
});

test('набор опций не выводит итог за общий предохранитель 0.55–1.45', () => {
  const r = ok({
    ...house, yearBuilt: 2020, condition: 'new', energy: 'aPlus', heating: 'heatPump',
    plot: 900, options: PLUS, kitchen: 'fitted', bathrooms: 4, cellar: 'full', parking: ALL_PARKING,
  });
  assert.ok(r.pricePerSqm <= Math.round(4100 * cfg.TOTAL_FACTOR_LIMITS.max / 10) * 10);
});

test('без выбранных опций поправка = 1 (по умолчанию «не выбрано»)', () => {
  const r = ok(apt);
  assert.equal(r.optionsFactor, 1);
  assert.equal(r.optionsFactorRaw, 1);
});

test('«Anderer Stadtteil»: коэффициент 1.00, текст не влияет на цену и попадает в заявку', () => {
  assert.equal(cfg.DISTRICT_FACTOR.other, 1);
  const a = ok({ ...apt, district: 'other', districtOther: 'Telgte' });
  assert.equal(a.value, ok(apt).value); // как нейтральный Mitte (1.00)
  assert.equal(a.value, ok({ ...apt, district: 'other' }).value);
  const m = buildLeadMessage({ ...apt, district: 'other', districtOther: 'Telgte' }, a, labels(), 'de', 'x');
  assert.match(m, /Stadtteil: Anderer Stadtteil \(Telgte\)/);
  const m2 = buildLeadMessage({ ...apt, district: 'other' }, a, labels(), 'de', 'x');
  assert.match(m2, /Stadtteil: Anderer Stadtteil \|/);
});

test('свободный текст района: одна строка, без « | », HTML и управляющих символов, ≤ 80', () => {
  const dirty = 'A|B <b>x</b>\n\r\tC & "D"' + 'z'.repeat(200);
  const clean = sanitizeDistrictOther(dirty);
  assert.ok(clean.length <= cfg.DISTRICT_OTHER_MAX);
  assert.doesNotMatch(clean, /[|<>&"'\n\r\t]/);
  const m = buildLeadMessage({ ...apt, district: 'other', districtOther: dirty }, ok(apt), labels(), 'de', 'x');
  assert.doesNotMatch(m, /[<>\n\r]/);
  assert.equal(m.split(' | ').filter(p => p.startsWith('Stadtteil')).length, 1);
});

test('Erbbaurecht «ja»: калькулятор не применим, диапазон не передаётся в заявку', () => {
  const r = ok({ ...apt, erbbaurecht: 'yes' });
  assert.equal(r.notApplicable, true);
  const m = buildLeadMessage({ ...apt, erbbaurecht: 'yes' }, r, labels(), 'de', 'x');
  assert.match(m, /Erbbaurecht: Ja/);
  assert.match(m, /Rechner nicht anwendbar/);
  assert.doesNotMatch(m, /Berechnete Spanne/);
});

test('Erbbaurecht «нет» / «не знаю» / не выбрано: расчёт как обычно, цена не меняется', () => {
  for (const e of ['no', 'unknown', undefined] as const) {
    const r = ok({ ...apt, erbbaurecht: e });
    assert.equal(r.notApplicable, false);
    assert.equal(r.value, ok(apt).value);
  }
  const m = buildLeadMessage({ ...apt, erbbaurecht: 'no' }, ok(apt), labels(), 'de', 'x');
  assert.match(m, /Berechnete Spanne/);
});

test('длина message при максимальном наборе опций не превышает 5000 (и 1000 с запасом)', () => {
  for (const base of [apt, house]) {
    const input: CalcInput = {
      ...base, district: 'other', districtOther: 'я'.repeat(200), options: ALL_OPTIONS,
      kitchen: 'fitted', bathrooms: 4, cellar: 'partial', erbbaurecht: 'unknown', occupancy: 'selfUsed',
      parking: ALL_PARKING,
    };
    const r = ok(input);
    const m = buildLeadMessage(input, r, labels({
      types: { apartment: 'Wohnung', house: 'Einfamilienhaus', doubleHouse: 'Doppelhaushälfte', rowHouse: 'Reihenhaus' },
    }), 'de', '2026-12-02');
    assert.ok(m.length <= 5000, String(m.length));
    assert.ok(m.length < 2500, `запас: ${m.length}`);
  }
});

test('каждая опция настроена, коэффициенты — небольшие шаги (±1–4 %)', () => {
  for (const o of ALL_OPTIONS) {
    const f = cfg.OPTION_FACTOR[o];
    assert.ok(f >= 0.95 && f <= 1.05, `${o}: ${f}`);
    assert.ok(cfg.OPTION_APPLIES[o], o);
  }
  const inGroups = cfg.OPTION_GROUPS.flatMap(g => g.options).sort();
  assert.deepEqual(inGroups, [...ALL_OPTIONS].sort());
  for (const b of cfg.BATHROOMS) assert.ok(cfg.BATHROOM_FACTOR[b] >= 1);
});

const land: CalcInput = { type: 'land', district: 'roxel', plot: 600, servicing: 'full', options: [] };
const garage: CalcInput = { type: 'garage', district: 'mitte', garageType: 'single', garageCount: 2, options: [] };
const commercial: CalcInput = { type: 'commercial', commercialType: 'office', commercialText: 'Büro 120 m²', options: [] };
const mfh: CalcInput = { ...house, type: 'multiFamily', area: 400, rooms: 20, plot: 800 };

test('Mehrfamilienhaus: база 3 200 €/м², параметры как у дома (участок обязателен)', () => {
  assert.equal(cfg.BASE_PRICE_PER_SQM.multiFamily, 3200);
  assert.equal(ok(mfh).value, 3200 * 400 * 1.03); // участок 800 м² → 1.03
  assert.ok(validateInput({ ...mfh, plot: undefined }, NOW).plot);
  assert.ok(validateInput({ ...mfh, area: 3000 }, NOW).area);
  assert.equal(validateInput({ ...mfh, area: 2000 }, NOW).area, undefined);
});

test('Grundstück: площадь × Bodenrichtwert района × Erschließung', () => {
  const full = ok(land);
  assert.equal(full.value, 600 * cfg.LAND_PRICE_PER_SQM.roxel);
  assert.ok(ok({ ...land, servicing: 'partial' }).value < full.value);
  assert.ok(ok({ ...land, servicing: 'none' }).value < ok({ ...land, servicing: 'partial' }).value);
  assert.ok(full.showPerSqm);
  assert.ok(validateInput({ ...land, plot: 10 }, NOW).plot);
  assert.ok(validateInput({ ...land, servicing: undefined }, NOW).servicing);
  for (const d of cfg.DISTRICTS) assert.ok(cfg.LAND_PRICE_PER_SQM[d] > 0, d);
});

test('Garage / Stellplatz: количество × цена за единицу по типу', () => {
  assert.equal(ok(garage).value, 2 * cfg.GARAGE_PRICE_PER_UNIT.single);
  assert.equal(ok({ ...garage, garageCount: 4 }).value, 4 * cfg.GARAGE_PRICE_PER_UNIT.single);
  assert.equal(ok({ ...garage, garageType: 'carport', garageCount: 1 }).value, cfg.GARAGE_PRICE_PER_UNIT.carport);
  assert.equal(ok(garage).showPerSqm, false);
  for (const c of [0, 5, 1.5, NaN]) assert.ok(validateInput({ ...garage, garageCount: c }, NOW).garageCount, String(c));
  assert.ok(validateInput({ ...garage, garageType: undefined }, NOW).garageType);
  for (const t of cfg.GARAGE_TYPES) assert.ok(cfg.GARAGE_PRICE_PER_UNIT[t] > 0, t);
});

test('Gewerbe / Sonstiges: расчёта нет, индивидуальная оценка', () => {
  const r = ok(commercial);
  assert.equal(r.notApplicable, true);
  assert.equal(r.notApplicableReason, 'commercial');
  assert.equal(r.value, 0);
  assert.deepEqual(validateInput(commercial, NOW), {});
  const m = buildLeadMessage(commercial, r, labels({ types: { commercial: 'Gewerbe / Sonstiges' } }), 'de', 'x');
  assert.match(m, /Art: Büro/);
  assert.match(m, /Beschreibung: Büro 120 m²/);
  assert.match(m, /Rechner nicht anwendbar \(Gewerbe/);
  assert.doesNotMatch(m, /Berechnete/);
});

test('парковка: 0 = нет, убывающая отдача, потолок на группу', () => {
  assert.equal(parkingFactor(undefined), 1);
  assert.equal(parkingFactor({ garage: 0 }), 1);
  const one = parkingFactor({ garage: 1 }) - 1;
  const two = parkingFactor({ garage: 2 }) - 1;
  const three = parkingFactor({ garage: 3 }) - 1;
  assert.ok(two > one && three > two, 'больше единиц — больше надбавка');
  assert.ok(two - one < one, 'вторая единица даёт меньше первой');
  assert.ok(three - two < two - one, 'третья — ещё меньше');
  assert.equal(parkingFactor(ALL_PARKING), cfg.PARKING_TOTAL_LIMITS.max); // потолок группы
  assert.equal(parkingFactor({ garage: 99 }), parkingFactor({ garage: 4 })); // количество ограничено 4
  assert.equal(ok({ ...apt, parking: { garage: 2 } }).optionsFactorRaw, parkingFactor({ garage: 2 }));
});

test('парковка и количество гаражей попадают в заявку числом; Garage-объект — тип и количество', () => {
  const m = buildLeadMessage({ ...apt, parking: { garage: 2, carport: 1, parkingSpace: 0 } }, ok(apt), labels(), 'de', 'x');
  assert.match(m, /Parken: Garage 2, Carport 1/);
  assert.doesNotMatch(m, /Stellplatz 0/);
  const g = buildLeadMessage(garage, ok(garage), labels({ types: { garage: 'Garage / Stellplatz' } }), 'de', 'x');
  assert.match(g, /Typ: Einzelgarage/);
  assert.match(g, /Anzahl: 2/);
  assert.doesNotMatch(g, /Preis pro m²/);
});

test('диапазон процентный, несимметричный-совместимый, ширина не фиксированной суммой', () => {
  for (const i of [apt, house, land, garage]) {
    const r = ok(i);
    // границы в пределах округления (±500 €) от значения × (1 ∓ pct)
    assert.ok(Math.abs(r.min - r.value * (1 - cfg.RANGE_LOW_PCT)) <= 500);
    assert.ok(Math.abs(r.max - r.value * (1 + cfg.RANGE_HIGH_PCT)) <= 500);
    assert.ok(r.min < r.mid && r.mid < r.max);
  }
  // ширина растёт с ценой (процент, а не фиксированная сумма)
  const small = ok(apt), big = ok({ ...apt, area: 160 });
  assert.ok(big.max - big.min > 1.9 * (small.max - small.min));
  // типичная квартира: ширина вдвое уже прежних ±12 % (≈ 77 000 €)
  assert.ok(small.max - small.min < 0.13 * small.value);
});

test('lead message: все типы объектов не длиннее 5000 символов', () => {
  const big = 'ä'.repeat(3000);
  const lab = labels({
    types: { apartment: 'Wohnung', house: 'Einfamilienhaus', multiFamily: 'Mehrfamilienhaus', land: 'Grundstück (Baugrundstück)', garage: 'Garage / Stellplatz', commercial: 'Gewerbe / Sonstiges' },
  });
  for (const i of [{ ...mfh, district: 'other' as const, districtOther: big, options: ALL_OPTIONS, parking: ALL_PARKING }, { ...land, district: 'other' as const, districtOther: big }, garage, { ...commercial, commercialText: big }]) {
    const r = ok(i);
    const m = buildLeadMessage(i, r, lab, 'de', '2026-12-02');
    assert.ok(m.length <= 5000, `${i.type}: ${m.length}`);
    assert.doesNotMatch(m, /[<>\n\r]/);
  }
  const m = buildLeadMessage({ ...commercial, commercialText: big }, ok(commercial), lab, 'de', 'x');
  assert.ok(m.length < 1300, String(m.length)); // описание обрезано до 1000
});
