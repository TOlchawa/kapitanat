import { getShip, newState, step, openWater, KN, DEG } from './common.mjs';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const Tp = { feeder: 0.74, ulcv: 1.57, vlcc: 2.15, pctc: 1.05 };
for (const key of ['ulcv', 'vlcc', 'pctc']) {
  const ship = getShip(key, 'laden'); const vref = 8 * KN;
  for (const Kp of [0.6, 1, 2]) for (const f of [0.15, 0.4, 1.0]) {
    const s = newState(ship, 0, 0, 0, vref); const R = ship.ku * vref * vref; const a = vref / ship.vz; s.nu = clamp((a + Math.sqrt(a * a + 4 * R / ship.tBp)) / 2, 0, 1);
    const Td = f * Tp[key] * ship.L / vref; let maxPsi = 0, settle = null, maxRud = 0;
    for (let i = 0; i < 60 * 3600; i++) {
      const err = 10 * DEG - s.psi; const rud = clamp(Kp * err - Kp * Td * s.r, -35 * DEG, 35 * DEG);
      step(s, ship, { nuCmd: s.nu, rudderCmd: rud }, openWater, 1 / 60);
      maxPsi = Math.max(maxPsi, s.psi); maxRud = Math.max(maxRud, Math.abs(s.rudder));
      if (settle == null && i > 600 && Math.abs(err) < 0.5 * DEG && Math.abs(s.r) < 0.0002) settle = s.t;
    }
    console.log(key, 'Kp', Kp, 'Td f', f, 'overshoot deg', ((maxPsi / DEG) - 10).toFixed(1), 'settle min', settle ? (settle / 60).toFixed(1) : 'n/a', 'maxRud', (maxRud / DEG).toFixed(0));
  }
}
