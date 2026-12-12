// Minimapa: półprzezroczysty kafelek z całym obszarem portu (woda, ląd, nabrzeża), statkiem, konturem predykcji, celem zadania i kadrem głównej mapy.
// Sprawdza piksele canvasu (pozycja statku, tor predykcji, cel, kadr z kamery Phasera), chowanie (×, przycisk przy mapie, klawisz O, tryb samej mapy), pamięć wyboru,
// przesuwanie mapy dotknięciem minimapy, układ na pulpicie i telefonie (pion 390×844, poziom 704×285) oraz wszystkie porty.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node minimap-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource') || l.includes('willReadFrequently');   // ostrzeżenie Chromium o wielokrotnym getImageData w samym teście, nie w grze
const rect = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 ? { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; }, sel);
const inter = (a, b) => a && b && Math.min(a.r, b.r) - Math.max(a.x, b.x) > 2 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 2;
const load = (page, ship, port, scen, wind = 6) => page.evaluate(([ship, port, scen, wind]) => {
  const K = window.__kap, A = K.app; A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship; K.setPort(port); A.scen = scen; K.loadScenario(); A.paused = false; A.windSpd = wind;
}, [ship, port, scen, wind]);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { window.__kap.updateMinimap(); r(); }))));
// kolor z CSS (#rrggbb) → [r,g,b]
const cssRgb = (page, name) => page.evaluate((n) => { const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); const m = /^#([0-9a-f]{6})$/i.exec(v); if (m) { const x = parseInt(m[1], 16); return [x >> 16, (x >> 8) & 255, x & 255]; } const e = document.createElement('span'); e.style.color = v; document.body.appendChild(e); const c = getComputedStyle(e).color.match(/\d+/g).map(Number); e.remove(); return c.slice(0, 3); }, name);
// czy w okolicy punktu (px CSS minimapy, promień r) jest piksel bliski danemu kolorowi
const near = (page, x, y, rgb, r = 3, tol = 40) => page.evaluate(([x, y, rgb, r, tol]) => {
  const cv = document.querySelector('#mmCv'), c = cv.getContext('2d'), d = window.__kap.dpr, X0 = Math.max(0, Math.round((x - r) * d)), Y0 = Math.max(0, Math.round((y - r) * d)), W = Math.min(cv.width - X0, Math.round(2 * r * d) + 1), H = Math.min(cv.height - Y0, Math.round(2 * r * d) + 1);
  if (W <= 0 || H <= 0) return false;
  const px = c.getImageData(X0, Y0, W, H).data;
  for (let i = 0; i < px.length; i += 4) if (Math.abs(px[i] - rgb[0]) + Math.abs(px[i + 1] - rgb[1]) + Math.abs(px[i + 2] - rgb[2]) <= tol && px[i + 3] > 200) return true;
  return false;
}, [x, y, rgb, r, tol]);
// pozycja znacznika statku: rzeczywista, ale w ramce 7 px od krawędzi (tak rysuje go gra)
const mm = (page) => page.evaluate(() => { const M = window.__kap.MM, A = window.__kap.app, cl = (v, m) => Math.max(7, Math.min(m - 7, v)); return { w: M.w, h: M.h, k: M.k, nc: M.nc, ec: M.ec, rx: M.w / 2 + (A.s.y - M.ec) * M.k, ry: M.h / 2 - (A.s.x - M.nc) * M.k, sx: cl(M.w / 2 + (A.s.y - M.ec) * M.k, M.w), sy: cl(M.h / 2 - (A.s.x - M.nc) * M.k, M.h) }; });
const colorCount = (page) => page.evaluate(() => { const cv = document.querySelector('#mmCv'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, set = new Set(); for (let i = 0; i < d.length; i += 4 * 7) set.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return set.size; });

/* ================= pulpit 1440×900 ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden' });
  await load(page, 'kuter', 'cw', 3, 6);                        // wyjście z portu: cel to zielona linia na morzu
  await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); K.setRudder(10); for (let i = 0; i < 150; i++) K.advance(0.1); });
  await page.waitForTimeout(500); await frame(page);
  const box = await rect(page, '#minimap'), hud = await rect(page, '#hud');
  ok(!!box && box.w >= 150 && box.h >= 100, 'pulpit: minimapa widoczna (' + (box ? Math.round(box.w) + '×' + Math.round(box.h) : 'brak') + ' px)');
  ok(box && hud && !inter(box, hud) && box.y >= hud.b - 1, 'pulpit: minimapa stoi pod przyrządami, nie nakłada się na nie');
  const cv = await page.evaluate(() => { const c = document.querySelector('#mmCv'); return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, d: window.__kap.dpr }; });
  ok(cv.w === Math.round(cv.cw * cv.d) && cv.h === Math.round(cv.ch * cv.d), 'canvas ma rozdzielczość ekranu (' + cv.w + '×' + cv.h + ')');
  ok((await colorCount(page)) >= 6, 'minimapa nie jest pusta: woda, ląd, nabrzeża, statek, tor');
  const accent = await cssRgb(page, '--accent'), predict = await cssRgb(page, '--predict'), stbd = await cssRgb(page, '--stbd');
  let g = await mm(page);
  ok(await near(page, g.sx, g.sy, accent, 3, 60), 'znacznik statku jest tam, gdzie statek (' + g.sx.toFixed(1) + ', ' + g.sy.toFixed(1) + ')');
  // obszar minimapy obejmuje cel zadania: linia wyjścia leży ponad 3 km od kadru portu, a mimo to jest na minimapie
  const gt = await page.evaluate(() => { const m = window.__kap.app.mission, M = window.__kap.MM, pt = (q) => [M.w / 2 + (q[1] - M.ec) * M.k, M.h / 2 - (q[0] - M.nc) * M.k]; const a = pt(m.gate[0]), b = pt(m.gate[1]); return { type: m.type, a, b, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: M.w, h: M.h }; });
  ok(gt.type === 'gate' && gt.a[0] >= 0 && gt.b[0] <= gt.w && gt.a[1] >= 0 && gt.a[1] <= gt.h, 'cel „wyjście” mieści się w obszarze minimapy', JSON.stringify(gt));
  ok(await near(page, gt.x, gt.y, stbd, 3, 60), 'cel zadania „wyjście” (zielona linia) jest narysowany na minimapie');
  // tor predykcji (wejście do portu, statek w ruchu): punkt toru oddalony od statku o więcej niż 10 px, w granicach canvasu, ma kolor predykcji
  await load(page, 'kuter', 'cw', 0, 4); await page.waitForTimeout(800); await frame(page);
  const pp = await page.evaluate(() => {
    const P = window.__kap.app.pred, M = window.__kap.MM, s = window.__kap.app.s, px = (q) => [M.w / 2 + (q.y - M.ec) * M.k, M.h / 2 - (q.x - M.nc) * M.k], s0 = px({ x: s.x, y: s.y });
    for (let i = 20; i < P.path.length; i += 5) { const [x, y] = px(P.path[i]); if (x > 4 && x < M.w - 4 && y > 4 && y < M.h - 4 && Math.hypot(x - s0[0], y - s0[1]) > 10) return [x, y, i]; }
    return null;
  });
  ok(!!pp && await near(page, pp[0], pp[1], predict, 4, 80), 'tor predykcji jest narysowany (punkt ' + (pp ? pp[2] : '-') + ' s)', JSON.stringify(pp));
  g = await mm(page);
  ok(await near(page, g.sx, g.sy, accent, 3, 60), 'wejście do portu: znacznik statku jest tam, gdzie statek (' + g.sx.toFixed(1) + ', ' + g.sy.toFixed(1) + ')');
  await page.screenshot({ path: 'mm_desk.png' });

  // statek w środku obszaru: znacznik idzie za nim; daleko poza portem znacznik przykleja się do rogu i jest przygaszony
  const moveTo = async (fe, fn) => { await page.evaluate(([fe, fn]) => { const A = window.__kap.app, M = window.__kap.MM; A.s.y = M.ec + fe * M.w / 2 / M.k; A.s.x = M.nc + fn * M.h / 2 / M.k; }, [fe, fn]); await frame(page); };
  await moveTo(0.4, 0.3); g = await mm(page);
  ok(Math.abs(g.rx - g.sx) < 0.01 && Math.abs(g.ry - g.sy) < 0.01 && await near(page, g.sx, g.sy, accent, 3, 60), 'po przesunięciu statku znacznik idzie za nim (' + g.sx.toFixed(1) + ', ' + g.sy.toFixed(1) + ')');
  await moveTo(-0.5, -0.5); g = await mm(page);
  ok(await near(page, g.sx, g.sy, accent, 3, 60), 'statek przy samej krawędzi: znacznik zostaje w ramce 7 px (' + g.sx.toFixed(1) + ', ' + g.sy.toFixed(1) + ')');
  await page.evaluate(() => { const A = window.__kap.app; A.s.x += 20000; A.s.y -= 20000; });
  await frame(page); g = await mm(page);
  ok(g.sx === 7 && g.sy === 7 && g.rx < 0 && g.ry < 0, 'statek daleko poza portem: znacznik w rogu minimapy (7, 7)');
  const dim = await page.evaluate(() => { const cv = document.querySelector('#mmCv'), d = cv.getContext('2d').getImageData(Math.round(7 * window.__kap.dpr), Math.round(7 * window.__kap.dpr), 1, 1).data; return [d[0], d[1], d[2], d[3]]; });
  ok(dim[3] > 200 && await near(page, 7, 7, accent, 5, 150), 'znacznik poza obszarem jest widoczny (przygaszony)', JSON.stringify(dim));

  // kadr głównej mapy: środki krawędzi wolnego obszaru z kamery Phasera ↔ piksele kadru
  await load(page, 'kuter', 'cw', 1, 4); await page.waitForTimeout(400);
  await page.keyboard.press('h'); await page.waitForTimeout(500);                            // cały port, potem przybliżenie: kadr jest wyraźnie mniejszy od obszaru minimapy
  await page.evaluate(() => { const v = window.__kap.view; v.zoom *= 1.8; }); await page.waitForTimeout(500); await frame(page);
  const fr = await page.evaluate(() => {
    const K = window.__kap, v = K.view, cam = K.cam, d = K.dpr, M = K.MM, [fw, fh] = v.free, W = cam.width, H = cam.height, cx = W / 2 + v.ox, cy = H / 2 + v.oy;
    const top = cam.getWorldPoint(cx, cy - fh * d / 2), bot = cam.getWorldPoint(cx, cy + fh * d / 2), lef = cam.getWorldPoint(cx - fw * d / 2, cy), rig = cam.getWorldPoint(cx + fw * d / 2, cy);
    const px = (p) => [M.w / 2 + (p.x - M.ec) * M.k, M.h / 2 - (-p.y - M.nc) * M.k];
    return [top, bot, lef, rig].map(px);
  });
  const inside = fr.every(([x, y]) => x > 2 && x < 180 && y > 2 && y < 128);
  let hit = 0; for (const [x, y] of fr) if (await near(page, x, y, accent, 3, 70)) hit++;
  ok(inside && hit === 4, 'kadr głównej mapy leży na krawędziach wolnego obszaru z kamery (' + hit + ' z 4 środków krawędzi)', JSON.stringify(fr.map((p) => p.map((v) => Math.round(v)))));

  // chowanie: × na kafelku, przycisk przy mapie, klawisz O, tryb samej mapy (I)
  const vis = async () => !!(await rect(page, '#minimap'));
  await page.click('#mmClose'); await page.waitForTimeout(150);
  ok(!(await vis()) && (await page.getAttribute('#btnMini', 'aria-pressed')) === 'false' && (await page.evaluate(() => JSON.parse(localStorage.getItem('kap.ui')).mini)) === false, '× chowa minimapę, przycisk przy mapie się wyłącza, wybór zapamiętany');
  await page.click('#btnMini'); await page.waitForTimeout(150); await frame(page);
  ok((await vis()) && (await page.getAttribute('#btnMini', 'aria-pressed')) === 'true', 'przycisk przy mapie pokazuje minimapę');
  await page.keyboard.press('o'); await page.waitForTimeout(150);
  ok(!(await vis()), 'klawisz O chowa minimapę');
  await page.keyboard.press('o'); await page.waitForTimeout(150);
  ok(await vis(), 'klawisz O pokazuje minimapę');
  await page.keyboard.press('i'); await page.waitForTimeout(150);
  ok(!(await vis()) && !(await rect(page, '#btnMini')), 'tryb samej mapy (I) chowa też minimapę i jej przycisk');
  await page.keyboard.press('i'); await page.waitForTimeout(150);
  ok((await vis()) && !!(await rect(page, '#btnMini')), 'powrót z trybu samej mapy przywraca minimapę');

  // dotknięcie minimapy przesuwa główną mapę i wyłącza śledzenie statku
  await page.evaluate(() => { window.__kap.setHeadUp(true); }); await page.waitForTimeout(1200);
  const b2 = await rect(page, '#mmCv'), g2 = await mm(page);
  const tx = b2.x + b2.w * 0.3, ty = b2.y + b2.h * 0.7;
  await page.mouse.click(tx, ty); await page.waitForTimeout(300);
  const pn = await page.evaluate(() => { const v = window.__kap.view, A = window.__kap.app, M = window.__kap.MM; return { follow: A.follow, headUp: A.headUp, E: v.cx, N: -v.cy, ee: M.ec + (M.w * 0.3 - M.w / 2) / M.k, nn: M.nc - (M.h * 0.7 - M.h / 2) / M.k }; });
  ok(pn.follow === false && pn.headUp === false && Math.abs(pn.E - pn.ee) < 2 && Math.abs(pn.N - pn.nn) < 2, 'dotknięcie minimapy centruje główną mapę w tym miejscu i kończy śledzenie oraz widok z mostka', JSON.stringify(pn));
  await page.keyboard.press('f'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.__kap.app.follow), 'F wraca do śledzenia statku');
  void g2;

  // odświeżenie: ukrycie zapamiętane
  await page.click('#mmClose'); await page.reload();
  await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
  await page.evaluate(() => { window.__kap.Career.cheat = true; window.__kap.closeWorld(); });
  await page.waitForTimeout(900);
  ok(!(await vis()) && (await page.getAttribute('#btnMini', 'aria-pressed')) === 'false', 'po odświeżeniu strony minimapa zostaje schowana');
  await page.click('#btnMini'); await page.waitForTimeout(200);
  ok(logs.filter((l) => !noise(l)).length === 0, 'pulpit: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= wszystkie porty: minimapa się rysuje ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden' });
  const ids = await page.evaluate(() => window.__kap.PORTS.map((p) => p.id));
  const weak = [];
  for (const id of ids) {
    await load(page, 'kuter', id, 0); await page.waitForTimeout(150); await frame(page);
    const n = await colorCount(page); if (n < 5) weak.push(id + ':' + n);
  }
  ok(weak.length === 0, 'minimapa rysuje się w wszystkich ' + ids.length + ' portach', weak.join(', '));
  ok(logs.filter((l) => !noise(l)).length === 0, 'porty: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
  await browser.close();
}

/* ================= ciemny motyw ================= */
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'dark', ship: 'kuter', load: 'laden' });
  await load(page, 'kuter', 'rtm', 0); await page.waitForTimeout(600); await frame(page);
  const a = await page.evaluate(() => { const cv = document.querySelector('#mmCv'), d = cv.getContext('2d').getImageData(4, 4, 1, 1).data; return [d[0], d[1], d[2]]; });
  const sea = await cssRgb(page, '--sea');
  ok(a.reduce((x, y) => x + y, 0) < 330, 'ciemny motyw: tło minimapy jest ciemne (' + a.join(',') + ', woda ' + sea.join(',') + ')');
  await page.screenshot({ path: 'mm_dark.png' });
  ok(logs.filter((l) => !noise(l)).length === 0, 'ciemny motyw: brak błędów w konsoli');
  await browser.close();
}

/* ================= telefon w pionie 390×844 (dotyk), pion 360×654 i poziom 704×285 ================= */
// Dwa stany: „na morzu” (bez karty odbijania) i „przy nabrzeżu” (karta odbijania z linami). Gdy karta zostawia za mało miejsca (niski telefon),
// minimapa chowa się sama (atrybut data-tiny, visibility:hidden) zamiast zasłaniać przyciski; od 2026-12-12 karta jest zwarta (bez tytułu, przyciski w jednym rzędzie),
// więc na 360×654 minimapa się mieści, a chowa się dopiero na niskim oknie 360×540. Na krótkim ekranie poziomo karta stoi w lewej kolumnie i minimapa ustępuje jej (display:none).
for (const [name, w, h, hideWithCard] of [['pion 390×844', 390, 844, false], ['pion 360×654', 360, 654, false], ['pion 360×540', 360, 540, true], ['poziom 704×285', 704, 285, false]]) {
  for (const state of ['morze', 'nabrzeże']) {
    const T = name + ', ' + state;
    const { browser, page, logs } = await open({ w, h, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
    if (state === 'morze') { await load(page, 'kuter', 'cw', 0, 4); await page.waitForTimeout(900); await page.evaluate(() => { const K = window.__kap; K.setNu(0.3); for (let i = 0; i < 30; i++) K.advance(0.1); }); }
    else { await load(page, 'kuter', 'cw', 3, 8); await page.waitForTimeout(600); await page.evaluate(() => { const K = window.__kap; K.attachLine('bow'); K.setNu(0.3); for (let i = 0; i < 100; i++) K.advance(0.1); }); }
    await page.waitForTimeout(700); await frame(page);
    const R = {}; for (const s of ['#minimap', '#hud', '#compass', '.mapctl', '#touch', '#berth', '#scale', '.panel']) R[s] = await rect(page, s);
    const tiny = await page.evaluate(() => document.querySelector('#minimap').hasAttribute('data-tiny'));
    if (name.startsWith('poziom') && state === 'nabrzeże') {      // lewą kolumnę zajmuje karta odbijania, minimapy nie ma
      ok(!R['#minimap'] && !!R['#berth'] && R['#berth'].x < 20, T + ': minimapa ustępuje karcie odbijania stojącej w lewej kolumnie', JSON.stringify({ mm: R['#minimap'], berth: R['#berth'] }));
      await browser.close(); continue;
    }
    const expectHidden = hideWithCard && state === 'nabrzeże';
    ok(tiny === expectHidden, T + ': minimapa ' + (expectHidden ? 'chowa się sama, gdy wysoka karta odbijania zostawia za mało miejsca' : 'jest widoczna (miejsca wystarcza)'), JSON.stringify({ tiny, box: R['#minimap'] }));
    ok(!!R['#minimap'] && R['#minimap'].x >= 0 && R['#minimap'].r <= w && R['#minimap'].y >= 0 && R['#minimap'].b <= h, T + ': minimapa mieści się na ekranie', JSON.stringify(R['#minimap']));
    const clash = tiny ? [] : ['#hud', '#compass', '.mapctl', '#touch', '#berth', '#scale'].filter((s) => inter(R['#minimap'], R[s]));
    ok(clash.length === 0, T + ': minimapa nie zasłania przyrządów, kompasu, przycisków, sterowania, karty ani skali', clash.join(', ') + ' ' + JSON.stringify(R));
    if (!tiny) {
      ok(R['#minimap'].w >= 100 && R['#minimap'].h >= 60, T + ': rozmiar minimapy (' + Math.round(R['#minimap'].w) + '×' + Math.round(R['#minimap'].h) + ' px) wystarcza do odczytu');
      // statek (środek wolnego obszaru) nie jest pod minimapą
      const sh = await page.evaluate(() => { const K = window.__kap; const [x, y] = K.worldToCss(K.app.s.y, -K.app.s.x); return [x, y]; });
      const m = R['#minimap'];
      ok(!(sh[0] > m.x - 8 && sh[0] < m.r + 8 && sh[1] > m.y - 8 && sh[1] < m.b + 8), T + ': statek w środku wolnego obszaru nie jest pod minimapą (' + Math.round(sh[0]) + ', ' + Math.round(sh[1]) + ')');
    }
    // przycisk przy mapie ma ≥ 30 px i nie nakłada się na inne przyciski ani kompas
    const bm = await rect(page, '#btnMini'), bn = await page.evaluate(() => [...document.querySelectorAll('.mapctl .btn')].filter((e) => e.offsetParent !== null).map((e) => { const b = e.getBoundingClientRect(); return { id: e.id, x: b.x, y: b.y, r: b.right, b: b.bottom }; }));
    const over = []; for (let i = 0; i < bn.length; i++) for (let j = i + 1; j < bn.length; j++) if (inter(bn[i], bn[j])) over.push(bn[i].id + '×' + bn[j].id);
    ok(bm && bm.w >= 30 && bm.h >= 30 && !inter(bm, R['#compass']) && over.length === 0, T + ': przycisk minimapy przy mapie ma ' + (bm ? Math.round(bm.w) : 0) + ' px, nie nakłada się na kompas ani inne przyciski', over.join(', '));
    // chowanie i przywracanie dotykiem: × (gdy kafelek widać) i przycisk przy mapie
    if (!tiny) { await page.tap('#mmClose'); await page.waitForTimeout(200); ok(!(await rect(page, '#minimap')), T + ': dotknięcie × chowa minimapę'); }
    else { await page.tap('#btnMini'); await page.waitForTimeout(200); ok(!(await rect(page, '#minimap')), T + ': przycisk przy mapie chowa też minimapę, która się sama schowała'); }
    await page.tap('#btnMini'); await page.waitForTimeout(250);
    ok(!!(await rect(page, '#minimap')), T + ': dotknięcie przycisku przy mapie przywraca minimapę');
    if (!tiny && state === 'morze') await page.screenshot({ path: 'mm_phone_' + w + 'x' + h + '.png' });
    ok(logs.filter((l) => !noise(l)).length === 0, T + ': brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
    await browser.close();
  }
}

console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
