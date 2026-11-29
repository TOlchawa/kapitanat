// Wskaźniki manewrowe każdego statku (masa, droga hamowania, bezwymiarowy czas reakcji T') potrzebne modelowi prestiżu (../prestiz-model, ../ui-prototype/prestige.mjs).
// Ta sama metoda co w exp1.mjs. Wynik: ship-indicators.json. Użycie: node indicators.mjs
import { getShip, SHIPS, step, openWater, DEG } from './common.mjs';
import { turningCircle, crashStop, steady } from './tests.mjs';
import fs from 'fs';
const r = (x, n = 2) => +(+x).toFixed(n);
function nomotoTp(ship) {
  const s = steady(ship); const ctl = { nuCmd: 1, rudderCmd: 10 * DEG }; const rs = [];
  for (let i = 0; i < 60 * 2400; i++) { step(s, ship, ctl, openWater, 1 / 60); if (i % 60 === 0) rs.push(s.r); }
  const rss = rs.at(-1); let t = 0; for (let i = 0; i < rs.length; i++) if (rs[i] >= 0.632 * rss) { t = i; break; }
  return t * ship.vD / ship.L;
}
const out = {};
for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
  const sh = getShip(k, ld), tc = turningCircle(sh), cs = crashStop(sh);
  out[k + '.' + ld] = { dispKt: r(sh.disp / 1e6, 4), stopKm: r(cs.stopKm, 4), Tp: r(nomotoTp(sh), 2), advL: r(tc.advL), tdL: r(tc.tdL), stopL: r(cs.stopL, 1), L: sh.L, B: sh.B };
}
fs.writeFileSync(new URL('./ship-indicators.json', import.meta.url).pathname, JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) console.log(k.padEnd(16), JSON.stringify(v));
