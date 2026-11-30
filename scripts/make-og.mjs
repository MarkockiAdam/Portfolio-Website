// Builds the social share image assets/og-v2.jpg (bump the name when it changes: apps cache by URL) (1200×630, rendered at 2×).
//   node scripts/make-og.mjs
// 1. captures the pixel sky and the ATLAS globe from the real site,
// 2. renders scripts/og-card.html around them.
import { createRequire } from 'node:module';
import { writeFile, readFile, unlink } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCRIPTS = ROOT + 'scripts/';
const site = pathToFileURL(ROOT + 'index.html').href;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const block = (page) => page.route(/^https?:\/\/(?!fonts\.)/, (r) => r.abort());

/* trophy icon from the site's own pixel icon set */
const sb = { window: {} };
vm.runInNewContext(await readFile(ROOT + 'js/icons.js', 'utf8'), sb);
await writeFile(SCRIPTS + 'trophy.svg', sb.window.PixelIcon('trophy').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));

/* 1a. pixel sky only */
let ctx = await browser.newContext({ viewport: { width: 760, height: 630 }, deviceScaleFactor: 2 });
let p = await ctx.newPage(); await block(p);
await p.addInitScript(() => { localStorage.setItem('skin', 'pixel'); localStorage.setItem('theme', 'day'); sessionStorage.setItem('ssc', '1'); });
await p.goto(site + '?skin=pixel');
await p.addStyleTag({ content: 'body > *:not(#sky){visibility:hidden!important}' });
await p.waitForTimeout(2500);
await p.screenshot({ path: SCRIPTS + 'og-sky.png' });
await ctx.close();

/* 1b. ATLAS globe, transparent background, Kraków ↔ Cupertino in view */
ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
p = await ctx.newPage(); await block(p);
await p.addInitScript(() => { localStorage.setItem('skin', 'atlas'); localStorage.setItem('lang', 'en'); sessionStorage.setItem('ssc', '1'); });
await p.goto(site + '?skin=atlas');
await p.addStyleTag({ content: `
  html, body, .atlas, .a-card, .a-cop, .a-globe { background: transparent !important; background-image: none !important; box-shadow: none !important; border-color: transparent !important; }
  .a-cop-body { grid-template-columns: 600px !important; } .a-details, .a-layers, .a-bar, .a-rail { display: none !important; }
  .a-glabel { font-size: 15px !important; padding: 7px 11px !important; } .a-glabel em { display: none; }` });
await p.waitForTimeout(800);
await p.evaluate(() => dispatchEvent(new Event('resize')));
await p.waitForTimeout(600);
const g = await p.$('[data-globe] canvas');
await g.scrollIntoViewIfNeeded();
const bb = await g.boundingBox();
await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 115, bb.y + bb.height / 2 + 10, { steps: 8 }); await p.mouse.up();
await p.waitForTimeout(400);
await (await p.$('[data-globe]')).screenshot({ path: SCRIPTS + 'og-globe.png', omitBackground: true });
await ctx.close();

/* 2. the card */
ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
p = await ctx.newPage();
/* real numbers from the daily GitHub data */
const gh = JSON.parse(await readFile(ROOT + 'data/contributions.json', 'utf8'));
const days = gh.contributions, weeks = [];
for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7).reduce((a, d) => a + d.count, 0));
const max = Math.max(...weeks, 1);
const spark = weeks.map((n, i) => (i ? 'L' : 'M') + (i * 120 / (weeks.length - 1)).toFixed(1) + ' ' + (40 - n / max * 30).toFixed(1)).join('');
const card = (await readFile(SCRIPTS + 'og-card.html', 'utf8'))
  .replaceAll('{{SPARK}}', spark)
  .replaceAll('{{TOTAL}}', gh.total.toLocaleString('en-US'))
  .replaceAll('{{DELTA}}', days.slice(-7).reduce((a, d) => a + d.count, 0));
await writeFile(SCRIPTS + 'og-card.build.html', card);
await p.goto(pathToFileURL(SCRIPTS + 'og-card.build.html').href, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(800);
await p.screenshot({ path: ROOT + 'assets/og-v2.jpg', type: 'jpeg', quality: 90 });
await browser.close();
if (!process.env.KEEP) for (const f of ['og-sky.png', 'og-globe.png', 'trophy.svg', 'og-card.build.html']) await unlink(SCRIPTS + f);
console.log('wrote assets/og-v2.jpg');
