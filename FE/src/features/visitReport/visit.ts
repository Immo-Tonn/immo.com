/**
 * Учёт одного визита в памяти вкладки (без cookie и localStorage; в localStorage лишь opt-out владельца).
 * Чистая логика без обращений к window: окружение приходит параметрами — поэтому покрыта тестами.
 *
 * Правила:
 *  - одно сообщение на визит; новый визит после 30 минут простоя;
 *  - клик по контакту уходит через ~3 с, просто просмотр — через 30 с простоя или при закрытии/сворачивании вкладки;
 *  - один просмотр короче 5 с без действий не отправляется;
 *  - не более 40 событий; один и тот же контакт/ссылка за визит — один раз.
 */
export type EventKind = 'page' | 'contact' | 'link';
export interface VisitEvent {
  k: EventKind;
  v: string;
  at: number;
}
export interface Payload {
  events: VisitEvent[];
  part: 'first' | 'more';
  hot: boolean;
  referrer: string;
  locale: string;
  viewport: string;
  duration: number;
}

export const MAX_EVENTS = 40;
export const IDLE_MS = 30 * 60 * 1000;
export const QUIET_FLUSH_MS = 30_000;
export const HOT_FLUSH_MS = 3_000;
export const MIN_SINGLE_VISIT_S = 5;

/** Путь без ?query и #hash. */
export const pathOnly = (value: string): string => {
  const p = (value.split(/[?#]/)[0] ?? '').slice(0, 120);
  return p.startsWith('/') ? p : '';
};

/** Что за ссылка: контакт (tel/mailto/мессенджеры/PDF), внешний сайт или обычная. */
export const classifyLink = (
  href: string,
  ownHost: string,
): { kind: 'contact' | 'link'; value: string } | null => {
  const h = href.trim();
  if (/^tel:/i.test(h)) return { kind: 'contact', value: 'Telefon' };
  if (/^mailto:/i.test(h)) return { kind: 'contact', value: 'E-Mail' };
  let url: URL;
  try {
    url = new URL(h);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (/\.pdf$/i.test(url.pathname)) return { kind: 'contact', value: 'PDF' };
  if (host === 'wa.me' || host.endsWith('whatsapp.com'))
    return { kind: 'contact', value: 'WhatsApp' };
  if (host.endsWith('instagram.com')) return { kind: 'contact', value: 'Instagram' };
  if (host === 't.me' || host.endsWith('telegram.org'))
    return { kind: 'contact', value: 'Telegram' };
  if (host.endsWith('facebook.com')) return { kind: 'contact', value: 'Facebook' };
  if (host.endsWith('linkedin.com')) return { kind: 'contact', value: 'LinkedIn' };
  if (!/^https?:$/.test(url.protocol)) return null;
  const own = ownHost.replace(/^www\./, '').toLowerCase();
  if (host === own || !host) return null;
  return { kind: 'link', value: host };
};

export interface VisitEnv {
  now: () => number;
  send: (payload: Payload, urgent: boolean) => void;
  referrer: () => string;
  locale: () => string;
  viewport: () => string;
}

export class Visit {
  private events: VisitEvent[] = [];
  private seen = new Set<string>();
  private startedAt = 0;
  private lastActivity = 0;
  private lastPageAt = 0;
  private sentFirst = false;
  private hot = false;
  private unsent = 0;
  private lastPage = '';

  private env: VisitEnv;

  constructor(env: VisitEnv) {
    this.env = env;
  }

  private begin(t: number) {
    this.events = [];
    this.seen = new Set();
    this.startedAt = t;
    this.sentFirst = false;
    this.hot = false;
    this.unsent = 0;
    this.lastPage = '';
  }

  private push(k: EventKind, v: string, t: number) {
    if (this.events.length >= MAX_EVENTS) return false;
    this.events.push({ k, v, at: Math.round((t - this.startedAt) / 1000) });
    this.unsent++;
    return true;
  }

  private touch(): number {
    const t = this.env.now();
    if (this.startedAt === 0 || t - this.lastActivity > IDLE_MS) {
      this.flush(); // хвост прошлого визита уйдёт отдельным сообщением
      this.begin(t);
    }
    this.lastActivity = t;
    return t;
  }

  /** Просмотр страницы (первая загрузка или переход внутри SPA). */
  page(path: string) {
    const p = pathOnly(path);
    if (!p) return;
    const t = this.touch();
    if (p === this.lastPage) return;
    this.lastPage = p;
    this.lastPageAt = t;
    this.push('page', p, t);
  }

  /** Клик по контакту или внешней ссылке; true — событие новое. */
  click(kind: 'contact' | 'link', value: string): boolean {
    const t = this.touch();
    const key = `${kind}:${value}`;
    if (this.seen.has(key)) return false;
    this.seen.add(key);
    if (!this.push(kind, value, t)) return false;
    if (kind === 'contact') {
      this.hot = true;
      this.send(true);
    }
    return true;
  }

  /** Отправить накопленное (закрытие вкладки, 30 с тишины). */
  flush() {
    if (!this.unsent) return;
    const onlyPage = this.events.length === 1 && this.events[0]?.k === 'page';
    const seconds = Math.round((this.lastActivity - this.startedAt) / 1000);
    const idle = Math.round((this.env.now() - this.lastPageAt) / 1000);
    // один короткий просмотр без действий — не визит, а случайный заход
    if (!this.sentFirst && onlyPage && Math.max(seconds, idle) < MIN_SINGLE_VISIT_S) {
      return;
    }
    this.send(false);
  }

  /** Согласие отозвано: всё собранное забывается. */
  discard() {
    this.events = [];
    this.seen = new Set();
    this.unsent = 0;
    this.startedAt = 0;
    this.sentFirst = false;
    this.hot = false;
  }

  /** Есть ли что отправлять (для таймера «тишины»). */
  get pending() {
    return this.unsent > 0;
  }

  private send(urgent: boolean) {
    const first = !this.sentFirst;
    const events = first
      ? this.events.slice()
      : this.events.slice(this.events.length - this.unsent);
    if (!events.length) return;
    this.env.send(
      {
        events,
        part: first ? 'first' : 'more',
        hot: this.hot,
        referrer: this.env.referrer(),
        locale: this.env.locale(),
        viewport: this.env.viewport(),
        duration: Math.max(0, Math.round((this.env.now() - this.startedAt) / 1000)),
      },
      urgent,
    );
    this.sentFirst = true;
    this.unsent = 0;
    this.hot = false;
  }
}
