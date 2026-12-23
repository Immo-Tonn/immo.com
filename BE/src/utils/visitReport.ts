/**
 * Сообщение команде о визите (Telegram): ОДНО сообщение описывает ОДИН визит: откуда пришёл посетитель,
 * какие страницы и когда открыл, какие контакты и внешние ссылки нажал, с какого устройства.
 * Браузер присылает данные только после согласия на сервис «Besuchsstatistik» в Usercentrics.
 *
 * НЕ содержит персональных данных: ни IP-адреса, ни места, ни содержимого форм, ни имён, ни cookie,
 * ни полного User-Agent. Только: путь страницы (без ?query и #hash), вид действия, домен источника,
 * язык, семейство браузера и система, тип устройства, размер экрана, время.
 */
import { sendTelegram } from './telegram';

export type ActivityKind = 'page' | 'contact' | 'link';
export const ACTIVITY_KINDS: readonly ActivityKind[] = ['page', 'contact', 'link'];
export interface ActivityEvent {
  kind: ActivityKind;
  value: string;
  /** секунды от начала визита */
  at: number;
}
export interface VisitReport {
  events: ActivityEvent[];
  part: 'first' | 'more';
  /** true — произошло важное (клик по контакту) */
  hot: boolean;
  referrer?: string;
  locale?: string;
  viewport?: string;
  /** семейство браузера и система (describeBrowser) */
  userAgent?: string;
  /** смартфон / планшет / компьютер (describeDevice) */
  device?: string;
  duration: number;
}

export const SITE_HOST = 'immo-tonn.com';
export const MAX_EVENTS = 40;
export const MAX_BODY = 6000;

/** Укорачивает и чистит текст: без адресов, query-строк и управляющих символов. */
export const clean = (value: unknown, max: number): string => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]')
    .replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
};

export const cleanPath = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const path = (value.split(/[?#]/)[0] ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, '')
    .slice(0, 120);
  return path.startsWith('/') ? path : '';
};

/** Только имя домена, никогда путь или query. */
export const cleanHost = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const host = value.trim().toLowerCase().slice(0, 100);
  return /^[a-z0-9.-]+$/.test(host) ? host : '';
};

/** Только семейство браузера и система, никогда полный User-Agent. */
export const describeBrowser = (ua: string | null | undefined): string => {
  if (!ua) return '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Browser';
  const os = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return os ? `${browser} · ${os}` : browser;
};

/** Тип устройства по User-Agent: смартфон, планшет или компьютер. */
export const describeDevice = (ua: string | null | undefined): string => {
  if (!ua) return '';
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return 'Планшет';
  if (/iPhone|iPod|Android.*Mobile|Mobile/i.test(ua)) return 'Смартфон';
  return 'Компьютер';
};

/** Поисковики, предпросмотр ссылок, измерители: это не посетители. */
export const looksLikeBot = (ua: string | null | undefined): boolean =>
  !ua ||
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|preview|facebookexternalhit|embedly|monitor|uptime|curl|wget|python|node-fetch|axios|java\/|go-http/i.test(
    ua,
  );

const seconds = (total: number): string => {
  const s = Math.max(0, Math.round(total));
  return s < 60 ? `${s} с` : `${Math.floor(s / 60)} мин ${s % 60} с`;
};

const line = (e: ActivityEvent): string => {
  const time = `${String(Math.round(e.at)).padStart(3, ' ')} с`;
  return e.kind === 'page'
    ? `${time} → ${e.value}`
    : e.kind === 'contact'
      ? `${time} ✉️ нажали: ${e.value}`
      : `${time} 🔗 внешний сайт: ${e.value}`;
};

export const buildVisitMessage = (report: VisitReport, now: Date = new Date()): string => {
  const pages = report.events.filter(e => e.kind === 'page');
  const device = [report.device, report.userAgent, clean(report.viewport, 16)]
    .filter(Boolean)
    .join(' · ');
  const lines = [
    `${report.hot ? '🔥' : '👀'} Визит на сайте ${SITE_HOST}${report.part === 'more' ? ' (продолжение)' : ''}`,
    report.part === 'first' ? `Откуда: ${report.referrer || 'напрямую / неизвестно'}` : null,
    report.part === 'first'
      ? `Страниц: ${pages.length} · на сайте ${seconds(report.duration)}`
      : `На сайте уже ${seconds(report.duration)}`,
    '',
    ...report.events.map(line),
    '',
    report.locale ? `Язык: ${clean(report.locale, 5)}` : null,
    device ? `Устройство: ${device}` : null,
    `Время: ${now.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })}`,
  ].filter((l): l is string => l !== null);
  return lines.join('\n').slice(0, 3800);
};

export const reportVisit = async (report: VisitReport): Promise<void> => {
  if (!report.events.length) return;
  await sendTelegram('activity', buildVisitMessage(report));
};

/** Разбор и очистка событий из тела запроса (всё лишнее отбрасывается). */
export const parseEvents = (value: unknown): ActivityEvent[] => {
  if (!Array.isArray(value)) return [];
  const events: ActivityEvent[] = [];
  for (const item of value.slice(0, MAX_EVENTS)) {
    if (typeof item !== 'object' || item === null) continue;
    const raw = item as Record<string, unknown>;
    const kind = ACTIVITY_KINDS.find(k => k === raw.k);
    if (!kind) continue;
    const at =
      typeof raw.at === 'number' && Number.isFinite(raw.at)
        ? Math.min(Math.max(raw.at, 0), 86_400)
        : 0;
    const text = kind === 'page' ? cleanPath(raw.v) : clean(raw.v, 80);
    if (text) events.push({ kind, value: text, at });
  }
  return events;
};
