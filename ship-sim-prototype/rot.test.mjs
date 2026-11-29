// Test regulatora zwrotu (ROT) na modelu barki: node rot.test.mjs
import fs from 'fs';
import assert from 'assert';
import { SHIPS, buildShip, newState, step, openWater, KN } from './sim.mjs';
const calib = JSON.parse(fs.readFileSync(new URL('./calib_all.json', import.meta.url), 'utf8'));
const DT = 1 / 60, D = Math.PI / 180;
function run(key, ld, nu, setDegMin, T) {
  const ship = buildShip(SHIPS[key], ld, calib[key + '.' + ld]);
  const s = newState(ship, 0, 0, 0, ship.vD * nu); s.nu = nu;
  const ctl = { nuCmd: nu, rudderCmd: 0, rotSet: setDegMin * D / 60 };
  let maxR = 0, tSettle = 0;
  for (let i = 0; i < T * 60; i++) {
    step(s, ship, ctl, openWater, DT);
    const rr = s.r * 60 / D; maxR = Math.max(maxR, Math.abs(rr));
    if (Math.abs(rr - setDegMin) > 0.1 * Math.abs(setDegMin)) tSettle = i / 60;
  }
  return { rot: s.r * 60 / D, maxR, tSettle, rudder: s.rudder / D, ship };
}
let n = 0; const t = (name, fn) => { fn(); n++; console.log('OK   ' + name); };
t('barka 7 kn: zadany zwrot 20°/min osiągany bez dużego przeregulowania', () => {
  const r = run('barka', 'laden', 1, 20, 300);
  assert.ok(Math.abs(r.rot - 20) < 0.5, 'ustalony zwrot ' + r.rot);
  assert.ok(r.maxR < 22, 'przeregulowanie: ' + r.maxR); assert.ok(r.tSettle < 120, 'ustalenie po ' + r.tSettle + ' s');
});
t('barka: znak zwrotu zgodny z zadanym (lewo ujemny)', () => {
  const r = run('barka', 'ballast', 0.6, -15, 300);
  assert.ok(Math.abs(r.rot + 15) < 0.5, 'ustalony zwrot ' + r.rot);
});
t('zwrot zero utrzymuje kurs prosto (ster wraca do środka)', () => {
  const r = run('barka', 'laden', 1, 0, 120);
  assert.ok(Math.abs(r.rot) < 0.2 && Math.abs(r.rudder) < 0.5, 'zwrot ' + r.rot + ', ster ' + r.rudder);
});
t('przy małej prędkości regulator nasyca ster, ale nie rozchodzi się (zwrot ograniczony ramieniem steru)', () => {
  const r = run('barka', 'laden', 0.3, 10, 400);
  assert.ok(r.maxR < 20, 'maks. zwrot ' + r.maxR);
});
t('bez rotSet ster idzie za rudderCmd jak dotąd', () => {
  const ship = buildShip(SHIPS.barka, 'laden', calib['barka.laden']); const s = newState(ship, 0, 0, 0, ship.vD);
  for (let i = 0; i < 60 * 40; i++) step(s, ship, { nuCmd: 1, rudderCmd: 10 * D }, openWater, DT);
  assert.ok(Math.abs(s.rudder / D - 10) < 0.01);
});
console.log('\nGotowe: ' + n + ' testów regulatora przeszło.');
