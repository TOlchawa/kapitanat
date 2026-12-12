// Przełącznik motywu jasny / ciemny (2026-12-12, pytanie „jak się przełącza na jasny motyw”): przycisk z kółkiem w połowie wypełnionym w kolumnie przycisków przy mapie.
// Sprawdza: bez wyboru motyw idzie za ustawieniem systemu (przycisk wciśnięty = ciemny), kliknięcie wymusza jasny/ciemny (`data-theme`, zapis `kap.theme`, kolory CSS, tło mapy w pikselach),
// wybór przeżywa przeładowanie (też wbrew ustawieniu systemu), przycisk widać w pełnym interfejsie i znika w trybie samej mapy, mieści się w ekranie i nie nachodzi na inne elementy
// (komputer, telefony 390 i 360 pionowo, 704×285 poziomo), tytuł jest przetłumaczony (niemiecki), brak błędów w konsoli.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node theme-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => /GL Driver|GPU stall|Failed to load resource|willReadFrequently|ERR_FAILED/.test(l);
const lum = ([r, g, b]) => (r * 299 + g * 587 + b * 114) / 1000;

async function mapLum(page) {                       // jasność tła mapy: piksel z lewego dolnego rogu płótna (morze, daleko od kafelków)
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(async (shot) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
    const d = c.getImageData(Math.round(img.width * 0.5), Math.round(img.height * 0.62), 1, 1).data; return [d[0], d[1], d[2]];
  }, shot);
}

// ---------- 1. działanie na komputerze, system ciemny ----------
{
  const { browser, ctx, page, logs } = await open({ w: 1440, h: 900, scheme: 'dark' });
  await page.waitForTimeout(1200);
  const s0 = await page.evaluate(() => ({ pressed: document.querySelector('#btnTheme').getAttribute('aria-pressed'), theme: document.documentElement.dataset.theme || null, ls: localStorage.getItem('kap.theme'), title: document.querySelector('#btnTheme').title, sea: getComputedStyle(document.documentElement).getPropertyValue('--sea').trim() }));
  ok(s0.pressed === 'true' && s0.theme === null && s0.ls === null, `bez wyboru motyw idzie za systemem (ciemny): wciśnięty ${s0.pressed}, data-theme ${s0.theme}, zapis ${s0.ls}`);
  ok(/ciemny/i.test(s0.title) && /jasny/i.test(s0.title), `tytuł opisuje stan i działanie (${s0.title})`);
  const l0 = lum(await mapLum(page));
  await page.click('#btnTheme'); await page.waitForTimeout(900);
  const s1 = await page.evaluate(() => ({ pressed: document.querySelector('#btnTheme').getAttribute('aria-pressed'), theme: document.documentElement.dataset.theme, ls: localStorage.getItem('kap.theme'), sea: getComputedStyle(document.documentElement).getPropertyValue('--sea').trim(), dark: window.__kap.themeDark(), title: document.querySelector('#btnTheme').title }));
  ok(s1.theme === 'light' && s1.ls === 'light' && s1.pressed === 'false' && !s1.dark && s1.sea !== s0.sea, `kliknięcie wymusza jasny (data-theme ${s1.theme}, zapis ${s1.ls}, morze ${s0.sea} → ${s1.sea})`);
  ok(/jasny/i.test(s1.title) && /ciemny/i.test(s1.title) && s1.title !== s0.title, `tytuł zmienia się z motywem (${s1.title})`);
  const l1 = lum(await mapLum(page));
  ok(l0 < 60 && l1 > 150, `tło mapy zmienia się z ciemnego (${Math.round(l0)}) na jasne (${Math.round(l1)})`);
  // wybór przeżywa przeładowanie wbrew ustawieniu systemu (ciemnemu)
  await page.reload(); await page.waitForFunction(() => window.__kap && window.__kap.app && window.__kap.app.s, null, { timeout: 15000 });
  await page.evaluate(() => window.__kap.closeWorld()); await page.waitForTimeout(1000);
  const s2 = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, pressed: document.querySelector('#btnTheme').getAttribute('aria-pressed'), sea: getComputedStyle(document.documentElement).getPropertyValue('--sea').trim() }));
  ok(s2.theme === 'light' && s2.pressed === 'false' && s2.sea === s1.sea, `po przeładowaniu zostaje jasny mimo ciemnego systemu (${s2.theme}, morze ${s2.sea})`);
  const l2 = lum(await mapLum(page));
  ok(l2 > 150, `po przeładowaniu tło mapy jest jasne (${Math.round(l2)})`);
  await page.click('#btnTheme'); await page.waitForTimeout(700);
  const s3 = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, ls: localStorage.getItem('kap.theme'), sea: getComputedStyle(document.documentElement).getPropertyValue('--sea').trim() }));
  ok(s3.theme === 'dark' && s3.ls === 'dark' && s3.sea === s0.sea, `drugie kliknięcie wraca do ciemnego (${s3.theme}, zapis ${s3.ls})`);
  ok(lum(await mapLum(page)) < 60, 'tło mapy znów ciemne');
  // tryb samej mapy chowa przycisk razem z kolumną
  const vis = async () => page.evaluate(() => { const b = document.querySelector('#btnTheme'); const r = b.getBoundingClientRect(); return b.offsetParent !== null && r.width > 0; });
  ok(await vis(), 'w pełnym interfejsie przycisk motywu jest widoczny');
  await page.keyboard.press('i'); await page.waitForTimeout(500);
  ok(!(await vis()), 'w trybie samej mapy (oko) przycisk motywu jest schowany razem z kolumną');
  await page.keyboard.press('i'); await page.waitForTimeout(500);
  const errs = logs.filter((l) => /^error|PAGEERROR/.test(l) && !noise(l));
  ok(errs.length === 0, 'komputer: bez błędów w konsoli', errs.slice(0, 3).join(' | '));
  await browser.close();
}

// ---------- 2. system jasny: bez wyboru jasny, kliknięcie daje ciemny ----------
{
  const { browser, page } = await open({ w: 1440, h: 900, scheme: 'light' });
  await page.waitForTimeout(1200);
  const s0 = await page.evaluate(() => ({ pressed: document.querySelector('#btnTheme').getAttribute('aria-pressed'), dark: window.__kap.themeDark() }));
  ok(s0.pressed === 'false' && !s0.dark, `system jasny: przycisk niewciśnięty (${s0.pressed})`);
  await page.click('#btnTheme'); await page.waitForTimeout(800);
  const s1 = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, pressed: document.querySelector('#btnTheme').getAttribute('aria-pressed') }));
  ok(s1.theme === 'dark' && s1.pressed === 'true', `kliknięcie przy jasnym systemie daje ciemny (${s1.theme})`);
  ok(lum(await mapLum(page)) < 60, 'tło mapy ciemne mimo jasnego systemu');
  await browser.close();
}

// ---------- 3. układ: przycisk mieści się w ekranie i nie nachodzi na inne elementy ----------
for (const [name, w, h, dsf] of [['komputer', 1440, 900, 1], ['telefon 390', 390, 844, 2], ['telefon 360', 360, 654, 2], ['telefon poziomo', 704, 285, 2]]) {
  const { browser, page } = await open({ w, h, dsf, scheme: 'dark' });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const b = document.querySelector('#btnTheme'), br = b.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const inside = br.left >= 0 && br.top >= 0 && br.right <= vw && br.bottom <= vh && br.width >= 28 && br.height >= 28;
    const others = [...document.querySelectorAll('.ov, .hdr, .panel, .minimap, .dock, #compass, .hud, .touch, .zoomctl, .mapctl .btn')].filter((e) => e !== b && !e.contains(b) && e.offsetParent !== null);
    const hit = [];
    for (const e of others) {
      const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue;
      if (e.classList.contains('mapctl')) continue;
      const ox = Math.min(br.right, q.right) - Math.max(br.left, q.left), oy = Math.min(br.bottom, q.bottom) - Math.max(br.top, q.top);
      if (ox > 2 && oy > 2) hit.push((e.id || e.className || e.tagName).toString().slice(0, 30));
    }
    return { inside, rect: [Math.round(br.left), Math.round(br.top), Math.round(br.right), Math.round(br.bottom)], hit, vw, vh, vis: b.offsetParent !== null };
  });
  ok(r.vis && r.inside, `${name}: przycisk motywu widoczny i mieści się w ekranie ${r.vw}×${r.vh} (${r.rect.join(', ')})`);
  ok(r.hit.length === 0, `${name}: przycisk motywu nie nachodzi na inne elementy (${r.hit.join(', ') || 'brak'})`);
  await browser.close();
}

// ---------- 4. niemiecki: tytuł przetłumaczony ----------
{
  const { browser, page } = await open({ w: 1440, h: 900, scheme: 'dark', ctxOptions: { locale: 'de-DE' } });
  await page.waitForTimeout(1500);
  const t = await page.evaluate(() => ({ title: document.querySelector('#btnTheme').title, aria: document.querySelector('#btnTheme').getAttribute('aria-label') }));
  ok(/Design/.test(t.title) && /Design/.test(t.aria) && !/[ąćęłńóśźż]/i.test(t.title + t.aria), `po niemiecku tytuł i opis przetłumaczone (${t.title} | ${t.aria})`);
  await browser.close();
}

console.log(bad ? `\n${bad} sprawdzeń nie przeszło` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
