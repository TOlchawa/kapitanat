// Testy jednostkowe misji (node missions.test.mjs). Bez frameworka: assert i kod wyjścia.
import fs from 'fs';
import assert from 'assert';
import * as M from './prestige.mjs';
import * as J from './missions.mjs';
import { SHIPS } from '../ship-sim-prototype/sim.mjs';
const L = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const IND = L('../ship-sim-prototype/ship-indicators.json'), DIFF = L('./world/difficulty.json'), PORTS = L('./world/ports.json');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('OK   ' + name); };

// Katalog manewrów jak w template.html
const entries = [];
for (const port of PORTS) for (const sc of port.scen) for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
  const d = M.describe({ port, sc, shipKey: k, load: ld, IND, DIFF, SHIPS });
  if (d) entries.push({ key: [port.id, sc.id, k, ld].join('|'), port: port.id, sc: sc.id, k, ld, ...d });
}
const ports = new Map(PORTS.map((p) => [p.id, p]));
const ctx = { ports, isOpen: M.isOpen, level: M.level, M0: M.PARAMS.M0 };
// Deterministyczny generator (mulberry32)
const seeded = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const draw = (prestige, seed, extra = {}) => J.drawJobs({ entries, ctx, prestige, rng: seeded(seed), ...extra });
const many = (prestige, runs = 300) => { const all = []; for (let s = 1; s <= runs; s++) all.push(...draw(prestige, s)); return all; };

t('losowanie daje 4 misje, bez powtórzeń manewru, i jest powtarzalne dla tego samego ziarna', () => {
  for (const pr of [0, 1e3, 1e8, 1e300]) for (let s = 1; s <= 40; s++) {
    const a = draw(pr, s);
    assert.strictEqual(a.length, J.JOB.N, 'prestiż ' + pr + ' ziarno ' + s);
    const uniq = new Set(a.map((j) => j.port + '|' + j.sc + '|' + j.k));
    assert.strictEqual(uniq.size, a.length, 'ten sam port, scenariusz i statek dwa razy');
  }
  assert.deepStrictEqual(draw(1e5, 7), draw(1e5, 7));
  assert.notDeepStrictEqual(draw(1e5, 7), draw(1e5, 8));
});

t('losowane są tylko manewry otwarte przy danym prestiżu (trudne porty dopiero po wielu punktach)', () => {
  for (const pr of [0, 50, 1e4, 1e7]) for (const j of many(pr, 100)) {
    assert.ok(M.isOpen(j.m, pr), 'misja ' + j.key + ' (m=' + j.m.toFixed(2) + ') zablokowana przy prestiżu ' + pr);
  }
  const hard = (pr) => many(pr, 200).filter((j) => j.m > 3).length;
  assert.strictEqual(hard(0), 0, 'na starcie nie ma trudnych misji');
  assert.strictEqual(hard(1e3), 0);
  assert.ok(hard(1e300) > 0, 'z całym prestiżem trudne misje się trafiają');
});

t('na starcie wystarczy misji różnych statków, a wysoki prestiż przesuwa losowanie ku trudniejszym', () => {
  const ships0 = new Set(many(0, 200).map((j) => j.k));
  assert.ok(ships0.size >= 4, 'na starcie widać co najmniej 4 różne statki: ' + [...ships0]);
  const mean = (a) => a.reduce((s, j) => s + j.m, 0) / a.length;
  const m0 = mean(many(0, 200)), m1 = mean(many(1e6, 200)), m2 = mean(many(1e12, 200));
  assert.ok(m1 > m0 + 0.5 && m2 > m1 + 0.5, 'średnia trudność rośnie z prestiżem: ' + [m0, m1, m2].map((x) => x.toFixed(2)));
});

t('motorówka i barka pływają tylko z portu do portu na rzece (mapa portu na rzece z tabeli)', () => {
  const inl = many(1e300, 400).filter((j) => J.INLAND.includes(j.k));
  assert.ok(inl.length > 20, 'misje śródlądowe się trafiają: ' + inl.length);
  for (const j of inl) {
    assert.ok(J.RIVERS[j.port], 'mapa ' + j.port + ' nie leży na rzece z tabeli');
    assert.strictEqual(j.kind, 'river'); assert.strictEqual(j.via, J.RIVERS[j.port].river);
    const ends = J.RIVERS[j.port].ends.map((e) => e[0]), here = ports.get(j.port).name;
    const other = j.from.name === here ? j.to.name : j.from.name;
    assert.ok(ends.includes(other), 'drugi koniec ' + other + ' nie jest portem rzecznym ' + j.via);
    assert.ok(j.from.name === here || j.to.name === here);
  }
  for (const e of entries) if (J.INLAND.includes(e.k) && !J.RIVERS[e.port]) assert.ok(!J.eligible(e, ports.get(e.port)), e.key + ' nie powinien być misją');
  for (const j of many(1e300, 400)) if (j.kind !== 'river') assert.ok(!J.INLAND.includes(j.k));
});

t('każda misja ma trasę z–do (dwa różne miejsca), zapłatę i opis; załadowany statek wiezie ładunek, balast nie', () => {
  for (const j of many(1e300, 300)) {
    assert.ok(j.from.name && j.to.name && j.from.name !== j.to.name, j.key + ': ' + j.from.name + ' → ' + j.to.name);
    assert.ok(j.km >= J.JOB.PAY_MIN_KM && j.pay > 0 && j.label && j.task, j.key);
    if (j.ld === 'laden') { assert.ok(j.cargo && j.cargo.qty > 0 && j.cargo.name && j.cargo.unit, j.key + ' bez ładunku'); } else assert.strictEqual(j.cargo, null);
    assert.ok(j.from.name === ports.get(j.port).name || j.to.name === ports.get(j.port).name || j.kind === 'voyage', 'manewr jest przy jednym z końców trasy: ' + j.key);
  }
});

t('wyjście zaczyna trasę w porcie manewru, a wejście ją kończy', () => {
  const js = many(1e300, 300);
  for (const j of js.filter((j) => j.type === 'exit')) assert.strictEqual(j.from.id, j.port, j.key);
  for (const j of js.filter((j) => j.type === 'dock')) assert.strictEqual(j.to.id, j.port, j.key);
  assert.ok(js.some((j) => j.type === 'exit') && js.some((j) => j.type === 'dock') && js.some((j) => j.type === 'transit'));
});

t('kanały: małe statki przechodzą kanał lokalnie, duże odbywają rejs przez kanał z właściwej strony świata', () => {
  const js = many(1e300, 600).filter((j) => J.CANAL[j.port] && j.type === 'transit');
  assert.ok(js.length > 10, 'przejścia kanałów się trafiają: ' + js.length);
  for (const j of js) {
    const c = J.CANAL[j.port];
    assert.strictEqual(j.via, c.name);
    if (j.kind === 'canal') { assert.strictEqual(j.from.id, j.port); assert.strictEqual(j.to.id, c.opp); assert.strictEqual(j.km, c.len); }
    else {
      assert.strictEqual(j.kind, 'voyage');
      const opp = c.side === 'N' ? 'S' : c.side === 'S' ? 'N' : c.side === 'A' ? 'P' : 'A';
      assert.ok(J.SIDES[c.side].includes(j.from.id), j.key + ': początek ' + j.from.id + ' nie leży po stronie ' + c.side);
      assert.ok(J.SIDES[opp].includes(j.to.id), j.key + ': koniec ' + j.to.id + ' nie leży po stronie ' + opp);
      assert.ok(j.km > c.len, 'rejs przez kanał dłuższy niż sam kanał');
    }
  }
  assert.ok(js.some((j) => j.kind === 'canal') && js.some((j) => j.kind === 'voyage'));
});

t('małe statki morskie nie płyną przez oceany, kabotażowiec i feeder mają ograniczony zasięg', () => {
  for (const j of many(1e300, 400)) {
    if (['kuterek', 'kuter', 'holownik'].includes(j.k) && j.kind !== 'canal') { assert.strictEqual(j.kind, 'local', j.key); assert.ok(j.km <= 200, j.key + ' ' + j.km); }
    if (j.k === 'coaster' && j.kind === 'sea') assert.ok(j.km <= J.RANGE_KM.coaster + 1, j.key + ' ' + j.km);
    if (j.k === 'feeder' && j.kind === 'sea') assert.ok(j.km <= J.RANGE_KM.feeder + 1, j.key + ' ' + j.km);
  }
});

t('zapłata rośnie z ilością i odległością, rejs w balaście płaci 20% stawki, wypłata zależy od czystości', () => {
  const e = entries.find((x) => x.k === 'feeder' && x.ld === 'laden' && x.type === 'dock'), eb = entries.find((x) => x.key === e.key.replace('laden', 'ballast'));
  const jobs = []; for (let s = 1; s <= 60; s++) jobs.push(J.makeJob(e, ctx, seeded(s)));
  for (const j of jobs) near(j.pay, J.roundPay(j.cargo.qty * j.km * J.CARGO.feeder[0].rate), j.pay * 0.01 + 1, 'stawka feeder');
  const a = jobs.slice().sort((x, y) => x.cargo.qty * x.km - y.cargo.qty * y.km);
  assert.ok(a[0].pay <= a[a.length - 1].pay);
  for (let s = 1; s <= 20; s++) {
    const b = J.makeJob(eb, ctx, seeded(s)); assert.strictEqual(b.cargo, null);
    const full = J.makeJob(e, ctx, seeded(s));   // te same ziarna dają ten sam partner i ilość (balast nie zużywa innych losowań)
    if (full.from.name === b.from.name && full.km === b.km) near(b.pay, J.roundPay(J.JOB.BALLAST_PAY * J.CARGO.feeder[0].rate * (full.cargo.qty) * b.km), b.pay * 0.02 + 1, 'balast');
  }
  const j = jobs[0];
  assert.strictEqual(J.payout(j, 1), j.pay); assert.strictEqual(J.payout(j, 0), Math.round(j.pay / 2));
  assert.ok(J.payout(j, 0.5) > J.payout(j, 0.2) && J.payout(j, 5) === j.pay && J.payout(j, -1) === Math.round(j.pay / 2));
});

t('pula do losowania omija zajęte klucze (avoid) i pomija tory, które pilot skryptowy odrzucił', () => {
  const first = draw(1e300, 3);
  const second = draw(1e300, 3, { avoid: first.map((j) => j.key) });
  for (const j of second) assert.ok(!first.some((f) => f.key === j.key));
  for (const j of many(1e300, 200)) { const p = ports.get(j.port); assert.ok(!p.fit || p.fit.includes(j.k), j.key + ' nie przeszedł pilota'); }
});

t('format: ilości i kasa z twardymi spacjami, zaokrąglenia ładunków', () => {
  assert.strictEqual(J.fmtMoney(12400), '12 400 $'); assert.strictEqual(J.fmtMoney(2400000), '2,4 mln $'); assert.strictEqual(J.fmtMoney(3.2e9), '3,2 mld $');
  assert.strictEqual(J.fmtQty(1850, 't'), '1 850 t'); assert.strictEqual(J.fmtQty(3.4, 't'), '3,4 t');
  assert.strictEqual(J.roundQ(287431, 't'), 285000); assert.strictEqual(J.roundQ(7.26, 't'), 7.3); assert.strictEqual(J.roundQ(6.4, 'os.'), 6);
  assert.strictEqual(J.roundPay(123456), 123000); assert.strictEqual(J.roundPay(87), 87);
});

t('statek ciężarowy (Vanguard): tylko wyjścia z portu na pole instalacji, z ładunkiem platformy; lotniskowiec szeroki jak zwykły statek morski', () => {
  const js = many(1e300, 600), hl = js.filter((j) => j.k === 'heavylift'), cw = js.filter((j) => j.k === 'carrierw');
  assert.ok(hl.length > 20, 'statek ciężarowy dostaje misje przy wysokim prestiżu (' + hl.length + ')');
  for (const j of hl) {
    assert.strictEqual(j.type, 'exit', j.key + ': tylko wyjście');
    assert.strictEqual(j.from.id, j.port, j.key + ': trasa zaczyna się w porcie');
    assert.strictEqual(j.kind, 'site', j.key + ': cel to pole instalacji, nie port');
    assert.ok(J.SITES[j.port] && J.SITES[j.port].some(([name]) => name === j.to.name), j.key + ': nazwa pola z tabeli SITES (' + j.to.name + ')');
    assert.ok(!j.label.includes('Wejście') && j.label.length > 5, j.key + ': opis ' + j.label);
    if (j.ld === 'laden') assert.ok(j.cargo && /platform|jack-up|kadłub|moduł/i.test(j.cargo.name), j.key + ': ładunek ' + (j.cargo && j.cargo.name)); else assert.strictEqual(j.cargo, null);
  }
  assert.ok(hl.some((j) => j.ld === 'laden') && hl.some((j) => j.ld === 'ballast'), 'oba załadowania');
  assert.ok(!entries.some((e) => e.k === 'heavylift' && e.type !== 'exit'), 'katalog bez dokowania i przejścia dla statku ciężarowego');
  assert.ok(cw.some((j) => j.type === 'dock') && cw.some((j) => j.type === 'exit') && cw.some((j) => j.type === 'transit'), 'lotniskowiec szerokokadłubowy: wszystkie rodzaje manewrów');
  for (const j of cw) if (j.ld === 'laden') assert.ok(j.cargo && j.cargo.qty > 0, j.key);
  for (const id of ['rtm', 'jea']) assert.ok(!ports.get(id).fit.includes('carrierw'), id + ': pilot nie przeprowadził szerokiego lotniskowca (zostaje poza misjami tego portu)');
  assert.ok(!ports.get('gdy').fit.includes('heavylift') && ports.get('rtm').fit.includes('heavylift'), 'wejście statku ciężarowego (z holownikami) odrzucone tylko w Gdyni');
});

t('gazowiec LNG typu Moss: zwykły statek morski z ładunkiem LNG w m³; pilot nie przeprowadził go przez 5 portów', () => {
  const js = many(1e300, 600), lg = js.filter((j) => j.k === 'lngm');
  assert.ok(lg.length > 20, 'gazowiec dostaje misje przy wysokim prestiżu (' + lg.length + ')');
  assert.ok(lg.some((j) => j.type === 'dock') && lg.some((j) => j.type === 'exit') && lg.some((j) => j.type === 'transit'), 'wszystkie rodzaje manewrów');
  for (const j of lg) { if (j.ld === 'laden') assert.ok(j.cargo && /LNG/.test(j.cargo.name) && j.cargo.unit === 'm³' && j.cargo.qty >= 115000 && j.cargo.qty <= 140000, j.key + ': ładunek ' + JSON.stringify(j.cargo)); else assert.strictEqual(j.cargo, null); }
  for (const id of ['gdn', 'gdy', 'nyc', 'jea', 'cpt']) assert.ok(!ports.get(id).fit.includes('lngm'), id + ': pilot nie przeprowadził gazowca (poza misjami tego portu)');
  assert.ok(lg.every((j) => !['gdn', 'gdy', 'nyc', 'jea', 'cpt'].includes(j.port)), 'misje gazowca tylko w portach, które przeszedł pilot');
  const lq = js.filter((j) => j.k === 'lngq');
  assert.ok(lq.length > 20, 'Q-Flex dostaje misje (' + lq.length + ')');
  assert.ok(lq.some((j) => j.type === 'dock') && lq.some((j) => j.type === 'exit') && lq.some((j) => j.type === 'transit'), 'Q-Flex: wszystkie rodzaje manewrów');
  for (const j of lq) if (j.ld === 'laden') assert.ok(j.cargo && /LNG/.test(j.cargo.name) && j.cargo.unit === 'm³' && j.cargo.qty >= 185000 && j.cargo.qty <= 210000, j.key + ': ładunek Q-Flex ' + JSON.stringify(j.cargo)); else assert.strictEqual(j.cargo, null);
  for (const id of ['ham', 'nyc', 'jea']) assert.ok(!ports.get(id).fit.includes('lngq') && lq.every((j) => j.port !== id), id + ': pilot nie przeprowadził Q-Flexa');
});

function near(a, b, tol, msg) { assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' oczekiwano ' + b + ' ± ' + tol + ', jest ' + a); }
console.log('\nGotowe: ' + n + ' testów misji przeszło.');
