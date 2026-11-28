import { open } from './shot.mjs';
let { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1200);
// success case
const r = await page.evaluate(() => {
  const K = window.__kap, A = K.app; A.shipKey = 'pctc'; K.loadScenario(); A.windSpd = 0; A.paused = false; A.timeScale = 1;
  K.setTug('bow', -0.12); K.setTug('stern', -0.12);
  let phase = 1;
  for (let i = 0; i < 12000 && !A.contact; i++) {
    const gap = (900 - A.ship.B/2) - A.s.x; // odległość środka od krawędzi (przybliżona)
    const vN = A.s.v;
    if (phase === 1 && (gap < 25 || vN > 0.12)) { K.setTug('bow', 0); K.setTug('stern', 0); phase = 2; }
    if (phase === 2 && gap > 6 && vN < 0.04) { K.setTug('bow', -0.04); K.setTug('stern', -0.04); phase = 3; }
    K.advance(0.1);
  }
  const c = A.contact; return c ? { kind: c.kind, vin: +c.vin.toFixed(3), ang: +c.angle.toFixed(1), ok: c.ok, t: +A.s.t.toFixed(0) } : { none: true, t: A.s.t, x: A.s.x, v: A.s.v };
});
console.log('sukces?', JSON.stringify(r));
await page.waitForTimeout(500);
await page.screenshot({ path: 'ok1.png' });
// inne statki
for (const [k, scen] of [['ulcv', '0'], ['vlcc', '1'], ['feeder', '2']]) {
  await page.selectOption('#selShip', k); await page.selectOption('#selScen', scen);
  await page.evaluate(() => { window.__kap.app.paused = false; });
  if (k === 'vlcc') await page.evaluate(() => { const K = window.__kap; K.setTug('bow', 0.8); K.setTug('stern', -0.8); K.app.timeScale = 10; });
  await page.waitForTimeout(k === 'vlcc' ? 5000 : 1800);
  await page.screenshot({ path: 'sh_' + k + '.png' });
}
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
// mobile
({ browser, page, logs } = await open({ w: 400, h: 860, dsf: 2, scheme: 'light' }));
await page.waitForTimeout(2000);
await page.screenshot({ path: 'm1.png', fullPage: true });
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów mobile)');
await browser.close();
