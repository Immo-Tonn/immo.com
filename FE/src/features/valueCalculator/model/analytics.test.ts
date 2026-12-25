import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaBucket, resultViewParams } from './analytics.ts';

test('диапазоны площади', () => {
  assert.equal(areaBucket(1), '0-80');
  assert.equal(areaBucket(79.9), '0-80');
  assert.equal(areaBucket(80), '80-120');
  assert.equal(areaBucket(119), '80-120');
  assert.equal(areaBucket(120), '120-160');
  assert.equal(areaBucket(159), '120-160');
  assert.equal(areaBucket(160), '160+');
  assert.equal(areaBucket(900), '160+');
});

test('нет площади — n/a', () => {
  for (const v of [undefined, NaN, 0, -5, Infinity]) assert.equal(areaBucket(v), 'n/a');
});

test('result_view: только грубые категории, без точной площади', () => {
  const p = resultViewParams({ type: 'house', district: 'hiltrup', area: 142 });
  assert.deepEqual(p, { property_type: 'house', district: 'hiltrup', area_bucket: '120-160' });
  assert.deepEqual(Object.keys(p).sort(), ['area_bucket', 'district', 'property_type']);
});

test('result_view: Grundstück / Garage / Gewerbe — без площади, район может отсутствовать', () => {
  assert.equal(resultViewParams({ type: 'land', district: 'roxel', area: 500 }).area_bucket, 'n/a');
  assert.equal(resultViewParams({ type: 'garage', district: 'mitte' }).area_bucket, 'n/a');
  assert.deepEqual(resultViewParams({ type: 'commercial' }), {
    property_type: 'commercial', district: 'n/a', area_bucket: 'n/a',
  });
});

test('result_view: «Другой район» передаётся как other', () => {
  assert.equal(resultViewParams({ type: 'apartment', district: 'other', area: 60 }).district, 'other');
});
