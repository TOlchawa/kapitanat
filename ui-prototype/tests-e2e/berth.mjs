import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
await page.selectOption('#selScen', '2');
await page.waitForTimeout(1200);
await page.screenshot({ path: 'b1.png' });                      // start: za daleko
// szybkie dociskanie: za szybko
await page.evaluate(() => { const K = window.__kap, A = K.app; K.setTug('bow', -0.4); K.setTug('stern', -0.4); A.timeScale = 1; for (let i = 0; i < 800; i++) K.advance(0.1); A.paused = true; });
await page.waitForTimeout(500);
await page.screenshot({ path: 'b2.png' });
// łagodne dobicie, zatrzymaj tuż przed kontaktem
const r = await page.evaluate(() => {
  const K = window.__kap, A = K.app; K.loadScenario(); A.windSpd = 0; A.paused = false; A.timeScale = 1; K.setTug('bow', -0.06); K.setTug('stern', -0.06);
  let phase = 1; const edge = 900 - A.ship.B / 2;
  for (let i = 0; i < 20000 && !A.contact; i++) {
    const gap = edge - A.s.x, vn = -A.s.v;
    if (phase === 1 && vn > 0.09) { K.setTug('bow', 0); K.setTug('stern', 0); phase = 2; }
    if (phase === 2 && vn < 0.05 && gap > 3) { K.setTug('bow', -0.04); K.setTug('stern', -0.04); phase = 1; }
    K.advance(0.1);
    if (gap < 2.2) { A.paused = true; break; }
  }
  return { gap: edge - A.s.x, contact: !!A.contact };
});
console.log(JSON.stringify(r));
await page.waitForTimeout(500);
await page.screenshot({ path: 'b3.png' });
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
