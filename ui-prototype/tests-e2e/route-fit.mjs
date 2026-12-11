// Czy statek przejdzie tor skryptowym pilotem (pure pursuit; w zakrętach zwalnia do „bardzo mała naprzód”)?
// Użycie: node route-fit.mjs [statki] [porty] [scenariusze]   np.: node route-fit.mjs ulcv,vlcc rtm,nyc entry,transit
// entry: do końca osi podejścia (60 m od jej końca, 250 m przed nabrzeżem); transit: do zielonej linii na końcu toru.
// To pilot skryptowy, nie człowiek: porażka znaczy „trudne”, nie „niemożliwe”.
// Piąty argument `assist`: pilot dodatkowo steruje parą holowników (dziobowy i rufowy w przeciwnych kierunkach, tak jak skręt sterem); dla statków, które bez holowników
// nie utrzymają kursu przy wietrze (heavylift: ogromna nawiewność, mała prędkość), czyli tak, jak pływałby człowiek.
import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(1500);
const SHIPS = (process.argv[2] || 'feeder,pctc,ulcv,vlcc').split(',');
const only = (process.argv[3] || '').split(',').filter(Boolean);
const SCENS = (process.argv[4] || 'entry,transit').split(',');
const ASSIST = process.argv[5] === 'assist';
const ids = await page.evaluate((only) => window.__kap.PORTS.filter((p) => p.id !== 'cw' && (!only.length || only.includes(p.id))).map((p) => p.id), only);
for (const ID of ids) for (const SC of SCENS) for (const SHIP of SHIPS) {
  const out = await page.evaluate(([ID, SHIP, SC, ASSIST]) => {
    const K = window.__kap, A = K.app, D = Math.PI / 180, wrap = (a) => ((a + 540) % 360) - 180;
    const si = K.PORTS.find((p) => p.id === ID).scen.findIndex((x) => x.id === SC);
    if (si < 0) return null;
    function target(s, LA, ax) {
      let best = 1e18, seg = 0, tt = 0;
      for (let i = 0; i + 1 < ax.length; i++) { const a = ax[i], b = ax[i + 1], dn = b[0] - a[0], de = b[1] - a[1], L2 = dn * dn + de * de || 1; let t = ((s.x - a[0]) * dn + (s.y - a[1]) * de) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(s.x - (a[0] + dn * t), s.y - (a[1] + de * t)); if (d < best) { best = d; seg = i; tt = t; } }
      let rem = LA, i = seg, a = ax[i], b = ax[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, pos = tt * L;
      while (pos + rem > L && i + 2 < ax.length) { rem -= (L - pos); i++; a = ax[i]; b = ax[i + 1]; L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; pos = 0; }
      const f = Math.min(1, (pos + rem) / L);
      return { tx: a[0] + (b[0] - a[0]) * f, ty: a[1] + (b[1] - a[1]) * f, off: best };
    }
    let r;
    for (const [LA, SLOW] of [[500, false], [800, false], [300, false], [400, true], [800, true], [300, true]]) {   // wariant: długość wyprzedzenia, ciągła mała prędkość
      A.shipKey = SHIP; A.loading = 'laden'; K.setPort(ID); A.scen = si; K.closeWorld(); K.loadScenario(); A.steerMode = 'angle';   // pilot skryptowy zadaje kąt steru (barka domyślnie ma dźwignię zwrotu)
      const sc = K.port.scen[si], ax = sc.axis || K.port.axis, end = ax[ax.length - 1]; let maxOff = 0, reached = false, tel = A.tel;
      while (!A.contact && A.s.t < 4800) {
        const s = A.s, tg = target(s, LA, ax), tg2 = target(s, LA * 2.5, ax); maxOff = Math.max(maxOff, tg.off);
        if (SC === 'transit' ? A.missionDone : Math.hypot(s.x - end[0], s.y - end[1]) < 60) { reached = true; break; }
        const b1 = Math.atan2(tg.ty - s.y, tg.tx - s.x) / D, b2 = Math.atan2(tg2.ty - tg.ty, tg2.tx - tg.tx) / D;
        const want = (SLOW || Math.abs(wrap(b2 - b1)) > 18 || Math.abs(wrap(b1 - s.psi / D)) > 20 ? 5 : 6) + (SHIP === 'motorowka' ? 1 : 0);   // motorówka: o stopień szybciej (przy 3 kn wiatr znosi lekką łódź z toru)
        if (want !== tel) { tel = want; K.setTel(tel); }
        const rc = Math.max(-25, Math.min(25, 8 * wrap(b1 - s.psi / D) - 150 * (s.r / D)));
        K.setRudder(rc);
        if (ASSIST) { K.setTug('bow', rc / 25); K.setTug('stern', -rc / 25); }
        K.advance(0.1);
      }
      r = { id: ID, sc: SC, ship: SHIP, ok: reached, contact: A.contact && A.contact.kind, at: [Math.round(A.s.x), Math.round(A.s.y)], t: Math.round(A.s.t), maxOff: Math.round(maxOff), LA, slow: SLOW, assist: ASSIST };
      if (reached) break;
    }
    return r;
  }, [ID, SHIP, SC, ASSIST]);
  if (out) console.log(JSON.stringify(out));
}
await browser.close();
