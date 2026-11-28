import { getShip, newState, step, openWater, KN, DEG } from './common.mjs';
import { turningCircle, crashStop } from './tests.mjs';
const sh = getShip('vlcc', 'laden'); const tc = turningCircle(sh);
console.log('VLCC TD', tc.tdL.toFixed(2), 'adv', tc.advL.toFixed(2), 'stop', crashStop(sh).stopL.toFixed(1));
for (const k of ['vlcc', 'ulcv', 'feeder', 'pctc']) {
  const sh2 = getShip(k, 'laden'); const s = newState(sh2); let maxr = 0, psi10 = 0;
  for (let i = 0; i < 60 * 900; i++) { const t = i / 60; step(s, sh2, { nuCmd: t < 60 ? 1 : 0, rudderCmd: 35 * DEG }, openWater, 1 / 60); maxr = Math.max(maxr, s.r); if (i === 60 * 600) psi10 = s.psi / DEG; }
  console.log('kick 60 s', k, 'kurs po 10 min', psi10.toFixed(0), 'deg; max r', (maxr / DEG).toFixed(3), 'deg/s; u po 15 min kn', (s.u / KN).toFixed(2), 'posuw m', s.x.toFixed(0));
}
