// Zrzuty ekranu każdego portu w grze (scenariusz wejścia, cały port): node ports-shots.mjs [id ...]
import { open } from './shot.mjs';
const ids = process.argv.slice(2);
const { browser, page, logs } = await open({ w: 1200, h: 800, dsf: 1, scheme: 'light' });
const all = await page.evaluate(() => window.__kap.PORTS.map((p) => p.id));
for (const id of ids.length ? ids : all) {
  await page.evaluate((id) => { const K = window.__kap; K.app.shipKey = 'pctc'; K.startPort(id, 0); }, id);
  await page.waitForTimeout(900);
  await page.evaluate(() => document.querySelector('#btnFit').click());
  await page.waitForTimeout(700);
  await page.screenshot({ path: `shot_${id}.png` });
}
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
