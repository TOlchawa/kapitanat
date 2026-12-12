// Kierunek wychylenia płetwy steru na rysunku statku (2026-12-12): ster „prawo” (dodatni kąt, statek skręca w prawo) ma tylną krawędź płetwy po PRAWEJ burcie (sterburcie),
// bo woda opływająca płetwę odchylona na prawo działa na rufę siłą w LEWO, rufa idzie w lewo, a dziób w prawo. Ster „lewo” odwrotnie. Wcześniej gra rysowała płetwę odwrotnie.
// Test ma dwie części: (1) fizyka: dodatni ster daje rosnący kurs i siłę poprzeczną na rufie w lewo (rdzeń sim.mjs), (2) rysunek: piksele płetwy (kolor akcentu) leżą po tej burcie,
// po której jest ster, przy kursie na północ i na wschód (czyli niezależnie od obrotu ekranu), także dla konturu „zadanego” (blady) i w widoku z mostka.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node rudder-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('GPU stall') || l.includes('Failed to load resource') || l.includes('willReadFrequently') || l.includes('ERR_FAILED');
const SHOTS = process.env.RUDDER_SHOTS || '';          // folder na zrzuty do podglądu (puste = bez zapisu)

// Statek stoi (u = 0), kurs `psiDeg`, ster ustawiony od razu na `rudDeg` (rzeczywisty i zadany), kamera zbliżona do rufy
async function prep(page, { ship = 'panamax', psiDeg = 0, rudDeg = 20, headUp = false }) {
  await page.evaluate(([ship]) => { const K = window.__kap, A = K.app; K.NPC.seed = 0x2468ace | 0; A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship; K.loadScenario(); }, [ship]);
  await page.waitForTimeout(900);
  await page.evaluate(([psiDeg, rudDeg, headUp]) => {
    const K = window.__kap, A = K.app, D = Math.PI / 180;
    A.timeScale = 1; A.windSpd = 0; A.paused = true; A.steerMode = 'angle';
    A.s.u = 0; A.s.v = 0; A.s.r = 0; A.s.psi = psiDeg * D; A.s.rudder = rudDeg * D; A.rudder = rudDeg; A.nu = 0; A.s.nu = 0;
    A.predDirty = true;
    K.setHeadUp(headUp, false);
    K.view.zoom = Math.min(K.maxZoomCss() * K.dpr, 560 / A.ship.L * K.dpr); K.view.fitZoom = K.view.zoom;
    for (const id of ['#btnHud', '#btnMini']) { const b = document.querySelector(id); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); }
  }, [psiDeg, rudDeg, headUp]);
  let prev = null;                                   // kamera podąża za statkiem z wygładzeniem: czekamy, aż pozycja na ekranie przestanie się zmieniać
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(350);
    const c = await page.evaluate(() => { const K = window.__kap, s = K.app.s; return K.worldToCss(s.y, -s.x).concat([K.view.zoom, K.view.rot]); });
    if (prev && Math.abs(c[0] - prev[0]) < 0.2 && Math.abs(c[1] - prev[1]) < 0.2 && Math.abs(c[2] - prev[2]) < 1e-6 && Math.abs(c[3] - prev[3]) < 1e-4) break;
    prev = c;
  }
  await page.waitForTimeout(300);
}

// Skąd w pikselach ekranu: trzon steru (rufa), wersor „na prawą burtę”, kolor akcentu, długość płetwy
const geom = (page) => page.evaluate(() => {
  const K = window.__kap, s = K.app.s, L = K.app.ship.L;
  const at = (bx, by) => { const c = Math.cos(s.psi), sn = Math.sin(s.psi); return K.worldToCss(s.y + bx * sn + by * c, -(s.x + bx * c - by * sn)); };
  const post = at(-0.5 * L, 0), stbd = at(-0.5 * L, 1), fwd = at(-0.5 * L + 1, 0);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], norm = (v) => { const n = Math.hypot(v[0], v[1]); return [v[0] / n, v[1] / n]; };
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const c = parseInt(acc.slice(1), 16);
  return { post, stbd: norm(sub(stbd, post)), fwd: norm(sub(fwd, post)), mPerPx: 1 / Math.hypot(...sub(stbd, post)), len: Math.max(9, L * 0.045), L, accent: [(c >> 16) & 255, (c >> 8) & 255, c & 255], dpr: K.dpr };
});

const grab = async (page) => (await page.screenshot()).toString('base64');
const inPage = (page, shot, fn, arg) => page.evaluate(async ([shot, fnSrc, arg]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
  return (new Function('c', 'img', 'arg', 'return (' + fnSrc + ')(c, img, arg)'))(c, img, arg);
}, [shot, fn.toString(), arg]);

// Piksele w kolorze akcentu w kwadracie wokół rufy: ich środek ciężkości względem trzonu steru, rzutowany na prawą burtę (+) i do przodu (+), w metrach
const bladeSide = async (page, g, shot) => inPage(page, shot, (c, img, a) => {
  const R = Math.ceil(a.len / a.mPerPx * 1.5) + 6, x0 = Math.max(0, Math.round(a.post[0] - R)), y0 = Math.max(0, Math.round(a.post[1] - R)), w = Math.min(img.width - x0, 2 * R), h = Math.min(img.height - y0, 2 * R);
  const d = c.getImageData(x0, y0, w, h).data; let n = 0, sx = 0, sy = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4, dist = Math.abs(d[k] - a.accent[0]) + Math.abs(d[k + 1] - a.accent[1]) + Math.abs(d[k + 2] - a.accent[2]);
    if (dist < 36) { n++; sx += x0 + i; sy += y0 + j; }
  }
  if (!n) return { n: 0 };
  const dx = sx / n - a.post[0], dy = sy / n - a.post[1];
  return { n, stbdM: (dx * a.stbd[0] + dy * a.stbd[1]) * a.mPerPx, fwdM: (dx * a.fwd[0] + dy * a.fwd[1]) * a.mPerPx };
}, g);

// (1) Fizyka: znak steru w rdzeniu symulacji
async function physics(page) {
  const r = await page.evaluate(() => {
    const K = window.__kap, A = K.app, D = Math.PI / 180;
    const out = {};
    for (const rd of [20, -20]) {
      const s = K.cloneState(A.s); s.u = A.ship.vD; s.v = 0; s.r = 0; s.psi = 0; s.rudder = rd * D; s.nu = 0.6;
      const ctl = { nuCmd: 0.6, rudderCmd: rd * D, thruster: 0, tugs: [] };
      for (let i = 0; i < 60 * 60; i++) K.step(s, A.ship, ctl, K.env, K.DT);
      out[rd] = { psi: s.psi / D, vStern: s.v - s.r * 0.5 * A.ship.L };     // prędkość poprzeczna rufy (dodatnia = na prawo)
    }
    return out;
  });
  ok(r[20].psi > 5 && r[-20].psi < -5, 'ster +20° (prawo) zwiększa kurs (skręt w prawo), ster −20° zmniejsza (' + r[20].psi.toFixed(1) + '°, ' + r[-20].psi.toFixed(1) + '°)');
  ok(r[20].vStern < 0 && r[-20].vStern > 0, 'przy sterze „prawo” rufa idzie w LEWO (' + r[20].vStern.toFixed(2) + ' m/s), przy „lewo” w prawo (' + r[-20].vStern.toFixed(2) + ' m/s)');
}

// (2) Rysunek: po której burcie leży płetwa
async function drawing(name, opt) {
  const { browser, page, logs } = await open({ w: 1440, h: 900, scheme: opt.scheme ?? 'light', ship: 'panamax', load: 'laden' });
  if (opt.physics) await physics(page);
  for (const [psiDeg, rudDeg, label] of opt.cases) {
    await prep(page, { psiDeg, rudDeg, headUp: !!opt.headUp });
    const g = await geom(page), shot = await grab(page), b = await bladeSide(page, g, shot);
    const expect = Math.sign(rudDeg);
    const exp = g.len * Math.sin(Math.abs(rudDeg) * Math.PI / 180);
    if (!b.n) { ok(false, name + ' · ' + label + ': brak pikseli płetwy w kolorze akcentu'); continue; }
    const side = b.stbdM;
    if (expect === 0) ok(Math.abs(side) < 0.4 * g.len * 0.35, name + ' · ' + label + ': płetwa na osi (przesunięcie ' + side.toFixed(1) + ' m)');
    else ok(Math.sign(side) === expect && Math.abs(side) > 0.2 * exp, name + ' · ' + label + ': płetwa po ' + (expect > 0 ? 'PRAWEJ' : 'LEWEJ') + ' burcie (środek ' + side.toFixed(1) + ' m od osi, tylna krawędź ' + exp.toFixed(1) + ' m, za rufą ' + (-b.fwdM).toFixed(1) + ' m)');
    ok(b.fwdM < 0, name + ' · ' + label + ': płetwa jest za trzonem steru (' + b.fwdM.toFixed(1) + ' m)');
    if (SHOTS) {
      const cx = g.post[0], cy = g.post[1];
      await page.screenshot({ path: SHOTS + '/' + name.replace(/\W+/g, '-') + '-' + label.replace(/\W+/g, '-') + '.png', clip: { x: Math.max(0, cx - 120), y: Math.max(0, cy - 120), width: 240, height: 240 } });
    }
  }
  const errs = logs.filter((l) => !noise(l));
  ok(errs.length === 0, name + ': brak błędów w konsoli', errs.slice(0, 3).join(' | '));
  await browser.close();
}

await drawing('jasny, północ u góry', { cases: [[0, 20, 'ster prawo 20 kurs N'], [0, -20, 'ster lewo 20 kurs N'], [90, 20, 'ster prawo 20 kurs E'], [180, -20, 'ster lewo 20 kurs S'], [0, 0, 'ster prosto']], physics: true });
await drawing('ciemny, północ u góry', { scheme: 'dark', cases: [[0, 20, 'ster prawo 20 kurs N'], [270, -20, 'ster lewo 20 kurs W']] });
await drawing('widok z mostka', { headUp: true, cases: [[30, 20, 'ster prawo 20 kurs 30'], [200, -20, 'ster lewo 20 kurs 200']] });

console.log(bad ? 'BŁĘDÓW: ' + bad : 'Wszystkie sprawdzenia przeszły.');
process.exit(bad ? 1 : 0);
