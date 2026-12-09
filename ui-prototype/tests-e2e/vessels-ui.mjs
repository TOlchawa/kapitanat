// Statki stojące (2026-11-29): przy nabrzeżach, na kotwicy i łódki w marinach (world/make-vessels.py → world/vessels.json → VESSELS).
// Sprawdza: dane i indeks (każdy kadłub jest „statkiem” w siatce kontaktu), wolny tor / start / stanowisko docelowe / linie wyjścia we wszystkich portach,
// kolizje (statek duży i mała łódź w marinie, komunikaty), zderzenie z małą łodzią między punktami kontaktu dużego statku (odwrotny test),
// brak wpływu na efekt brzegu i wiatr, kartę portu, rysowanie (jasny i ciemny motyw, telefon) i czas predykcji.
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node vessels-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };

const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden', world: false });
const E = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. dane: liczby, klasy, indeks ----------
const data = await E(() => {
  const K = window.__kap, out = {};
  for (const P of K.PORTS) {
    K.setPort(P.id); const V = K.port.V;
    const cnt = [0, 0, 0]; V.forEach((v) => cnt[v.place]++);
    let centreOk = 0; V.forEach((v) => { if (K.landKind(v.n, v.e) === K.K_VESSEL) centreOk++; });
    out[P.id] = { n: V.length, cnt, centreOk, rec: (K.VESSELS[P.id] || []).length };
  }
  return out;
});
const ids = Object.keys(data);
ok(data.cw.n === 0, 'port ćwiczebny bez statków stojących (basen szkoleniowy zostaje pusty)');
const withV = ids.filter((id) => id !== 'cw');
ok(withV.every((id) => data[id].n === data[id].rec && data[id].n > 0), 'każdy z 18 portów ma statki stojące: ' + withV.map((id) => id + ' ' + data[id].n).join(', '));
ok(withV.every((id) => data[id].centreOk === data[id].n), 'środek każdego kadłuba jest w siatce kontaktu rozpoznany jako statek (indeks przestrzenny i wielokąty zgodne)');
ok(withV.filter((id) => data[id].cnt[2] > 0).length >= 16, 'kotwicowiska są prawie wszędzie (' + withV.filter((id) => data[id].cnt[2] > 0).length + ' z 18 portów)');
ok(withV.filter((id) => data[id].cnt[1] >= 20).length >= 10, 'mariny z dużą liczbą łódek w co najmniej 10 portach: ' + withV.filter((id) => data[id].cnt[1] >= 20).map((id) => id + ' ' + data[id].cnt[1]).join(', '));
ok(withV.every((id) => data[id].cnt[0] >= 20), 'przy nabrzeżach każdego portu stoją statki (co najmniej 20)');

// ---------- 2. wolne: tor, start, stanowisko docelowe 0, linie wyjścia ----------
const free = await E(() => {
  const K = window.__kap, A = K.app, out = [];
  A.shipKey = 'ulcv'; A.loading = 'laden'; document.querySelector('#selShip').value = 'ulcv'; K.Career.cheat = true;
  K.setPort('rtm'); K.closeWorld(); K.loadScenario();
  const ship = A.ship;                                   // kadłub i punkty kontaktu liczy loadScenario
  for (const P of K.PORTS) {
    if (P.id === 'cw') continue;
    K.setPort(P.id); const prt = K.port;
    const vesselHit = (s) => {
      const c = Math.cos(s.psi), sn = Math.sin(s.psi);
      for (const [bx, by] of ship.contactPts) if (K.landKind(s.x + bx * c - by * sn, s.y + bx * sn + by * c) === K.K_VESSEL) return true;
      return !!K.vesselInHull(ship, s);
    };
    const res = { id: P.id, axis: 0, axisN: 0, berth: 0, berthN: 0, gate: 0, start: 0 };
    const axes = [P.axis, ...P.scen.filter((s) => s.axis).map((s) => s.axis)];
    for (const ax of axes) for (let i = 0; i + 1 < ax.length; i++) {
      const a = ax[i], b = ax[i + 1], psi = Math.atan2(b[1] - a[1], b[0] - a[0]);
      res.axisN++; if (vesselHit({ x: a[0], y: a[1], psi, u: 0, v: 0, r: 0 })) res.axis++;
    }
    const b = prt.berths[0], t = b.t;
    for (let d = -40; d <= b.len + 40; d += 10) for (let h = 5; h <= 150; h += 10) {
      const n = b.a[0] + t[0] * d + b.w[0] * h, e = b.a[1] + t[1] * d + b.w[1] * h; res.berthN++;
      if (K.landKind(n, e) === K.K_VESSEL) res.berth++;
    }
    for (const sc of P.scen) {
      if (sc.mission && sc.mission.type === 'gate') { const g = sc.mission.gate; for (let q = 0; q <= 1; q += 0.025) if (K.landKind(g[0][0] + (g[1][0] - g[0][0]) * q, g[0][1] + (g[1][1] - g[0][1]) * q) === K.K_VESSEL) res.gate++; }
      if (sc.start.type === 'abs' && vesselHit({ x: sc.start.x, y: sc.start.y, psi: sc.start.psi * Math.PI / 180, u: 0, v: 0, r: 0 })) res.start++;
    }
    out.push(res);
  }
  return out;
});
ok(free.every((r) => r.axis === 0), 'oś toru (wszystkie scenariusze) jest wolna od statków stojących nawet dla ULCV 400 m (' + free.reduce((a, r) => a + r.axisN, 0) + ' pozycji)', JSON.stringify(free.filter((r) => r.axis)));
ok(free.every((r) => r.berth === 0), 'stanowisko docelowe 0 z zapasem 40 m wzdłuż i 150 m od kei jest wolne (' + free.reduce((a, r) => a + r.berthN, 0) + ' punktów)', JSON.stringify(free.filter((r) => r.berth)));
ok(free.every((r) => r.gate === 0), 'linie wyjścia są wolne');
ok(free.every((r) => r.start === 0), 'starty „na wodzie” są wolne od statków stojących');

// ---------- 3. kolizja z dużym statkiem i z łódką ----------
const hitTest = (port, pickFn) => E(([port, pickSrc]) => {
  const K = window.__kap, A = K.app;
  A.shipKey = 'kuter'; A.loading = 'laden'; document.querySelector('#selShip').value = 'kuter'; K.Career.cheat = true;
  K.startPort(port, 0); K.closeWorld && K.closeWorld();
  const P = K.port, pick = new Function('P', 'K', 'return (' + pickSrc + ')(P, K)'), cands = pick(P, K);
  // dla kolejnych statków i czterech kierunków (z burty i z dziobu/rufy) szukamy dojścia od wody, w którym kuter nie dotyka niczego na starcie
  for (const v of cands.slice(0, 60)) for (const [da, half] of [[Math.PI / 2, v.B / 2], [-Math.PI / 2, v.B / 2], [0, v.L / 2], [Math.PI, v.L / 2]]) {
    const ang = v.psi + da, nn = Math.cos(ang), ee = Math.sin(ang);
    const n1 = v.n + nn * (half + 16), e1 = v.e + ee * (half + 16);
    A.s.x = n1; A.s.y = e1; A.s.psi = Math.atan2(-ee, -nn); A.s.u = 1.0; A.s.v = 0; A.s.r = 0; A.s.nu = 0.1; A.tel = 5; K.setTel(5); A.paused = false; A.timeScale = 1; A.contact = null;
    if (K.detectContact(A.ship, A.s)) continue;
    const pr = K.predict();
    for (let i = 0; i < 400 && !A.contact; i++) K.advance(0.1);
    const c = A.contact;
    return { v: { cls: v.cls, L: v.L, B: v.B, place: v.place }, pred: pr.contact ? pr.contact.hit.kind : null, kind: c ? c.kind : null, hard: c ? K.contactHard(c) : null, ok: c ? c.ok : null, vin: c ? +c.vin.toFixed(2) : null, banner: document.querySelector('#banner').textContent.replace(/\s+/g, ' ') };
  }
  return { err: 'brak dojścia od wody' };
}, [port, pickFn.toString()]);
const big = await hitTest('rtm', (P) => P.V.filter((v) => v.place === 0 && v.L > 120));
ok(!big.err && big.kind === 'vessel' && big.hard === true && big.ok === false, 'uderzenie w duży statek przy nabrzeżu (' + JSON.stringify(big.v) + ') to twarda kolizja typu „vessel”', JSON.stringify(big));
ok(big.pred === 'vessel', 'predykcja ostrzega o kolizji ze statkiem stojącym przed uderzeniem');
ok(/Kolizja ze statkiem stojącym/.test(big.banner || ''), 'baner mówi „Kolizja ze statkiem stojącym”');
const boat = await hitTest('lax', (P) => P.V.filter((v) => v.place === 1 && v.L > 8));
ok(!boat.err && boat.kind === 'vessel' && boat.hard === true, 'uderzenie w łódkę w marinie (' + JSON.stringify(boat.v) + ') to kolizja typu „vessel”', JSON.stringify(boat));
const anch = await hitTest('sin', (P) => P.V.filter((v) => v.place === 2));
ok(!anch.err && anch.kind === 'vessel', 'uderzenie w statek na kotwicy (' + JSON.stringify(anch.v) + ') to kolizja typu „vessel”', JSON.stringify(anch));

// ---------- 4. odwrotny test: mała łódź między punktami kontaktu dużego statku ----------
const rev = await E(() => {
  const K = window.__kap, A = K.app, D = Math.PI / 180;
  const P = K.PORTS.find((p) => p.id === 'cw');
  A.shipKey = 'panamax'; A.loading = 'laden'; document.querySelector('#selShip').value = 'panamax'; K.Career.cheat = true;
  K.startPort('cw', 0); K.closeWorld && K.closeWorld();
  const ship = K.app.ship;
  const hullPts = (s) => { const c = Math.cos(s.psi), sn = Math.sin(s.psi); return ship.contactPts.map(([bx, by]) => [s.x + bx * c - by * sn, s.y + bx * sn + by * c]); };
  // wolne miejsce w basenie: szukamy pozycji, w której żaden punkt kadłuba nie dotyka lądu
  let s0 = null;
  for (let n = -400; n <= 400 && !s0; n += 50) for (let e = -1500; e <= 1500 && !s0; e += 50) {
    const s = { x: n, y: e, psi: 0, u: 0, v: 0, r: 0 };
    if (hullPts(s).every(([a, b]) => !K.landKind(a, b))) s0 = s;
  }
  if (!s0) return { err: 'brak wolnego miejsca' };
  // łódź 8 × 2,8 m leży przy burcie prawej, w połowie między dwoma punktami kontaktu na prostej burcie
  const pts = hullPts(s0).map(([n, e]) => [n - s0.x, e - s0.y]).filter(([bx, by]) => by > ship.B / 2 - 0.5).sort((a, b) => a[0] - b[0]);
  let gap = null; for (let i = 0; i + 1 < pts.length; i++) if (pts[i + 1][0] - pts[i][0] > 30 && (!gap || pts[i + 1][0] - pts[i][0] > gap[1] - gap[0])) gap = [pts[i][0], pts[i + 1][0]];
  if (!gap) return { err: 'brak dużego odstępu punktów kontaktu na burcie', n: pts.length };
  const cx = (gap[0] + gap[1]) / 2;
  K.VESSELS.cw = [['motorowka', s0.x + cx, s0.y + ship.B / 2 - 0.4, 90, 8, 2.8, 0, 1]];
  P.ready = false; P.V = null; P.vh = null; K.setPort('cw');
  const before = hullPts(s0).some(([a, b]) => K.landKind(a, b) === K.K_VESSEL);   // czy któryś punkt kadłuba leży w łodzi? (nie powinien)
  const crush = new Set(), hit = K.detectContact(ship, s0, crush);       // łódź 8 m jest dużo mniejsza niż panamax: odwrotny test ją znajduje, ale nie jest przeszkodą (trafia do zbioru zatopionych)
  const insideBoat = hullPts(s0);
  K.VESSELS.cw = []; P.ready = false; P.V = null; P.vh = null; K.setPort('cw');
  return { gap, pointInBoat: before, kind: hit ? hit.kind : null, crushN: crush.size, angle: hit ? +hit.angle.toFixed(1) : null };
});
ok(!rev.err && rev.pointInBoat === false && rev.crushN === 1 && rev.kind === null, 'łódź między punktami kontaktu panamaxa (odstęp ' + (rev.gap ? rev.gap.map((x) => x.toFixed(0)).join('…') : '?') + ' m) wykrywa odwrotny test, ale jako dużo mniejsza nie niszczy statku (kontakt bez kolizji, łódź w zbiorze zatopionych)', JSON.stringify(rev));

// ---------- 5. efekt brzegu i wiatr nie zależą od statków stojących ----------
const wind = await E(() => {
  const K = window.__kap, A = K.app, P = K.PORTS.find((p) => p.id === 'rtm');
  A.shipKey = 'feeder'; A.loading = 'laden'; document.querySelector('#selShip').value = 'feeder'; K.Career.cheat = true;
  K.startPort('rtm', 0); K.closeWorld && K.closeWorld();
  A.windSpd = 8; A.windFrom = 230;
  const ship = A.ship, pts = [];
  for (const v of K.port.V.filter((v) => v.place === 0).slice(0, 40)) pts.push([v.n + 25, v.e + 25], [v.n - 60, v.e + 80], [v.n + 120, v.e - 90]);
  const measure = () => pts.map(([n, e]) => [+K.windFactor(n, e).toFixed(4), JSON.stringify(K.env.banks({ x: n, y: e, psi: 1.0 }, ship))]);
  const withV = measure(), nV = K.port.V.length;
  const saved = K.VESSELS.rtm; K.VESSELS.rtm = []; P.ready = false; P.V = null; P.vh = null; K.setPort('rtm'); A.windFrom = 77; K.windFactor(0, 0); A.windFrom = 230;
  const without = measure();
  K.VESSELS.rtm = saved; P.ready = false; P.V = null; P.vh = null; K.setPort('rtm');
  let same = 0; for (let i = 0; i < pts.length; i++) if (JSON.stringify(withV[i]) === JSON.stringify(without[i])) same++;
  return { n: pts.length, same, nV };
});
ok(wind.same === wind.n && wind.nV > 100, 'osłona wiatru i efekt brzegu (bankDist) są takie same z flotą i bez niej (' + wind.same + ' z ' + wind.n + ' punktów blisko kadłubów)', JSON.stringify(wind));

// ---------- 6. karta portu i rysowanie ----------
const card = await E(() => { const K = window.__kap; K.openWorld(); K.selectPort('gdy'); return document.querySelector('#worldCard').textContent; });
ok(/Ruch w porcie: \d+ statk\S* (stoi|stoją) przy nabrzeżach, \d+ na kotwicy i \d+ łod\S+ w marinach/.test(card), 'karta portu podaje, ile statków stoi i co to znaczy', card.slice(0, 400));
const drawn = await E(async () => {
  const K = window.__kap; K.closeWorld(); K.startPort('lax', 0);
  await new Promise((r) => setTimeout(r, 500));
  const out = [];
  for (const zoom of [0.03, 0.2, 1.2, 8]) {
    K.app.follow = false; const v = K.port.V.find((q) => q.place === 1 && q.L > 8);
    K.view.cx = v.e; K.view.cy = -v.n; K.view.zoom = zoom * K.dpr; K.view.fitShip = false;
    await new Promise((r) => setTimeout(r, 250));
    const g = K.cam && K.cam.scene.gVes; out.push([zoom, g ? g.commandBuffer.length : -1]);
  }
  return out;
});
const drawMs = await E(() => {
  const K = window.__kap, g = K.cam.scene.gVes, out = [];
  for (const [id, zoom] of [['lax', 0.05], ['lax', 0.3], ['lax', 1.5], ['ham', 0.1], ['alg', 0.3], ['nyc', 0.1]]) {
    K.startPort(id, 0); K.app.follow = false; const f = K.port.focus; K.view.cx = (f[2] + f[3]) / 2; K.view.cy = -(f[0] + f[1]) / 2; K.view.zoom = zoom * K.dpr; K.view.fitShip = false;
    K.view.px = K.dpr / K.view.zoom; K.drawVessels(g);
    const t = performance.now(); for (let i = 0; i < 20; i++) K.drawVessels(g); out.push([id + '@' + zoom, +((performance.now() - t) / 20).toFixed(2)]);
  }
  return out;
});
ok(drawMs.every(([, ms]) => ms < 8), 'rysowanie floty jednej klatki (JS) poniżej 8 ms: ' + drawMs.map(([k, ms]) => k + ' ' + ms + ' ms').join(', '));
ok(drawn.every(([, n]) => n >= 0), 'warstwa statków stojących rysuje się przy różnych przybliżeniach (liczba poleceń Phasera: ' + drawn.map(([z, n]) => z + ': ' + n).join(', ') + ')');
ok(drawn[0][1] > 0 && drawn[3][1] > 0, 'widoczne są statki z daleka i łódka z bliska');

// ---------- 7. czas predykcji i przygotowania portu ----------
const perf = await E(() => {
  const K = window.__kap, A = K.app, out = {};
  for (const id of ['rtm', 'ham', 'lax', 'nyc', 'alg', 'jea']) {
    const P = K.PORTS.find((p) => p.id === id); P.ready = false; P.V = null; P.vh = null;
    const t0 = performance.now(); K.setPort(id); const prep = performance.now() - t0;
    A.shipKey = 'feeder'; A.loading = 'laden'; document.querySelector('#selShip').value = 'feeder'; A.scen = 0; K.loadScenario(); K.predict();
    const ts = []; for (let i = 0; i < 5; i++) { const t = performance.now(); K.predict(); ts.push(performance.now() - t); }
    out[id] = { prep: +prep.toFixed(0), pred: +(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(1) };
  }
  return out;
});
ok(Object.values(perf).every((r) => r.pred < 60), 'predykcja 90 s mieści się w 60 ms z flotą: ' + JSON.stringify(perf));
ok(Object.values(perf).every((r) => r.prep < 400), 'przygotowanie portu (siatka kontaktu z kadłubami) poniżej 400 ms');

const errs = logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load') && !l.includes('willReadFrequently'));
ok(errs.length === 0, 'brak błędów w konsoli', errs.slice(0, 5).join(' | '));
console.log(bad ? '\nBŁĘDY: ' + bad : '\nWszystko w porządku');
await browser.close();
process.exit(bad ? 1 : 0);
