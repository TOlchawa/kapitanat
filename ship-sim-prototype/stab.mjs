import { SHIPS, buildShip, newState, step, openWater } from './sim.mjs';
import { steady } from './tests.mjs';
for (const k of Object.keys(SHIPS)) for (const kappa of [-0.5, 0, 0.35]) {
  const ship = buildShip(SHIPS[k], 'laden', { kappa, kR: 0.8, cd: 2 });
  const s = steady(ship); s.r = 0.002;
  for (let i = 0; i < 60 * 1800; i++) step(s, ship, { nuCmd: 1, rudderCmd: 0 }, openWater, 1 / 60);
  console.log(k, 'kappa', kappa, 'r_end/r0', (Math.abs(s.r) / 0.002).toFixed(3), 'dpsi', (s.psi * 180 / Math.PI).toFixed(0));
}
