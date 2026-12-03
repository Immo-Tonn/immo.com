import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPhoneValid, phonePayload } from './phone.ts';

test('пустой телефон допустим и не попадает в payload', () => {
  for (const v of ['', '   ', undefined, null, ' - ( ) ']) {
    assert.equal(isPhoneValid(v), true);
    assert.deepEqual(phonePayload(v), {});
    assert.equal('phone' in phonePayload(v), false);
  }
});

test('заполненный телефон нормализуется и проверяется', () => {
  assert.equal(isPhoneValid('+49 251 123456'), true);
  assert.deepEqual(phonePayload('+49 (251) 123-456'), { phone: '+49251123456' });
  assert.equal(isPhoneValid('12345'), false);
  assert.equal(isPhoneValid('abc1234567890'), false);
});
