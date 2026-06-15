// UX gate render for ACR-7 — viewport-clipped captures at real viewports.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT = join(__dirname, 'ux');
mkdirSync(OUT, { recursive: true });
const URL = 'file://' + join(ROOT, 'index.html');

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

const browser = await chromium.launch();
const report = {};

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  for (const reduced of [false, true]) {
    const ctx = await browser.newContext({
      viewport: vp, deviceScaleFactor: 2,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(URL, { waitUntil: 'load' });

    // mid-entrance snapshot (desktop motion only)
    if (vpName === 'desktop' && !reduced) {
      await page.waitForTimeout(750);
      await page.screenshot({ path: join(OUT, 'desktop-mid.png') });
    }
    await page.waitForTimeout(2600); // let entrance finish

    // Measure geometry: left edges of each stage element (alignment check)
    const geo = await page.evaluate(() => {
      const pick = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { left: +r.left.toFixed(1), top: +r.top.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
      const cs = (s, p) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[p] : null; };
      return {
        kicker: pick('.kicker'),
        headline: pick('.headline'),
        line1: pick('.headline .line'),
        accent: pick('.accent-line'),
        subtitle: pick('.subtitle'),
        footer: pick('.footer'),
        stage: pick('.stage'),
        charOpacity: cs('.headline .char', 'opacity'),
        headlineFontSize: cs('.headline', 'fontSize'),
        viewport: { w: window.innerWidth, h: window.innerHeight },
        scrollH: document.documentElement.scrollHeight,
      };
    });

    const tag = `${vpName}-${reduced ? 'reduced' : 'motion'}`;
    await page.screenshot({ path: join(OUT, tag + '.png') });
    report[tag] = { geo, errors };
    await ctx.close();
  }
}
await browser.close();
console.log(JSON.stringify(report, null, 2));
