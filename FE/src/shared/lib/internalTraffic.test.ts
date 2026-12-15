import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTERNAL_FLAG_KEY, INTERNAL_FLAG_SNIPPET, gaInitSnippet } from './internalTraffic.ts';

const storage = (initial: Record<string, string> = {}) => {
  const m = new Map(Object.entries(initial));
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};
const runFlag = (search: string, ls: unknown) =>
  new Function('location', 'localStorage', INTERNAL_FLAG_SNIPPET)({ search }, ls);

test('?internal=1 ставит флаг, ?internal=0 снимает', () => {
  const ls = storage();
  runFlag('?internal=1', ls);
  assert.equal(ls.m.get(INTERNAL_FLAG_KEY), '1');
  runFlag('?a=b', ls); // без параметра флаг не меняется
  assert.equal(ls.m.get(INTERNAL_FLAG_KEY), '1');
  runFlag('?internal=0', ls);
  assert.equal(ls.m.has(INTERNAL_FLAG_KEY), false);
});

test('прочие значения internal ничего не меняют', () => {
  const ls = storage();
  for (const q of ['?internal=', '?internal=2', '?internal=true', '?x=internal']) runFlag(q, ls);
  assert.equal(ls.m.size, 0);
});

test('недоступный localStorage не ломает страницу', () => {
  const broken = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); },
    removeItem: () => { throw new Error('denied'); },
  };
  assert.doesNotThrow(() => runFlag('?internal=1', broken));
});

const runGa = (ls: unknown) => {
  const win: { dataLayer?: unknown[] } = {};
  new Function('window', 'localStorage', gaInitSnippet('G-TEST'))(win, ls);
  return (win.dataLayer ?? []).map(a => Array.from(a as ArrayLike<unknown>));
};

test('GA config: без флага параметров нет', () => {
  const calls = runGa(storage());
  assert.deepEqual(calls[1], ['config', 'G-TEST', {}]);
});

test('GA config: с флагом traffic_type=internal', () => {
  const calls = runGa(storage({ [INTERNAL_FLAG_KEY]: '1' }));
  assert.deepEqual(calls[1], ['config', 'G-TEST', { traffic_type: 'internal' }]);
});

test('GA config: сломанный localStorage — как без флага', () => {
  const broken = { getItem: () => { throw new Error('denied'); } };
  assert.deepEqual(runGa(broken)[1], ['config', 'G-TEST', {}]);
});
