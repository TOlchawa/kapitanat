import { SHIPS, buildShip, newState, step, openWater, KN } from './sim.mjs';
const DT = 1 / 60;
export function steady(ship, env = openWater) {
  const s = newState(ship, 0, 0, 0, ship.vD); s.nu = 1; return s;
}
export function turningCircle(ship, deltaDeg = 35, dir = 1) {
  const s = steady(ship); const L = ship.L;
  const ctl = { nuCmd: 1, rudderCmd: dir * deltaDeg * Math.PI / 180 };
  let adv = null, tr = null, td = null, t90 = null, t180 = null, minU = ship.vD, rmax = 0;
  const psi0 = 0;
  for (let i = 0; i < 60 * 3600; i++) {
    step(s, ship, ctl, openWater, DT);
    const dpsi = dir * (s.psi - psi0);
    minU = Math.min(minU, s.u); rmax = Math.max(rmax, Math.abs(s.r));
    if (adv == null && dpsi >= Math.PI / 2) { adv = s.x; tr = dir * s.y; t90 = s.t; }
    if (td == null && dpsi >= Math.PI) { td = dir * s.y; t180 = s.t; break; }
  }
  return { advL: adv / L, trL: tr / L, tdL: td / L, t90, t180, speedAtEnd: s.u / ship.vD, rmaxDegS: rmax * 180 / Math.PI, uMinKn: minU / KN };
}
export function crashStop(ship, nu0 = 1) {
  const s = steady(ship); const L = ship.L;
  const ctl = { nuCmd: -1, rudderCmd: 0 };
  let dist = 0, t = 0;
  for (let i = 0; i < 60 * 7200; i++) {
    step(s, ship, ctl, openWater, DT);
    if (s.u <= 0.0) { return { stopL: s.x / L, stopKm: s.x / 1000, timeMin: s.t / 60, latL: Math.abs(s.y) / L }; }
  }
  return { stopL: NaN };
}
export function zigzag(ship, dev = 10) {
  const s = steady(ship); const L = ship.L; const d = dev * Math.PI / 180;
  let cmd = d, n = 0, firstOver = null, maxPsi = 0; const ctl = { nuCmd: 1, rudderCmd: cmd };
  let phase = 0; // 0: do pierwszej zmiany; potem
  let over1 = null, track = [];
  for (let i = 0; i < 60 * 3600 && n < 3; i++) {
    ctl.rudderCmd = cmd;
    step(s, ship, ctl, openWater, DT);
    if (cmd > 0 && s.psi >= d) { cmd = -d; n++; maxPsi = s.psi; if (n === 1) {} }
    else if (cmd < 0 && s.psi <= -d) { cmd = d; n++; }
    if (n === 1 && cmd < 0) { maxPsi = Math.max(maxPsi, s.psi); }
    if (n === 2 && over1 == null) { over1 = (maxPsi - d) * 180 / Math.PI; }
  }
  return { firstOvershootDeg: over1 };
}
if ((process.argv[1] ?? '').endsWith('tests.mjs')) {
  const which = process.argv[2] ?? 'all';
  for (const k of Object.keys(SHIPS)) {
    if (which !== 'all' && which !== k) continue;
    for (const ld of ['laden', 'ballast']) {
      const ship = buildShip(SHIPS[k], ld);
      const tc = turningCircle(ship);
      const cs = crashStop(ship);
      console.log(k, ld, 'disp kt', (ship.disp / 1e6).toFixed(1), 'Tdes MN', (ship.tDesign / 1e6).toFixed(2), 'ku', ship.ku.toFixed(0),
        'TC', JSON.stringify(Object.fromEntries(Object.entries(tc).map(([a, b]) => [a, +(+b).toFixed(2)]))),
        'STOP', JSON.stringify(Object.fromEntries(Object.entries(cs).map(([a, b]) => [a, +(+b).toFixed(2)]))));
    }
  }
}
