// Test przeglądarkowy strony startowej (landing/dist/index.html): Playwright, headless Chromium, bez sieci (CDN-y są odcięte, strona ich nie potrzebuje poza czcionkami).
// Uruchomienie z folderu landing:  node build.mjs && node landing.test.mjs      (GAME_URL ustaw tak samo jak przy build.mjs, domyślnie gra/)
// Sprawdza: brak błędów, przyciski START, animację hero i sterowanie kursorem, zakładki (kliknięcie, klawiatura, samoczynne przełączanie), skalę drabiny statków,
// animację trasy na mapie, film (leniwe ładowanie), układ na telefonie (bez przewijania w poziomie), tryb ograniczonego ruchu, obrazy i odnośniki.
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = process.env.LANDING_DIR || path.join(here, '..', 'site', 'start');
const GAME_URL = process.env.GAME_URL || 'gra/';
import http from 'http';
// Mały serwer statyczny (z obsługą Range, jak nginx), żeby sprawdzić też przejście START → gra/ i odtwarzanie filmu przez HTTP.
const MIME = { '.html': 'text/html; charset=utf-8', '.mp4': 'video/mp4', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nie ma'); }
  const size = fs.statSync(f).size, type = MIME[path.extname(f)] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (m) { const a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : size - 1; res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${size}`, 'content-length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(res); }
  else { res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': size }); fs.createReadStream(f).pipe(res); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';
const url = BASE + 'index.html';
let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => /Failed to load resource|ERR_FAILED|ERR_INTERNET|fonts\.g|willReadFrequently/.test(l);

const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
ok(!/\{\{[A-Z_]+\}\}/.test(html), 'szablon: wszystkie znaczniki podstawione');
ok(fs.existsSync(path.join(DIST, 'assets/film.mp4')) && fs.existsSync(path.join(DIST, 'assets/poster.jpg')), 'pliki filmu i plakatu są w assets/');
ok(fs.statSync(path.join(DIST, 'assets/film.mp4')).size < 700 * 1024, 'film.mp4 jest lekki (< 700 KB): ' + (fs.statSync(path.join(DIST, 'assets/film.mp4')).size / 1024).toFixed(0) + ' KB');

async function openPage(opts = {}) {
  const browser = await chromium.launch({ channel: opts.chrome ? 'chrome' : undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ locale: opts.lang || 'pl-PL', viewport: { width: opts.w || 1440, height: opts.h || 900 }, hasTouch: (opts.w || 1440) < 700, isMobile: (opts.w || 1440) < 700, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(); const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
  await page.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  await page.goto(url); await page.waitForTimeout(600);
  return { browser, ctx, page, logs };
}
const hash = (page) => page.evaluate(() => { const cv = document.getElementById('heroCv'), c = cv.getContext('2d'); const d = c.getImageData(0, 0, cv.width, cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; });
const hdg = (page) => page.evaluate(() => parseInt(document.getElementById('hHdg').firstChild.nodeValue, 10));

/* ================= pulpit 1440×900 ================= */
{
  const { browser, page, logs } = await openPage({ w: 1440, h: 900 });
  const src0 = await page.$eval('#vid source', (s) => s.getAttribute('src')); ok(src0 === null, 'film: źródło nie jest ustawione na starcie (leniwe ładowanie, 1,3 MB nie blokuje strony)');
  // 1. START: wszystkie przyciski prowadzą do gry
  const starts = await page.$$eval('a', (as) => as.filter((a) => /^START/.test(a.textContent.trim()) || a.classList.contains('btn-start')).map((a) => a.getAttribute('href')));
  ok(starts.length >= 4 && starts.every((h) => h === GAME_URL + '?lang=pl'), 'przyciski START (' + starts.length + ': pasek, hero, koniec, stopka) prowadzą do ' + GAME_URL + ' z ?lang=pl', JSON.stringify(starts));
  const bs = await page.$eval('#startMain', (a) => { const r = a.getBoundingClientRect(); return { w: r.width, h: r.height, top: r.top, fs: parseFloat(getComputedStyle(a).fontSize) }; });
  ok(bs.top > 0 && bs.top + bs.h < 900 && bs.fs >= 26 && bs.h >= 56, 'START w hero jest duży i widoczny bez przewijania (' + Math.round(bs.w) + '×' + Math.round(bs.h) + ' px, czcionka ' + bs.fs.toFixed(0) + ' px)');
  const statsVis = await page.$eval('.stats', (e) => e.getBoundingClientRect().bottom <= innerHeight + 1);
  ok(statsVis, 'cały ekran startowy (łącznie z paskiem liczb) mieści się w 1440×900');

  if (fs.existsSync(path.join(DIST, 'gra', 'index.html')) && !GAME_URL.startsWith('http')) {
    const p2 = await page.context().newPage(); await p2.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
    await p2.goto(url); await p2.click('#startMain'); await p2.waitForLoadState('domcontentloaded');
    ok(p2.url() === BASE + 'gra/?lang=pl' && (await p2.title()) === 'Kapitanat', 'kliknięcie START otwiera grę pod ' + GAME_URL + ' (strona „' + (await p2.title()) + '”)', p2.url());
    ok(await p2.evaluate(() => !!document.querySelector('#btnRank') || !!document.querySelector('.app')), 'gra pod gra/ ma swój interfejs (kafelki, przyciski)');
    await p2.close();
  } else console.log('(pominięto test START → gra: brak site/start/gra/index.html; zbuduj grę: node ../build.mjs && node ../make-site.mjs)');
  // 2. hero: animacja i sterowanie kursorem
  const h1 = await hash(page); await page.waitForTimeout(500); const h2 = await hash(page);
  ok(h1 !== h2, 'hero: obraz zmienia się w czasie (animacja)');
  const nonBlank = await page.evaluate(() => { const cv = document.getElementById('heroCv'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let amber = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 140 && d[i + 2] < 120) amber++; return amber; });
  ok(nonBlank > 200, 'hero: widać bursztynowe kontury predykcji (' + nonBlank + ' px)');
  await page.mouse.move(1400, 880); await page.waitForTimeout(300); const a0 = await hdg(page);
  await page.waitForTimeout(4500); const a1 = await hdg(page);
  const toward = Math.round(Math.atan2(880 - 450, 1400 - 1008) * 180 / Math.PI + 90);     // kurs kompasowy z pozycji statku (70% × 50%) do kursora
  const dd = (x, y) => Math.abs(((x - y + 540) % 360) - 180);
  ok(dd(a1, toward) < dd(a0, toward) - 5 || dd(a1, toward) < 25, 'hero: statek skręca w stronę kursora (kurs ' + a0 + '° → ' + a1 + '°, cel ok. ' + toward + '°)');
  await page.mouse.move(1400, 20); await page.waitForTimeout(1500); const a2 = await hdg(page);
  ok(a2 !== a1, 'hero: po zmianie kursora kurs znowu się zmienia (bezwładność, nie skok)');

  // 3. zakładki
  await page.evaluate(() => document.getElementById('show').scrollIntoView({ block: 'center' })); await page.waitForTimeout(500);
  const sel = () => page.$$eval('.tab', (t) => t.findIndex((x) => x.getAttribute('aria-selected') === 'true'));
  const on = () => page.$$eval('.panel', (p) => p.map((x, i) => (x.classList.contains('on') ? i : -1)).filter((i) => i >= 0));
  ok((await $count(page, '.tab')) === 8 && (await $count(page, '.panel')) === 8, '8 zakładek i 8 paneli');
  for (const i of [3, 7, 2, 0]) { await page.click('#t' + i); await page.waitForTimeout(150); ok((await sel()) === i && JSON.stringify(await on()) === '[' + i + ']', 'kliknięcie zakładki ' + (i + 1) + ' pokazuje tylko jej panel'); }
  const p3d = await page.$$eval('#p2 img', (is) => is.map((i) => i.getAttribute('src')));
  ok(JSON.stringify(p3d) === JSON.stringify(['assets/mostek-3d.webp', 'assets/lornetka.webp']) && /3D/.test(await page.$eval('#t2 .t', (e) => e.textContent)), 'zakładka 3: widok 3D z mostka (zrzut i lornetka)', JSON.stringify(p3d));
  await page.focus('#t0'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
  ok((await sel()) === 1 && (await page.evaluate(() => document.activeElement.id)) === 't1', 'strzałka w dół przesuwa zaznaczenie i fokus (klawiatura)');
  await page.keyboard.press('End'); ok((await sel()) === 7, 'End przechodzi do ostatniej zakładki');
  await page.click('#t0'); await page.mouse.move(5, 5); await page.evaluate(() => document.activeElement.blur()); await page.mouse.move(10, 10);
  const t0 = Date.now(); while ((await sel()) === 0 && Date.now() - t0 < 15000) await page.waitForTimeout(250);
  const dt = (Date.now() - t0) / 1000; ok((await sel()) === 1 && dt > 7 && dt < 12, 'pokaz przełącza się sam po ok. 9 s (zakładka 1 → 2), gdy jest w widoku i nikt go nie dotyka (po ' + dt.toFixed(1) + ' s)', 'zaznaczona: ' + (await sel()));
  const imgs = await page.$$eval('.panel img', (is) => is.map((i) => ({ alt: i.alt.length, src: i.getAttribute('src') })));
  ok(imgs.length >= 10 && imgs.every((i) => i.alt > 15), 'obrazy w panelach mają opisy (alt): ' + imgs.length);

  // 4. drabina statków
  const lad = await page.$$eval('#ladder figure.ship', (f) => f.map((x) => ({ name: x.querySelector('b').textContent, m: parseFloat(x.querySelector('span').textContent.replace(',', '.')), w: parseFloat(x.style.getPropertyValue('--w')) })));
  ok(lad.length === 17, '17 statków w drabinie: ' + lad.map((x) => x.name).join(', ').slice(0, 90) + '…');
  const mo = lad.find((x) => x.name === 'Motorówka'), ul = lad.find((x) => /ULCV/.test(x.name)), ve = lad.find((x) => /VLCC/.test(x.name));
  ok(Math.abs(ul.w / ul.m / (ve.w / ve.m) - 1) < 0.25 && ul.w > mo.w * 20, 'skala statków: ULCV ' + ul.w + ' px, motorówka ' + mo.w + ' px (długość 400 m i 8,5 m)');
  ok(lad.every((x) => x.m > 0 && x.w >= 14), 'każdy statek ma długość i szerokość rysunku');
  await page.evaluate(() => { const l = document.getElementById('ladder'); l.scrollIntoView({ block: 'center' }); l.scrollLeft = 0; });
  await page.mouse.move(700, 450); await page.waitForTimeout(3600);
  const sl = await page.$eval('#ladder', (l) => l.scrollLeft); ok(sl > 20, 'drabina sama powoli się przewija w widoku (scrollLeft ' + sl.toFixed(0) + ')');
  const rk = await $count(page, '#ranks span'); ok(rk === 12, '12 rang (z modułu prestiżu)');

  // 5. mapa rejsów
  await page.evaluate(() => document.querySelector('.mapwrap').scrollIntoView({ block: 'center' })); await page.waitForTimeout(1500);
  const off = () => page.$eval('#rlayer .rdone', (p) => parseFloat(p.style.strokeDashoffset) / parseFloat(p.style.strokeDasharray));
  const o1 = await off(); await page.waitForTimeout(2500); const o2 = await off();
  ok(o1 <= 1 && o2 < o1 - 0.05, 'mapa: trasa dorysowuje się w czasie (' + o1.toFixed(2) + ' → ' + o2.toFixed(2) + ')');
  const ship = await page.$eval('#rlayer path[fill="#f5b83d"]', (p) => p.getAttribute('transform'));
  ok(/translate\(.+\) rotate\(.+\) scale\(/.test(ship), 'mapa: znacznik statku jest przesuwany i obracany');
  const chips = await page.$$eval('.chip', (c) => c.map((x) => x.hidden ? '' : x.textContent));
  ok(/17\s?\d{3} km/.test(chips[0]) && /Sueski/.test(chips[1]) && /Adeńska/.test(chips[2]), 'mapa: Gdynia → Singapur: km po szlaku, Kanał Sueski i strefy piratów (' + chips.join(' | ') + ')');
  await page.click('#mPan'); await page.waitForTimeout(400);
  const chips2 = await page.$$eval('.chip', (c) => c.map((x) => (x.hidden ? '(ukryty)' : x.textContent)));
  ok(/10\s?\d{3} km/.test(chips2[0]) && /Panamski/.test(chips2[1]) && chips2[2] === '(ukryty)', 'mapa: Nowy Jork → Los Angeles: Kanał Panamski, bez piratów (' + chips2.join(' | ') + ')');
  const vb = await page.$eval('#map', (m) => m.getAttribute('viewBox').split(' ').map(Number)); ok(vb[2] < 1000 && vb[2] > 100, 'mapa: kadr przybliża się do trasy (viewBox ' + vb.map((n) => Math.round(n)).join(' ') + ')');
  const land = await page.$eval('#map .land', (p) => p.getAttribute('d').length); ok(land > 20000 && land < 90000, 'lądy świata: ' + (land / 1024).toFixed(0) + ' KB ścieżki');

  // 6. film: leniwe ładowanie (źródło dopiero po zbliżeniu), brak autoodtwarzania poza widokiem
  await page.evaluate(() => document.getElementById('vwrap').scrollIntoView({ block: 'center' })); await page.waitForTimeout(1500);
  const v = await page.$eval('#vid', (v) => ({ src: v.currentSrc || v.querySelector('source').getAttribute('src'), muted: v.muted, loop: v.loop, poster: v.getAttribute('poster'), playsinline: v.hasAttribute('playsinline') }));
  ok(/assets\/film\.mp4$/.test(v.src) && v.muted && v.loop && v.playsinline && /poster\.jpg$/.test(v.poster), 'film: po zbliżeniu ładuje assets/film.mp4, wyciszony, w pętli, z plakatem', JSON.stringify(v));
  const steps = await page.$$eval('#pipe li', (l) => l.length); ok(steps === 5, '5 kroków od manewru do filmu');
  await page.waitForTimeout(3000); const act = await page.$$eval('#pipe li', (l) => l.findIndex((x) => x.classList.contains('on'))); ok(act >= 0, 'film: podświetla się kolejne kroki (aktywny ' + (act + 1) + ')');

  // 6b. niezobowiązująca wzmianka o realistyczniejszej wersji filmu (dwa kadry obok siebie)
  await page.evaluate(() => document.getElementById('realizm').scrollIntoView({ block: 'center' })); await page.waitForTimeout(1200);
  const rz = await page.$eval('#realizm', (e) => ({ h: e.querySelector('h3').textContent, imgs: [...e.querySelectorAll('img')].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, alt: i.alt.length, lazy: i.loading })), vis: getComputedStyle(e).opacity }));
  ok(/ulepszy.* do bardziej realistycznego/.test(rz.h) && rz.vis === '1', 'film: wzmianka „można ulepszyć do bardziej realistycznego” jest w sekcji i widoczna');
  ok(rz.imgs.length === 2 && rz.imgs[0].src === 'assets/poster.jpg' && rz.imgs[1].src === 'assets/realizm.webp' && rz.imgs.every((i) => i.ok && i.alt > 20 && i.lazy === 'lazy'), 'film: obok siebie kadr z gry i przykład realistyczny (wczytane, z opisami, leniwie)', JSON.stringify(rz.imgs));
  const rzSize = fs.statSync(path.join(DIST, 'assets/realizm.webp')).size; ok(rzSize < 160 * 1024, 'realizm.webp jest lekki (< 160 KB): ' + (rzSize / 1024).toFixed(0) + ' KB');

  // 7. odnośniki i obrazy
  const anchors = await page.$$eval('a[href^="#"]', (as) => as.map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.querySelector(h)));
  ok(anchors.length === 0, 'wszystkie odnośniki #sekcja wskazują istniejące sekcje', anchors.join(','));
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
  await page.waitForTimeout(800);
  const broken = await page.$$eval('img', (is) => is.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')));
  ok(broken.length === 0, 'wszystkie obrazy się wczytały', broken.join(','));
  const ext = await page.$$eval('a[href^="http"]', (as) => as.map((a) => ({ h: a.href, t: a.textContent.trim(), foot: !!a.closest('footer') })));
  ok(ext.every((e) => /github\.com\/TOlchawa\/kapitanat\/blob\/main\/docs\/eksport-do-filmu\.md$/.test(e.h)), 'jedyny odnośnik zewnętrzny to opis eksportu filmu (' + ext.length + ')', JSON.stringify(ext));
  ok(ext.every((e) => !e.foot) && !(await page.$('#ftSrc')), 'stopka nie ma odnośnika do repozytorium (schowany 2026-12-09)');
  ok(logs.filter((l) => !noise(l)).length === 0, 'brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon 390×844 i 360×640: bez przewijania w poziomie ================= */
for (const [w, h] of [[390, 844], [360, 640], [704, 285]]) {
  const { browser, page, logs } = await openPage({ w, h });
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  ok(ov.sw <= ov.iw + 1, w + '×' + h + ': brak przewijania w poziomie (' + ov.sw + ' ≤ ' + ov.iw + ')');
  const st = await page.$eval('#startMain', (a) => { const r = a.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, w: r.width, h: r.height }; });
  ok(st.top >= 0 && st.bottom <= h + (h < 400 ? 400 : 0) && st.w > 150 && st.h > 50, w + '×' + h + ': przycisk START jest duży (' + Math.round(st.w) + '×' + Math.round(st.h) + ') i ' + (h < 400 ? 'osiągalny' : 'widoczny bez przewijania'));
  if (w < 700) {
    await page.evaluate(() => { for (const id of ['mozliwosci', 'rejsy', 'film']) document.getElementById(id).scrollIntoView(); });
    const tabsOv = await page.$eval('.tabs', (t) => ({ sw: t.scrollWidth, cw: t.clientWidth, ox: getComputedStyle(t).overflowX })); ok(tabsOv.ox === 'auto' && tabsOv.sw > tabsOv.cw, w + ' px: zakładki to przewijany rząd');
    const mp = await page.$eval('#map', (m) => ({ w: m.clientWidth, h: m.clientHeight })); ok(mp.h / mp.w > 0.7, w + ' px: mapa rejsów jest wyższa niż na komputerze (' + mp.w + '×' + mp.h + ')');
  }
  ok(logs.filter((l) => !noise(l)).length === 0, w + '×' + h + ': brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= ograniczony ruch ================= */
{
  const { browser, page, logs } = await openPage({ w: 1440, h: 900, reduce: true });
  const h1 = await hash(page); await page.waitForTimeout(600); const h2 = await hash(page);
  ok(h1 === h2, 'prefers-reduced-motion: hero to nieruchomy kadr');
  const hasWake = await page.evaluate(() => { const cv = document.getElementById('heroCv'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 230 && d[i + 2] > 230) n++; return n; });
  ok(hasWake > 100, 'prefers-reduced-motion: kadr ma ślad piany i statek (' + hasWake + ' jasnych px)');
  const an = await page.$eval('.btn-start', (b) => getComputedStyle(b, '::before').animationName); ok(an === 'none', 'prefers-reduced-motion: pulsowanie przycisku START wyłączone');
  const rv = await page.$$eval('.rv', (e) => e.every((x) => getComputedStyle(x).opacity === '1')); ok(rv, 'prefers-reduced-motion: treść jest widoczna od razu (bez animacji pojawiania)');
  await page.evaluate(() => document.getElementById('rejsy').scrollIntoView()); await page.waitForTimeout(600);
  const o = await page.$eval('#rlayer .rdone', (p) => parseFloat(p.style.strokeDashoffset)); ok(o === 0, 'prefers-reduced-motion: trasa na mapie od razu cała');
  ok(logs.filter((l) => !noise(l)).length === 0, 'prefers-reduced-motion: brak błędów w konsoli', logs.join(' | '));
  await browser.close();
}


/* ================= wersje językowe (en, fr, de) i przełącznik ================= */
{
  const PLCH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/, PLW = /\b(jest|nie|się|dla|przez|oraz|przy|który|statek|statki|nabrzeż\w*|manewr\w*|zadani\w*|misj\w*|holownik\w*|pokaż|ukryj|zamknij)\b/i;
  const scanPl = (page) => page.evaluate(([a, b]) => {
    const PLCH = new RegExp(a), PLW = new RegExp(b, 'i'), out = [];
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) { if (/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) continue; out.push(n.nodeValue); }
    for (const el of document.body.querySelectorAll('*')) for (const k of ['title', 'aria-label', 'alt', 'placeholder']) { const v = el.getAttribute(k); if (v) out.push(v); }
    out.push(document.title); document.querySelectorAll('meta[name=description],meta[property^="og:"]').forEach((m) => out.push(m.content));
    return out.map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t && t !== 'Język / Language' && (PLCH.test(t) || PLW.test(t)));
  }, [PLCH.source, PLW.source]);
  const EXP = {
    en: { title: /^Kapitanat: guide a ship/, km: /along the route/, pir: /pirate zones/, h2: 'One mission, one chance at a clean maneuver', len: '8.5 m', nav: 'Features' },
    fr: { title: /^Kapitanat : conduisez un navire/, km: /sur la route/, pir: /zones de piraterie/, h2: 'Une mission, une seule chance de réussir une manœuvre propre', len: '8,5 m', nav: 'Fonctions' },
    de: { title: /^Kapitanat: Führe ein Schiff/, km: /auf der Route/, pir: /Piratenzonen/, h2: 'Ein Auftrag, eine Chance auf ein sauberes Manöver', len: '8,5 m', nav: 'Funktionen' },
  };
  for (const [lg, E] of Object.entries(EXP)) {
    const { browser, page, logs } = await openPage({ w: 1440, h: 900, lang: lg });
    const st = await page.evaluate(() => ({ lang: document.documentElement.lang, sel: document.getElementById('selLang').value, title: document.title, h2: document.querySelector('#gra h2').textContent, km: document.getElementById('cKm').textContent, pir: document.getElementById('cPir').textContent, len: document.querySelector('.ship [data-len="8.5"]').textContent, nav: document.querySelector('.nav nav a[href="#mozliwosci"]').textContent, starts: [...document.querySelectorAll('a.btn-start,a.btn-sm')].map((a) => a.getAttribute('href')), hudKn: document.querySelector('#hSpd small').textContent, shot: getComputedStyle(document.querySelector('.shot-note')).display, ranks: document.querySelectorAll('#ranks span').length, rank0: document.querySelector('#ranks span').textContent, rankT: document.querySelector('#ranks span').title }));
    ok(st.lang === lg && st.sel === lg, lg + ': <html lang> i przełącznik języka pokazują ' + lg, JSON.stringify([st.lang, st.sel]));
    ok(E.title.test(st.title), lg + ': tytuł karty przetłumaczony („' + st.title + '”)');
    ok(st.h2 === E.h2, lg + ': nagłówek sekcji przetłumaczony („' + st.h2 + '”)');
    ok(E.km.test(st.km), lg + ': licznik km na mapie w języku strony („' + st.km + '”)');
    ok(E.pir.test(st.pir) || st.pir === '', lg + ': chip stref piratów („' + st.pir + '”)');
    ok(st.len === E.len, lg + ': długość statku na drabinie z właściwym znakiem dziesiętnym („' + st.len + '”)');
    ok(st.nav === E.nav, lg + ': menu przetłumaczone („' + st.nav + '”)');
    ok(st.starts.every((h) => h === GAME_URL + '?lang=' + lg), lg + ': przyciski START niosą ?lang=' + lg, JSON.stringify(st.starts));
    ok(st.shot !== 'none', lg + ': notka o polskich zrzutach jest widoczna');
    ok(st.ranks === 12 && !PLCH.test(st.rank0) && /\d/.test(st.rankT) && !/Ranga/.test(st.rankT), lg + ': rangi i podpowiedzi przetłumaczone („' + st.rank0 + '”, „' + st.rankT + '”)');
    // przejrzyj całą stronę (zakładki ukryte też są w DOM)
    const left = await scanPl(page);
    ok(left.length === 0, lg + ': w drzewie DOM (tekst, title, aria-label, alt, meta) nie ma polskich resztek', JSON.stringify(left.slice(0, 6)));
    // druga trasa i najazd na tryb ograniczonego ruchu nie psują tekstów
    await page.click('#mPan'); await page.waitForTimeout(300);
    const pan = await page.evaluate(() => ({ km: document.getElementById('cKm').textContent, canal: document.getElementById('cCanal').textContent, pir: document.getElementById('cPir').hidden, lab: [...document.querySelectorAll('#rlayer text')].map((t) => t.textContent) }));
    ok(E.km.test(pan.km) && !/Kanał|Nowy Jork/.test(pan.canal + pan.lab.join()), lg + ': trasa Panama: nazwy kanału i portów przetłumaczone', JSON.stringify(pan));
    ok(logs.filter((l) => !noise(l)).length === 0, lg + ': brak błędów w konsoli', logs.join(' | '));
    await browser.close();
  }
  // przełącznik: wybór języka zapisuje się, przeładowuje stronę i zostaje po odświeżeniu; ?lang= też zapisuje wybór
  {
    const { browser, page, ctx } = await openPage({ w: 1440, h: 900, lang: 'pl-PL' });
    ok(await page.evaluate(() => document.documentElement.lang === 'pl' && document.title.startsWith('Kapitanat: poprowadź')), 'pl: domyślnie (przeglądarka po polsku) strona jest po polsku');
    await Promise.all([page.waitForLoadState('load'), page.selectOption('#selLang', 'de')]); await page.waitForTimeout(700);
    ok(await page.evaluate(() => document.documentElement.lang === 'de' && localStorage.getItem('kap.lang') === 'de' && document.getElementById('selLang').value === 'de'), 'przełącznik: wybór „DE” przeładował stronę po niemiecku i zapisał kap.lang');
    await page.reload(); await page.waitForTimeout(600);
    ok(await page.evaluate(() => document.documentElement.lang === 'de'), 'przełącznik: wybór zostaje po odświeżeniu (localStorage)');
    await page.goto(url + '?lang=fr'); await page.waitForTimeout(600);
    ok(await page.evaluate(() => document.documentElement.lang === 'fr' && localStorage.getItem('kap.lang') === 'fr'), '?lang=fr wybiera francuski i zapisuje wybór');
    await page.goto(url + '?lang=xx'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => document.documentElement.lang === 'fr'), 'nieznany ?lang=xx jest ignorowany (zostaje zapisany francuski)');
    await ctx.clearCookies(); await page.evaluate(() => localStorage.clear());
    await browser.close();
    const b2 = await openPage({ w: 1440, h: 900, lang: 'ja-JP' });
    ok(await b2.page.evaluate(() => document.documentElement.lang === 'en'), 'nieobsługiwany język przeglądarki (ja) → angielski');
    await b2.browser.close();
    const b3 = await openPage({ w: 1440, h: 900, lang: 'fr-CA' });
    ok(await b3.page.evaluate(() => document.documentElement.lang === 'fr'), 'fr-CA → francuski');
    await b3.browser.close();
  }
  // układ: pasek z przełącznikiem mieści się w każdej szerokości, w każdym języku (brak poziomego przewijania)
  for (const lg of ['pl-PL', 'en-GB', 'fr-FR', 'de-DE']) {
    for (const [w, h] of [[1440, 900], [1000, 700], [390, 800], [360, 654], [320, 640]]) {
      const { browser, page } = await openPage({ w, h, lang: lg });
      const m = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s), b = e.getBoundingClientRect(); return { l: b.left, r: b.right, w: b.width }; }; const nv = document.querySelector('.nav nav'); return { sw: document.documentElement.scrollWidth, vw: innerWidth, brand: r('.nav .brand'), sel: r('#selLang'), start: r('.nav .btn-sm'), nav: getComputedStyle(nv).display === 'none' ? null : r('.nav nav') }; });
      const seq = [m.brand, m.nav, m.sel, m.start].filter(Boolean);
      const fits = seq.every((b, i) => i === 0 || b.l >= seq[i - 1].r - 1) && m.start.r <= m.vw + 0.5;
      ok(m.sw <= m.vw && fits, lg + ' ' + w + '×' + h + ': pasek nawigacji (logo, menu, język, START) mieści się, strona bez poziomego przewijania', JSON.stringify(m));
      await browser.close();
    }
  }
}

/* ================= film w prawdziwym Chrome (kodek H.264), jeśli jest ================= */
if (fs.existsSync('/usr/bin/google-chrome')) {
  const { browser, page } = await openPage({ w: 1440, h: 900, chrome: true });
  await page.evaluate(() => document.getElementById('vwrap').scrollIntoView({ block: 'center' })); await page.waitForTimeout(3500);
  const pl = await page.$eval('#vid', (v) => ({ rs: v.readyState, t: v.currentTime, paused: v.paused, w: v.videoWidth, h: v.videoHeight, d: v.duration }));
  ok(pl.rs >= 2 && pl.w === 480 && pl.h === 832 && Math.abs(pl.d - 13.8) < 0.3, 'film: Chrome wczytał mp4 (' + pl.w + '×' + pl.h + ', ' + pl.d.toFixed(1) + ' s)', JSON.stringify(pl));
  ok(!pl.paused && pl.t > 0.5, 'film: odtwarza się samoczynnie w widoku (t = ' + pl.t.toFixed(1) + ' s)', JSON.stringify(pl));
  await page.evaluate(() => document.getElementById('gra').scrollIntoView()); await page.waitForTimeout(600);
  ok(await page.$eval('#vid', (v) => v.paused), 'film: zatrzymuje się, gdy wyjdzie z widoku');
  await browser.close();
} else console.log('(pominięto test odtwarzania: brak /usr/bin/google-chrome)');

async function $count(page, sel) { return (await page.$$(sel)).length; }
server.close();
console.log(bad ? '\n' + bad + ' BŁĘDÓW' : '\nWSZYSTKO OK');
process.exit(bad ? 1 : 0);
