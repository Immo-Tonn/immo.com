/**
 * Исключение внутреннего трафика из GA4.
 *
 * ?internal=1 в адресе любой страницы ставит в localStorage флаг, ?internal=0 снимает его.
 * Пока флаг стоит, GA получает параметр traffic_type = "internal" в gtag('config'), поэтому он
 * попадает во ВСЕ события (в том числе page_view). В GA4 фильтр «Internal traffic» настраивается
 * по этому параметру вручную.
 *
 * Оба сниппета — строки для инлайн-скриптов в root.tsx (в тесте выполняются как есть).
 * Первый выполняется всегда и ничего не отправляет: он только пишет/удаляет флаг у владельца.
 * Второй входит в скрипт GA, который запускается только после согласия в Usercentrics.
 */
export const INTERNAL_FLAG_KEY = 'immo_internal';
export const INTERNAL_TRAFFIC_VALUE = 'internal';

/** Выполняется на каждой странице: обрабатывает ?internal=1 / ?internal=0. */
export const INTERNAL_FLAG_SNIPPET = `(function(){try{var q=new URLSearchParams(location.search).get('internal');if(q==='1'){localStorage.setItem('${INTERNAL_FLAG_KEY}','1');}else if(q==='0'){localStorage.removeItem('${INTERNAL_FLAG_KEY}');}}catch(e){}})();`;

/** Скрипт GA (после согласия): инициализация + traffic_type для внутреннего трафика. */
export const gaInitSnippet = (gaId: string) =>
  `window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}gtag('js',new Date());var c={};try{if(localStorage.getItem('${INTERNAL_FLAG_KEY}')==='1'){c.traffic_type='${INTERNAL_TRAFFIC_VALUE}';}}catch(e){}gtag('config','${gaId}',c);`;
