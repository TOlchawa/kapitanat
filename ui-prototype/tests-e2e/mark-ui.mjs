// Znacznik statku przy dużym oddaleniu (celownik z czterech narożników wokół małej sylwetki) i neutralne wektory ruchu.
// Sprawdza piksele głównej mapy: narożniki znacznika leżą tam, gdzie wynika z kursu (ciemny i jasny motyw, północ u góry i widok z mostka),
// końca wektora nie zajmuje pełny niebieski grot, lampy burtowe gasną z daleka, z bliska i przy dużym statku znacznika nie ma (zrzuty z znacznikiem i bez niego są identyczne),
// przy średnim przybliżeniu jest częściowy, a setMark(false) przywraca lampy.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node mark-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource') || l.includes('willReadFrequently');

async function prep(page, { port, scen, ship, nu = 0.65, secs = 40, fwd = 0, pxm, headUp = false }) {
  await page.evaluate(([port, scen, ship, nu, secs]) => {
    const K = window.__kap, A = K.app; A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship; K.setPort(port); A.scen = scen; K.loadScenario(); A.paused = false; A.windSpd = 3;
    K.setNu(nu); for (let i = 0; i < secs * 10; i++) K.advance(0.1);
    A.paused = true;
  }, [port, scen, ship, nu, secs]);
  await page.waitForTimeout(700);                    // kadr „dopasuj do statku” po wczytaniu scenariusza przechodzi, zanim ustawimy skalę
  await page.evaluate(([fwd, pxm, headUp]) => {
    const K = window.__kap, S = K.app.s; S.x += fwd * Math.cos(S.psi); S.y += fwd * Math.sin(S.psi); K.app.predDirty = true;
    K.zoomBy(pxm * K.dpr / K.view.zoom); K.setHeadUp(headUp, false);
    for (const id of ['#btnHud', '#btnMini']) { const b = document.querySelector(id); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); }      // kafelki przyrządów i minimapa nie zasłaniają statku
  }, [fwd, pxm, headUp]);
  await settle(page);
}
// kamera podąża za statkiem z wygładzeniem: czekamy, aż pozycja statku na ekranie przestanie się zmieniać
async function settle(page) {
  let prev = null;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(350);
    const c = await page.evaluate(() => { const K = window.__kap, s = K.app.s; return K.worldToCss(s.y, -s.x).concat([K.view.zoom, K.view.hu]); });
    if (prev && Math.abs(c[0] - prev[0]) < 0.2 && Math.abs(c[1] - prev[1]) < 0.2 && Math.abs(c[2] - prev[2]) < 1e-6 && Math.abs(c[3] - prev[3]) < 1e-3) break;
    prev = c;
  }
  await page.waitForTimeout(300);
}

// Zrzut strony (dsf 1, więc piksel CSS = piksel zrzutu) i odczyt pikseli w przeglądarce.
const grab = async (page) => (await page.screenshot()).toString('base64');
const inPage = (page, shot, fn, arg) => page.evaluate(async ([shot, fnSrc, arg]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
  return (new Function('c', 'img', 'arg', 'return (' + fnSrc + ')(c, img, arg)'))(c, img, arg);
}, [shot, fn.toString(), arg]);

// Punkty w układzie statku (x do przodu, y na prawą burtę, w pikselach CSS) → piksele ekranu
const frame = (page) => page.evaluate(() => {
  const K = window.__kap, s = K.app.s, px = K.view.px, sn = Math.sin(s.psi), cs = Math.cos(s.psi);
  const at = (bx, by) => { const x = bx * px, y = by * px; return K.worldToCss(s.y + x * sn + y * cs, -(s.x + x * cs - y * sn)); };
  const L = K.app.ship.L, B = K.app.ship.B;
  const lamp = (side) => { const x = 0.3 * L, y = side * 0.9 * B / 2; return K.worldToCss(s.y + x * sn + y * cs, -(s.x + x * cs - y * sn)); };
  return { px, Lpx: L / px, centre: at(0, 0), corners: [[11, 11], [11, -11], [-11, 11], [-11, -11]].map(([a, b]) => at(a, b)), lamps: [lamp(-1), lamp(1)] };
});
const tipPoint = (page, r) => page.evaluate((r) => { const K = window.__kap, s = K.app.s, px = K.view.px, u = Math.hypot(s.u, s.v), sn = Math.sin(s.psi), cs = Math.cos(s.psi); const x = s.u / u * r * px, y = s.v / u * r * px; return K.worldToCss(s.y + x * sn + y * cs, -(s.x + x * cs - y * sn)); }, r);

// największa wartość kanału w sąsiedztwie 3×3 i najmniejsza jasność
const palette = (page) => page.evaluate(() => { const cs = getComputedStyle(document.documentElement), rgb = (n) => { const v = cs.getPropertyValue(n).trim(), x = parseInt(v.slice(1), 16); return [x >> 16, (x >> 8) & 255, x & 255]; }; return { port: rgb('--port'), stbd: rgb('--stbd'), accent: rgb('--accent') }; });
const neigh = (page, shot, pts, pal) => inPage(page, shot, (c, img, [pts, pal]) => pts.map(([x, y]) => {
  const d = c.getImageData(Math.round(x) - 2, Math.round(y) - 2, 5, 5).data; let mx = 0, minL = 999, red = false, green = false, cyan = false;
  const near = (r, g, b, k) => Math.abs(r - k[0]) + Math.abs(g - k[1]) + Math.abs(b - k[2]) < 60;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; mx = Math.max(mx, Math.min(r, g, b)); minL = Math.min(minL, (r * 299 + g * 587 + b * 114) / 1000); if (near(r, g, b, pal.port)) red = true; if (near(r, g, b, pal.stbd)) green = true; if (near(r, g, b, pal.accent)) cyan = true; }
  return { mx, minL, red, green, cyan };
}), [pts, pal]);

// ile pikseli różni się między dwoma zrzutami w kwadracie wokół punktu i suma różnic
const diffAt = (page, a, b, cx, cy, h = 70) => page.evaluate(async ([a, b, cx, cy, h]) => {
  const load = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0); return c; };
  const ca = await load(a), cb = await load(b), x0 = Math.max(0, Math.round(cx - h)), y0 = Math.max(0, Math.round(cy - h));
  const da = ca.getImageData(x0, y0, 2 * h, 2 * h).data, db = cb.getImageData(x0, y0, 2 * h, 2 * h).data; let n = 0, e = 0;
  for (let i = 0; i < da.length; i += 4) { const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); if (d > 24) n++; e += d; }
  return { n, e };
}, [a, b, cx, cy, h]);

async function withOff(page) { await page.evaluate(() => window.__kap.setMark(false)); await page.waitForTimeout(400); const s = await grab(page); await page.evaluate(() => window.__kap.setMark(true)); await page.waitForTimeout(400); return s; }

async function scene(label, ctx, pr, expectMark, dark) {
  const { browser, page, logs } = await open({ w: 480, h: 860, dsf: 1, scheme: dark ? 'dark' : 'light', ship: pr.ship, load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await prep(page, pr);
  const f = await frame(page), on = await grab(page), off = await withOff(page);
  const d = await diffAt(page, on, off, f.centre[0], f.centre[1]);
  if (expectMark) {
    ok(f.Lpx < 24, label + ': kadłub ' + f.Lpx.toFixed(1) + ' px, znacznik w pełni');
    ok(d.n > 150, label + ': znacznik zmienia obraz wokół statku (' + d.n + ' px różnicy)', JSON.stringify(d));
    const pal = await palette(page), cn = await neigh(page, on, f.corners, pal);
    const want = (n) => dark ? n.mx > 205 : n.minL < 70;
    ok(cn.every(want), label + ': cztery narożniki ramki są ' + (dark ? 'białe' : 'ciemne') + ' w oczekiwanych miejscach (±11 px od środka, w układzie kadłuba)', JSON.stringify(cn));
    const lp = await neigh(page, on, f.lamps, pal);
    ok(lp.every((n) => !n.red && !n.green), label + ': lampy burtowe nie świecą z daleka', JSON.stringify(lp));
    const lp0 = await neigh(page, off, f.lamps, pal);
    ok(lp0.some((n) => n.red || n.green), label + ': bez znacznika lampy są (kontrola testu)', JSON.stringify(lp0));
    const m = await page.evaluate(() => { const K = window.__kap, s = K.app.s, V = Math.hypot(s.u, s.v); return { V, kn: V / 0.514444 }; });
    if (m.V > 0.3) {
      const r0 = 15, len = 18 + Math.min(70, m.kn * 5), tip = await tipPoint(page, r0 + len), mid = await tipPoint(page, r0 + len / 2);
      const t = await neigh(page, on, [tip], pal), md = await neigh(page, on, [mid], pal);
      ok(!t[0].cyan, label + ': koniec wektora (' + tip.map((v) => v.toFixed(0)).join(', ') + ') nie jest niebieskim grotem', JSON.stringify(t));
      ok(md[0].mx > (dark ? 120 : 0) && (dark || md[0].minL < 140), label + ': środek wektora jest widoczną cienką linią', JSON.stringify(md));
    }
  } else {
    ok(f.Lpx >= 40, label + ': kadłub ' + f.Lpx.toFixed(1) + ' px, znacznik niepotrzebny');
    ok(d.n <= 30, label + ': znacznik nie zmienia obrazu (' + d.n + ' px różnicy, z daleka ponad 300; kilka pikseli to drżenie kamery)', JSON.stringify(d));
  }
  const errs = logs.filter((l) => !noise(l));
  ok(errs.length === 0, label + ': bez błędów w konsoli', errs.join(' | ').slice(0, 300));
  await browser.close();
  return { d, f };
}

const tug = { port: 'ham', scen: 2, ship: 'holownik', fwd: 900 };
await scene('holownik z daleka, północ u góry', null, { ...tug, pxm: 0.29 }, true, true);
await scene('holownik z daleka, widok z mostka', null, { ...tug, pxm: 0.29, headUp: true }, true, true);
await scene('Panamax z daleka, jasny motyw', null, { port: 'sin', scen: 0, ship: 'panamax', nu: 0.6, secs: 30, pxm: 0.045 }, true, false);
await scene('holownik z bliska', null, { ...tug, pxm: 2.5 }, false, true);
await scene('PCTC 200 m przy tej samej skali', null, { port: 'ham', scen: 2, ship: 'pctc', fwd: 900, pxm: 0.29 }, false, true);

{   // średnie przybliżenie: kadłub ok. 31 px, znacznik częściowy
  const { browser, page, logs } = await open({ w: 480, h: 860, dsf: 1, scheme: 'dark', ship: 'holownik', load: 'laden', ctxOptions: { hasTouch: true, isMobile: true } });
  await prep(page, { ...tug, pxm: 1.1 });
  const f = await frame(page), on = await grab(page), off = await withOff(page), d = await diffAt(page, on, off, f.centre[0], f.centre[1]);
  ok(f.Lpx > 24 && f.Lpx < 40, 'średnie przybliżenie: kadłub ' + f.Lpx.toFixed(1) + ' px, w strefie przejścia');
  const pal = await palette(page), cn = await neigh(page, on, f.corners, pal);
  ok(d.n > 0 && cn.every((n) => n.mx > 70 && n.mx < 205), 'średnie przybliżenie: narożniki są częściowo widoczne (jasność ' + cn.map((n) => n.mx).join(', ') + ' z 255 przy pełnym znaczniku)', JSON.stringify(cn));
  const errs = logs.filter((l) => !noise(l));
  ok(errs.length === 0, 'średnie przybliżenie: bez błędów w konsoli', errs.join(' | ').slice(0, 300));
  await browser.close();
}

console.log(bad ? '\n' + bad + ' BŁĘDÓW' : '\nwszystko OK');
process.exit(bad ? 1 : 0);
