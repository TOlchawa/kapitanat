import { open } from './shot.mjs';
const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light' });
await page.waitForTimeout(2000);
const res = await page.evaluate(() => {
  const K = window.__kap, A = K.app, out = [];
  for (const P of K.PORTS) {
    const t0 = performance.now(); K.setPort(P.id); const prep = performance.now() - t0;
    for (let si = 0; si < P.scen.length; si++) for (const [ship, ld] of K.SHIP_LIST.flatMap(([k]) => [[k, 'laden'], [k, 'ballast']])) {
      A.shipKey = ship; A.loading = ld; K.setPort(P.id); A.scen = si; document.querySelector('#selScen').value = String(si); K.closeWorld(); K.loadScenario();
      const hit0 = K.detectContact(A.ship, A.s);
      const t1 = performance.now(); const pr = K.predict(); const tp = performance.now() - t1;
      out.push({ id: P.id, sc: P.scen[si].id, ship: ship + '.' + ld, startContact: hit0 ? hit0.kind : null, prep: +prep.toFixed(0), predMs: +tp.toFixed(1), predContact: pr.contact ? pr.contact.hit.kind : null, bi: A.berthIdx });
    }
  }
  return out;
});
const bad = res.filter((r) => r.startContact);
console.log('scenariuszy:', res.length, 'z kontaktem na starcie:', bad.length);
bad.forEach((r) => console.log(' ', JSON.stringify(r)));
const worst = [...res].sort((a, b) => b.predMs - a.predMs).slice(0, 3);
console.log('najdłuższa predykcja:', JSON.stringify(worst.map((r) => [r.id, r.sc, r.ship, r.predMs])));
console.log('najdłuższe przygotowanie portu:', JSON.stringify([...new Map(res.map((r) => [r.id, r.prep])).entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)));
console.log(logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load')).join('\n') || '(brak błędów)');
await browser.close();
