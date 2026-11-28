import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
await page.click('#btnPanel'); await page.waitForTimeout(800);
await page.screenshot({ path: 'c_full.png' });
// działanie kontrolek w trybie kompaktowym
await page.click('.tele-row[data-idx="7"]');
await page.click('.presets button[data-a="20"]');
await page.fill('#bowSlider', '60');
await page.evaluate(() => { const el = document.querySelector('#sternSlider'); el.value = '-40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
const st = await page.evaluate(() => { const A = window.__kap.app; return { tel: A.tel, rud: A.rudder, bow: A.tugBow, stern: A.tugStern, panel: document.documentElement.dataset.panel }; });
console.log(JSON.stringify(st));
await page.waitForTimeout(600);
await page.screenshot({ path: 'c_full2.png' });
await page.keyboard.press('p'); await page.waitForTimeout(400);
console.log('po P:', await page.evaluate(() => document.documentElement.dataset.panel));
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
