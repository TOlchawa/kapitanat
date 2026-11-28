import { getShip, SHIPS, newState, step, openWater, KN, DEG, RHO } from './common.mjs';
import fs from 'fs';
const r2 = (x, n = 2) => +(+x).toFixed(n);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const DT = 1 / 60;
const out = { canal: {}, squat: {}, berth: {}, energy: {}, windTons: {} };

// ---------- A. kanał testowy ----------
const CANAL = { Wb: 121, H: 24, slope: 4 };
const Ac = ((CANAL.Wb + CANAL.Wb + 2 * CANAL.slope * CANAL.H) / 2) * CANAL.H;
function canalEnv(wind) {
  return {
    depth: () => CANAL.H,
    blockage: (s, ship) => (ship.B * ship.T) / Ac,
    banks: (s, ship) => {
      const half = (ship.B / 2) * Math.abs(Math.cos(s.psi)) + (ship.L / 2) * Math.abs(Math.sin(s.psi));
      const Y = CANAL.Wb / 2 + CANAL.slope * (CANAL.H - ship.T);
      return { port: Y + s.y - half, stbd: Y - s.y - half };
    },
    current: () => [0, 0],
    wind: wind ?? (() => [0, 0]),
  };
}
function nuFF(ship, u) { const R = ship.ku * u * u; const a = u / ship.vz; return clamp((a + Math.sqrt(a * a + (4 * R) / ship.tBp)) / 2, 0, 1); }
function canalRun(key, ld, vKn, { y0 = 10, windMS = 0, tWind = 300, tMax = 1800 } = {}) {
  const ship = getShip(key, ld, { kBank: 0.01 });
  const wind = windMS > 0 ? (x, y, t) => (t > tWind ? [90, windMS] : [0, 0]) : null;
  const env = canalEnv(wind);
  const vref = vKn * KN;
  const s = newState(ship, 0, y0, 0, vref); s.nu = nuFF(ship, vref);
  const Tp = { feeder: 0.74, ulcv: 1.57, vlcc: 2.15, pctc: 1.05 }[key];
  const Kp = 2, Td = 1.0 * Tp * ship.L / vref;
  let maxY = 0, minBank = 1e9, maxRud = 0, maxSq = 0, hit = false, minUkc = 1e9;
  for (let i = 0; i < tMax / DT; i++) {
    const psiRef = clamp(-Math.atan2(s.y, 1.5 * ship.L), -15 * DEG, 15 * DEG);
    const rud = clamp(Kp * (psiRef - s.psi) - Kp * Td * s.r, -35 * DEG, 35 * DEG);
    const nuCmd = clamp(nuFF(ship, vref) + 0.6 * (vref - s.u), 0, 1);
    step(s, ship, { nuCmd, rudderCmd: rud }, env, DT);
    const b = env.banks(s, ship); const d = Math.min(b.port, b.stbd);
    maxY = Math.max(maxY, Math.abs(s.y)); minBank = Math.min(minBank, d); maxRud = Math.max(maxRud, Math.abs(s.rudder));
    maxSq = Math.max(maxSq, s.squat); minUkc = Math.min(minUkc, s.ukc);
    if (d <= 0) { hit = 'brzeg'; break; }
    if (s.ukc <= 0) { hit = 'dno'; break; }
  }
  return { hit, maxY: r2(maxY, 1), minBankM: r2(minBank, 1), minBankB: r2(minBank / ship.B), maxRudDeg: r2(maxRud / DEG, 1), maxSquat: r2(maxSq), minUkc: r2(minUkc), uEndKn: r2(s.u / KN) };
}
for (const key of Object.keys(SHIPS)) {
  out.canal[key] = {};
  const ld = key === 'vlcc' ? 'ballast' : 'laden';
  for (const v of [5, 8, 11, 14]) {
    out.canal[key][v] = { ld, calm: canalRun(key, ld, v), wind10: canalRun(key, ld, v, { windMS: 10 }) };
  }
}
// ---------- B. squat w kanale i na wodzie otwartej ----------
for (const key of Object.keys(SHIPS)) {
  const ship = getShip(key, 'laden'); const S = (ship.B * ship.T) / Ac; out.squat[key] = { S: r2(S, 3), h_over_T: r2(CANAL.H / ship.T) };
  for (const v of [6, 8, 10, 12]) {
    const Vk = v; const fd = clamp((3 - CANAL.H / ship.T) / 1.6, 0, 1);
    out.squat[key][v] = r2(ship.Cb * Vk * Vk / 100 * (6 * clamp(S, 0.1, 0.35) + 0.4) * fd);
  }
}
// ---------- D. energia dobijania ----------
for (const key of Object.keys(SHIPS)) {
  const ship = getShip(key, 'laden'); const { L, B, T, Cb } = ship; const m = ship.disp;
  const K = (0.19 * Cb + 0.11) * L, R2 = Math.pow(L / 4, 2) + Math.pow(B / 2, 2);
  const Ce = (K * K + Math.pow(B / 2, 2)) / (K * K + R2); const Cm = 1 + (2 * T) / B;
  out.energy[key] = { Cm: r2(Cm), Ce: r2(Ce) };
  for (const v of [0.05, 0.1, 0.15, 0.3]) out.energy[key]['v' + v] = r2((0.5 * m * v * v * Cm * Ce) / 1000, 0); // kJ
}
// ---------- C. dobijanie z holownikami ----------
function thrCapEarly(ship) { return ship.thrusterF; }
function berth(key, ld, W, nTugs, { gap0 = 80, tMax = 3000 } = {}) {
  const ship = getShip(key, ld); const { L, B } = ship; const bp = SHIPS[key].tug.bpT * 9810;
  const yq = 0;
  const env = { depth: () => 30, current: () => [0, 0], wind: () => [90, W], banks: null };
  const s = newState(ship, 0, -(gap0 + B / 2), 0, 0.1);
  const nF = nTugs === 1 ? 0 : Math.ceil(nTugs / 2), nA = nTugs === 1 ? 1 : Math.floor(nTugs / 2); const xF = 0.38 * L, xA = -0.38 * L;
  const my = ship.disp + ship.may, Iz = ship.Iz + ship.Jz;
  const Fwind = 0.5 * 1.225 * 1.06 * ship.AL * W * W; // N, toward west (−y)
  const Nwind = -Fwind * ship.xWind;                  // moment wiatru: Fy_wiatr = −Fwind (na zachód)
  let tugUse = 0;
  for (let i = 0; i < tMax / DT; i++) {
    const half = (B / 2) * Math.abs(Math.cos(s.psi)) + (L / 2) * Math.abs(Math.sin(s.psi));
    const gap = yq - (s.y + half);
    const vlat = s.u * Math.sin(s.psi) + s.v * Math.cos(s.psi);
    if (gap <= 0) { const ok = vlat <= 0.15 && Math.abs(s.psi) <= 6 * DEG; return { ok, t: r2(s.t / 60, 1), vContact: r2(vlat, 3), psiDeg: r2(s.psi / DEG, 1), tugUse: r2(tugUse) }; }
    if (gap > 400 || vlat < -0.5) return { ok: false, t: r2(s.t / 60, 1), drift: true, tugUse: r2(tugUse) };
    const vref = clamp(0.08 + 0.004 * gap, 0.08, 0.3);
    const Fy = (my * (vref - vlat)) / 40 + Fwind;                // tugs/ster dziobowy dają +y (ku nabrzeżu)
    const N = -Iz * (s.psi / (45 * 45) + (2 * s.r) / 45) + (-Nwind);
    let FF = (N - xA * Fy) / (xF - xA), FA = Fy - FF;
    if (nA === 0) { FA = 0; FF = Fy; }
    if (nF === 0 && thrCapEarly(ship) === 0) { /* tylko rufa */ }
    const ctl = { nuCmd: s.u > 0.05 ? -0.15 : 0, rudderCmd: 0, tugs: [], thruster: 0 };
    let thrCap = ship.thrusterF / (1 + Math.pow(s.u / 2, 2));
    if (thrCap > 0) { const thr = clamp(FF, -thrCap, thrCap); ctl.thruster = thr / ship.thrusterF * (1 + Math.pow(s.u / 2, 2)); FF -= thr; }
    if (nF > 0) ctl.tugs.push({ x: xF, y: -B / 2, dirDeg: 90, p: clamp(FF / (nF * bp), -1, 1), bp: nF * bp });
    if (nA > 0) ctl.tugs.push({ x: xA, y: -B / 2, dirDeg: 90, p: clamp(FA / (nA * bp), -1, 1), bp: nA * bp });
    tugUse = Math.max(tugUse, ...ctl.tugs.map((t) => Math.abs(t.p)), 0);
    step(s, ship, ctl, env, DT);
  }
  return { ok: false, t: r2(s.t / 60, 1), timeout: true, tugUse: r2(tugUse) };
}
for (const key of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
  const ship = getShip(key, ld);
  out.windTons[key + '.' + ld] = {};
  const row = {};
  for (const W of [0, 5, 10, 15, 20]) {
    out.windTons[key + '.' + ld][W] = r2(0.065 * ship.AL * W * W / 1000, 0);
    let need = null, last = null;
    for (let n = 0; n <= 4; n++) { const r = berth(key, ld, W, n); if (r.ok) { need = n; last = r; break; } last = r; }
    row[W] = need == null ? { need: '>4', last } : { need, t: last.t, vC: last.vContact, use: last.tugUse };
  }
  out.berth[key + '.' + ld] = row;
}
fs.writeFileSync('exp3.json', JSON.stringify(out, null, 1));
for (const k of Object.keys(out.canal)) for (const [v, r] of Object.entries(out.canal[k])) console.log('canal', k, v, r.ld, 'calm', JSON.stringify(r.calm), 'wind10', JSON.stringify(r.wind10));
for (const [k, row] of Object.entries(out.berth)) console.log('berth', k, JSON.stringify(row));
