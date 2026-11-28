import { SHIPS, buildShip, step, openWater } from './sim.mjs';
import { turningCircle, crashStop, steady } from './tests.mjs';
import fs from 'fs';
const DT = 1 / 60;
const TARGET = {
  feeder: { tdL: 3.0, advL: 2.9, zz: 5, stopL: 8.0, eng: { tDown: 30, tHold: 0, tAstUp: 30, tUp: 30 } },
  ulcv:   { tdL: 4.6, advL: 4.3, zz: 6, stopL: 12.0, eng: { tDown: 70, tHold: 25, tAstUp: 50, tUp: 120 } },
  vlcc:   { tdL: 4.7, advL: 4.4, zz: 7, stopL: 15.0, eng: { tDown: 90, tHold: 30, tAstUp: 60, tUp: 150 } },
  pctc:   { tdL: 3.9, advL: 3.7, zz: 5, stopL: 10.0, eng: { tDown: 50, tHold: 20, tAstUp: 40, tUp: 100 } },
};
export function zigzag(ship, dev = 10) {
  const s = steady(ship); const d = dev * Math.PI / 180;
  let cmd = d, n = 0, maxPsi = -1e9;
  for (let i = 0; i < 60 * 5400; i++) {
    step(s, ship, { nuCmd: 1, rudderCmd: cmd }, openWater, DT);
    if (n === 1) maxPsi = Math.max(maxPsi, s.psi);
    if (cmd > 0 && s.psi >= d) { cmd = -d; n = 1; }
    else if (cmd < 0 && s.psi <= -d && n === 1) return (maxPsi - d) * 180 / Math.PI;
  }
  return NaN;
}
function nelderMead(f, x0, step0, iters = 80) {
  const n = x0.length; let pts = [x0.slice()];
  for (let i = 0; i < n; i++) { const p = x0.slice(); p[i] += step0[i]; pts.push(p); }
  let vals = pts.map(f);
  for (let it = 0; it < iters; it++) {
    const idx = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]);
    pts = idx.map((i) => pts[i]); vals = idx.map((i) => vals[i]);
    const c = Array(n).fill(0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += pts[i][j] / n;
    const worst = pts[n];
    const refl = c.map((v, j) => v + (v - worst[j])); const fr = f(refl);
    if (fr < vals[0]) { const ex = c.map((v, j) => v + 2 * (v - worst[j])); const fe = f(ex); if (fe < fr) { pts[n] = ex; vals[n] = fe; } else { pts[n] = refl; vals[n] = fr; } }
    else if (fr < vals[n - 1]) { pts[n] = refl; vals[n] = fr; }
    else { const co = c.map((v, j) => v + 0.5 * (worst[j] - v)); const fc = f(co); if (fc < vals[n]) { pts[n] = co; vals[n] = fc; } else { for (let i = 1; i <= n; i++) { pts[i] = pts[i].map((v, j) => pts[0][j] + 0.5 * (v - pts[0][j])); vals[i] = f(pts[i]); } } }
  }
  const b = vals.indexOf(Math.min(...vals)); return { x: pts[b], f: vals[b] };
}
const result = {};
const laden = JSON.parse(fs.readFileSync('calib_laden.json', 'utf8').length ? fs.readFileSync('calib_laden.json', 'utf8') : '{}');
for (const LD of ['laden', 'ballast']) for (const k of Object.keys(SHIPS)) {
  const T = TARGET[k], spec = SHIPS[k];
  const decode = (x) => ({ kR: Math.exp(x[0]), kH: Math.exp(x[1]), cd: 1.2, kappa: x[2], kz: x[3], ...T.eng });
  const J = (x) => {
    const kR = Math.exp(x[0]), cd = Math.exp(x[1]), kappa = x[2], kz = x[3];
    if (cd < 0.1 || cd > 8 || kappa < 0.0 || kappa > 0.8 || kR < 0.05 || kR > 12 || kz < 0.18 || kz > 0.30) return 1e3;
    const ship = buildShip(spec, LD, decode(x));
    const tc = turningCircle(ship);
    if (!(tc.tdL > 0) || !(tc.advL > 0)) return 1e3;
    const zz = zigzag(ship); if (isNaN(zz)) return 1e3;
    return Math.pow((tc.tdL - T.tdL) / T.tdL, 2) + Math.pow((tc.advL - T.advL) / T.advL, 2) + 0.3 * Math.pow((zz - T.zz) / T.zz, 2);
  };
  let best = null;
  for (const start of [[Math.log(1.0), Math.log(1.0), 0.2, 0.25], [Math.log(2), Math.log(0.4), 0.0, 0.22], [Math.log(0.6), Math.log(2), 0.3, 0.2], [Math.log(1.5), Math.log(0.7), 0.1, 0.27]]) {
    const r = nelderMead(J, start, [0.4, 0.4, 0.15, 0.03], 90);
    if (!best || r.f < best.f) best = r;
  }
  const c = decode(best.x);
  const stopAt = (a) => crashStop(buildShip(spec, LD, { ...c, astern: a })).stopL;
  if (LD === 'ballast') c.astern = laden[k].astern; else {
  let lo = 0.15, hi = 1.2, slo = stopAt(lo) - T.stopL;
  for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2, fm = stopAt(mid) - T.stopL; if ((fm > 0) === (slo > 0)) { lo = mid; slo = fm; } else hi = mid; }
  c.astern = (lo + hi) / 2; }
  for (const key of ['kR', 'kH', 'kappa', 'kz', 'astern']) c[key] = +c[key].toFixed(3);
  result[k + '.' + LD] = c; console.log(k, LD, 'J', best.f.toFixed(4), JSON.stringify(c));
}
fs.writeFileSync('calib_all.json', JSON.stringify(result, null, 2));
