// Builds the social share image assets/og-v3.jpg (1200×630, rendered at 2×) from scripts/og-card.html.
// Bump the file name when the card changes: apps cache link previews by URL.
//   node scripts/make-og.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const browser = await chromium.launch();
const p = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })).newPage();
await p.goto(pathToFileURL(ROOT + 'scripts/og-card.html').href, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForSelector('body[data-ready]', { timeout: 15000 });
await p.waitForTimeout(300);
await p.screenshot({ path: ROOT + 'assets/og-v3.jpg', type: 'jpeg', quality: 90 });
await browser.close();
console.log('wrote assets/og-v3.jpg');
