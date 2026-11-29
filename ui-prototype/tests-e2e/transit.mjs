import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
const SHIPS = (process.argv[2] || 'feeder,pctc,vlcc,ulcv').split(',');
const ids = await page.evaluate(() => window.__kap.PORTS.filter((p) => p.scen.some((x) => x.id === 'transit')).map((p) => p.id));
console.log('porty z tranzytem:', ids.join(','));
for (const ID of ids) for (const SHIP of SHIPS) {
const out = await page.evaluate(([ID, SHIP]) => {
  const K = window.__kap, A = K.app, D = Math.PI / 180, res = [];
  const wrap = (a) => ((a + 540) % 360) - 180;
  function target(s, LA) {
    const ax = (K.port.scen.find((x) => x.id === 'transit') || {}).axis || K.port.axis; let best = 1e18, seg = 0, tt = 0;
    for (let i = 0; i + 1 < ax.length; i++) { const a = ax[i], b = ax[i + 1], dn = b[0] - a[0], de = b[1] - a[1], L2 = dn * dn + de * de; let t = ((s.x - a[0]) * dn + (s.y - a[1]) * de) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(s.x - (a[0] + dn * t), s.y - (a[1] + de * t)); if (d < best) { best = d; seg = i; tt = t; } }
    let rem = LA, i = seg, a = ax[i], b = ax[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), pos = tt * L;
    while (pos + rem > L && i + 2 < ax.length) { rem -= (L - pos); i++; a = ax[i]; b = ax[i + 1]; L = Math.hypot(b[0] - a[0], b[1] - a[1]); pos = 0; }
    const f = Math.min(1, (pos + rem) / L);
    const dn = b[0] - a[0], de = b[1] - a[1], Ls = Math.hypot(dn, de);
    const cross = ((s.x - ax[seg][0]) * (-(ax[seg+1][1]-ax[seg][1]) / Math.hypot(ax[seg+1][0]-ax[seg][0], ax[seg+1][1]-ax[seg][1])) + (s.y - ax[seg][1]) * ((ax[seg+1][0]-ax[seg][0]) / Math.hypot(ax[seg+1][0]-ax[seg][0], ax[seg+1][1]-ax[seg][1])));
    return { tx: a[0] + dn * f, ty: a[1] + de * f, cross };
  }
  for (const [LA, KP, KD] of [[500,8,150],[800,8,150]]) {
    A.shipKey = SHIP; A.loading = 'laden'; K.setPort(ID); const si = K.port.scen.findIndex((x) => x.id === 'transit'); A.scen = si;
    K.closeWorld(); K.loadScenario(); K.app.steerMode = 'angle';
    let maxc = 0;
    while (!A.contact && !A.missionDone && A.s.t < 4800) {
      const s = A.s, tg = target(s, LA); maxc = Math.max(maxc, Math.abs(tg.cross));
      const des = Math.atan2(tg.ty - s.y, tg.tx - s.x) / D;
      K.setRudder(Math.max(-25, Math.min(25, KP * wrap(des - s.psi / D) - KD * (s.r / D))));
      K.advance(0.1);
    }
    res.push(JSON.stringify({ id: ID, ship: SHIP, done: A.missionDone, contact: A.contact && A.contact.kind, t: Math.round(A.s.t), x: Math.round(A.s.x), y: Math.round(A.s.y), maxCross: Math.round(maxc), LA }));
    if (A.missionDone) break;
  }
  return res;
}, [ID, SHIP]);
out.forEach((r) => console.log(r));
}
await browser.close();
