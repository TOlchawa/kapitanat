import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
const out = [];
for (const [ship, ld] of [['feeder', 'laden'], ['feeder', 'ballast'], ['vlcc', 'laden'], ['vlcc', 'ballast'], ['ulcv', 'ballast']]) {
  await page.selectOption('#selShip', ship); await page.selectOption('#selLoad', ld); await page.selectOption('#selScen', '3');
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const K = window.__kap, A = K.app; A.paused = false; A.timeScale = 1;
    const L = A.ship.L, B = A.ship.B, D = Math.PI / 180;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let phase = 'A', log = [], tPhase = {}, minX = 1e9, maxPsi = 0;
    const gap = () => 900 - (A.s.x + B / 2);
    const startGap = gap();
    for (let i = 0; i < 40000 && !A.contact; i++) {
      const s = A.s;
      if (phase === 'A') {
        K.setTug('bow', 0.7); K.setTug('stern', 0.7); K.setThr(0.8);
        if (gap() >= L * 0.55) { phase = 'B'; tPhase.A = s.t; }
      } else if (phase === 'B') {
        const err = 180 * D - s.psi, rd = clamp(err / 60, -0.01, 0.01), c = clamp((rd - s.r) * 90, -1, 1);
        K.setTug('bow', c); K.setTug('stern', -c); K.setThr(c);
        if (Math.abs(err) < 4 * D && Math.abs(s.r) < 0.003) { phase = 'C'; tPhase.B = s.t; K.setTug('bow', 0); K.setTug('stern', 0); K.setThr(0); K.setTel(6); }
      } else if (phase === 'C') {
        const tgtY = 0, tgtX = -120;
        const brg = Math.atan2(tgtY - s.y, tgtX - s.x); let err = brg - s.psi; err = Math.atan2(Math.sin(err), Math.cos(err));
        K.setRudder(clamp(err / D * 2.2 - s.r / D * 25, -35, 35));
        if (s.x < -150) { phase = 'done'; tPhase.C = s.t; break; }
      }
      K.advance(0.1);
      minX = Math.min(minX, s.x);
      if (s.t > 4000) break;
    }
    const s = A.s;
    return { ship: A.shipKey + '/' + A.loading, phase, t: Math.round(s.t), x: Math.round(s.x), y: Math.round(s.y), psi: Math.round(s.psi / D), contact: A.contact ? (A.contact.reason || A.contact.kind || JSON.stringify(A.contact).slice(0, 80)) : null, tPhase, startGap: +startGap.toFixed(1) };
  });
  console.log(JSON.stringify(r));
}
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
