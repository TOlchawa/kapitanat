import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const TH = process.env.THREE_DIR || new URL('./node_modules/three/build/', import.meta.url).pathname;   // Three.js (powtórka 3D) serwowany lokalnie zamiast z jsDelivr: npm i three@0.187.0 (albo THREE_DIR=…/build)
const PH = process.env.PHASER_JS || new URL('./node_modules/phaser/dist/phaser.min.js', import.meta.url).pathname;   // lokalna instalacja: npm i phaser@4.2.1 w tests-e2e/ (albo PHASER_JS=ścieżka)
export async function open({ w = 1440, h = 900, dsf = 1, scheme = 'light', file = 'wrapped.html', launchArgs = [], world = false, unlock = true, ship = 'pctc', load = 'laden', headUp = false, ctxOptions = {} } = {}) {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...launchArgs] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, colorScheme: scheme, locale: 'pl-PL', ...ctxOptions });   // język gry wynika z przeglądarki (pl, en, fr, de; inaczej angielski), testy działają domyślnie po polsku
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.includes('cdn.jsdelivr.net/npm/phaser')) return route.fulfill({ path: PH, contentType: 'application/javascript' });
    const m3 = u.match(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/build\/([\w.]+\.js)/);
    if (m3) return route.fulfill({ path: TH + m3[1], contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } });
    if (u.startsWith('file://')) return route.continue();
    return route.abort();
  });
  await page.goto('file://' + process.cwd() + '/' + file);
  // Gra startuje na ekranie mapy świata; symulacja stoi, dopóki mapa jest otwarta. Testy, które nie dotyczą mapy, zamykają ją od razu.
  // Kariera: testy mechaniki domyślnie grają z odblokowanymi statkami i portami (tryb „cheat” nic nie zapisuje); unlock:false testuje blokady.
  await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
  // Od 2026-12-02 gra domyślnie startuje w widoku z mostka. Starsze testy liczą na nieobróconym ekranie (północ u góry), więc harness robi to, co gracz po kliknięciu
  // kompasu: wybiera „północ u góry” (zapis `kap.headup2` = off, bez skryptu startowego, który zapisem w localStorage przy każdym ładowaniu gubił `kap.touch` po odświeżeniu).
  // `headUp: true` zostawia domyślny widok (defaults-ui.mjs).
  if (!headUp) await page.evaluate(() => { const K = window.__kap; if (localStorage.getItem('kap.headup2') === null) K.setHeadUp(false); if (!K.app.headUp && K.view) K.view.hu = 0; });
  // Starsze testy były pisane dla PCTC załadowanego (ma ster dziobowy i holowniki), więc przy unlock wracamy do tego statku; nowa gra startuje od kutra.
  if (unlock) await page.evaluate(([ship, load]) => { const K = window.__kap; K.Career.cheat = true; K.app.shipKey = ship; K.app.loading = load; document.querySelector('#selShip').value = ship; document.querySelector('#selLoad').value = load; K.loadScenario(); K.renderCard(); }, [ship, load]);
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
