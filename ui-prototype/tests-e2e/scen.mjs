import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1200);
// scenariusz 2: obrót w basenie
await page.selectOption('#selScen', '1');
await page.evaluate(() => { const K = window.__kap; K.setTug('bow', 0.7); K.setTug('stern', -0.7); K.app.timeScale = 10; });
await page.waitForTimeout(4500);
await page.screenshot({ path: 's2.png' });
// scenariusz 3: dobicie, holowniki w lewo (ku nabrzeżu na północy)
await page.selectOption('#selScen', '2');
await page.evaluate(() => { const K = window.__kap; K.app.timeScale = 1; K.setTug('bow', -0.5); K.setTug('stern', -0.5); K.setThr(-0.5); });
await page.waitForTimeout(1500);
await page.screenshot({ path: 's3a.png' });
await page.evaluate(() => { window.__kap.app.timeScale = 10; });
await page.waitForTimeout(9000);
await page.screenshot({ path: 's3b.png' });
const st = await page.evaluate(() => ({ contact: window.__kap.app.contact && { k: window.__kap.app.contact.kind, v: window.__kap.app.contact.vin, ang: window.__kap.app.contact.angle, ok: window.__kap.app.contact.ok }, t: window.__kap.app.s.t, y: window.__kap.app.s.y, x: window.__kap.app.s.x }));
console.log(JSON.stringify(st));
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
