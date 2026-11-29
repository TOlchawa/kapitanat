// Realizm cumowania zależny od statku i wiatru (2026-11-29): limity dobicia i zasięg cumy z wielkości statku (EAU/PIANC, prestige.mjs: berthLimits),
// wiatr przy statku = wiatr na morzu × osłona brzegu (bez porywów i skręcania), liny, które nie pękają, mnożnik punktów od wiatru (×0,75 … ×3,5).
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node mooring-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');

const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'kuter', load: 'laden', world: false });
const E = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. limity statków: im mniejszy statek, tym większy dopuszczalny błąd ----------
const lims = await E(() => {
  const K = window.__kap, A = K.app, out = {};
  K.setPort('cw');
  for (const k of ['motorowka', 'kuterek', 'kuter', 'coaster', 'pctc', 'panamax', 'ulcc']) {
    A.shipKey = k; A.loading = 'laden'; document.querySelector('#selShip').value = k; K.loadScenario();
    out[k] = Object.assign({}, A.ship.lim, { info: document.querySelector('#shipKv').textContent });
  }
  return out;
});
const order = ['motorowka', 'kuter', 'coaster', 'pctc', 'ulcc'];
ok(order.every((k, i) => i === 0 || lims[order[i - 1]].v >= lims[k].v) && lims.motorowka.v > lims.ulcc.v, 'limit prędkości dobicia maleje ze statkiem: ' + order.map((k) => k + ' ' + lims[k].v.toFixed(2)).join(', '));
ok(order.every((k, i) => i === 0 || lims[order[i - 1]].ang >= lims[k].ang) && lims.motorowka.ang === 15 && lims.ulcc.ang === 6, 'limit kąta: motorówka 15°, duże statki 6° (' + order.map((k) => k + ' ' + lims[k].ang.toFixed(1)).join(', ') + ')');
ok(lims.motorowka.reach === 3 && lims.kuter.reach === 5 && lims.coaster.reach === 8 && lims.ulcc.reach === 10, 'zasięg cumy rośnie ze statkiem: 3 / 5 / 8 / 10 m');
ok(lims.ulcc.v >= 0.15 && lims.ulcc.v < 0.1501 && lims.motorowka.v <= 0.4 + 1e-9, 'granice: największe statki 0,15 m/s (dawny limit gry), najmniejsze nie więcej niż 0,4 m/s');
ok(/Limity dobicia/.test(lims.motorowka.info) && /0,40 m\/s/.test(lims.motorowka.info) && /0,15 m\/s/.test(lims.ulcc.info), 'okno statku podaje limity dobicia i zasięg cumy');

// ---------- 2. kontakt oceniany limitem statku ----------
// Ustawia statek burtą przy nabrzeżu celu zadania Singapur/wejście; v: prędkość do nabrzeża, dAng: kąt [°]; wynik: kontakt oceny.
const dockAt = (ship, v, dAng, wind, gap = 1.2) => E(([ship, v, dAng, wind, gap]) => {
  const K = window.__kap, A = K.app, D = Math.PI / 180;
  A.shipKey = ship; A.loading = 'ballast'; document.querySelector('#selShip').value = ship; K.Career.cheat = true;
  K.startPort('sin', K.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry'));
  if (wind != null) A.windSpd = wind;
  const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 + gap;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]) + dAng * D; A.s.u = 0; A.s.v = -v; A.s.r = 0; A.s.nu = 0; A.tel = 4; K.setTel(4);
  A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.contact; i++) K.advance(0.1);
  return { c: A.contact ? { kind: A.contact.kind, ok: A.contact.ok, vin: +A.contact.vin.toFixed(3), ang: +A.contact.angle.toFixed(1) } : null, lim: A.ship.lim, banner: document.querySelector('#banner').textContent.replace(/\s+/g, ' ') };
}, [ship, v, dAng, wind, gap]);
// Sama ocena limitu bez symulacji: burta wchodzi 0,1 m w nabrzeże celu z zadaną prędkością do kei i kątem (bez inercji i efektu brzegu).
const judge = (ship, v, dAng) => E(([ship, v, dAng]) => {
  const K = window.__kap, A = K.app, D = Math.PI / 180;
  A.shipKey = ship; A.loading = 'ballast'; document.querySelector('#selShip').value = ship; K.Career.cheat = true;
  K.startPort('sin', K.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry'));
  const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 - 0.1;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]) + dAng * D; A.s.u = 0; A.s.v = -v; A.s.r = 0;
  const hit = K.detectContact(A.ship, A.s);
  return hit ? { kind: hit.kind, ok: hit.ok, vin: +hit.vin.toFixed(3), ang: +hit.angle.toFixed(1) } : null;
}, [ship, v, dAng]);

let r = await judge('motorowka', 0.3, 12);
ok(r && r.kind === 'quay' && r.ok === true && r.vin > 0.28 && r.ang > 10, 'motorówka 0,3 m/s pod kątem 12° mieści się w limicie 0,4 m/s i 15°: ' + JSON.stringify(r));
r = await judge('motorowka', 0.45, 5);
ok(r && r.ok === false, 'motorówka 0,45 m/s przekracza limit 0,4 m/s: ' + JSON.stringify(r));
r = await judge('motorowka', 0.1, 17);
ok(r && r.ok === false, 'motorówka pod kątem 17° przekracza limit 15°: ' + JSON.stringify(r));
r = await judge('pctc', 0.3, 12);
ok(r && r.kind === 'quay' && r.ok === false, 'PCTC przy tym samym dobiciu 0,3 m/s i 12° przekracza swój limit: ' + JSON.stringify(r));
r = await judge('pctc', 0.15, 4);
ok(r && r.ok === true, 'PCTC 0,15 m/s i 4° (limit ok. 0,2 m/s i 6° dla balastu) przechodzi: ' + JSON.stringify(r));
r = await judge('kuter', 0.2, 8);
ok(r && r.ok === true, 'kuter 0,2 m/s i 8° mieści się w limicie 0,4 m/s i 10° (' + JSON.stringify(r) + ')');
r = await judge('kuter', 0.2, 12);
ok(r && r.ok === false, 'kuter 0,2 m/s i 12° przekracza limit kąta 10,4°: ' + JSON.stringify(r));
// komunikat po prawdziwym dobiciu z symulacji (PCTC, za szybko): limit statku w tekście, nie stałe 0,15 m/s i 6°
r = await dockAt('pctc', 0.3, 12, 0);
const lv = r.lim.v.toFixed(2).replace('.', ',');
ok(r.c && r.c.kind === 'quay' && r.c.ok === false && new RegExp('limit ' + lv).test(r.banner) && /limit 6°/.test(r.banner), 'komunikat o zbyt mocnym dobiciu podaje limit statku (' + lv + ' m/s): ' + r.banner.slice(0, 150));

// ---------- 3. wiatr przy statku: osłona brzegu ----------
const wind = await E(() => {
  const K = window.__kap, A = K.app, out = {};
  A.shipKey = 'kuter'; A.loading = 'laden'; document.querySelector('#selShip').value = 'kuter'; K.Career.cheat = true;
  K.startPort('rtm', K.PORTS.find((p) => p.id === 'rtm').scen.findIndex((s) => s.id === 'exit'));
  A.windSpd = 10;
  const fs = [];
  for (let d = 0; d < 360; d += 15) { A.windFrom = d; fs.push(K.windFactor(A.s.x, A.s.y)); }
  out.min = Math.min(...fs); out.max = Math.max(...fs);
  // ten sam punkt, ta sama prędkość: deterministycznie, bez porywów (env.wind dwa razy i po upływie czasu)
  A.windFrom = 230;
  const a = K.env.wind(A.s.x, A.s.y, 0), b = K.env.wind(A.s.x, A.s.y, 0), c = K.env.wind(A.s.x, A.s.y, 777.7);
  out.det = a[0] === b[0] && a[1] === b[1] && a[1] === c[1] && a[0] === 230;
  out.a = a;
  // zmiana tylko od osłony: brak skręcania kierunku
  out.dirKept = [0, 100, 500, 2000].every((n) => K.env.wind(A.s.x + n, A.s.y + n, 5)[0] === 230);
  return out;
});
ok(wind.min < 0.7, 'w basenie Rotterdamu wiatr jest osłonięty z każdej strony (od ' + wind.min.toFixed(2) + ' do ' + wind.max.toFixed(2) + ' wartości morskiej)');
const shore = await E(() => {
  const K = window.__kap, A = K.app, o = {};
  A.shipKey = 'kuter'; A.loading = 'laden'; document.querySelector('#selShip').value = 'kuter';
  K.startPort('sin', K.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry'));
  A.windSpd = 10;
  const b = K.port.berths[A.mission.berth], pt = [b.mid[0] + b.w[0] * 8, b.mid[1] + b.w[1] * 8];
  A.windFrom = Math.round((Math.atan2(-b.w[1], -b.w[0]) * 180 / Math.PI + 360) % 360); o.land = K.windFactor(pt[0], pt[1]);
  A.windFrom = (A.windFrom + 180) % 360; o.sea = K.windFactor(pt[0], pt[1]);
  return o;
});
ok(shore.land < 0.6 && shore.sea > 0.9, 'przy nabrzeżu w Singapurze: wiatr z lądu ' + shore.land.toFixed(2) + ', od strony wody ' + shore.sea.toFixed(2) + ' wartości morskiej (tylko wiatr od brzegu jest osłabiony)');
ok(wind.det && wind.dirKept, 'wiatr jest deterministyczny, bez porywów i bez skręcania (z 230°, ' + wind.a[1].toFixed(2) + ' m/s przy statku)');

// wiatr z lądu narasta nad wodą z odległością od nabrzeża (F0 ≈ 1,5 km), a przy kei jest najsłabszy
const prof = await E(() => {
  const K = window.__kap, A = K.app, b = K.port.berths[0] || K.port.berths[A.mission.berth];
  A.windSpd = 10; A.windFrom = Math.round((Math.atan2(-b.w[1], -b.w[0]) * 180 / Math.PI + 360) % 360);   // wiatr z lądu: pod wiatr jest nabrzeże
  const f = (d) => K.windFactor(b.mid[0] + b.w[0] * d, b.mid[1] + b.w[1] * d);
  return { f6: f(6), f30: f(30), f120: f(120), w: [b.w[0].toFixed(2), b.w[1].toFixed(2)], from: A.windFrom.toFixed(0), name: b.name };
});
ok(prof.f6 < 0.7 && prof.f6 <= prof.f30 + 1e-9 && prof.f30 <= prof.f120 + 1e-9, 'wiatr od brzegu: ' + prof.f6.toFixed(2) + ' tuż przy kei, ' + prof.f30.toFixed(2) + ' w 30 m, ' + prof.f120.toFixed(2) + ' w 120 m od nabrzeża', JSON.stringify(prof));

// kompas i suwak: „tu” przy statku w osłonie, bez „tu” na otwartej wodzie
const readTxt = () => E(() => { const K = window.__kap, A = K.app; return { c: document.querySelector('#windTxt').textContent, s: document.querySelector('#windSpdTxt').textContent, f: K.windFactor(A.s.x, A.s.y) }; });
await E(() => { const K = window.__kap, A = K.app; K.startPort('rtm', K.PORTS.find((p) => p.id === 'rtm').scen.findIndex((s) => s.id === 'exit')); A.windSpd = 10; A.windFrom = 230; });
await page.waitForTimeout(400);
const tx = { shelter: await readTxt() };
await E(() => { const K = window.__kap, A = K.app; K.setPort('cw'); A.scen = 0; K.loadScenario(); A.windSpd = 10; A.windFrom = 250; });
await page.waitForTimeout(400);
tx.open = await readTxt();
ok(/^tu /.test(tx.shelter.c) && /tu /.test(tx.shelter.s) && tx.shelter.f < 0.95, 'kompas i suwak pokazują wiatr „tu” przy statku w osłonie: ' + tx.shelter.c + ' | ' + tx.shelter.s);
ok(!/tu /.test(tx.open.c) && !/tu /.test(tx.open.s) && tx.open.f > 0.95, 'na otwartej wodzie bez „tu”: ' + tx.open.c + ' | ' + tx.open.s);

// ---------- 4. zasięg cumy i wiatr od kei ----------
const reach = await E(() => {
  const K = window.__kap, A = K.app, o = {};
  A.shipKey = 'kuter'; A.loading = 'laden'; document.querySelector('#selShip').value = 'kuter';
  K.setPort('cw'); A.scen = 3; K.loadScenario(); A.paused = true; A.timeScale = 1; A.windSpd = 0;
  const st = K.quayState(A.s, A.ship), w = st.q.w;
  const setGap = (g) => { const q = K.quayState(A.s, A.ship), d = g - q.gap; A.s.x += q.q.w[0] * d; A.s.y += q.q.w[1] * d; };
  o.reachBase = K.reachEff(A.ship, 0); o.reachPush = K.reachEff(A.ship, +5); o.reachAway = K.reachEff(A.ship, -10); o.reachMax = K.reachEff(A.ship, -100);
  // wiatr od kei (z lądu) 10 m/s przy statku znosi linkę: gap 4,8 m wchodzi tylko bez wiatru
  setGap(4.8); A.lines = []; o.calm = K.attachLine('bow');
  A.lines = []; A.windSpd = 10; A.windFrom = Math.round((Math.atan2(-w[1], -w[0]) * 180 / Math.PI + 360) % 360);
  o.press = K.windPress(A.s, w); setGap(4.8); o.off = K.attachLine('bow'); o.msg = A.lineMsg && A.lineMsg.txt;
  A.lines = []; A.windFrom = (A.windFrom + 180) % 360; o.pressOn = K.windPress(A.s, w); setGap(4.8); o.on = K.attachLine('bow');
  return o;
});
ok(Math.abs(reach.reachBase - 5) < 1e-9 && reach.reachPush === 5 && Math.abs(reach.reachAway - 3.75) < 1e-9 && Math.abs(reach.reachMax - 3) < 1e-9, 'zasięg cumy kutra: 5 m, wiatr dociskający go nie skraca, od kei −2,5 % na m/s (10 m/s → 3,75 m), najwyżej −40 %: ' + JSON.stringify([reach.reachBase, reach.reachPush, reach.reachAway, reach.reachMax]));
ok(reach.calm === true && reach.press < -2 && reach.off === false && /wiatr od kei/.test(reach.msg || '') && reach.pressOn > 2 && reach.on === true, 'linę z 4,8 m podasz bez wiatru i przy wietrze dociskającym, ale nie przy wietrze od kei', JSON.stringify(reach));

// ---------- 5. mnożnik punktów od wiatru ----------
const wm = await E(() => { const M = window.__kap.M; return [0, 4, 10, 15, 20, 30].map((u) => +M.windMult(u).toFixed(3)); });
ok(wm[0] === 0.75 && wm[5] === 3.5 && wm[4] === 3.5 && wm.every((x, i) => i === 0 || x >= wm[i - 1]), 'mnożnik wiatru: 0 m/s ×0,75 … 20 m/s i więcej ×3,5, rośnie: ' + wm.join(', '));

const runWith = async (w) => {
  await dockAt('kuter', 0.03, 1, w, 0.3);
  return E(() => {
    const K = window.__kap, last = K.Career.d.last[0], ent = K.CAT.get(last.key), b = document.querySelector('#banner').textContent.replace(/\s+/g, ' ');
    const m = /średnio ([\d,]+) m\/s.*?×([\d,]+)/.exec(b) || [];
    const num = (t) => parseFloat(String(t).replace(',', '.'));
    return { points: last.points, C: last.C, base: K.M.reward(ent.m, last.C), wEff: num(m[1]), wm: num(m[2]), expWm: K.M.windMult(num(m[1])), banner: b.slice(0, 220) };
  });
};
const calm = await runWith(0), gale = await runWith(14);
ok(Math.abs(calm.wm - 0.75) < 0.006 && Math.abs(calm.points / calm.base - 0.75) < 0.01, 'bezwietrznie: punkty ×0,75 (' + calm.points.toFixed(1) + ' = ' + calm.base.toFixed(1) + ' × ' + calm.wm + ')', JSON.stringify(calm));
ok(gale.wEff > 0 && gale.wEff <= 14.05 && Math.abs(gale.wm - gale.expWm) < 0.01 && Math.abs(gale.points / gale.base - gale.wm) < 0.02 && gale.wm > 2, 'wiatr na morzu 14 m/s: przy statku średnio ' + gale.wEff + ' m/s, mnożnik ×' + gale.wm + ' (z wzoru ×' + gale.expWm.toFixed(2) + '), punkty ' + gale.points.toFixed(0), JSON.stringify(gale));
ok(gale.points > 2.5 * calm.points, 'ten sam manewr przy sztormie daje wielokrotnie więcej punktów niż bezwietrznie (' + gale.points.toFixed(0) + ' vs ' + calm.points.toFixed(0) + ')');

// serwer: limity bierze ze statku, wiatr musi być w dzienniku
const sv = await E(async () => {
  const K = window.__kap, last = K.Career.d.last[0], ent = K.CAT.get(last.key);
  const base = { player: { id: 'x', name: 'x' }, key: { port: ent.port, sc: ent.sc, k: ent.k, ld: ent.ld }, t: last.t, log: [], finish: { v: 0.05, ang: 2, vLim: 99, angLim: 99 }, flags: {}, claimed: 1 };
  return { noWind: await K.KapServer.submitRun(base), absurd: await K.KapServer.submitRun({ ...base, wEff: 500 }) };
});
ok(sv.noWind.ok === false && /wiatru/.test(sv.noWind.reason) && sv.absurd.ok === false, 'serwer odrzuca dziennik bez wiatru lub z absurdalnym wiatrem: ' + JSON.stringify(sv));

// ---------- 6. suwak: na misji wiatr jest zadany ----------
ok(await E(() => { const e = document.querySelector('#windSpd'); return /Na morzu|morzu/.test(e.title) && /Na morzu/.test(document.querySelector('label[for=windSpd]').textContent); }), 'suwak nazwany „Na morzu”, opis mówi o osłonie brzegu');

const errs = logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !noise(l));
ok(errs.length === 0, 'brak błędów w konsoli' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(bad ? '\n' + bad + ' niezaliczonych' : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
