// Pre-renders the site's content into index.html so search engines, link previews
// and AI crawlers see the full text without running JavaScript.
// Also writes the JSON-LD structured data from content.js.
//
//   node scripts/prerender.mjs          (needs the `playwright` package + Chromium)
//
// Runs automatically on every push to main (.github/workflows/prerender.yml).
// Visitors see no difference: main.js re-renders the same containers on load.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // CommonJS lookup also finds a global install

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const INDEX = ROOT + 'index.html';
const SITE_URL = 'https://markockiadam.com/';

/* 1. content.js → SITE */
const sandbox = { window: {} };
vm.runInNewContext(await readFile(ROOT + 'content.js', 'utf8'), sandbox);
const S = sandbox.window.SITE;
const EN = S.i18n.en;
const L = (o) => (typeof o === 'string' ? o : (o && (o.en || '')) || '');

let html = await readFile(INDEX, 'utf8');

/* 2. fill empty [data-i18n] elements with their English text */
html = html.replace(/(<(\w+)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>)(<\/\2>)/g, (m, open, tag, key, close) =>
  EN[key] ? open + EN[key] + close : m);

/* 3. render the JS-built containers in a real browser and copy their HTML */
const IDS = ['projects', 'collab', 'wrapped', 'quests', 'cv'];
const browser = await chromium.launch();
const page = await browser.newPage();
await page.addInitScript(() => {
  try { localStorage.setItem('skin', 'pixel'); localStorage.setItem('lang', 'en'); sessionStorage.setItem('ssc', '1'); } catch (e) {}
});
await page.route(/^https?:\/\//, (r) => r.abort());      // no network needed
await page.goto(pathToFileURL(INDEX).href + '?skin=pixel&lang=en');
await page.waitForFunction(() => document.querySelector('#projects article'));
const parts = await page.evaluate((ids) => Object.fromEntries(ids.map((id) => {
  const el = document.getElementById(id).cloneNode(true);
  el.querySelectorAll('.in').forEach((n) => n.classList.remove('in'));
  return [id, el.innerHTML.replace(/<!--\/?pre:[a-z]+-->/g, '')];
})), IDS);
await browser.close();

for (const id of IDS) {
  const body = `<!--pre:${id}-->${parts[id]}<!--/pre:${id}-->`;
  const marked = new RegExp(`<!--pre:${id}-->[\\s\\S]*?<!--\\/pre:${id}-->`);
  if (marked.test(html)) html = html.replace(marked, () => body);
  else {
    const empty = new RegExp(`(<(\\w+)\\b[^>]*\\bid="${id}"[^>]*>)(<\\/\\2>)`);
    if (!empty.test(html)) throw new Error('container not found: #' + id);
    html = html.replace(empty, (m, open, tag, close) => open + body + close);
  }
}

/* 4. structured data */
const sameAs = S.socials.map((s) => s.url).filter((u) => /^https:\/\/[^/]+\/[^/]/.test(u));
const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': SITE_URL + '#adam',
      name: S.name,
      url: SITE_URL,
      image: SITE_URL + S.photo,
      jobTitle: 'International Relations student and app developer',
      description: EN['hero.lede'],
      address: { '@type': 'PostalAddress', addressLocality: 'Kraków', addressCountry: 'PL' },
      alumniOf: [
        { '@type': 'CollegeOrUniversity', name: 'Krakow University of Economics' },
        { '@type': 'HighSchool', name: 'Catholic Montessori High School of the Righteous Among the Nations, Kraków' }
      ],
      affiliation: [{ '@type': 'Organization', name: S.collab ? S.collab.name : 'Terra Cracovianum', url: 'https://terracracovianum.org/' }],
      award: 'Apple Swift Student Challenge Winner 2026',
      knowsLanguage: ['pl', 'en', 'fr'],
      knowsAbout: ['International relations', 'Geopolitics', 'iOS development', 'Swift', 'SwiftUI'],
      email: S.email ? 'mailto:' + S.email : undefined,
      sameAs
    },
    { '@type': 'WebSite', '@id': SITE_URL + '#site', url: SITE_URL, name: 'Adam Markocki · Portfolio', inLanguage: ['en', 'pl', 'fr'], publisher: { '@id': SITE_URL + '#adam' } },
    {
      '@type': 'ItemList',
      name: 'Apps by Adam Markocki',
      itemListElement: S.projects.map((p, i) => {
        const store = (p.links || []).find((l) => /apps\.apple\.com/.test(l.url));
        const site = (p.links || []).find((l) => !/apps\.apple\.com|github\.com/.test(l.url));
        return {
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'SoftwareApplication',
            name: p.name,
            description: L(p.desc),
            applicationCategory: /mac/i.test(p.platform || '') ? 'UtilitiesApplication' : 'MobileApplication',
            operatingSystem: p.platform || 'iOS',
            url: (site || store || {}).url,
            author: { '@id': SITE_URL + '#adam' }
          }
        };
      })
    }
  ]
};
const ldTag = `<!--pre:jsonld--><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script><!--/pre:jsonld-->`;
const ldMarked = /<!--pre:jsonld-->[\s\S]*?<!--\/pre:jsonld-->/;
html = ldMarked.test(html) ? html.replace(ldMarked, () => ldTag) : html.replace('</head>', () => '  ' + ldTag + '\n</head>');

await writeFile(INDEX, html);
const words = html.split('<body>')[1].replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
console.log(`prerendered ${IDS.join(', ')} + JSON-LD · ~${words} words of static text`);
