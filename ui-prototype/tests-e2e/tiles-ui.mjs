// Mapa na cały ekran, a pasek u góry, przyrządy, predykcja i panel sterowania to półprzezroczyste kafelki, które można chować.
// Sprawdza: półprzezroczystość i rozmycie, klawisze T / Y / P / I i przyciski, zapamiętanie po odświeżeniu,
// kamerę (statek w wolnym obszarze, nie pod kafelkiem) i układ na telefonie (pion i poziom) bez nakładania się kafelków.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node tiles-ui.mjs
import { open } from './shot.mjs';

let fails = 0;
const ok = (name, cond, extra = '') => { console.log((cond ? 'OK   ' : 'FAIL ') + name + (extra && !cond ? '  ' + extra : '')); if (!cond) fails++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');

// Zdjęcie układu: prostokąty kafelków (null = niewidoczny), położenie statku na ekranie, zmienne CSS i stan.
const snap = (page) => page.evaluate(() => {
  const K = window.__kap, v = K.view, R = document.documentElement, dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom } : null; };
  const map = document.querySelector('#map').getBoundingClientRect(), s = K.app.s;
  const sx = ((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, sy = ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr;
  const css = (n) => parseFloat(R.style.getPropertyValue(n)) || 0;
  return {
    vw: innerWidth, vh: innerHeight, ds: { ...R.dataset }, scrollW: R.scrollWidth, ship: [sx, sy], oxT: v.oxT, oyT: v.oyT, free: v.free,
    hdrH: css('--hdr-h'), dockR: css('--dock-r'), dockB: css('--dock-b'), map: { x: map.x, y: map.y, w: map.width, h: map.height },
    tiles: { hdr: rect('.hdr'), panel: rect('.panel'), hud: rect('#hud'), pred: rect('#pred'), compass: rect('#compass'), zoom: rect('#zoomctl'), mapctl: rect('.mapctl'), berth: rect('#berth'), scale: rect('.scale') },
    btn: Object.fromEntries(['#btnAll', '#btnTop', '#btnHud', '#btnPanel'].map((q) => [q, document.querySelector(q).getAttribute('aria-pressed')])),
  };
});
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
const inside = (p, t) => t && p[0] >= t.x && p[0] <= t.r && p[1] >= t.y && p[1] <= t.b;
const overlaps = (S) => { const n = Object.keys(S.tiles).filter((k) => S.tiles[k]), out = []; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) if (inter(S.tiles[n[i]], S.tiles[n[j]])) out.push(n[i] + '×' + n[j]); return out; };
const covers = (S) => Object.keys(S.tiles).filter((k) => inside(S.ship, S.tiles[k]));
const shipInFree = (S) => S.ship[0] > 0 && S.ship[0] < S.vw - S.dockR + 1 && S.ship[1] > S.hdrH - 1 && S.ship[1] < S.vh - S.dockB + 1;
// Oko (sama mapa) stoi w grupie zoomu: w jednym rzędzie z + i − (po ich lewej), w pełnym interfejsie i w trybie samej mapy, w całości w oknie.
const eyeRow = (page) => page.evaluate(() => {
  const r = (q) => { const e = document.querySelector(q); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const eye = r('#btnAll'), zin = r('#btnZin'), zout = r('#btnZout');
  const row = !!(eye && zin && zout && Math.abs(eye.y - zin.y) < 1 && Math.abs(zin.y - zout.y) < 1 && eye.r <= zin.x + 1 && zin.r <= zout.x + 1);
  const inside = !!eye && eye.x >= 0 && eye.r <= innerWidth && eye.y >= 0 && eye.b <= innerHeight;
  return { eye, row, inside, inZoom: !!document.querySelector('#zoomctl #btnAll'), inMapctl: !!document.querySelector('.mapctl #btnAll'), slash: eye ? getComputedStyle(document.querySelector('#btnAll .eyeoff')).display : null, pressed: document.querySelector('#btnAll').getAttribute('aria-pressed') };
});
const alpha = (c) => { const m = /\/\s*([\d.]+)\s*\)/.exec(c) || /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(c); return m ? parseFloat(m[1]) : 1; };

/* ---------- komputer 1440 × 900 ---------- */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
  await page.waitForTimeout(1800);
  let S = await snap(page);
  ok('komputer: mapa zajmuje cały ekran', S.map.x === 0 && S.map.y === 0 && S.map.w === 1440 && S.map.h === 900, JSON.stringify(S.map));
  { const E = await eyeRow(page); ok('komputer: oko stoi w grupie zoomu obok + i −, w jednym rzędzie, a nie wśród przycisków mapy (pełny interfejs)', E.inZoom && !E.inMapctl && E.row && E.inside && E.slash === 'none' && E.pressed === 'false', JSON.stringify(E)); }
  ok('komputer: domyślnie pełny panel, pasek i przyrządy widoczne', S.ds.panel === 'full' && S.ds.top === 'on' && S.ds.hud === 'on' && S.ds.ui === 'full', JSON.stringify(S.ds));
  const look = await page.evaluate(() => { const g = (q) => { const c = getComputedStyle(document.querySelector(q)); return { bg: c.backgroundColor, bf: c.backdropFilter || c.webkitBackdropFilter }; }; return { hdr: g('.hdr'), panel: g('.panel'), hud: g('#hud') }; });
  ok('kafelki są półprzezroczyste i rozmywają mapę', ['hdr', 'panel', 'hud'].every((k) => alpha(look[k].bg) < 0.95 && alpha(look[k].bg) > 0.3 && /blur/.test(look[k].bf)), JSON.stringify(look));
  ok('kafelki leżą nad mapą (pasek zaczyna się wewnątrz mapy)', S.tiles.hdr.y >= S.map.y && S.tiles.hdr.b <= S.map.h && S.tiles.panel.r <= S.map.w);
  ok('statek w wolnym obszarze, nie pod kafelkiem', shipInFree(S) && covers(S).length === 0, JSON.stringify({ ship: S.ship, covers: covers(S) }));
  ok('kafelki się nie nakładają', overlaps(S).length === 0, overlaps(S).join(', '));
  ok('zmienne CSS: pasek i panel', S.hdrH === Math.ceil(S.tiles.hdr.b) && S.dockR > 300, `hdr=${S.hdrH} dockR=${S.dockR}`);
  const oxFull = S.oxT;

  // T: pasek u góry
  await page.keyboard.press('t'); await page.waitForTimeout(500); S = await snap(page);
  ok('T chowa pasek u góry', S.ds.top === 'off' && !S.tiles.hdr && S.hdrH === 0 && S.btn['#btnTop'] === 'false', JSON.stringify(S.ds));
  ok('po schowaniu paska wolny obszar rośnie od góry (kamera przesuwa statek)', S.oyT === 0, 'oyT=' + S.oyT);
  await page.click('#btnTop'); await page.waitForTimeout(400); S = await snap(page);
  ok('przycisk paska pokazuje go z powrotem', S.ds.top === 'on' && !!S.tiles.hdr && S.btn['#btnTop'] === 'true');
  // Y: przyrządy i predykcja
  await page.keyboard.press('y'); await page.waitForTimeout(300); S = await snap(page);
  ok('Y chowa przyrządy i tabelę predykcji', S.ds.hud === 'off' && !S.tiles.hud && !S.tiles.pred && S.btn['#btnHud'] === 'false', JSON.stringify(S.ds));
  await page.click('#btnHud'); await page.waitForTimeout(300); S = await snap(page);
  ok('przycisk przyrządów pokazuje je z powrotem', S.ds.hud === 'on' && !!S.tiles.hud && !!S.tiles.pred);
  // P: pełny → kompaktowy → ukryty → pełny
  await page.keyboard.press('p'); await page.waitForTimeout(900); S = await snap(page);
  ok('P: pełny → kompaktowy (wąski panel, kamera wraca bliżej środka)', S.ds.panel === 'compact' && S.tiles.panel.w < 200 && S.dockR < 200 && Math.abs(S.oxT) < Math.abs(oxFull), `panel=${S.ds.panel} w=${S.tiles.panel && S.tiles.panel.w} oxT=${S.oxT}`);
  ok('kompakt: statek w wolnym obszarze', shipInFree(S) && covers(S).length === 0, JSON.stringify({ ship: S.ship, covers: covers(S) }));
  await page.click('#btnPanel'); await page.waitForTimeout(900); S = await snap(page);
  ok('przycisk panelu: kompaktowy → ukryty (brak panelu, wolny cały ekran)', S.ds.panel === 'hidden' && !S.tiles.panel && S.dockR === 0 && Math.abs(S.oxT) < 60 && S.btn['#btnPanel'] === 'false', JSON.stringify({ ds: S.ds, dockR: S.dockR }));
  ok('bez panelu statek jest bliżej środka ekranu', Math.abs(S.ship[0] - 720) < 520 && covers(S).length === 0, 'ship=' + S.ship);
  await page.keyboard.press('p'); await page.waitForTimeout(900); S = await snap(page);
  ok('P: ukryty → pełny', S.ds.panel === 'full' && !!S.tiles.panel && S.tiles.panel.w > 300);

  // I: sama mapa
  await page.keyboard.press('i'); await page.waitForTimeout(900); S = await snap(page);
  ok('I: sama mapa, żaden kafelek nie jest widoczny', S.ds.ui === 'min' && !S.tiles.hdr && !S.tiles.panel && !S.tiles.hud && !S.tiles.pred && !S.tiles.berth, JSON.stringify(S.ds));
  ok('w trybie samej mapy kompas (północ i wiatr) zostaje w lewym górnym rogu i nie nachodzi na zoom ani przyciski mapy', !!S.tiles.compass && S.tiles.compass.x < 20 && S.tiles.compass.y < 20 && overlaps(S).length === 0, JSON.stringify({ c: S.tiles.compass, o: overlaps(S) }));
  await page.click('#compass'); await page.waitForTimeout(500); ok('w trybie samej mapy kompas nadal przełącza widok z mostka', (await page.evaluate(() => window.__kap.app.headUp)) === true);
  await page.click('#compass'); await page.waitForTimeout(500);
  ok('w trybie samej mapy zostają przyciski mapy z przyciskiem powrotu, a zoom stoi w samym rogu nad nimi', !!S.tiles.mapctl && !!S.tiles.zoom && S.btn['#btnAll'] === 'true' && S.tiles.zoom.y < 20 && S.tiles.zoom.r > 1400 && S.tiles.mapctl.y >= S.tiles.zoom.b - 1 && S.tiles.mapctl.r > 1400, JSON.stringify({ z: S.tiles.zoom, m: S.tiles.mapctl }));
  { const E = await eyeRow(page); ok('w trybie samej mapy oko nadal stoi obok + i −, jest wciśnięte i przekreślone', E.row && E.inside && E.pressed === 'true' && E.slash !== 'none', JSON.stringify(E)); }
  ok('w trybie samej mapy kamera nie zostawia pustego pasa', S.oxT === 0 && S.oyT === 0 && S.dockR === 0 && S.hdrH === 0, JSON.stringify({ ox: S.oxT, oy: S.oyT }));
  await page.click('#btnAll'); await page.waitForTimeout(900); S = await snap(page);
  ok('przycisk oka przywraca wszystkie kafelki', S.ds.ui === 'full' && !!S.tiles.hdr && !!S.tiles.panel && !!S.tiles.hud && S.btn['#btnAll'] === 'false');
  ok('po powrocie statek znów jest w wolnym obszarze', shipInFree(S) && covers(S).length === 0, JSON.stringify({ ship: S.ship, covers: covers(S) }));

  // zapamiętanie po odświeżeniu: pasek schowany, panel ukryty, przyrządy zostają
  await page.keyboard.press('t'); await page.keyboard.press('p'); await page.keyboard.press('p'); await page.waitForTimeout(300);
  const saved = await page.evaluate(() => ({ ui: localStorage.getItem('kap.ui'), panel: localStorage.getItem('kap.panel') }));
  ok('stan zapisany w pamięci przeglądarki', saved.panel === 'hidden' && JSON.parse(saved.ui).top === false && JSON.parse(saved.ui).hud === true, JSON.stringify(saved));
  await page.reload();
  await page.waitForFunction(() => window.__kap && window.__kap.app && window.__kap.app.s, null, { timeout: 15000 });
  await page.evaluate(() => window.__kap.closeWorld()); await page.waitForTimeout(1200);
  S = await snap(page);
  ok('po odświeżeniu: pasek schowany, panel ukryty, przyrządy widoczne', S.ds.top === 'off' && S.ds.panel === 'hidden' && S.ds.hud === 'on' && !S.tiles.hdr && !S.tiles.panel && !!S.tiles.hud, JSON.stringify(S.ds));
  ok('po odświeżeniu przyciski pokazują ten sam stan', S.btn['#btnTop'] === 'false' && S.btn['#btnPanel'] === 'false' && S.btn['#btnHud'] === 'true', JSON.stringify(S.btn));
  ok('komputer: brak błędów w konsoli', logs.filter((l) => !noise(l)).length === 0, logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ---------- ciemny motyw ---------- */
{
  const { browser, page } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'dark' });
  await page.waitForTimeout(1200);
  const look = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.hdr')); return { bg: c.backgroundColor, bf: c.backdropFilter }; });
  ok('ciemny motyw: kafelek jest półprzezroczysty', alpha(look.bg) < 0.95 && alpha(look.bg) > 0.3 && /blur/.test(look.bf), JSON.stringify(look));
  await browser.close();
}

// Statek tuż przy nabrzeżu w porcie szkoleniowym: pojawia się karta „Dobijanie” (najszersza nakładka na małym ekranie).
const nearBerth = (page) => page.evaluate(() => {
  const K = window.__kap, A = K.app; K.setPort('cw'); A.scen = 2; K.loadScenario();
  const bi = K.activeBerth(A.s), b = K.port.berths[bi], x0 = A.s.x, y0 = A.s.y;
  for (let f = 0; f <= 1; f += 0.02) { A.s.x = x0 + (b.mid[0] - x0) * f; A.s.y = y0 + (b.mid[1] - y0) * f; const bm = K.berthMetrics(A.ship, A.s, bi); if (bm.near && bm.gap < 200 && bm.gap > 20) return true; }
  return false;
});
const geom = (S) => JSON.stringify({ o: overlaps(S), ship: S.ship.map(Math.round), covers: covers(S), free: S.free });

/* ---------- telefon w pionie: 390 × 844 i rozmiar ekranu Galaxy w przeglądarce (360 × 654) ---------- */
for (const [w, h] of [[390, 844], [360, 654]]) {
  const T = `telefon pion ${w}×${h}`;
  const { browser, page, logs } = await open({ w, h, dsf: 2, scheme: 'light' });
  await page.waitForTimeout(1800);
  let S = await snap(page);
  ok(`${T}: mapa na cały ekran, bez poziomego przewijania`, S.map.w === w && S.map.h === h && S.scrollW <= w, JSON.stringify({ map: S.map, sw: S.scrollW }));
  ok(`${T}: domyślnie panel kompaktowy`, S.ds.panel === 'compact' && S.tiles.panel.w < 180, JSON.stringify(S.ds));
  ok(`${T}: pasek u góry w dwóch rzędach (≤ 100 px)`, S.tiles.hdr.h <= 100 && S.tiles.hdr.h >= 60, 'h=' + S.tiles.hdr.h);
  ok(`${T}: pasek mieści się w ekranie`, S.tiles.hdr.x >= 0 && S.tiles.hdr.r <= w, JSON.stringify(S.tiles.hdr));
  const small = await page.evaluate(() => [...document.querySelectorAll('.hdr button, .hdr select, .mapctl .btn, .zoomctl .btn')].filter((e) => e.offsetParent !== null).map((e) => { const b = e.getBoundingClientRect(); return { id: e.id || e.textContent.trim() || e.className, w: Math.round(b.width), h: Math.round(b.height) }; }).filter((b) => b.w < 24 || b.h < 28));
  ok(`${T}: przyciski mają co najmniej 24 × 28 px`, small.length === 0, JSON.stringify(small));
  const selv = await page.evaluate(() => ['#selShip', '#selLoad', '#selScen'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [Math.round(b.x), Math.round(b.right)]; }));
  { const E = await eyeRow(page); ok(`${T}: oko stoi obok + i − w jednym rzędzie, w oknie, co najmniej 28 × 28 px`, E.inZoom && E.row && E.inside && E.eye.w >= 28 && E.eye.h >= 28, JSON.stringify(E)); }
  ok(`${T}: trzy listy w jednym rzędzie, bez nakładania`, selv[0][1] <= selv[1][0] + 1 && selv[1][1] <= selv[2][0] + 1, JSON.stringify(selv));
  ok(`${T}: kafelki się nie nakładają, statek widać (kompakt)`, overlaps(S).length === 0 && shipInFree(S) && covers(S).length === 0, geom(S));

  await page.keyboard.press('p'); await page.waitForTimeout(1000); S = await snap(page);
  ok(`${T}: ukryty panel zwalnia mapę, nic się nie nakłada`, S.ds.panel === 'hidden' && !S.tiles.panel && S.dockR === 0 && overlaps(S).length === 0 && shipInFree(S) && covers(S).length === 0, geom(S));

  await page.keyboard.press('p'); await page.waitForTimeout(1200); S = await snap(page);
  ok(`${T}: pełny panel to arkusz u dołu (≤ 46% wysokości), statek nad nim`, S.ds.panel === 'full' && S.tiles.panel.w > w - 40 && S.tiles.panel.h <= h * 0.46 + 2 && S.tiles.panel.b > h - 24 && overlaps(S).length === 0 && S.ship[1] < S.tiles.panel.y && covers(S).length === 0, geom(S) + JSON.stringify(S.tiles.panel));

  await page.keyboard.press('y'); await page.waitForTimeout(900); S = await snap(page);
  ok(`${T}: bez przyrządów kompas i przyciski wędrują do góry, nic się nie nakłada`, !S.tiles.hud && !!S.tiles.compass && S.tiles.compass.y < 120 && overlaps(S).length === 0, JSON.stringify({ compass: S.tiles.compass, o: overlaps(S) }));
  await page.keyboard.press('y'); await page.keyboard.press('i'); await page.waitForTimeout(900); S = await snap(page);
  ok(`${T}: sama mapa, zoom w prawym górnym rogu, pod nim przyciski mapy, statek w ekranie`, S.ds.ui === 'min' && !!S.tiles.mapctl && !!S.tiles.zoom && S.tiles.zoom.r > w - 20 && S.tiles.zoom.y < 20 && S.tiles.mapctl.r > w - 20 && S.tiles.mapctl.y >= S.tiles.zoom.b - 1 && !overlaps(S).length && S.ship[0] > 0 && S.ship[0] < w && S.ship[1] > 0 && S.ship[1] < h, JSON.stringify({ m: S.tiles.mapctl, ship: S.ship }));
  { const E = await eyeRow(page); ok(`${T}: w trybie samej mapy oko nadal stoi obok + i −`, E.row && E.inside && E.pressed === 'true', JSON.stringify(E)); }
  ok(`${T}: w trybie samej mapy kompas zostaje w lewym górnym rogu`, !!S.tiles.compass && S.tiles.compass.x < 20 && S.tiles.compass.y < 20 && overlaps(S).length === 0, JSON.stringify({ c: S.tiles.compass, o: overlaps(S) }));
  await page.keyboard.press('i'); await page.keyboard.press('p'); await page.waitForTimeout(600);   // pełny → kompaktowy

  // karta dobijania przy nabrzeżu: nie wchodzi na statek, skalę ani przyciski
  ok(`${T}: statek ustawiony przy nabrzeżu`, await nearBerth(page));
  for (const mode of ['compact', 'hidden', 'full']) {
    await page.evaluate((m) => document.querySelector('#btnPanel') && null, mode);
    const cur = await page.evaluate(() => document.documentElement.dataset.panel);
    if (cur !== mode) { for (let i = 0; i < 3 && (await page.evaluate(() => document.documentElement.dataset.panel)) !== mode; i++) await page.keyboard.press('p'); }
    await page.waitForTimeout(1400); S = await snap(page);
    ok(`${T}, karta dobijania, panel ${mode}: karta widoczna, nic się nie nakłada, statek nie jest pod kafelkiem`, !!S.tiles.berth && overlaps(S).length === 0 && covers(S).length === 0 && shipInFree(S) && S.tiles.berth.r <= w && S.tiles.berth.b <= h, geom(S) + JSON.stringify(S.tiles.berth));
  }
  ok(`${T}: brak błędów w konsoli`, logs.filter((l) => !noise(l)).length === 0, logs.filter((l) => !noise(l)).join(' | '));
  await page.screenshot({ path: `t_phone_${w}x${h}.png` });
  await browser.close();
}

/* ---------- telefon w poziomie: 844 × 390 i rozmiar ekranu Galaxy w przeglądarce (704 × 285) ---------- */
for (const [w, h] of [[844, 390], [704, 285]]) {
  const T = `telefon poziom ${w}×${h}`;
  const { browser, page, logs } = await open({ w, h, dsf: 2, scheme: 'light' });
  await page.waitForTimeout(1800);
  let S = await snap(page);
  ok(`${T}: mapa na cały ekran, bez poziomego przewijania`, S.map.w === w && S.map.h === h && S.scrollW <= w, JSON.stringify({ map: S.map, sw: S.scrollW }));
  ok(`${T}: pasek w jednym rzędzie (≤ 56 px), domyślnie panel kompaktowy`, S.tiles.hdr.h <= 56 && S.ds.panel === 'compact', JSON.stringify({ h: S.tiles.hdr.h, ds: S.ds }));
  ok(`${T}: kafelki się nie nakładają, statek widać`, overlaps(S).length === 0 && shipInFree(S) && covers(S).length === 0, geom(S));
  const selv = await page.evaluate(() => ['#selShip', '#selLoad', '#selScen'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [Math.round(b.x), Math.round(b.right)]; }));
  ok(`${T}: listy nie nachodzą na siebie`, selv[0][1] <= selv[1][0] + 1 && selv[1][1] <= selv[2][0] + 1, JSON.stringify(selv));
  await page.screenshot({ path: `t_phone_${w}x${h}.png` });
  await page.keyboard.press('p'); await page.keyboard.press('p'); await page.waitForTimeout(1200); S = await snap(page);
  ok(`${T}: pełny panel po prawej, kafelki się nie nakładają, statek widać`, S.ds.panel === 'full' && S.tiles.panel.w > 300 && S.tiles.panel.r <= w && overlaps(S).length === 0 && shipInFree(S) && covers(S).length === 0, geom(S) + JSON.stringify(S.tiles.panel));
  await page.keyboard.press('p'); await page.waitForTimeout(500);   // pełny → kompaktowy
  ok(`${T}: statek ustawiony przy nabrzeżu`, await nearBerth(page));
  for (const mode of ['compact', 'hidden', 'full']) {
    for (let i = 0; i < 3 && (await page.evaluate(() => document.documentElement.dataset.panel)) !== mode; i++) await page.keyboard.press('p');
    await page.waitForTimeout(1400); S = await snap(page);
    ok(`${T}, karta dobijania, panel ${mode}: karta widoczna, nic się nie nakłada, statek nie jest pod kafelkiem`, !!S.tiles.berth && overlaps(S).length === 0 && covers(S).length === 0 && shipInFree(S), geom(S) + JSON.stringify(S.tiles.berth));
  }
  ok(`${T}: brak błędów w konsoli`, logs.filter((l) => !noise(l)).length === 0, logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(fails ? `\n${fails} niezaliczonych` : '\nWszystko zaliczone');
process.exit(fails ? 1 : 0);
