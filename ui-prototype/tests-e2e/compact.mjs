import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
await page.evaluate(() => { const a = window.__kap.app; a.s.u = 0; a.s.v = 0; });      // przy prędkości podejścia pomoc boczna jest wygaszona (assist-fade.mjs)
await page.waitForTimeout(300);
await page.click('#btnPanel'); await page.waitForTimeout(800);
await page.screenshot({ path: 'c_full.png' });
// działanie kontrolek w trybie kompaktowym
await page.click('.tele-row[data-idx="7"]');
await page.click('.presets button[data-a="20"]');
await page.fill('#bowSlider', '60');
await page.evaluate(() => { const el = document.querySelector('#sternSlider'); el.value = '-40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
const st = await page.evaluate(() => { const A = window.__kap.app; return { tel: A.tel, rud: A.rudder, bow: A.tugBow, stern: A.tugStern, panel: document.documentElement.dataset.panel }; });
console.log(JSON.stringify(st));
let bad = 0; const ok = (n, c) => { console.log((c ? 'OK   ' : 'FAIL ') + n); if (!c) bad++; };
ok('przycisk panelu: pełny → kompaktowy, kontrolki działają', st.panel === 'compact' && st.tel === 7 && st.rud === 20 && Math.abs(st.bow - 0.6) < 1e-6 && Math.abs(st.stern + 0.4) < 1e-6);
await page.waitForTimeout(600);
await page.screenshot({ path: 'c_full2.png' });
await page.keyboard.press('p'); await page.waitForTimeout(400);
const afterP = await page.evaluate(() => document.documentElement.dataset.panel);
console.log('po P:', afterP);
ok('klawisz P: kompaktowy → ukryty (trzeci stan; ukryty panel nie zajmuje miejsca)', afterP === 'hidden' && await page.evaluate(() => document.querySelector('.panel').getBoundingClientRect().width === 0));
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
if (bad) process.exit(1);
