// Шаги после `react-router build`:
//  1) 404.html = SPA-fallback → неизвестный URL получает HTTP 404, но SPA
//     всё равно запускается (например, показывает объект, ещё не попавший в prerender);
//  2) built-objects.json — какие объекты есть в этой сборке
//  3) build-info.json — отпечаток данных, с которыми собран сайт
//  4) sitemap.xml: только готовые языковые версии (src/seo/readiness.json) и собранные объекты;
//     lastmod статичных страниц — из src/seo/lastmod.json.
// Список объектов берётся из prerender (API при сборке читает react-router.config.ts;
// при его недоступности сборка падает — прежний деплой остаётся на production).
import { copyFile, readFile, writeFile } from 'node:fs/promises';

const OUT = 'build/client';
const SITE = 'https://immo-tonn.com';
const PAGES = [
  '/', '/immobilien', '/wertermittlung', '/finanzierung', '/rechner',
  '/verkaufssupport', '/kontakt', '/recht-und-rat', '/objectstyling',
  '/legalnotice', '/privacypolicy', '/cancellationpolicy', '/tippgeber',
  '/immobilienbewertung-muenster',
];
// В sitemap и hreflang попадают только ГОТОВЫЕ языковые версии (src/seo/readiness.json)
const readiness = JSON.parse(await readFile('src/seo/readiness.json', 'utf8'));
const ready = key => readiness[key] ?? ['de'];
// lastmod — явные даты из src/seo/lastmod.json (не дата сборки: не меняется без правок содержимого)
const lastmod = JSON.parse(await readFile('src/seo/lastmod.json', 'utf8'));
for (const p of PAGES) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod[p] ?? '')) {
    throw new Error(`src/seo/lastmod.json: нет даты YYYY-MM-DD для ${p}`);
  }
}
const url = (lang, p) =>
  SITE + (lang === 'de' ? p : p === '/' ? `/${lang}` : `/${lang}${p}`);

await copyFile(`${OUT}/__spa-fallback.html`, `${OUT}/404.html`);
// __spa-fallback.html отдаётся на служебных маршрутах (админка, вход) и напрямую по своему
// адресу: закрываем от индексации. 404.html копируется выше (HTTP 404 сам не индексируется).
const fb = await readFile(`${OUT}/__spa-fallback.html`, 'utf8');
await writeFile(
  `${OUT}/__spa-fallback.html`,
  fb.replace('<head>', '<head><meta name="robots" content="noindex, nofollow"/>'),
);

// Список объектов — тот же, что prerender'ился (его пишет react-router.config.ts)
const { ids, fingerprint } = JSON.parse(
  await readFile('.react-router/prerender-objects.json', 'utf8'),
);
// Манифест собранных объектов: приложение показывает только их (см. built-objects.ts)
await writeFile(`${OUT}/built-objects.json`, JSON.stringify(ids));
// build-info.json: что именно опубликовано. Backend сверяет отпечаток с текущими данными
// и так обнаруживает пропущенные обновления (см. docs/AUTO-REBUILD.md).
await writeFile(
  `${OUT}/build-info.json`,
  JSON.stringify({ fingerprint, objectCount: ids.length, builtAt: new Date().toISOString() }),
);

const items = [
  ...PAGES.map(p => ({ path: p, key: p, lastmod: lastmod[p] })),
  ...ids.map(id => ({ path: `/immobilien/${id}`, key: '/immobilien/:id' })),
];

const entry = ({ path: p, key, lastmod: date }) => {
  const langs = ready(key);
  // hreflang — только если готовы минимум 2 языка
  const alt =
    langs.length > 1
      ? langs
          .map(a => `    <xhtml:link rel="alternate" hreflang="${a}" href="${url(a, p)}"/>`)
          .concat(
            langs.includes('de')
              ? [`    <xhtml:link rel="alternate" hreflang="x-default" href="${url('de', p)}"/>`]
              : [],
          )
          .join('\n') + '\n'
      : '';
  // у объектов даты обновления нет — lastmod не выводится
  const mod = date ? `    <lastmod>${date}</lastmod>\n` : '';
  return langs.map(l => `  <url>\n    <loc>${url(l, p)}</loc>\n${mod}${alt}  </url>`).join('\n');
};

await writeFile(
  `${OUT}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${items.map(entry).join('\n')}
</urlset>
`,
);
const total = items.reduce((n, i) => n + ready(i.key).length, 0);
console.log(`postbuild: 404.html, sitemap.xml (${total} URL)`);
