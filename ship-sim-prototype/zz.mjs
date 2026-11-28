import { step, openWater } from './sim.mjs';
import { steady } from './tests.mjs';
const DT = 1 / 60;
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
