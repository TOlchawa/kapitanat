// Prawdziwy przebieg całej pętli prestiżu: kuter (jedyny otwarty na starcie) przechodzi tor Cristóbal pilotem pure pursuit w prawdziwej fizyce,
// bez teleportów. Sprawdza rejestrator interakcji, ocenę z dziennika nastaw, kartę wyniku, karierę i ranking lokalny.
// Trwa 2–4 minuty (4600 s czasu symulacji). Użycie: PHASER_JS=… node prestige-pilot.mjs [port] [punkt wyprzedzenia] [telegraf]
import { open } from './shot.mjs';
import assert from 'assert';
const { browser, page, logs } = await open({ unlock: false, world: true });
const PORT = process.argv[2] || 'cri', LA = +(process.argv[3] || 300), TEL = +(process.argv[4] || 6);
const r = await page.evaluate(([PORT, LA, TEL]) => {
  const K = window.__kap, A = K.app, D = Math.PI / 180, wrap = (a) => ((a + 540) % 360) - 180;
  const P = K.PORTS.find((p) => p.id === PORT);
  const si = P.scen.findIndex((s) => s.id === 'transit');
  K.startPort(PORT, si);
  const ax = K.port.scen[si].axis || K.port.axis;
  function target(s, LA) {
    let best = 1e18, seg = 0, tt = 0;
    for (let i = 0; i + 1 < ax.length; i++) { const a = ax[i], b = ax[i + 1], dn = b[0] - a[0], de = b[1] - a[1], L2 = dn * dn + de * de || 1; let t = ((s.x - a[0]) * dn + (s.y - a[1]) * de) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(s.x - (a[0] + dn * t), s.y - (a[1] + de * t)); if (d < best) { best = d; seg = i; tt = t; } }
    let rem = LA, i = seg, a = ax[i], b = ax[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, pos = tt * L;
    while (pos + rem > L && i + 2 < ax.length) { rem -= (L - pos); i++; a = ax[i]; b = ax[i + 1]; L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; pos = 0; }
    const f = Math.min(1, (pos + rem) / L);
    return { tx: a[0] + (b[0] - a[0]) * f, ty: a[1] + (b[1] - a[1]) * f, off: best };
  }
  A.paused = false; A.timeScale = 1; K.setTel(TEL);
  let maxOff = 0;
  for (let i = 0; i < 150000 && !A.contact && !A.missionDone; i++) {
    const s = A.s, tg = target(s, LA); maxOff = Math.max(maxOff, tg.off);
    const b1 = Math.atan2(tg.ty - s.y, tg.tx - s.x) / D;
    K.setRudder(Math.round(Math.max(-25, Math.min(25, 8 * wrap(b1 - s.psi / D) - 150 * (s.r / D))) / 5) * 5);
    K.advance(0.1);
  }
  const b = document.querySelector('#banner');
  const e = K.CAT.get([PORT, 'transit', A.shipKey, A.loading].join('|'));
  return { ship: A.shipKey, done: A.missionDone, contact: A.contact && A.contact.kind, t: Math.round(A.s.t), maxOff: Math.round(maxOff), m: e && +e.m.toFixed(2), runs: K.Career.d.runs, prestige: K.Career.d.prestige, log: A.run.log.length, minClear: A.run.minClear, card: b.hidden ? null : b.textContent.replace(/\s+/g, ' ').slice(0, 520) };
}, [PORT, LA, TEL]);
console.log(JSON.stringify(r, null, 1));
await page.waitForTimeout(200);
const rank = await page.evaluate(() => (document.querySelector('#resRank') || {}).textContent);
console.log(rank);
assert.ok(r.done && !r.contact, 'pilot przeszedł tor bez kolizji');
assert.ok(r.runs === 1 && r.prestige > 0, 'zaliczenie trafiło do kariery');
assert.ok(/Przejście toru zaliczone/.test(r.card) && /Czystość/.test(r.card), 'karta wyniku');
assert.ok(/miejsce 1 z 1/.test(rank), 'ranking lokalny odpowiedział');
const errs = logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load') && !l.startsWith('warning'));
assert.ok(errs.length === 0, 'brak błędów konsoli: ' + errs.join(' | '));
console.log('Wszystko zaliczone');
await browser.close();
