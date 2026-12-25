import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { IGNORED_PATH_PREFIXES, INTERNAL_KEY, OPT_OUT_KEY } from '@features/visitReport/config';

/**
 * Упрощённая статистика для ежедневной сводки в Telegram (без согласия):
 * на каждый просмотр страницы уходит только путь (без ?query и #hash), а у первой страницы захода —
 * домен, с которого пришли. С устройства ничего не читается и ничего не сохраняется
 * (нет cookie, localStorage, идентификаторов, браузера, системы, размера экрана).
 * Сервер только увеличивает счётчики дня (BE: /api/pageview, utils/dailySummary.ts).
 * Ничего не рендерит, ошибки молча игнорируются.
 */
const ENDPOINT = `${import.meta.env.VITE_HOST}/api/pageview`;

const skip = (): boolean => {
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
  if (navigator.webdriver) return true;
  try {
    // флаги владельца (ставятся вручную через ?notrack=1 / ?internal=1) — свои визиты не считаем
    if (localStorage.getItem(OPT_OUT_KEY) === '1') return true;
    if (localStorage.getItem(INTERNAL_KEY) === '1') return true;
  } catch {
    /* недоступно — не владелец */
  }
  return false;
};

const ignored = (p: string) => {
  const base = p.replace(/^\/(en|ru)(?=\/|$)/, '') || '/';
  return IGNORED_PATH_PREFIXES.some(x => base.startsWith(x));
};

const referrerHost = (): string => {
  try {
    return document.referrer ? new URL(document.referrer).hostname : '';
  } catch {
    return '';
  }
};

const PageviewBeacon = () => {
  const { pathname } = useLocation();
  const first = useRef(true);
  const last = useRef('');

  useEffect(() => {
    if (pathname === last.current) return;
    last.current = pathname;
    const entry = first.current;
    first.current = false;
    if (skip() || ignored(pathname)) return;
    try {
      void fetch(ENDPOINT, {
        method: 'POST',
        // text/plain — простой запрос без preflight; credentials: 'omit' — без cookie
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(entry ? { p: pathname, r: referrerHost(), e: true } : { p: pathname }),
        keepalive: true,
        credentials: 'omit',
      }).catch(() => undefined);
    } catch {
      /* игнорируем */
    }
  }, [pathname]);

  return null;
};

export default PageviewBeacon;
