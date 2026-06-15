// QA harness for ACR-5 — cross-browser render, reduced-motion, responsive, FPS.
// Usage: node qa/verify.mjs
// Captures screenshots into qa/out/ and prints a JSON report to stdout.
import { chromium, firefox, webkit } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT = join(__dirname, 'out');
mkdirSync(OUT, { recursive: true });
const URL = 'file://' + join(ROOT, 'index.html');

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

// Measures effective frame rate over `ms` using rAF deltas inside the page.
async function measureFps(page, ms = 2000) {
  return page.evaluate((duration) => new Promise((resolve) => {
    let frames = 0;
    let long = 0; // frames slower than 20ms (i.e. <50fps)
    let last = performance.now();
    const start = last;
    function tick(now) {
      const dt = now - last;
      last = now;
      frames++;
      if (dt > 20) long++;
      if (now - start < duration) requestAnimationFrame(tick);
      else {
        const elapsed = (now - start) / 1000;
        resolve({ fps: +(frames / elapsed).toFixed(1), longFrames: long, totalFrames: frames });
      }
    }
    requestAnimationFrame(tick);
  }), ms);
}

const engines = { chromium, firefox, webkit };
const report = { url: URL, engines: {} };

for (const [name, engine] of Object.entries(engines)) {
  let browser;
  try {
    browser = await engine.launch();
  } catch (e) {
    report.engines[name] = { available: false, error: String(e).split('\n')[0] };
    continue;
  }
  const eng = { available: true, viewports: {} };
  for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
    for (const reduced of [false, true]) {
      const ctx = await browser.newContext({
        viewport: vp,
        deviceScaleFactor: 2,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(URL, { waitUntil: 'load' });
      await page.waitForTimeout(2600); // let entrance timeline finish

      // headline text actually present & visible
      const headline = await page.evaluate(() => {
        const h = document.querySelector('.headline');
        const chars = document.querySelectorAll('.headline .char');
        const styles = getComputedStyle(chars[0] || document.body);
        return {
          ariaLabel: h?.getAttribute('aria-label') || null,
          charCount: chars.length,
          firstCharOpacity: styles.opacity,
        };
      });

      const tag = `${name}-${vpName}-${reduced ? 'reduced' : 'motion'}`;
      await page.screenshot({ path: join(OUT, tag + '.png') });

      let fps = null;
      if (name === 'chromium' && !reduced) fps = await measureFps(page, 2000);

      eng.viewports[tag] = { headline, errors, fps, screenshot: tag + '.png' };
      await ctx.close();
    }
  }
  await browser.close();
  report.engines[name] = eng;
}

console.log(JSON.stringify(report, null, 2));
