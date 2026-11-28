import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const PH = '/tmp/claude-0/-home-user/5a9051c8-5058-545b-8509-26746f585162/scratchpad/phaser-pkg/node_modules/phaser/dist/phaser.min.js';
export async function open({ w = 1440, h = 900, dsf = 1, scheme = 'light', file = 'wrapped.html', launchArgs = [], world = false } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...launchArgs] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, colorScheme: scheme });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.includes('cdn.jsdelivr.net/npm/phaser')) return route.fulfill({ path: PH, contentType: 'application/javascript' });
    if (u.startsWith('file://')) return route.continue();
    return route.abort();
  });
  await page.goto('file://' + process.cwd() + '/' + file);
  // Gra startuje na ekranie mapy świata; symulacja stoi, dopóki mapa jest otwarta. Testy, które nie dotyczą mapy, zamykają ją od razu.
  if (!world) { await page.waitForFunction(() => window.__kap && window.__kap.app && window.__kap.app.s, null, { timeout: 15000 }); await page.evaluate(() => window.__kap.closeWorld()); }
  return { browser, ctx, page, logs };
}
if (process.argv[1].endsWith('shot.mjs')) {
  const [, , name = 'a', w = '1440', h = '900', dsf = '1', scheme = 'light'] = process.argv;
  const { browser, page, logs } = await open({ w: +w, h: +h, dsf: +dsf, scheme });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${name}.png` });
  console.log(logs.join('\n') || '(brak logów)');
  await browser.close();
}
