/**
 * Упрощённая статистика БЕЗ согласия: сервер считает просмотры страниц и раз в день присылает
 * в Telegram одну сводку за прошедший день. Только счётчики, без сведений о посетителе:
 * ни IP, ни User-Agent, ни устройства, ни размера экрана, ни идентификаторов, ни cookie.
 * Хранится: дата → { просмотры, заходы, счётчики по страницам и по доменам источников }.
 *
 * Включается переменной DAILY_SUMMARY=1 (иначе запросы принимаются и игнорируются).
 * DAILY_SUMMARY_HOUR — час отправки сводки за вчера по времени Берлина (по умолчанию 8).
 * DAILY_SUMMARY_FILE — файл для счётчиков (чтобы перезапуск контейнера не обнулял день).
 * Отправка через тот же бот, что и визиты (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { sendTelegram } from './telegram';
import { cleanHost, cleanPath, SITE_HOST } from './visitReport';

export interface DayStats {
  views: number;
  entries: number;
  pages: Record<string, number>;
  sources: Record<string, number>;
}
export interface Store {
  days: Record<string, DayStats>;
  lastSent: string;
}

export const DIRECT = 'напрямую / неизвестно';
const MAX_KEYS = 300; // защита от раздувания: новые пути сверх лимита идут в «другие»
const OTHER = '…другие';

export const enabled = () => process.env.DAILY_SUMMARY === '1';

/** Дата YYYY-MM-DD по времени Берлина. */
export const berlinDate = (d: Date): string =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
export const berlinHour = (d: Date): number =>
  Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' }).format(d),
  );
const previousDate = (date: string): string => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const empty = (): DayStats => ({ views: 0, entries: 0, pages: {}, sources: {} });
const bump = (map: Record<string, number>, key: string) => {
  const k = key in map || Object.keys(map).length < MAX_KEYS ? key : OTHER;
  map[k] = (map[k] ?? 0) + 1;
};

export const createStore = (): Store => ({ days: {}, lastSent: '' });

/** Учесть один просмотр. entry = первая страница захода; источник учитывается только у заходов. */
export const record = (
  store: Store,
  input: { path: unknown; referrer?: unknown; entry?: unknown },
  now: Date = new Date(),
): boolean => {
  const path = cleanPath(input.path);
  if (!path) return false;
  const day = (store.days[berlinDate(now)] ??= empty());
  day.views++;
  bump(day.pages, path);
  if (input.entry === true) {
    day.entries++;
    const host = cleanHost(input.referrer).replace(/^www\./, '');
    bump(day.sources, host && host !== SITE_HOST ? host : DIRECT);
  }
  return true;
};

const top = (map: Record<string, number>, n: number) =>
  Object.entries(map)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n);

export const buildSummary = (date: string, day: DayStats | undefined): string => {
  const [y, m, d] = date.split('-');
  const head = `📊 Сводка за ${d}.${m}.${y} — ${SITE_HOST}`;
  if (!day || day.views === 0) return `${head}\nПосещений не было.`;
  const pages = top(day.pages, 10);
  const sources = top(day.sources, 8);
  const pad = (n: number) => String(n).padStart(4, ' ');
  return [
    head,
    `Заходов на сайт: ${day.entries}`,
    `Просмотров страниц: ${day.views}`,
    '',
    'Страницы:',
    ...pages.map(([p, n]) => `${pad(n)} · ${p}`),
    ...(Object.keys(day.pages).length > pages.length
      ? [`   … ещё страниц: ${Object.keys(day.pages).length - pages.length}`]
      : []),
    '',
    'Откуда пришли:',
    ...(sources.length ? sources.map(([s, n]) => `${pad(n)} · ${s}`) : ['   —']),
    '',
    'Только счётчики, без данных о посетителях и устройствах.',
  ]
    .join('\n')
    .slice(0, 3800);
};

/**
 * Пора ли слать сводку: после DAILY_SUMMARY_HOUR по Берлину — за вчера, если ещё не отправлена.
 * Возвращает дату вчерашнего дня или null.
 */
export const dueDate = (store: Store, now: Date, hour: number): string | null => {
  if (berlinHour(now) < hour) return null;
  const yesterday = previousDate(berlinDate(now));
  return store.lastSent >= yesterday ? null : yesterday;
};

/** Отправить сводку за date и удалить этот и более старые дни. */
export const flushDay = async (
  store: Store,
  date: string,
  send: (text: string) => Promise<boolean> = t => sendTelegram('activity', t),
): Promise<boolean> => {
  const ok = await send(buildSummary(date, store.days[date]));
  if (ok) {
    store.lastSent = date;
    for (const k of Object.keys(store.days)) if (k <= date) delete store.days[k];
  }
  return ok;
};

// ---------- общий экземпляр на процесс ----------
const FILE = () => process.env.DAILY_SUMMARY_FILE || 'data/daily-summary.json';
export const store: Store = createStore();

const load = () => {
  try {
    const s = JSON.parse(readFileSync(FILE(), 'utf8')) as Partial<Store>;
    if (s && typeof s === 'object' && s.days) {
      store.days = s.days;
      store.lastSent = typeof s.lastSent === 'string' ? s.lastSent : '';
    }
  } catch {
    /* файла нет — начинаем с нуля */
  }
};
let dirty = false;
export const markDirty = () => {
  dirty = true;
};
const save = () => {
  if (!dirty) return;
  try {
    mkdirSync(dirname(FILE()), { recursive: true });
    writeFileSync(FILE(), JSON.stringify(store));
    dirty = false;
  } catch {
    /* не удалось записать — счётчики останутся в памяти */
  }
};

/** Запуск планировщика (из app.ts). Без DAILY_SUMMARY=1 ничего не делает. */
export const startDailySummary = () => {
  if (!enabled()) return;
  load();
  // первая сводка — за вчера после ближайшего часа отправки, не за дни до запуска
  if (!store.lastSent) store.lastSent = previousDate(previousDate(berlinDate(new Date())));
  const hour = Number(process.env.DAILY_SUMMARY_HOUR ?? 8);
  let busy = false;
  const tick = async () => {
    save();
    if (busy) return;
    const date = dueDate(store, new Date(), Number.isFinite(hour) ? hour : 8);
    if (!date) return;
    busy = true;
    try {
      if (await flushDay(store, date)) {
        dirty = true;
        save();
      }
    } finally {
      busy = false;
    }
  };
  setInterval(() => void tick(), 60_000).unref();
  void tick();
};
