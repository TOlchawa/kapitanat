import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const K = window.__kap, res = [];
  for (const id of (Array.isArray(K.PORTS) ? K.PORTS.map((p) => p.id) : Object.keys(K.PORTS))) {
    K.setPort(id);
    const axes = [K.port.axis, ...K.port.scen.filter((x) => x.axis).map((x) => x.axis)]; const bad = [];
    let n = 0;
    for (const ax of axes) for (let i = 0; i + 1 < ax.length; i++) {
      const a = ax[i], b = ax[i + 1], dn = b[0] - a[0], de = b[1] - a[1], L = Math.hypot(dn, de), ux = dn / L, uy = de / L;
      for (let d = 0; d <= L; d += 0.3) for (const off of [0, 20, -20]) {
        const x = a[0] + ux * d - uy * off, y = a[1] + uy * d + ux * off; n++;
        if (K.landKind(x, y)) { if (bad.length < 3) bad.push([Math.round(x), Math.round(y), Math.round(d), off]); }
      }
    }
    res.push(id + ' pkt ' + n + ' lądy ' + JSON.stringify(bad));
  }
  return res;
});
out.forEach((r) => console.log(r));
await browser.close();
