// Małe statki: większy zoom, płynna nastawa obrotów (suwak, ±1 %, Shift + strzałki) i tryb dotykowy z półprzezroczystymi przyciskami
// (lewo, prosto, prawo, wstecz, stop, naprzód) nad mapą. Sprawdza też układ na telefonie (pion 360×654, poziom 704×285) i dziennik próby (prestiż).
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node touch-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

const load = (page, ship, port = 'cw', scen = 0) => page.evaluate(([ship, port, scen]) => {
  const k = window.__kap; k.app.shipKey = ship; k.app.loading = 'ballast'; document.querySelector('#selShip').value = ship; k.setPort(port); k.app.scen = scen; k.loadScenario();
}, [ship, port, scen]);
const A = (page, fn, arg) => page.evaluate(fn, arg);
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; }, sel);
const center = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
const click = async (page, sel) => { const r = await rect(page, sel); const [x, y] = center(r); await page.mouse.click(x, y); };
const key = (page, k, opt = {}) => page.evaluate(([k, opt]) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opt })), [k, opt]);
const state = (page) => page.evaluate(() => { const a = window.__kap.app; return { nu: a.nu, tel: a.tel, rud: a.rudder, rot: a.rotSet, mode: a.steerMode, log: a.run ? a.run.log.length : -1 }; });

/* ================= pulpit 1440×900: motorówka ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'motorowka', load: 'ballast' });
  await load(page, 'motorowka');
  await page.waitForTimeout(800);
  const R = () => A(page, () => ({ ...document.documentElement.dataset }));
  let ds = await R();
  ok(ds.touch === 'off' && !(await rect(page, '#touch')), 'pulpit: tryb dotykowy domyślnie wyłączony, przyciski niewidoczne', JSON.stringify(ds));

  // --- zoom małego statku ---
  const zoomAt = (page) => A(page, () => window.__kap.view.zoom / Math.min(devicePixelRatio, 2));
  const z0 = await zoomAt(page);
  // od 2026-12-02 kadr startowy obejmuje port (defaults-ui.mjs), więc mała łódź nie startuje już z dużym przybliżeniem, ale nie mniejsza niż 4 px
  const lenPx = z0 * 8.5;
  ok(lenPx >= 3.9 && lenPx < 450 && z0 <= 12, 'zoom: kadłub motorówki ma na ekranie ' + lenPx.toFixed(1) + ' px (' + z0.toFixed(2) + ' px/m), kadr startowy obejmuje port');
  for (let i = 0; i < 30; i++) await key(page, '+');
  const zMax = await zoomAt(page), mx = await A(page, () => window.__kap.maxZoomCss());
  ok(zMax >= 40 && near(zMax, mx, 0.01), 'zoom: motorówkę można przybliżyć do ' + zMax.toFixed(1) + ' px/m (limit ' + mx.toFixed(1) + ')');
  for (let i = 0; i < 40; i++) await key(page, '-');
  const zMin = await zoomAt(page);
  ok(zMin < 0.3, 'zoom: oddalenie nadal działa (' + zMin.toFixed(2) + ' px/m)');
  // przytrzymanie przycisku „+” przybliża płynnie (więcej niż jeden krok 1,3×)
  await A(page, () => { window.__kap.view.zoom = 1; });
  { const r = await rect(page, '#btnZin'); const [x, y] = center(r); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(1100); await page.mouse.up(); }
  const zHold = await zoomAt(page);
  ok(zHold > 1.3 * 1.2, 'zoom: przytrzymanie „+” przybliża serią (1 → ' + zHold.toFixed(2) + ')');
  const zClick = await (async () => { await A(page, () => { window.__kap.view.zoom = 1; }); await click(page, '#btnZin'); return zoomAt(page); })();
  ok(near(zClick, 1.3, 0.01), 'zoom: zwykłe kliknięcie to jeden krok 1,3× (' + zClick.toFixed(3) + ')');
  await A(page, () => window.__kap.loadScenario());
  // duży statek zostaje przy dawnym limicie
  await load(page, 'pctc'); await page.waitForTimeout(300);
  const mxBig = await A(page, () => window.__kap.maxZoomCss());
  ok(near(mxBig, 3.2, 1e-9), 'zoom: duży statek (PCTC) ma limit jak dawniej, 3,2 px/m (' + mxBig + ')');
  await load(page, 'kuter'); await page.waitForTimeout(300);
  const mxKut = await A(page, () => window.__kap.maxZoomCss());
  ok(mxKut > 8 && mxKut < mx, 'zoom: kuter ma pośredni limit (' + mxKut.toFixed(1) + ' px/m)');
  await load(page, 'motorowka'); await page.waitForTimeout(300);

  // --- płynna nastawa obrotów (suwak w panelu) ---
  await A(page, () => window.__kap.setTel(4));
  ok(await A(page, () => !!document.querySelector('#nuSlider') && !!document.querySelector('#nuMinus') && !!document.querySelector('#nuPlus')), 'obroty: panel ma suwak „Płynnie” i przyciski ±1');
  const slide = (pos) => A(page, (p) => { const s = document.querySelector('#nuSlider'); s.value = p; s.oninput(); return window.__kap.app.nu; }, pos);
  ok(near(await slide(500), 0.25), 'obroty: suwak w połowie = 25 % obrotów (skala kwadratowa)');
  ok(near(await slide(100), 0.01), 'obroty: suwak 10 % drogi = 1 % obrotów (gęsto przy zerze, dobijanie)');
  ok(near(await slide(-500), -0.25), 'obroty: suwak w lewo = wstecz');
  ok(near(await slide(1000), 1) && near(await slide(0), 0), 'obroty: skraje suwaka to 100 % i stop');
  await slide(300);
  let st = await state(page);
  ok(near(st.nu, 0.09) && st.tel === 4, 'obroty: wartość pośrednia 9 %, telegraf wskazuje najbliższy rząd (Stop, bo 0,09 bliżej 0 niż 0,25)', JSON.stringify(st));
  const txt = await A(page, () => document.querySelector('#nuTxt').textContent);
  ok(/9 %/.test(txt) && /kn/.test(txt), 'obroty: podpis pokazuje procent i prędkość w węzłach (' + txt + ')');
  const pressed = await A(page, () => [...document.querySelectorAll('.tele-row[aria-pressed="true"]')].length);
  ok(pressed === 0, 'obroty: między rzędami telegrafu żaden rząd nie jest zaznaczony');
  await A(page, () => window.__kap.setTel(6));
  ok(await A(page, () => document.querySelector('.tele-row[data-idx="6"]').getAttribute('aria-pressed') === 'true' && +document.querySelector('#nuSlider').value === Math.round(Math.sqrt(0.45) * 1000)), 'obroty: rząd telegrafu ustawia też suwak');
  await click(page, '#nuPlus'); st = await state(page);
  ok(near(st.nu, 0.46), 'obroty: przycisk +1 dodaje 1 % (0,45 → ' + st.nu + ')');
  await click(page, '#nuMinus'); await click(page, '#nuMinus'); st = await state(page);
  ok(near(st.nu, 0.44), 'obroty: przycisk −1 odejmuje 1 %');
  await key(page, 'ArrowUp', { shiftKey: true }); st = await state(page);
  ok(near(st.nu, 0.45) && st.tel === 6, 'obroty: Shift + ↑ = +1 %, rząd 6 znów zaznaczony');
  await key(page, 'ArrowUp'); st = await state(page);
  ok(near(st.nu, 0.65), 'obroty: ↑ przeskakuje do następnego rzędu telegrafu (0,65)');
  await slide(300); await key(page, 'ArrowUp'); st = await state(page);
  ok(near(st.nu, 0.25), 'obroty: ↑ ze środka między rzędami idzie do najbliższego wyższego (0,09 → 0,25)');
  await key(page, 'ArrowDown'); st = await state(page);
  ok(near(st.nu, 0), 'obroty: ↓ wraca do Stop');
  await key(page, 'ArrowDown'); await key(page, 'ArrowDown'); st = await state(page);
  ok(near(st.nu, -0.45), 'obroty: ↓ ↓ od Stop = Mała wstecz (' + st.nu + ')');
  // symulacja używa dokładnie zadanej wartości (nie rzędu telegrafu)
  await A(page, () => window.__kap.loadScenario()); await slide(300);
  const ctlNu = await A(page, () => window.__kap.makeCtl().nuCmd);
  ok(near(ctlNu, 0.09), 'obroty: sterowanie dla fizyki dostaje 0,09, a nie rząd telegrafu (' + ctlNu + ')');
  // przy 9 % obrotów motorówka ustala się na ok. 1 kn (0,09 × 12 kn), a przy 100 % na pełnej prędkości: prędkość rośnie liniowo
  const settle = (nu) => A(page, (nu) => { const K = window.__kap, a = K.app; K.loadScenario(); a.s.u = 0; a.s.v = 0; a.s.r = 0; a.s.nu = nu; K.setNu(nu); a.windSpd = 0; a.paused = false; a.timeScale = 1;
    const sh = a.ship, ctl = K.makeCtl(), s = K.cloneState(a.s); for (let i = 0; i < 60 * 240; i++) K.step(s, sh, ctl, K.env, 1 / 60); return s.u / 0.514444; }, nu);
  const k9 = await settle(0.09), k25 = await settle(0.25);
  ok(k9 > 0.5 && k9 < 1.6 && k25 > 2.2 && k25 < 3.8, 'obroty: 9 % → ' + k9.toFixed(2) + ' kn, 25 % → ' + k25.toFixed(2) + ' kn (dokładna nastawa daje wolniejszy ruch niż najwolniejszy rząd telegrafu)');

  // --- dziennik próby (prestiż) ---
  await A(page, () => window.__kap.loadScenario());
  const n0 = (await state(page)).log;
  await slide(200); await slide(300); await slide(400);
  const lg = await A(page, () => window.__kap.app.run.log.filter((e) => e.d === 'tel').length);
  ok((await state(page)).log > n0 && lg >= 3, 'prestiż: zmiany obrotów trafiają do dziennika próby (rec „tel”): ' + lg);

  // --- włączenie trybu dotykowego ---
  await key(page, 'p'); await key(page, 'p');                 // panel: pełny → kompaktowy → ukryty (zależnie od stanu)
  await click(page, '#btnTouch'); await page.waitForTimeout(900);
  ds = await R();
  ok(ds.touch === 'on' && ds.panel === 'hidden', 'dotyk: przycisk w kontrolkach mapy włącza tryb i chowa panel (motorówka nie ma holowników)', JSON.stringify(ds));
  ok(await A(page, () => document.querySelector('#btnTouch').getAttribute('aria-pressed') === 'true' && localStorage.getItem('kap.touch') === 'on'), 'dotyk: stan zapamiętany (kap.touch)');
  const ids = ['#tLeft', '#tMid', '#tRight', '#tAstern', '#tStop', '#tAhead'];
  const rs = {}; for (const i of ids) rs[i] = await rect(page, i);
  ok(ids.every((i) => rs[i] && rs[i].w >= 44 && rs[i].h >= 44 && rs[i].x >= 0 && rs[i].r <= 1440 && rs[i].b <= 900), 'dotyk: sześć przycisków, każdy ≥ 44×44 px i w oknie');
  ok(rs['#tRight'].r < rs['#tAstern'].x && rs['#tLeft'].x < rs['#tMid'].x, 'dotyk: ster po lewej, maszyna po prawej');
  const bg = await A(page, () => [...document.querySelectorAll('.tbtn')].map((b) => getComputedStyle(b).backgroundColor));
  const alpha = (c) => { const m = /\/\s*([\d.]+)\s*\)/.exec(c) || /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(c); return m ? parseFloat(m[1]) : 1; };
  ok(bg.every((c) => alpha(c) < 0.6 && alpha(c) > 0.1), 'dotyk: tło przycisków jest półprzezroczyste (mapa widoczna pod spodem): ' + bg[0]);
  const free = await A(page, () => window.__kap.view.free);
  ok(free && free[1] <= 900 - 60, 'dotyk: kamera zostawia pasek na przyciski (wolna wysokość ' + Math.round(free[1]) + ' z 900)');

  // --- ster przyciskami ---
  await A(page, () => window.__kap.setRudder(0));
  await click(page, '#tRight'); st = await state(page);
  ok(st.rud === 2, 'ster: „prawo” = +2° (krok dotykowy, nie 1° jak strzałki) (' + st.rud + ')');
  await click(page, '#tLeft'); await click(page, '#tLeft'); st = await state(page);
  ok(st.rud === -2, 'ster: „lewo” ×2 → −2°');
  ok(await A(page, () => document.querySelector('#tRud').textContent) === 'L 2°', 'ster: środkowy przycisk pokazuje nastawę (L 2°)');
  await click(page, '#tMid'); st = await state(page);
  ok(st.rud === 0 && (await A(page, () => document.querySelector('#tRud').textContent)) === '0°', 'ster: „prosto” zeruje ster');
  { const [x, y] = center(await rect(page, '#tRight')); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(1300); await page.mouse.up(); }
  st = await state(page);
  ok(st.rud >= 8 && st.rud <= 35, 'ster: przytrzymanie „prawo” serią przestawia ster dalej (' + st.rud + '°)');
  const r1 = st.rud; await page.waitForTimeout(500); st = await state(page);
  ok(st.rud === r1, 'ster: po puszczeniu przycisku ster przestaje się przestawiać');
  for (let i = 0; i < 30; i++) await click(page, '#tRight');
  st = await state(page); ok(st.rud === 35, 'ster: ogranicznik ±35° (' + st.rud + ')');
  await click(page, '#tMid');

  // --- maszyna przyciskami ---
  await click(page, '#tStop'); st = await state(page);
  ok(st.nu === 0 && (await A(page, () => document.querySelector('#tSpd').textContent)) === '0,0', 'maszyna: „stop” zeruje obroty');
  await click(page, '#tAhead'); st = await state(page);
  const kn1 = await A(page, (nu) => nu * window.__kap.app.ship.vD / 0.514444, st.nu);
  ok(st.nu > 0 && kn1 > 0.4 && kn1 < 0.6, 'maszyna: jedno dotknięcie „naprzód” ≈ +0,5 kn (' + kn1.toFixed(2) + ' kn, nu ' + st.nu + ')');
  await click(page, '#tAhead'); await click(page, '#tAhead'); st = await state(page);
  ok(st.nu > 0.1 && st.nu < 0.15, 'maszyna: trzy dotknięcia to ok. 1,5 kn (nu ' + st.nu + '), a nie skok o rząd telegrafu (0,25)');
  await A(page, () => window.__kap.setNu(0.02));
  await click(page, '#tAstern'); st = await state(page);
  ok(st.nu === 0, 'maszyna: „wstecz” z małych obrotów naprzód zatrzymuje się na stop, nie wskakuje od razu na wstecz');
  await click(page, '#tAstern'); st = await state(page);
  ok(st.nu < 0 && st.nu > -0.1, 'maszyna: drugie „wstecz” rusza wstecz (' + st.nu + ')');
  ok((await A(page, () => document.querySelector('#tSpd').textContent)).startsWith('−'), 'maszyna: odczyt prędkości ze znakiem minus wstecz');
  await click(page, '#tStop');
  { const [x, y] = center(await rect(page, '#tAhead')); await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up(); }
  st = await state(page);
  ok(st.nu > 0.15 && st.nu <= 1, 'maszyna: przytrzymanie „naprzód” podnosi obroty serią (' + st.nu + ')');
  await click(page, '#tStop'); await click(page, '#tStop');
  // dziennik próby: przyciski mają ten sam efekt co suwaki, wpisy mają urządzenia tel i rud
  const devs = await A(page, () => [...new Set(window.__kap.app.run.log.map((e) => e.d))]);
  ok(devs.includes('tel') && devs.includes('rud'), 'prestiż: przyciski zapisują się w dzienniku próby (' + devs.join(', ') + ')');
  // klawisz K wyłącza i włącza
  await key(page, 'k'); ds = await R(); const off = ds.touch === 'off' && !(await rect(page, '#touch'));
  await key(page, 'k'); ds = await R();
  ok(off && ds.touch === 'on', 'dotyk: klawisz K przełącza tryb');
  // odświeżenie: tryb zostaje włączony
  await page.reload(); await page.waitForFunction(() => window.__kap && window.__kap.app && window.__kap.app.s, null, { timeout: 15000 }); await page.evaluate(() => window.__kap.closeWorld()); await page.waitForTimeout(600);
  ok((await R()).touch === 'on' && !!(await rect(page, '#tLeft')), 'dotyk: po odświeżeniu strony tryb zostaje włączony');
  await page.screenshot({ path: 't_touch_desktop.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, 'pulpit: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= barka (ROT) i statek z holownikami ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'barka', load: 'ballast' });
  await load(page, 'barka', 'ham');
  await page.waitForTimeout(500);
  await click(page, '#btnTouch'); await page.waitForTimeout(500);
  let st = await state(page);
  ok(st.mode === 'rot', 'barka: tryb ROT');
  await click(page, '#tRight'); st = await state(page);
  ok(st.rot === 5 && st.rud === 0, 'barka: „prawo” zadaje zwrot +5°/min (dźwignia ROT), a nie kąt steru (' + st.rot + ')');
  ok((await A(page, () => document.querySelector('#tRud').textContent)) === 'P 5', 'barka: środkowy przycisk pokazuje zwrot (P 5)');
  ok(/Zwrot/.test(await A(page, () => document.querySelector('#tRight').getAttribute('aria-label'))), 'barka: opis przycisku mówi o zwrocie');
  await click(page, '#tMid'); st = await state(page); ok(st.rot === 0, 'barka: „prosto” zeruje zwrot');
  await load(page, 'pctc', 'ham'); await page.waitForTimeout(300);
  await page.keyboard.press('k'); await page.keyboard.press('k'); await page.waitForTimeout(300);   // wyłącz i włącz: holowniki i ster dziobowy mają własne przyciski, więc panel też znika
  const ds = await A(page, () => ({ ...document.documentElement.dataset }));
  ok(ds.touch === 'on' && ds.panel === 'hidden', 'dotyk: statek z holownikami i sterem dziobowym też chowa panel (mają własne rzędy przycisków nad maszyną, zob. assist-ui.mjs)', JSON.stringify(ds));
  await page.keyboard.press('p'); await page.keyboard.press('p'); await page.waitForTimeout(500);   // ukryty → pełny → kompaktowy: panel ręcznie otwarty stoi nad przyciskami i rzędami pomocy bocznej
  const pn = await rect(page, '.panel'), tb = await rect(page, '#tAhead'), tg = await rect(page, '#tugs');
  ok(pn && tb && tg && pn.b <= tg.y + 1 && pn.b <= tb.y + 1, 'dotyk: panel otwarty ręcznie stoi nad rzędami pomocy bocznej (' + Math.round(pn.b) + ' ≤ ' + Math.round(tg.y) + ')');
  ok(logs.filter((l) => !noise(l)).length === 0, 'barka: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon: pion 360×654 z dotykiem, tryb włączony domyślnie ================= */
{
  const { browser, page, logs } = await open({ w: 360, h: 654, dsf: 2, scheme: 'dark', ship: 'motorowka', load: 'ballast', ctxOptions: { hasTouch: true, isMobile: true } });
  await load(page, 'motorowka'); await page.waitForTimeout(1200);
  const ds0 = await A(page, () => ({ ...document.documentElement.dataset, coarse: matchMedia('(pointer:coarse)').matches }));
  ok(ds0.coarse && ds0.touch === 'on' && ds0.panel === 'hidden', 'telefon: ekran dotykowy przy pierwszym wejściu włącza tryb dotykowy i chowa panel (motorówka bez holowników)', JSON.stringify(ds0));
  const R = {}; for (const s of ['#tLeft', '#tMid', '#tRight', '#tAstern', '#tStop', '#tAhead', '#touch', '#hud', '.mapctl', '#compass', '.scale', '.hdr']) R[s] = await rect(page, s);
  const six = ['#tLeft', '#tMid', '#tRight', '#tAstern', '#tStop', '#tAhead'];
  ok(six.every((s) => R[s] && R[s].w >= 44 && R[s].x >= 0 && R[s].r <= 360 && R[s].b <= 654), 'telefon: sześć przycisków mieści się w 360 px, każdy ≥ 44 px', JSON.stringify(six.map((s) => R[s] && [Math.round(R[s].x), Math.round(R[s].r)])));
  ok(R['#tRight'].r < R['#tAstern'].x, 'telefon: blok steru i blok maszyny się nie stykają');
  ok(!['#hud', '.mapctl', '#compass', '.scale', '.hdr'].some((s) => R[s] && six.some((q) => inter(R[s], R[q]))), 'telefon: przyciski nie nachodzą na przyrządy, kompas, przyciski mapy, skalę ani pasek');
  const geo = await A(page, () => { const K = window.__kap, v = K.view, s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    return { ship: [((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr], free: v.free, oyT: v.oyT }; });
  ok(geo.ship[1] < R['#touch'].y - 4 && geo.ship[1] > R['.hdr'].b, 'telefon: statek jest nad przyciskami i pod paskiem (y ' + Math.round(geo.ship[1]) + ')');
  // dotyk palcem (zdarzenia dotykowe, nie mysz)
  await A(page, () => window.__kap.setRudder(0));
  const [x, y] = center(R['#tRight']); await page.touchscreen.tap(x, y); await page.waitForTimeout(200);
  let st = await state(page);
  ok(st.rud === 2, 'telefon: dotknięcie palcem „prawo” przestawia ster o 2° (' + st.rud + ')');
  { const [x2, y2] = center(R['#tAhead']); await page.touchscreen.tap(x2, y2); await page.waitForTimeout(200); st = await state(page); }
  ok(st.nu > 0, 'telefon: dotknięcie „naprzód” zmienia obroty (' + st.nu + ')');
  // przeciągnięcie palcem po mapie (przesuwanie) nadal działa obok przycisków i nie dotyka steru
  const rud0 = (await state(page)).rud;
  await page.screenshot({ path: 't_touch_360x654.png' });
  // karta dobijania nad przyciskami
  await load(page, 'kuter', 'cw', 2); await page.waitForTimeout(1500);
  const b = await rect(page, '#berth'), tp = await rect(page, '#touch'), hud = await rect(page, '#hud'), mc = await rect(page, '.mapctl'), sc = await rect(page, '.scale');
  ok(b && tp && b.b <= tp.y + 1, 'telefon: karta dobijania stoi nad przyciskami (' + (b && Math.round(b.b)) + ' ≤ ' + (tp && Math.round(tp.y)) + ')');
  ok(![hud, mc, sc].some((e) => inter(b, e)) && !inter(b, await rect(page, '#compass')), 'telefon: karta dobijania nie nachodzi na przyrządy, przyciski mapy ani skalę');
  const sh = await A(page, () => { const K = window.__kap, v = K.view, s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    return [((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr]; });
  ok(!(sh[0] > b.x && sh[0] < b.r && sh[1] > b.y && sh[1] < b.b), 'telefon: statek nie jest pod kartą dobijania');
  await page.screenshot({ path: 't_touch_360x654_berth.png' });
  // wyłączenie: wolna wysokość rośnie, panel wraca do stanu zapamiętanego
  const f1 = await A(page, () => window.__kap.view.free[1]);
  await page.evaluate(() => window.__kap.toggleTouch()); await page.waitForTimeout(900);
  const f2 = await A(page, () => window.__kap.view.free[1]);
  ok(!(await rect(page, '#touch')) && f2 > f1, 'telefon: wyłączenie trybu oddaje mapie pasek przycisków (' + Math.round(f1) + ' → ' + Math.round(f2) + ' px)');
  ok(await A(page, () => localStorage.getItem('kap.touch')) === 'off', 'telefon: wyłączenie zapamiętane (kap.touch = off), więc kolejne wejście nie włącza go samo');
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon pion: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= telefon: poziom 704×285 ================= */
{
  const { browser, page, logs } = await open({ w: 704, h: 285, dsf: 2, scheme: 'dark', ship: 'kuter', load: 'ballast', ctxOptions: { hasTouch: true, isMobile: true } });
  await load(page, 'kuter', 'cw', 2); await page.waitForTimeout(1800);
  const R = {}; for (const s of ['#tLeft', '#tMid', '#tRight', '#tAstern', '#tStop', '#tAhead', '.mapctl', '#compass', '#hud', '#berth', '.hdr', '.scale']) R[s] = await rect(page, s);
  const six = ['#tLeft', '#tMid', '#tRight', '#tAstern', '#tStop', '#tAhead'];
  ok(six.every((s) => R[s] && R[s].w >= 40 && R[s].x >= 0 && R[s].r <= 704 && R[s].b <= 285), 'poziom: sześć przycisków w oknie 704×285, każdy ≥ 40 px');
  ok(!six.some((q) => inter(R['.mapctl'], R[q]) || inter(R['#compass'], R[q]) || inter(R['#hud'], R[q])), 'poziom: przyciski nie wchodzą pod kolumnę kompasu i przycisków mapy ani pod przyrządy');
  // od 2026-12-12 (prośba „springi bardziej po lewej i niżej”): karta stoi w lewej kolumnie, pod przyrządami i nad lewym blokiem sterowania; środek ekranu zostaje dla statku
  ok(R['#berth'] && R['#berth'].x < 20 && R['#berth'].b <= R['#tLeft'].y + 1 && R['#berth'].y >= R['#hud'].b - 1 && R['#berth'].r <= 280, 'poziom: karta dobijania stoi w lewej kolumnie, pod przyrządami i nad blokiem steru', JSON.stringify({ b: R['#berth'], hud: R['#hud'], l: R['#tLeft'] }));
  ok(!six.some((q) => inter(R['#berth'], R[q])), 'poziom: karta dobijania nie nachodzi na przyciski');
  ok(!inter(R['#berth'], R['.mapctl']) && !inter(R['#berth'], R['#hud']), 'poziom: karta dobijania nie nachodzi na przyrządy i przyciski mapy');
  const sh = await A(page, () => { const K = window.__kap, v = K.view, s = K.app.s, map = document.querySelector('#map').getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
    return [((s.y - v.cx) * v.zoom + map.width * dpr / 2 + v.ox) / dpr, ((-s.x - v.cy) * v.zoom + map.height * dpr / 2 + v.oy) / dpr]; });
  const b = R['#berth'], inside = (e) => e && sh[0] > e.x && sh[0] < e.r && sh[1] > e.y && sh[1] < e.b;
  ok(!inside(b) && !inside(R['#hud']) && !six.some((q) => inside(R[q])), 'poziom: statek nie jest pod kartą, przyrządami ani przyciskami (' + Math.round(sh[0]) + ', ' + Math.round(sh[1]) + ')');
  await page.screenshot({ path: 't_touch_704x285_berth.png' });
  // krótki ekran: nawet bez karty dobijania przyciski nie wchodzą na prawą kolumnę
  await load(page, 'kuter', 'cw', 0); await page.waitForTimeout(900);
  const q = {}; for (const s of ['#tAhead', '.mapctl']) q[s] = await rect(page, s);
  ok(!inter(q['#tAhead'], q['.mapctl']), 'poziom: „naprzód” nie wchodzi pod przyciski mapy');
  ok(logs.filter((l) => !noise(l)).length === 0, 'telefon poziom: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
