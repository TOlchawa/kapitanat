// Pomoc boczna na przyciskach dotykowych: ster dziobowy i holowniki (dziobowy, rufowy) w rzędach nad przyciskami maszyny, w prawym dolnym rogu mapy.
// Rząd = lewo / zerowanie z wartością / prawo, widoczny tylko dla urządzenia, które statek ma. Sprawdza układ (komputer, telefon pion 360×654 i poziom 704×285),
// dotknięcie (25 %), przytrzymanie (dociąga), zerowanie, dziennik próby, wszystkie statki oraz to, że karta dobijania stoi nad rzędami, gdy na nie wchodzi.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node assist-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const A = (page, fn, arg) => page.evaluate(fn, arg);
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; }, sel);
const center = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
const click = async (page, sel) => { const r = await rect(page, sel); const [x, y] = center(r); await page.mouse.click(x, y); };
// Scenariusz „Wejście do portu” startuje z prędkością podejścia, a przy niej pomoc boczna jest wygaszona (zob. assist-fade.mjs); ten test sprawdza okablowanie przycisków, więc zatrzymujemy statek
// i dajemy HUD-owi (co 70 ms) czas na przywrócenie rzędów.
const load = async (page, ship, port = 'cw', scen = 0, ld = 'laden') => {
  await page.evaluate(([ship, port, scen, ld]) => {
    const k = window.__kap; k.app.shipKey = ship; k.app.loading = ld; document.querySelector('#selShip').value = ship; k.setPort(port); k.app.scen = scen; k.loadScenario();
    k.app.s.u = 0; k.app.s.v = 0;
  }, [ship, port, scen, ld]);
  await page.waitForTimeout(160);
};
const vals = (page) => A(page, () => { const a = window.__kap.app; return { thr: a.thr, bow: a.tugBow, stern: a.tugStern }; });
const near = (a, b, e = 1.5) => Math.abs(a - b) <= e;

/* ================= komputer 1440×900: PCTC (ster dziobowy + dwa holowniki) ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'pctc', load: 'laden' });
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(600);
  ok(!(await rect(page, '#tugs')), 'komputer: bez trybu dotykowego nie ma rzędów pomocy bocznej (nie ma też przycisków maszyny)');
  await click(page, '#btnTouch'); await page.waitForTimeout(900);
  const R = {}; for (const s of ['#tugs', '#tgThr', '#tgBow', '#tgStern', '#aThrL', '#aThrM', '#aThrR', '#aBowL', '#aBowM', '#aBowR', '#aSternL', '#aSternM', '#aSternR', '#tAstern', '#tStop', '#tAhead', '#tLeft', '#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#pred', '#minimap']) R[s] = await rect(page, s);
  ok(['#tgThr', '#tgBow', '#tgStern'].every((s) => R[s]), 'komputer: widać trzy rzędy (ster dziobowy, holownik dziobowy, holownik rufowy)');
  ok(R['#tgThr'].b <= R['#tgBow'].y + 1 && R['#tgBow'].b <= R['#tgStern'].y + 1, 'komputer: kolejność od góry: ster dziobowy, holownik dziobowy, holownik rufowy');
  ok(R['#tgStern'].b <= R['#tAstern'].y && R['#tgStern'].b >= R['#tAstern'].y - 12, 'komputer: rzędy stoją tuż nad przyciskami maszyny (' + Math.round(R['#tAstern'].y - R['#tgStern'].b) + ' px odstępu)');
  ok(near(R['#aThrL'].x, R['#tAstern'].x) && near(R['#aThrR'].r, R['#tAhead'].r) && near(R['#aBowM'].x, R['#tStop'].x), 'komputer: rzędy mają szerokość i kolumny przycisków maszyny (prawy dolny róg)', JSON.stringify([R['#aThrL'].x, R['#tAstern'].x, R['#aThrR'].r, R['#tAhead'].r]));
  const six = ['#aThrL', '#aThrM', '#aThrR', '#aBowL', '#aBowM', '#aBowR', '#aSternL', '#aSternM', '#aSternR'];
  ok(six.every((s) => R[s].w >= 44 && R[s].h >= 32 && R[s].r <= 1440 && R[s].b <= 900), 'komputer: dziewięć przycisków, każdy ≥ 44×32 px i w oknie', JSON.stringify(six.map((s) => [Math.round(R[s].w), Math.round(R[s].h)])));
  ok(!['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#pred', '#minimap', '#tLeft'].some((s) => inter(R[s], R['#tugs'])), 'komputer: rzędy nie nachodzą na przyrządy, kompas, zoom, przyciski mapy, predykcję, skalę ani minimapę');
  const ds = await A(page, () => ({ ...document.documentElement.dataset }));
  ok(ds.panel === 'hidden', 'komputer: tryb dotykowy chowa panel, bo wszystko jest w przyciskach', JSON.stringify(ds));
  const bg = await A(page, () => [...document.querySelectorAll('.tbtn.ab')].map((b) => getComputedStyle(b).backgroundColor));
  const alpha = (c) => { const m = /\/\s*([\d.]+)\s*\)/.exec(c) || /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(c); return m ? parseFloat(m[1]) : 1; };
  ok(bg.length === 9 && bg.every((c) => alpha(c) < 0.6 && alpha(c) > 0.1), 'komputer: tło przycisków pomocy jest półprzezroczyste jak reszta: ' + bg[0]);

  // --- dotknięcie ---
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(400);
  let v = await vals(page);
  ok(v.thr === 0 && v.bow === 0 && v.stern === 0, 'start: wszystko wyzerowane');
  const txt = (id) => A(page, (id) => document.querySelector(id).textContent, id);
  await click(page, '#aBowL'); v = await vals(page);
  ok(v.bow === -0.25 && v.thr === 0 && v.stern === 0 && (await txt('#aBowV')) === 'L25', 'holownik dziobowy: dotknięcie „lewo” = −25 % (' + v.bow + ', ' + await txt('#aBowV') + ')');
  await click(page, '#aBowR'); await click(page, '#aBowR'); v = await vals(page);
  ok(v.bow === 0.25 && (await txt('#aBowV')) === 'P25', 'holownik dziobowy: dwa dotknięcia „prawo” → +25 % (' + v.bow + ')');
  ok((await A(page, () => document.querySelector('#bowSlider').value)) === '25' && /prawo/.test(await A(page, () => document.querySelector('#bowTxt').textContent)), 'holownik dziobowy: ten sam stan widać na suwaku panelu (25)');
  await click(page, '#aBowM'); v = await vals(page);
  ok(v.bow === 0 && (await txt('#aBowV')) === '0', 'holownik dziobowy: środek zeruje');
  await click(page, '#aSternR'); await click(page, '#aSternR'); await click(page, '#aSternR'); v = await vals(page);
  ok(v.stern === 0.75 && v.bow === 0 && (await txt('#aSternV')) === 'P75', 'holownik rufowy: trzy dotknięcia → +75 % (' + v.stern + ')');
  await click(page, '#aThrL'); v = await vals(page);
  ok(v.thr === -0.25 && (await txt('#aThrV')) === 'L25', 'ster dziobowy: dotknięcie „lewo” = −25 % (' + v.thr + ')');
  for (let i = 0; i < 6; i++) await click(page, '#aThrR');
  v = await vals(page); ok(v.thr === 1 && (await txt('#aThrV')) === 'P100', 'ster dziobowy: nastawa kończy się na 100 % (' + v.thr + ')');
  const aria = await A(page, () => ['#aThrL', '#aThrM', '#aBowR', '#aSternM'].map((q) => document.querySelector(q).getAttribute('aria-label')));
  ok(aria.every((t) => t && t.length > 8) && /Ster dziobowy/.test(aria[0]) && /zeruj/.test(aria[1]) && /Holownik dziobowy/.test(aria[2]) && /Holownik rufowy/.test(aria[3]), 'opisy przycisków (dla czytnika ekranu): ' + aria.join(' | '));
  // klawiatura i przyciski prowadzą do tego samego stanu
  await A(page, () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true })));
  v = await vals(page); ok(v.bow === -0.25 && (await txt('#aBowV')) === 'L25', 'klawisz Z (holownik dziobowy w lewo) odświeża przycisk: ' + await txt('#aBowV'));
  // dziennik próby
  const log = await A(page, () => window.__kap.app.run.log.map((e) => e.d + ':' + e.v));
  ok(log.includes('bow:-0.25') && log.includes('bow:0') && log.includes('stern:0.75') && log.includes('thr:1'), 'prestiż: zmiany z przycisków trafiają do dziennika próby (bow, stern, thr): ' + log.join(' '));

  // --- przytrzymanie dociąga ---
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(300);
  { const r = await rect(page, '#aThrR'); const [x, y] = center(r); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(1300); await page.mouse.up(); }
  v = await vals(page);
  ok(v.thr > 0.3 && v.thr <= 1, 'ster dziobowy: przytrzymanie „prawo” dociąga nastawę ponad pierwsze 25 % (' + v.thr + ')');
  const held = await A(page, () => !!document.querySelector('.tbtn.ab.held'));
  ok(!held, 'po puszczeniu przycisk nie zostaje wciśnięty');
  const v2 = await vals(page); await page.waitForTimeout(400); const v3 = await vals(page);
  ok(v2.thr === v3.thr, 'po puszczeniu nastawa stoi w miejscu');
  { const r = await rect(page, '#aThrM'); const [x, y] = center(r); await page.mouse.click(x, y); }
  ok((await vals(page)).thr === 0, 'środek po przytrzymaniu zeruje');

  // --- zmiana statku: rzędy widoczne tylko dla urządzeń, które statek ma ---
  const ships = await A(page, () => window.__kap.SHIP_LIST.map(([k]) => k));
  const bad2 = [];
  for (const k of ships) {
    for (const ld of ['laden', 'ballast']) {
      await load(page, k, 'cw', 0, ld);
      const e = await A(page, () => { const a = window.__kap.app, sh = a.ship, n = sh.spec.tug.n, vis = (q) => { const e = document.querySelector(q); return !!e && e.offsetParent !== null; };
        return { thr: sh.thrusterF > 0, bow: n > 1, stern: n >= 1, vthr: vis('#tgThr'), vbow: vis('#tgBow'), vstern: vis('#tgStern'), vall: vis('#tugs') }; });
      if (e.thr !== e.vthr || e.bow !== e.vbow || e.stern !== e.vstern || (e.thr || e.bow || e.stern) !== e.vall) bad2.push(k + '.' + ld + ' ' + JSON.stringify(e));
    }
  }
  ok(bad2.length === 0, `wszystkie statki (${ships.length} × 2): rzędy tylko dla steru dziobowego i holowników, które statek ma`, bad2.slice(0, 3).join(' | '));
  const none = [];
  for (const k of ['motorowka', 'kuterek', 'kuter', 'barka']) { await load(page, k); if (await rect(page, '#tugs')) none.push(k); }
  ok(none.length === 0, 'statki bez steru dziobowego i holowników (motorówka, kutry, barka): nie ma żadnych rzędów', none.join());
  // zmiana statku zeruje nastawy i przyciski
  await load(page, 'pctc', 'ham'); await click(page, '#aBowR'); await load(page, 'pctc', 'ham'); await page.waitForTimeout(200);
  ok((await txt('#aBowV')) === '0', 'po ponownym załadowaniu scenariusza przyciski pokazują 0');
  ok(logs.filter((l) => !noise(l)).length === 0, 'komputer: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await page.screenshot({ path: 'a_assist_desktop.png' });
  await browser.close();
}

/* ================= telefon w pionie 360×654 ================= */
{
  const { browser, page, logs } = await open({ w: 360, h: 654, dsf: 2, scheme: 'dark', ship: 'pctc', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(1500);
  const ds0 = await A(page, () => ({ ...document.documentElement.dataset }));
  ok(ds0.touch === 'on' && ds0.panel === 'hidden', 'telefon: tryb dotykowy włączony samoczynnie, panel schowany', JSON.stringify(ds0));
  const R = {}; for (const s of ['#tugs', '#tgThr', '#tgBow', '#tgStern', '#tLeft', '#tAstern', '#tAhead', '#touch', '#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap', '.hdr', '#aThrL', '#aThrR', '#aBowM']) R[s] = await rect(page, s);
  ok(R['#tugs'] && R['#tugs'].x >= 0 && R['#tugs'].r <= 360 && R['#tugs'].b <= R['#tAstern'].y, 'telefon: rzędy mieszczą się w 360 px i stoją nad przyciskami maszyny', JSON.stringify(R['#tugs']));
  ok(['#aThrL', '#aThrR', '#aBowM'].every((s) => R[s].w >= 44 && R[s].h >= 30), 'telefon: przyciski ≥ 44×30 px', JSON.stringify(['#aThrL', '#aBowM'].map((s) => [Math.round(R[s].w), Math.round(R[s].h)])));
  ok(['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap', '.hdr', '#tLeft'].every((s) => !inter(R[s], R['#tugs'])), 'telefon: rzędy nie nachodzą na przyrządy, kompas, zoom, przyciski mapy, skalę, minimapę, pasek ani blok steru');
  const [x, y] = center(R['#aBowM']); const [x2, y2] = center(R['#aSternL']  || R['#tgStern']);
  await page.touchscreen.tap(...center(R['#aThrR'])); await page.waitForTimeout(200);
  let v = await vals(page);
  ok(v.thr === 0.25, 'telefon: dotknięcie palcem „prawo” steru dziobowego = +25 % (' + v.thr + ')');
  await page.touchscreen.tap(x, y); await page.waitForTimeout(200); v = await vals(page);
  ok(v.thr === 0.25 && v.bow === 0, 'telefon: dotknięcie środka holownika dziobowego (zero) nie rusza steru dziobowego');
  // kamera zostawia statek poza blokiem przycisków
  const geo = await A(page, () => { const K = window.__kap, v = K.view, s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    return [((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr]; });
  ok(!(geo[0] > R['#tugs'].x && geo[0] < R['#tugs'].r && geo[1] > R['#tugs'].y && geo[1] < R['#tugs'].b), 'telefon: statek nie jest pod rzędami przycisków (' + geo.map(Math.round) + ')');
  await page.screenshot({ path: 'a_assist_360x654.png' });

  // karta dobijania stoi nad rzędami, gdy na nie wchodzi
  await load(page, 'pctc', 'cw', 2); await page.waitForTimeout(400);
  const near = await A(page, () => {
    const K = window.__kap, A = K.app, bi = K.activeBerth(A.s), b = K.port.berths[bi], x0 = A.s.x, y0 = A.s.y;
    for (let f = 0; f <= 1; f += 0.02) { A.s.x = x0 + (b.mid[0] - x0) * f; A.s.y = y0 + (b.mid[1] - y0) * f; const bm = K.berthMetrics(A.ship, A.s, bi); if (bm.near && bm.gap < 200 && bm.gap > 20) return true; }
    return false;
  });
  await page.waitForTimeout(1500);
  const b = await rect(page, '#berth'), tg = await rect(page, '#tugs'), t2 = await rect(page, '#touch');
  ok(near && b && tg && b.b <= tg.y + 1, 'telefon: karta dobijania stoi nad rzędami pomocy bocznej (' + (b && Math.round(b.b)) + ' ≤ ' + (tg && Math.round(tg.y)) + ')');
  const R2 = {}; for (const s of ['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap']) R2[s] = await rect(page, s);
  ok(['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap'].every((s) => !inter(R2[s], b) && !inter(R2[s], tg)), 'telefon: karta dobijania i rzędy nie nachodzą na przyrządy, kompas, zoom, przyciski mapy, skalę ani minimapę', JSON.stringify(['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap'].filter((s) => inter(R2[s], b) || inter(R2[s], tg))));
  const sh = await A(page, () => { const K = window.__kap, v = K.view, s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    return [((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr]; });
  ok(!(sh[0] > b.x && sh[0] < b.r && sh[1] > b.y && sh[1] < b.b) && sh[1] > R['.hdr'].b, 'telefon: statek nie jest pod kartą dobijania (' + sh.map(Math.round) + ')');
  await page.screenshot({ path: 'a_assist_360x654_berth.png' });
  // wyłączenie trybu dotykowego chowa rzędy; ponowne włączenie je przywraca
  await A(page, () => window.__kap.toggleTouch()); await page.waitForTimeout(500);
  ok(!(await rect(page, '#tugs')), 'telefon: po wyłączeniu trybu dotykowego rzędów nie ma');
  await A(page, () => window.__kap.toggleTouch()); await page.waitForTimeout(500);
  ok(!!(await rect(page, '#tugs')), 'telefon: po ponownym włączeniu rzędy wracają');
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon pion: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon w poziomie 704×285 ================= */
{
  const { browser, page, logs } = await open({ w: 704, h: 285, dsf: 2, scheme: 'dark', ship: 'pctc', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(1500);
  const R = {}; for (const s of ['#tugs', '#tgThr', '#tgStern', '#tLeft', '#tAstern', '#tAhead', '#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap', '.hdr', '#aThrL', '#aThrR']) R[s] = await rect(page, s);
  ok(R['#tugs'] && R['#tugs'].b <= R['#tAstern'].y && R['#tugs'].r <= R['#tAhead'].r + 1 && R['#tugs'].y > R['.hdr'].b, 'poziom: rzędy stoją nad przyciskami maszyny, pod paskiem, w oknie 704×285', JSON.stringify([R['#tugs'], R['.hdr'] && R['.hdr'].b]));
  ok(['#aThrL', '#aThrR'].every((s) => R[s].w >= 40 && R[s].h >= 28), 'poziom: przyciski ≥ 40×28 px', JSON.stringify(['#aThrL'].map((s) => [Math.round(R[s].w), Math.round(R[s].h)])));
  ok(['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap', '.hdr', '#tLeft'].every((s) => !inter(R[s], R['#tugs'])), 'poziom: rzędy nie nachodzą na przyrządy, kompas, zoom, przyciski mapy, skalę, minimapę, pasek ani blok steru', JSON.stringify(['#hud', '.mapctl', '#compass', '#zoomctl', '.scale', '#minimap', '.hdr', '#tLeft'].filter((s) => inter(R[s], R['#tugs']))));
  await page.touchscreen.tap(...center(R['#aThrL'])); await page.waitForTimeout(200);
  ok((await vals(page)).thr === -0.25, 'poziom: dotknięcie palcem działa');
  await page.screenshot({ path: 'a_assist_704x285.png' });
  // karta dobijania stoi w rzędzie przycisków (obok), więc nie przesuwa się nad rzędy
  await load(page, 'pctc', 'cw', 2); await page.waitForTimeout(400);
  await A(page, () => {
    const K = window.__kap, A = K.app, bi = K.activeBerth(A.s), b = K.port.berths[bi], x0 = A.s.x, y0 = A.s.y;
    for (let f = 0; f <= 1; f += 0.02) { A.s.x = x0 + (b.mid[0] - x0) * f; A.s.y = y0 + (b.mid[1] - y0) * f; const bm = K.berthMetrics(A.ship, A.s, bi); if (bm.near && bm.gap < 200 && bm.gap > 20) return true; }
    return false;
  });
  await page.waitForTimeout(1500);
  const b = await rect(page, '#berth'), tg = await rect(page, '#tugs'), tl = await rect(page, '#tLeft');
  // od 2026-12-12 karta stoi w lewej kolumnie nad blokiem steru (springi „bardziej po lewej i niżej”), a rzędy pomocy bocznej zostają przy maszynie po prawej
  ok(b && tg && tl && !inter(b, tg) && b.x < 20 && b.b <= tl.y + 1, 'poziom: karta dobijania stoi w lewej kolumnie nad blokiem steru i nie wchodzi na rzędy pomocy bocznej', JSON.stringify({ b, tg, tl }));
  ok(logs.filter((l2) => !noise(l2)).length === 0, 'telefon poziom: brak błędów w konsoli', logs.filter((l2) => !noise(l2)).join(' | '));
  await page.screenshot({ path: 'a_assist_704x285_berth.png' });
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
