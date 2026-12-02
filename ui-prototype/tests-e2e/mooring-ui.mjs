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

// ---------- 7. cumowanie po podaniu lin: samo „Można zacumować” ma coś znaczyć (2026-12-02) ----------
// Zgłoszenie: holownik 28 m przy nabrzeżu, 0,4 kn wzdłuż, bokiem 0,01 m/s, karta mówi „Można zacumować”, prognoza „dobicie w limicie za 15 s”, a statek nie cumuje,
// bo zadanie „dobicie” kończył tylko fizyczny kontakt z nabrzeżem. Teraz: zasięg cumy + prędkość do kei i wzdłuż niej + kąt w limicie + pole dobijania, nieprzerwanie przez `lim.hold` s.
const moor = (cfg) => E((c) => {
  const K = window.__kap, A = K.app, D = Math.PI / 180;
  A.shipKey = c.ship; A.loading = c.load || 'laden'; document.querySelector('#selShip').value = c.ship; K.Career.cheat = true;
  K.startPort('sin', K.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry'));
  A.windSpd = c.wind || 0; if (c.windFrom != null) A.windFrom = c.windFrom;
  const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 + c.gap;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]) + (c.dAng || 0) * D; A.s.u = c.along ?? 0; A.s.v = -(c.lat || 0); A.s.r = 0; A.s.nu = 0; A.tel = 4; K.setTel(4);
  A.paused = false; A.timeScale = c.ts || 1;
  const t0 = A.s.t, pred = K.predict(), out = { lim: A.ship.lim, pred: pred.contact ? { t: pred.contact.t, moored: !!pred.contact.hit.moored } : null, texts: [] };
  const card = () => { A.pred = K.predict(); window.__fakeT = (window.__fakeT || performance.now() + 1e6) + 1000; K.updateHud(window.__fakeT); return document.querySelector('#berthBody').textContent.replace(/\s+/g, ' '); };
  for (let i = 0; i < (c.max || 400) && !A.contact; i++) {
    K.advance(0.1);
    if (c.sample && i % c.sample === 0) out.texts.push(card());
    if (c.kick && !out.kicked && A.s.t - t0 > c.kick.at) { out.kicked = true; out.t0Before = A.moorT0; A.s.x += b.w[0] * c.kick.push; A.s.y += b.w[1] * c.kick.push; K.advance(0.3); out.t0After = A.moorT0; }
  }
  out.t = +(A.s.t - t0).toFixed(2); out.contact = A.contact ? { moored: !!A.contact.moored, ok: A.contact.ok, vin: +A.contact.vin.toFixed(3), ang: +A.contact.angle.toFixed(1), gap: A.contact.gap } : null;
  out.done = !!(A.run && A.run.done); out.lines = A.lines.length; out.lin = A.run.log.filter((e) => e.d === 'lin').length; out.interactions = A.run.log.length;
  out.banner = document.querySelector('#banner').textContent.replace(/\s+/g, ' ').slice(0, 120);
  out.cardEnd = card();
  return out;
}, cfg);

// a) dokładnie z zgłoszonego przypadku: holownik, 1,5 m od kei, 0,4 kn wzdłuż, 0,01 m/s do kei
let m = await moor({ ship: 'holownik', gap: 1.5, along: 0.2, lat: 0.01, sample: 10, max: 300 });
ok(m.lim.hold === 6 && m.lim.reach === 5, 'holownik: zasięg cumy 5 m, podanie lin 6 s (' + JSON.stringify(m.lim) + ')');
ok(m.contact && m.contact.moored === true && m.contact.ok === true && m.done === true, 'holownik 1,5 m od kei, 0,4 kn wzdłuż i 0,01 m/s do kei: zacumowany bez dotykania nabrzeża (po ' + m.t + ' s): ' + JSON.stringify(m.contact));
ok(m.t >= 6 - 0.01 && m.t <= 7, 'cumy podane po czasie podania lin (6 s, sprawdzane co 0,25 s): ' + m.t + ' s');
ok(m.contact && m.contact.gap > 1 && m.contact.vin < 0.1, 'statek zacumował z odległości ' + (m.contact && m.contact.gap.toFixed(2)) + ' m, prędkość do kei ' + (m.contact && m.contact.vin) + ' m/s');
ok(m.pred && m.pred.moored === true && Math.abs(m.pred.t - m.t) <= 1, 'prognoza „zacumowanie za ' + (m.pred && m.pred.t) + ' s” zgadza się z grą (' + m.t + ' s)');
ok(m.texts.length > 3 && /Można zacumować: cumy za \d+ s/.test(m.texts[1]) && /zacumowanie/.test(m.texts[1]), 'karta Dobijanie: „Można zacumować: cumy za N s” z prognozą zacumowania: ' + m.texts[1]);
const cd = m.texts.map((t) => +((/cumy za (\d+) s/.exec(t) || [])[1])).filter((x) => x > 0);
ok(cd.length >= 3 && cd.every((x, i) => i === 0 || x <= cd[i - 1]) && cd[0] >= 5 && cd[cd.length - 1] <= 2, 'odliczanie na karcie maleje: ' + cd.join(', '));
ok(/Zacumowano/.test(m.banner), 'okno wyniku: „Zacumowano”: ' + m.banner);
ok(m.lines === 2 && m.lin === 0, 'po zacumowaniu na rysunku dwie liny (dziobowa, rufowa), ale nie wchodzą do dziennika próby jako akcje (lin=' + m.lin + ', interakcje ' + m.interactions + ')');

// b) za daleko (poza zasięgiem 5 m): nie cumuje, karta mówi dlaczego
m = await moor({ ship: 'holownik', gap: 6.5, along: 0, max: 600, sample: 600 });
ok(/Jeszcze nie można zacumować: za daleko \(6,5 m\)/.test(m.texts[0]) && !/cumy za/.test(m.texts[0]), 'holownik 6,5 m od kei (zasięg 5 m): karta mówi „za daleko”: ' + m.texts[0].slice(0, 90));
ok(!(m.contact && m.contact.moored) || (m.contact.gap <= 5.01 && m.t >= 6), 'a gdyby dryfem wszedł w zasięg, cumuje najwcześniej po czasie podania lin, i tylko z odległości do 5 m (zacumował: ' + JSON.stringify(m.contact) + ' po ' + m.t + ' s)');

// c) za duża prędkość wzdłuż nabrzeża: limit statku (0,4 m/s) dotyczy też ruchu wzdłuż kei
m = await moor({ ship: 'holownik', gap: 1.5, along: 1.2, max: 60, sample: 59 });
ok(m.contact === null && /za duża prędkość wzdłuż nabrzeża/.test(m.texts[0]) && !/cumy za/.test(m.texts[0]), 'holownik płynący 1,2 m/s wzdłuż kei nie cumuje; karta: ' + m.texts[0].slice(0, 120));
// d) za duży kąt (holownik 10°)
m = await moor({ ship: 'holownik', gap: 1.5, along: 0, dAng: 14, max: 100, sample: 99 });
ok(m.contact === null || m.contact.moored !== true, 'holownik pod kątem 14° (limit 10°) nie cumuje przez podanie lin: ' + JSON.stringify(m.contact));

// e) odliczanie liczy się od zera po wyjściu z limitów: statek zepchnięty poza zasięg po 3 s zaczyna od początku
m = await moor({ ship: 'holownik', gap: 1.5, along: 0, kick: { at: 3, push: 8 }, max: 400 });
ok(m.t0Before !== null && m.t0After === null, 'wyjście poza zasięg po 3 s zeruje odliczanie (moorT0 ' + m.t0Before + ' → ' + m.t0After + ')');
ok(!(m.contact && m.contact.moored && m.t < 8.9), 'po wyjściu poza zasięg statek nie cumuje z zaległych sekund (czas ' + m.t + ' s, kontakt ' + JSON.stringify(m.contact) + ')');

// f) duży statek: dłuższe podanie lin (PCTC, 15 s), limity 0,18 m/s i 6°, zasięg 10 m
m = await moor({ ship: 'pctc', load: 'ballast', gap: 3, along: 0.05, max: 800 });
ok(m.lim.hold === 15 && m.lim.reach === 10 && m.contact && m.contact.moored === true && m.t >= 15 - 0.01 && m.t <= 16.5, 'PCTC 3 m od kei, 0,05 m/s wzdłuż: cumy po 15 s (' + m.t + ' s): ' + JSON.stringify(m.contact));
m = await moor({ ship: 'pctc', load: 'ballast', gap: 3, along: 0.4, max: 150, sample: 149 });
ok(m.contact === null && /za duża prędkość wzdłuż nabrzeża/.test(m.texts[0]), 'PCTC 0,4 m/s wzdłuż kei (limit 0,18) nie cumuje: ' + m.texts[0].slice(0, 110));

// g) czas symulacji, nie klatek: ×10 i ×1 dają ten sam moment zacumowania
const m1 = await moor({ ship: 'holownik', gap: 1.5, along: 0.1, ts: 1, max: 300 }), m10 = await moor({ ship: 'holownik', gap: 1.5, along: 0.1, ts: 10, max: 300 });
ok(m1.contact && m10.contact && Math.abs(m1.t - m10.t) <= 1.1, 'moment zacumowania nie zależy od przyspieszenia czasu: ×1 ' + m1.t + ' s, ×10 ' + m10.t + ' s');

// h) wiatr od kei skraca zasięg: statek 4,5 m od kei jest w zasięgu 5 m bez wiatru, a przy wietrze od kei (zasięg 3,75 m) już nie
const hs = (wind, away) => E(([wind, away]) => {
  const K = window.__kap, A = K.app;
  A.shipKey = 'holownik'; A.loading = 'laden'; document.querySelector('#selShip').value = 'holownik'; K.Career.cheat = true;
  K.startPort('sin', K.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry'));
  const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 + 4.5;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]); A.s.u = 0; A.s.v = 0; A.s.r = 0; A.s.nu = 0;
  A.windSpd = wind; A.windFrom = away ? (Math.atan2(-b.w[0], -b.w[1]) * 180 / Math.PI + 360) % 360 : (Math.atan2(b.w[0], b.w[1]) * 180 / Math.PI + 360) % 360;   // kierunek, Z którego wieje: away = od kei (znosi linkę), inaczej dociska do kei
  const bm = K.berthMetrics(A.ship, A.s, A.mission.berth), st = K.berthStatus(A.ship, A.s, bm);
  return { gap: +bm.gap.toFixed(2), reach: +st.reach.toFixed(2), distOk: st.distOk, ok: st.ok, press: +K.windPress(A.s, b.w).toFixed(2) };
}, [wind, away]);
const w0 = await hs(0, false), wOff = await hs(14, true), wOn = await hs(14, false);
ok(w0.ok && w0.reach === 5 && w0.gap > 4.4 && w0.gap < 4.6, 'bez wiatru statek 4,5 m od kei jest w zasięgu 5 m i spełnia wszystkie warunki: ' + JSON.stringify(w0));
ok(wOff.press < -1 && wOff.reach < 4.4 && wOff.distOk === false && wOff.ok === false, 'wiatr od kei (14 m/s) skraca zasięg do ' + wOff.reach + ' m: 4,5 m od kei to już za daleko: ' + JSON.stringify(wOff));
ok(wOn.press > 1 && wOn.reach === 5 && wOn.ok === true, 'wiatr dociskający do kei zasięgu nie skraca: ' + JSON.stringify(wOn));

const errs = logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !noise(l));
ok(errs.length === 0, 'brak błędów w konsoli' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(bad ? '\n' + bad + ' niezaliczonych' : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
