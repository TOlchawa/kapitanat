import { getShip, SHIPS, newState, step, openWater, KN, DEG } from './common.mjs';
import { turningCircle, crashStop, steady } from './tests.mjs';
import { zigzag } from './zz.mjs';
import fs from 'fs';
const out = { table: [], dt: {}, perf: {}, kick: {}, drift: {} };
const r2 = (x, n = 2) => +(+x).toFixed(n);
function nomoto(ship) {
  const s = steady(ship); const ctl = { nuCmd: 1, rudderCmd: 10 * DEG }; const rs = [];
  for (let i = 0; i < 60 * 2400; i++) { step(s, ship, ctl, openWater, 1 / 60); if (i % 60 === 0) rs.push(s.r); }
  const rss = rs.at(-1); let t = 0; for (let i = 0; i < rs.length; i++) if (rs[i] >= 0.632 * rss) { t = i; break; }
  return { Tp: r2(t * ship.vD / ship.L), Kp: r2(rss * ship.L / ship.vD / (10 * DEG)) };
}
function stability(ship) {
  const s = steady(ship); s.r = 0.002;
  for (let i = 0; i < 60 * 1800; i++) step(s, ship, { nuCmd: 1, rudderCmd: 0 }, openWater, 1 / 60);
  return r2(Math.abs(s.r) / 0.002, 3);
}
for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
  const sh = getShip(k, ld);
  const tc = turningCircle(sh), cs = crashStop(sh), n = nomoto(sh);
  out.table.push({ ship: k, ld, dispKt: r2(sh.disp / 1e6, 1), advL: r2(tc.advL), tdL: r2(tc.tdL), uRel: r2(tc.speedAtEnd), rDegS: r2(tc.rmaxDegS), stopL: r2(cs.stopL, 1), stopKm: r2(cs.stopKm), stopMin: r2(cs.timeMin, 1), zz10: r2(zigzag(sh), 1), Tp: n.Tp, Kp: n.Kp, stab: stability(sh) });
}
// zbieżność względem kroku czasu (VLCC, załadowany)
{
  const sh = getShip('vlcc', 'laden');
  for (const dt of [1 / 60, 1 / 10, 0.5, 1, 2]) {
    const s = steady(sh); const ctl = { nuCmd: 1, rudderCmd: 35 * DEG }; let adv = null, td = null;
    for (let i = 0; i < 3600 / dt; i++) { step(s, sh, ctl, openWater, dt); if (adv == null && s.psi >= Math.PI / 2) adv = s.x; if (td == null && s.psi >= Math.PI) { td = s.y; break; } }
    const s2 = steady(sh); let stop = null;
    for (let i = 0; i < 7200 / dt; i++) { step(s2, sh, { nuCmd: -1, rudderCmd: 0 }, openWater, dt); if (s2.u <= 0) { stop = s2.x; break; } }
    out.dt[dt.toFixed(3)] = { advL: r2(adv / sh.L), tdL: r2(td / sh.L), stopL: r2(stop / sh.L, 2) };
  }
}
// wydajność
{
  const sh = getShip('vlcc', 'laden'); const s = steady(sh); const N = 3e6; const t0 = process.hrtime.bigint();
  for (let i = 0; i < N; i++) step(s, sh, { nuCmd: 1, rudderCmd: (i % 7200 < 3600 ? 5 : -5) * DEG }, openWater, 1 / 60);
  const dtms = Number(process.hrtime.bigint() - t0) / 1e6;
  out.perf = { steps: N, ms: r2(dtms, 0), stepsPerSec: Math.round(N / (dtms / 1000)), shipHoursPerSec: r2((N / 60 / 3600) / (dtms / 1000), 1) };
}
// kick ahead: statek stoi, ster hard, obroty 60% przez 40 s, potem stop
for (const k of ['vlcc', 'ulcv', 'feeder']) {
  const sh = getShip(k, 'laden'); const s = newState(sh); let maxr = 0, adv = 0;
  for (let i = 0; i < 60 * 600; i++) {
    const t = i / 60; step(s, sh, { nuCmd: t < 40 ? 0.6 : 0, rudderCmd: 35 * DEG }, openWater, 1 / 60);
    maxr = Math.max(maxr, s.r);
    if (Math.abs(t - 300) < 1 / 60) adv = s.x;
  }
  out.kick[k] = { headingAfter10minDeg: r2(s.psi / DEG, 0), maxRDegS: r2(maxr / DEG, 3), headwayAt5minM: r2(adv, 0), uAt10minKn: r2(s.u / KN) };
}
// dryf w wietrze: stoi bez holowników, wiatr z lewej burty 10 i 15 m/s
for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
  const sh = getShip(k, ld);
  for (const W of [10, 15]) {
    const env = { ...openWater, wind: () => [270, W] }; // wiatr z zachodu, statek skierowany na północ => burta lewa
    const s = newState(sh); for (let i = 0; i < 60 * 600; i++) step(s, sh, { nuCmd: 0, rudderCmd: 0 }, env, 1 / 60);
    out.drift[`${k}.${ld}.${W}`] = { vKn: r2(Math.hypot(s.u, s.v) / KN), driftM10min: r2(s.y, 0), headingDeg: r2(s.psi / DEG, 0) };
  }
}
fs.writeFileSync('exp1.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.table.map(r => Object.values(r).join(' | ')), null, 0).replace(/","/g, '\n'));
console.log(JSON.stringify(out.dt)); console.log(JSON.stringify(out.perf)); console.log(JSON.stringify(out.kick));
for (const [a, b] of Object.entries(out.drift)) console.log(a, JSON.stringify(b));
