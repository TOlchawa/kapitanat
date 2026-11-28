import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1200);
await page.selectOption('#selScen', '2');
const run = (tb, ts, thr, wind) => page.evaluate(([tb, ts, thr, wind]) => {
  const K = window.__kap, A = K.app; K.loadScenario(); A.paused = false; A.timeScale = 1; A.windSpd = wind;
  K.setTug('bow', tb); K.setTug('stern', ts); K.setThr(thr);
  for (let i = 0; i < 6000 && !A.contact; i++) K.advance(0.1);
  const c = A.contact; return c ? { kind: c.kind, vin: +c.vin.toFixed(3), ang: +c.angle.toFixed(1), ok: c.ok, t: +A.s.t.toFixed(0) } : { none: true, t: +A.s.t.toFixed(0), x: A.s.x };
}, [tb, ts, thr, wind]);
console.log('mocno', JSON.stringify(await run(-0.5, -0.5, -0.5, 6)));
console.log('lekko', JSON.stringify(await run(-0.1, -0.1, 0, 6)));
for (const p of [0.03, 0.05, 0.08, 0.1]) console.log('p', p, JSON.stringify(await run(-p, -p, 0, 0)));
// ekran z banerem (mocne)
await run(-0.5, -0.5, -0.5, 6);
await page.waitForTimeout(600);
await page.screenshot({ path: 'c1.png' });
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
