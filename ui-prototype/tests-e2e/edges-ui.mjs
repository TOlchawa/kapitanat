// Naturalne krawędzie mapy (2026-11-29): dane portu kończą się na brzegu okna `ext` (okno gry + kilka km prawdziwej wody i lądu), a woda i ląd dotykające tego brzegu
// ciągną się dalej (morze do końca mapy, wąska rzeka zwęża się w klin), bez stałego lądu na krawędzi.
// Sprawdza: dane (ext, bounds, pierścienie w oknie, decor), zgodność kontaktu po obu stronach brzegu okna (landKind w środku i za brzegiem), zgodność rysunku z kontaktem
// (piksele głównej mapy w pasie za brzegiem), brak ściany: statek przepływa przez brzeg okna w morzu, a w lądzie uderza w przedłużony brzeg, oraz kontakt/rysunek w rogach.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node edges-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');

const { browser, page, logs } = await open({ w: 1200, h: 800, dsf: 1, scheme: 'light' });
const ids = await page.evaluate(() => window.__kap.PORTS.map((p) => p.id));

/* ---------- 1. dane ---------- */
const dat = await page.evaluate(() => window.__kap.PORTS.map((P) => {
  const X = P.ext, inX = ([n, e]) => X && n >= X[0] - 0.5 && n <= X[1] + 0.5 && e >= X[2] - 0.5 && e <= X[3] + 0.5;
  const rings = [...P.water, ...P.land.map((l) => l.poly), ...(P.decor || []).flatMap((d) => [d.p, ...d.h])];
  return { id: P.id, ext: X, bounds: P.bounds, allIn: rings.every((r) => r.every(inX)), nDecor: (P.decor || []).length, big: X ? [X[1] - X[0], X[3] - X[2]] : null, pts: [P.axis[0], P.axis[P.axis.length - 1], ...P.scen.filter((s) => s.start.type === 'abs').map((s) => [s.start.x, s.start.y])].every(inX) };
}));
for (const d of dat) ok(!!d.ext && d.ext.length === 4 && JSON.stringify(d.bounds) === JSON.stringify(d.ext) && d.allIn && d.pts, `${d.id}: ext = bounds, wszystkie pierścienie, oś i starty w oknie danych (${d.big ? Math.round(d.big[0] / 1000) + '×' + Math.round(d.big[1] / 1000) + ' km' : '-'}, decor ${d.nDecor})`);

/* ---------- 2. kontakt po obu stronach brzegu okna ---------- */
for (const id of ids) {
  const r = await page.evaluate((id) => {
    const K = window.__kap; K.setPort(id); const P = K.port, X = P.ext, lk = K.landKind;
    let n = 0, mis = 0, water = 0, ex = null;
    const sides = [['n', X[1], 1, X[2], X[3]], ['n', X[0], -1, X[2], X[3]], ['e', X[3], 1, X[0], X[1]], ['e', X[2], -1, X[0], X[1]]];
    for (const [ax, base, sg, lo, hi] of sides) {
      const N = Math.round((hi - lo) / 25), kin = [], kout = [];
      for (let i = 0; i <= N; i++) {
        const u = lo + (hi - lo) * i / N, pi = ax === 'n' ? [base - sg * 2, u] : [u, base - sg * 2], po = ax === 'n' ? [base + sg * 15, u] : [u, base + sg * 15];
        kin.push(lk(pi[0], pi[1]) === 0); kout.push(lk(po[0], po[1]) === 0);
      }
      for (let i = 0; i <= N; i++) {
        n++; if (kin[i]) water++;
        if (kin[i] !== kout[i]) {                                  // różnica dopuszczalna tylko tuż przy końcu odcinka wody (kreska brzegowa biegnie ukośnie do brzegu okna)
          const nb = kin.slice(Math.max(0, i - 5), i + 6), nbo = kout.slice(Math.max(0, i - 5), i + 6);
          if (nb.every((v) => v === nb[0]) && nbo.every((v) => v === nbo[0])) { mis++; if (!ex) ex = [ax, base, i]; }
        }
      }
    }
    return { n, mis, water, ex };
  }, id);
  ok(r.mis === 0, `${id}: kontakt (2 m w środku i 15 m za brzegiem) w przedłużeniu zgadza się z brzegiem okna (${r.n} próbek, w tym ${r.water} w wodzie)`, JSON.stringify(r.ex));
}

/* ---------- 3. rysunek zgadza się z kontaktem ---------- */
await page.keyboard.press('i');                                   // sama mapa, bez kafelków
const colors = await page.evaluate(() => { const cs = getComputedStyle(document.documentElement), c = (n) => { const x = parseInt(cs.getPropertyValue(n).trim().replace('#', ''), 16); return [x >> 16, (x >> 8) & 255, x & 255]; }; return { sea: c('--sea'), land: c('--land') }; });
async function pixelCheck(id, side) {
  await page.evaluate((id) => { const K = window.__kap; K.app.shipKey = 'kuter'; K.startPort(id, 0); K.app.paused = true; }, id);
  await page.waitForTimeout(500);
  const pts = await page.evaluate(([side]) => {
    const K = window.__kap, X = K.port.ext, [n0, n1, e0, e1] = X; K.app.follow = false;
    const mid = [(n0 + n1) / 2, (e0 + e1) / 2], at = { N: [n1, mid[1]], S: [n0, mid[1]], E: [mid[0], e1], W: [mid[0], e0] }[side];
    K.view.cx = at[1]; K.view.cy = -at[0]; K.zoomBy(0.001);
    return { at, X };
  }, [side]);
  await page.waitForTimeout(500);
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(async ([shot, side, colors]) => {
    const K = window.__kap, X = K.port.ext, img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
    let n = 0, mis = 0, water = 0, ex = null;
    const dist = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]);
    const [n0, n1, e0, e1] = X;
    for (const d of [60, 400, 1500]) {                            // pasy za brzegiem okna
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const f = i / 90;
        pts.push(side === 'N' ? [n1 + d, e0 + (e1 - e0) * f] : side === 'S' ? [n0 - d, e0 + (e1 - e0) * f] : side === 'E' ? [n0 + (n1 - n0) * f, e1 + d] : [n0 + (n1 - n0) * f, e0 - d]);
      }
      for (const [pn, pe] of pts) {
        const [sx, sy] = K.worldToCss(pe, -pn);
        if (sx < 160 || sy < 20 || sx > img.width - 160 || sy > img.height - 40) continue;   // poza kadrem i pod przyciskami mapy
        const px = c.getImageData(Math.round(sx), Math.round(sy), 1, 1).data, col = [px[0], px[1], px[2]];
        const isSea = dist(col, colors.sea) < dist(col, colors.land), kw = K.landKind(pn, pe) === 0, xr = K.port.xr;
        const inDecor = xr.rects.some((r) => !r[4] && pn >= r[0] && pn <= r[1] && pe >= r[2] && pe <= r[3]) || xr.tris.some((t) => {      // woda tylko do rysowania (jezioro, odcięty basen): rysunek woda, kontakt ląd (statek i tak tam nie dopłynie)
          if (t[6]) return false; const a = (n_, e_, x1, y1, x2, y2) => (n_ - x2) * (y1 - y2) - (x1 - x2) * (e_ - y2), d1 = a(pn, pe, t[0], t[1], t[2], t[3]), d2 = a(pn, pe, t[2], t[3], t[4], t[5]), d3 = a(pn, pe, t[4], t[5], t[0], t[1]);
          return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); });
        n++; if (kw) water++;
        if (isSea !== kw && !(isSea && !kw && inDecor)) { mis++; if (!ex) ex = [Math.round(pn), Math.round(pe), col, kw]; }
      }
    }
    return { n, mis, water, ex };
  }, [shot, side, colors]);
}
for (const [id, side] of [['rtm', 'N'], ['rtm', 'E'], ['sin', 'N'], ['nyc', 'W'], ['syd', 'S'], ['cw', 'W'], ['cw', 'N'], ['sha', 'E']]) {
  const r = await pixelCheck(id, side);
  ok(r.n > 20 && r.mis <= Math.max(2, r.n * 0.03), `${id} ${side}: rysunek za brzegiem okna zgadza się z kontaktem (${r.n} próbek pikseli, ${r.water} woda, ${r.mis} różnic)`, JSON.stringify(r.ex));
}

/* ---------- 4. brak ściany: statek przepływa w morzu, w lądzie uderza ---------- */
await page.keyboard.press('i');
for (const id of ['rtm', 'sin', 'nyc', 'sha', 'bal', 'cw']) {
  const r = await page.evaluate((id) => {
    const K = window.__kap, A = K.app, D = Math.PI / 180;
    A.shipKey = 'kuter'; A.loading = 'laden'; document.querySelector('#selShip').value = 'kuter'; K.setPort(id); A.scen = 0; K.loadScenario(); A.windSpd = 0;
    const P = K.port, X = P.ext, lk = K.landKind;
    // dla każdej strony szukamy punktu wody blisko brzegu okna, z wodą 600 m za nim (przepłynięcie) i punktu wody z lądem tuż za brzegiem (uderzenie)
    const res = { cross: null, hit: null };
    const sides = [['N', 0, X[1], 1], ['S', 0, X[0], -1], ['E', 1, X[3], 1], ['W', 1, X[2], -1]];
    for (const [nm, ax, base, sg] of sides) {
      const lo = ax === 0 ? X[2] : X[0], hi = ax === 0 ? X[3] : X[1];
      for (let u = lo + 400; u <= hi - 400; u += 50) {
        const pt = (d) => (ax === 0 ? [base + sg * d, u] : [u, base + sg * d]);
        const lat = (d, w) => (ax === 0 ? [base + sg * d, u + w] : [u + w, base + sg * d]), waterRun = Array.from({ length: 53 }, (_, k) => -750 + k * 25).every((d) => [-60, 0, 60].every((w) => lk(...lat(d, w)) === 0)), landRun = lk(...pt(-100)) === 0 && lk(...pt(20)) !== 0 && lk(...pt(200)) !== 0;
        if (!res.cross && waterRun) res.cross = { nm, ax, base, sg, u };
        if (!res.hit && landRun) res.hit = { nm, ax, base, sg, u };
      }
    }
    const run = (c) => {
      if (!c) return null;
      const d0 = -700, p0 = c.ax === 0 ? [c.base + c.sg * d0, c.u] : [c.u, c.base + c.sg * d0];
      A.shipKey = 'kuter'; K.loadScenario(); A.contact = null; A.paused = false;
      const s = A.s; s.x = p0[0]; s.y = p0[1]; s.psi = (c.ax === 0 ? (c.sg > 0 ? 0 : 180) : (c.sg > 0 ? 90 : 270)) * D; s.u = 6; s.v = 0; s.r = 0; A.tel = 8; K.setTel(8); A.rudder = 0; K.setRudder(0);
      let t = 0, maxD = -1e9; while (!A.contact && t < 400) { K.advance(0.5); t += 0.5; const d = c.ax === 0 ? (s.x - c.base) * c.sg : (s.y - c.base) * c.sg; if (d > maxD) maxD = d; if (d > 250) break; }
      return { side: c.nm, u: Math.round(c.u), contact: A.contact && A.contact.kind, maxD: Math.round(maxD), t };
    };
    return { cross: run(res.cross), hit: run(res.hit) };
  }, id);
  if (r.cross) ok(!r.cross.contact && r.cross.maxD > 200, `${id}: statek w morzu przepływa przez brzeg okna (strona ${r.cross.side}, ${r.cross.maxD} m za brzegiem, bez kontaktu)`, JSON.stringify(r.cross));
  else console.log('--   ' + id + ': brak odcinka morza dotykającego brzegu okna (pomijam próbę przepłynięcia)');
  if (r.hit) ok(!!r.hit.contact, `${id}: statek płynący w ląd za brzegiem okna uderza w brzeg (strona ${r.hit.side}, kontakt ${r.hit.contact})`, JSON.stringify(r.hit));
}

/* ---------- 5. port ćwiczebny: morze dalej, basen i ląd bez zmian ---------- */
const cw = await page.evaluate(() => { const K = window.__kap; K.setPort('cw'); const lk = K.landKind; return { sea: lk(-9000, 0), seaFar: lk(-30000, 12000), seaEW: lk(-3000, -9000) === 0 && lk(-3000, 9000) === 0, landE: lk(1500, 0) !== 0, basin: lk(400, 0) === 0, wall: lk(400, 800) !== 0, northLand: lk(5000, 0) !== 0 }; });
ok(cw.sea === 0 && cw.seaFar === 0 && cw.seaEW && cw.landE && cw.basin && cw.wall && cw.northLand, 'cw: morze ciągnie się za oknem na zachód, północ i południe, za basenem ląd', JSON.stringify(cw));

const errs = logs.filter((l) => !noise(l));
ok(errs.length === 0, 'brak błędów w konsoli', errs.slice(0, 3).join(' | '));
console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
await browser.close();
process.exit(bad ? 1 : 0);
