import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
const res = await page.evaluate(() => {
  const K = window.__kap, A = K.app, out = {};
  A.paused = true;
  // 1. determinizm: predykcja = rzeczywisty bieg przy stałych nastawach
  K.setTel(7); K.setRudder(20);
  const pr = K.predict();
  const ctl = K.makeCtl(); const s = K.cloneState(A.s);
  const act = {};
  for (let i = 1; i <= 90 * 60; i++) { K.step(s, A.ship, ctl, K.env, K.DT); if (i % 1800 === 0) act[i / 60] = { x: s.x, y: s.y, psi: s.psi }; }
  out.det = pr.marks.map((m) => ({ t: m.t, dx: Math.abs(m.st.x - act[m.t].x), dy: Math.abs(m.st.y - act[m.t].y), dpsi: Math.abs(m.st.psi - act[m.t].psi) }));
  // 2. koło ewolucji PCTC laden: 35° przy pełnej prędkości (jak tests.mjs)
  const ship = K.getShip('pctc', 'laden');
  const ns = (nu) => { const q = window.newState(ship, 0, 0, 0, ship.vD); q.nu = 1; return q; };
  const q = ns(); const c2 = { nuCmd: 1, rudderCmd: 35 * Math.PI / 180 };
  let tdL = null, adv = null;
  for (let i = 0; i < 60 * 3600; i++) { K.step(q, ship, c2, K.env, K.DT); if (adv == null && q.psi >= Math.PI / 2) adv = q.x / ship.L; if (q.psi >= Math.PI) { tdL = q.y / ship.L; break; } }
  out.tc = { advL: adv, tdL };
  // 3. astern: z 8,8 kn Cała wstecz
  K.loadScenario(); A.paused = true;
  K.setTel(0);
  const ctl3 = K.makeCtl(); const s3 = K.cloneState(A.s); let stopT = null, stopX = null, minU = 0, minUt = null;
  for (let i = 1; i <= 60 * 1800; i++) { K.step(s3, A.ship, ctl3, K.env, K.DT); if (s3.u < minU) { minU = s3.u; minUt = s3.t; } if (stopT == null && s3.u <= 0) { stopT = s3.t; stopX = (s3.x - A.s.x) / A.ship.L; } }
  out.astern = { stopT, stopL: stopX, maxAsternKn: minU / 0.514444, at: minUt, uEnd: s3.u / 0.514444 };
  return out;
});
console.log(JSON.stringify(res, null, 1));
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load resource')).join('\n') || '(brak błędów)');
await browser.close();
