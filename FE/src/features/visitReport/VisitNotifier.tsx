import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { hasVisitConsent, UC_EVENTS } from './consent';
import {
  IGNORED_PATH_PREFIXES,
  INTERNAL_KEY,
  OPT_OUT_KEY,
  USERCENTRICS_VISITS_SERVICE_ID,
} from './config';
import { classifyLink, HOT_FLUSH_MS, QUIET_FLUSH_MS, Visit, type Payload } from './visit';

/**
 * Присылает владельцу в Telegram одно сообщение о визите (откуда, какие страницы, какие контакты нажали,
 * устройство). Только после согласия на сервис «Besuchsstatistik» в Usercentrics. Без IP, геолокации,
 * содержимого форм, имён и cookie. Ошибки молча игнорируются: сайт от этого не зависит.
 * Ничего не рендерит.
 */
const ENDPOINT = `${import.meta.env.VITE_HOST}/api/report`;

const isOwnerOrTest = (): boolean => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('notrack') === '1') localStorage.setItem(OPT_OUT_KEY, '1');
    else if (q.get('track') === '1') localStorage.removeItem(OPT_OUT_KEY);
    if (localStorage.getItem(OPT_OUT_KEY) === '1') return true;
    if (localStorage.getItem(INTERNAL_KEY) === '1') return true;
  } catch {
    /* localStorage недоступен — не считаем владельцем */
  }
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
  if (navigator.webdriver) return true;
  return /bot|crawl|spider|headless|lighthouse|preview/i.test(navigator.userAgent);
};

const transmit = (payload: Payload) => {
  try {
    // text/plain — «простой» CORS-запрос без preflight: надёжно уходит и при закрытии вкладки
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: 'omit',
    }).catch(() => undefined);
  } catch {
    /* игнорируем */
  }
};

const referrerHost = (): string => {
  try {
    if (!document.referrer) return '';
    const h = new URL(document.referrer).hostname.replace(/^www\./, '');
    return h === location.hostname.replace(/^www\./, '') ? '' : h;
  } catch {
    return '';
  }
};

const VisitNotifier = () => {
  const { pathname } = useLocation();
  const visit = useRef<Visit | null>(null);
  const allowed = useRef(false);
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hotTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hotPayload = useRef<Payload | null>(null);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const ignored = (p: string) => IGNORED_PATH_PREFIXES.some(x => p.startsWith(x)) ||
    IGNORED_PATH_PREFIXES.some(x => p.replace(/^\/(en|ru)(?=\/)/, '').startsWith(x));

  const sendHot = () => {
    if (hotTimer.current) clearTimeout(hotTimer.current);
    hotTimer.current = null;
    if (hotPayload.current) transmit(hotPayload.current);
    hotPayload.current = null;
  };

  const armQuiet = () => {
    if (quiet.current) clearTimeout(quiet.current);
    quiet.current = setTimeout(() => visit.current?.flush(), QUIET_FLUSH_MS);
  };

  // Согласие + подписка на события окна/вкладки (один раз)
  useEffect(() => {
    if (isOwnerOrTest()) return;
    const v = new Visit({
      now: () => Date.now(),
      referrer: referrerHost,
      locale: () => (document.documentElement.lang || 'de').slice(0, 5),
      viewport: () => `${window.innerWidth}x${window.innerHeight}`,
      send: (payload, urgent) => {
        if (urgent) {
          // небольшая задержка: вдруг в ту же секунду нажмут ещё что-то — тогда это одно сообщение
          if (hotPayload.current) {
            hotPayload.current.events.push(...payload.events);
            hotPayload.current.duration = payload.duration;
            return;
          }
          hotPayload.current = payload;
          hotTimer.current = setTimeout(sendHot, HOT_FLUSH_MS);
        } else {
          sendHot(); // сначала то, что ждало, потом остальное — в правильном порядке
          transmit(payload);
        }
      },
    });
    visit.current = v;

    const sync = async () => {
      const ok = await hasVisitConsent(USERCENTRICS_VISITS_SERVICE_ID);
      if (ok && !allowed.current) {
        allowed.current = true;
        if (!ignored(pathRef.current)) {
          v.page(pathRef.current);
          armQuiet();
        }
      } else if (!ok && allowed.current) {
        allowed.current = false;
        v.discard();
        if (hotTimer.current) clearTimeout(hotTimer.current);
        hotTimer.current = null;
        hotPayload.current = null;
        if (quiet.current) clearTimeout(quiet.current);
      }
    };

    const onClick = (e: MouseEvent) => {
      if (!allowed.current) return;
      const a = (e.target as Element | null)?.closest?.('a[href]');
      const href = a?.getAttribute('href');
      if (!href) return;
      const hit = classifyLink(href, location.hostname);
      if (!hit) return;
      if (v.click(hit.kind, hit.value)) armQuiet();
    };
    const onHide = () => {
      if (allowed.current && document.visibilityState !== 'visible') {
        sendHot();
        v.flush();
      }
    };
    const onPageHide = () => {
      if (allowed.current) {
        sendHot();
        v.flush();
      }
    };

    UC_EVENTS.forEach(ev => window.addEventListener(ev, sync));
    document.addEventListener('click', onClick, true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    void sync();

    return () => {
      UC_EVENTS.forEach(ev => window.removeEventListener(ev, sync));
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      if (quiet.current) clearTimeout(quiet.current);
      visit.current = null;
      allowed.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Переходы между страницами
  useEffect(() => {
    if (!allowed.current || !visit.current || ignored(pathname)) return;
    visit.current.page(pathname);
    armQuiet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return null;
};

export default VisitNotifier;
