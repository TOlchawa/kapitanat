// Testy jednostkowe modelu prestiżu (node prestige.test.mjs). Bez frameworka: assert i kod wyjścia.
import fs from 'fs';
import assert from 'assert';
import * as M from './prestige.mjs';
import { SHIPS } from '../ship-sim-prototype/sim.mjs';
const J = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const IND = J('../ship-sim-prototype/ship-indicators.json'), DIFF = J('./world/difficulty.json'), PORTS = J('./world/ports.json');
const P = M.PARAMS;
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('OK   ' + name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ' oczekiwano ' + b + ' ± ' + tol + ', jest ' + a);

t('skala: +1 stopień = 100 razy punktów i próg', () => {
  near(M.reward(3, 1) / M.reward(2, 1), 100, 1e-9); near(M.threshold(3) / M.threshold(2), 100, 1e-9);
  near(M.reward(2, 1), 10 * 1e4, 1e-6, 'R(2)=R0·100²');
  near(M.threshold(2) / M.reward(2, 1), P.K, 1e-9, 'próg = K czystych zaliczeń');
  assert.strictEqual(M.threshold(P.M0), 0); assert.ok(M.threshold(P.M0 + 0.01) > 0);
});
t('wyjście daje 10 razy mniej punktów niż dokowanie (δ = −0,5)', () => {
  near(M.reward(M.maneuverM(2, 1, 'dock')) / M.reward(M.maneuverM(2, 1, 'exit')), 10, 1e-9);
});
t('czystość wpływa na punkty tylko w zakresie od 1/4 do 1', () => {
  near(M.reward(2, 0) / M.reward(2, 1), 0.25, 1e-9); near(M.reward(2, 0.5) / M.reward(2, 1), 0.625, 1e-9);
});
t('poziom prestiżu: 0 na starcie, odwrotność progu', () => {
  assert.strictEqual(M.level(0), 0);
  for (const m of [1.5, 2.5, 6]) near(M.level(M.threshold(m)), m, 1e-9);
  assert.strictEqual(M.rankName(0.3), 'Kadet'); assert.strictEqual(M.rankName(99), 'Admirał floty');
});
t('drabina statków rośnie od motorówki do ULCC (kuter jest zerem skali), a ładunek jest trudniejszy niż balast', () => {
  const ref = IND[P.REF_SHIP], s = {};
  for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) s[k + '.' + ld] = M.shipS(IND[k + '.' + ld], ref, P.SHIP_ADJ[k] || 0);
  assert.strictEqual(s['kuter.ballast'], 0);
  assert.ok(s['motorowka.laden'] < -2 && s['kuterek.laden'] < -1 && s['holownik.laden'] < 0.1, 'motorówka, mały kuter i holownik są samouczkami poniżej skali dużego kutra');
  // kolejność ustalona z użytkownikiem 2026-11-29: motorówka | mały kuter i barka (szczebel) | holownik i duży kuter (szczebel) | reszta
  assert.ok(Math.abs(s['barka.laden'] - s['kuterek.laden']) < 0.3, 'barka rzeczna na szczeblu małego kutra (' + s['barka.laden'].toFixed(2) + ' vs ' + s['kuterek.laden'].toFixed(2) + ')');
  assert.ok(Math.abs(s['holownik.laden'] - s['kuter.laden']) < 0.4, 'holownik na szczeblu dużego kutra');
  assert.ok(s['barka.laden'] < s['holownik.ballast'], 'barka rzeczna łatwiejsza od holownika');
  assert.ok(M.shipS(IND['barka.laden'], ref) > M.shipS(IND['kuter.laden'], ref), 'bez korekty redakcyjnej barka wychodzi trudniej niż kuter (masa, droga hamowania): korekta jest świadoma');
  const order = ['motorowka', 'kuterek', 'barka', 'holownik', 'kuter', 'coaster', 'feeder', 'pctc', 'panamax', 'vlcc', 'ulcc'];
  for (let i = 1; i < order.length; i++) assert.ok(s[order[i] + '.laden'] > s[order[i - 1] + '.laden'], order[i] + ' trudniejszy od ' + order[i - 1]);
  for (const k of Object.keys(SHIPS)) assert.ok(s[k + '.laden'] > s[k + '.ballast'], k + ': załadowany trudniejszy');
  assert.ok(s['carrier.laden'] > s['pctc.laden'] && s['carrier.laden'] < s['ulcc.laden'], 'lotniskowiec w środku drabiny');
  // różnica względna zgodna z dokumentem: ULCV załadowany − feeder balast ≈ 2,6 w skali z odniesieniem feeder balast
  near(s['ulcv.laden'] - s['feeder.ballast'], 2.59, 0.03, 'ULCV zał. względem Feedera w balaście');
  near(s['vlcc.laden'] - s['feeder.ballast'], 2.90, 0.03, 'VLCC zał. względem Feedera w balaście');
});
t('trudność portu: składniki i monotoniczność względem szerokości statku', () => {
  const rtm = DIFF.rtm;
  const f = M.portP(rtm, SHIPS.feeder.B, 7), u = M.portP(rtm, SHIPS.ulcv.B, 7);
  assert.strictEqual(f.space, 0); assert.ok(u.space > 0.9 && u.space < 1.1, 'ULCV w Rotterdamie ma ciasny tor: ' + u.space);
  near(f.bends, Math.log2(1 + 380 / 360), 1e-9); near(f.size, Math.log2(1 + 10728 / 10000), 1e-9); near(f.wind, 2 * Math.log2(7 / 5), 1e-9);
  assert.strictEqual(M.portP(rtm, 20, 4).wind, 0, 'wiatr ≤ 5 m/s nic nie dodaje');
  assert.ok(M.portP(DIFF.cpt, 30, 12).total > M.portP(DIFF.sin, 30, 3).total, 'Kapsztad (wiatr 12) trudniejszy niż Singapur');
  assert.ok(M.portP({ ...rtm, adj: 1 }, 30, 7).total - M.portP(rtm, 30, 7).total === 1, 'korekta redakcyjna dodaje się 1:1');
  assert.ok(M.portP(DIFF.nyc, 30, 6).size > M.portP(DIFF.gdy, 30, 6).size, 'większy port = więcej punktów (rozmiar)');
  assert.ok(M.portP(DIFF.nyc, 30, 6).bends > M.portP(DIFF.alg, 30, 6).bends, 'więcej zakrętów = więcej punktów');
});
t('katalog: każdy port ma wejście, wyjście i (w kanałach) przejście z poprawną trudnością', () => {
  let c = 0;
  for (const port of PORTS) {
    if (port.id === 'cw') { for (const sc of port.scen) assert.ok(!M.describe({ port, sc, shipKey: 'feeder', load: 'laden', IND, DIFF, SHIPS }), 'port ćwiczebny to trening'); continue; }
    for (const sc of port.scen) {
      const d = M.describe({ port, sc, shipKey: 'pctc', load: 'laden', IND, DIFF, SHIPS });
      assert.ok(d && isFinite(d.m) && d.ell > 0, port.id + '/' + sc.id); c++;
    }
  }
  assert.ok(c >= 18 * 2, 'liczba scenariuszy: ' + c);
  const ham = PORTS.find((p) => p.id === 'ham');
  const dock = M.describe({ port: ham, sc: ham.scen[0], shipKey: 'pctc', load: 'laden', IND, DIFF, SHIPS }), ex = M.describe({ port: ham, sc: ham.scen[1], shipKey: 'pctc', load: 'laden', IND, DIFF, SHIPS });
  near(dock.m - ex.m, 0.5, 1e-9); assert.strictEqual(dock.type, 'dock'); assert.strictEqual(ex.type, 'exit');
});
t('interakcje: seria zmian w 3 s to jedna, holownik waży 2', () => {
  const log = [{ t: 10, d: 'rud', v: 5 }, { t: 11, d: 'rud', v: 10 }, { t: 12.5, d: 'rud', v: 15 }, { t: 40, d: 'rud', v: 0 }, { t: 41, d: 'bow', v: 0.25 }, { t: 100, d: 'bow', v: 0 }, { t: 20, d: 'tel', v: 5 }];
  const r = M.countInteractions(log.sort((a, b) => a.t - b.t));
  assert.deepStrictEqual(r.by, { rud: 2, tel: 1, bow: 2 }); assert.strictEqual(r.N, 2 + 1 + 4);
  assert.strictEqual(M.countInteractions([]).N, 0);
  // ciągłe poprawianie co sekundę przez 25 s: jedna interakcja trwa najwyżej 10 s, więc to 3 interakcje, nie jedna
  const steady = Array.from({ length: 26 }, (_, i) => ({ t: i, d: 'rud', v: i % 2 }));
  assert.strictEqual(M.countInteractions(steady).by.rud, 3);
});
t('czystość: trzej gracze z dokumentu (Hamburg, PCTC, dokowanie)', () => {
  const base = { tRef: 40 * 60, NRef: 24, type: 'dock' };
  const A = M.cleanliness({ ...base, t: 44 * 60, N: 31, finish: { v: 0.04, ang: 2 } });
  const B = M.cleanliness({ ...base, t: 38 * 60, N: 22, finish: { v: 0.02, ang: 1 } });
  const C = M.cleanliness({ ...base, t: 80 * 60, N: 72, finish: { v: 0.14, ang: 5 } });
  near(A.C, 0.78, 0.01); near(B.C, 0.95, 0.01); near(C.C, 0.24, 0.02);
  near(A.cf, 0.667, 0.005); near(B.ct, 1, 1e-9); near(C.ci, 0.333, 0.005);
  // punkty: różnica 2,3 raza między najlepszym a najgorszym
  const m = 2.44, pa = M.reward(m, A.C), pb = M.reward(m, B.C), pc = M.reward(m, C.C);
  near(pb / pc, 2.26, 0.1); assert.ok(pa < pb && pc < pa);
});
t('końcówka: dobicie na granicy limitu i wyjście blisko brzegu', () => {
  near(M.finishScore('dock', { v: 0.15, ang: 0 }), P.CF_MIN, 1e-12); near(M.finishScore('dock', { v: 0, ang: 0 }), 1, 1e-12);
  near(M.finishScore('exit', { dmin: 30, B: 40 }), 1, 1e-12); near(M.finishScore('exit', { dmin: 10, B: 40 }), 0.5, 1e-12); near(M.finishScore('exit', { dmin: 0, B: 40 }), P.CF_MIN, 1e-12);
});
t('wzorce prowizoryczne rosną z długością trasy i zakrętami, maleją przy braku urządzeń', () => {
  const sh = { vD: 9.26, nDev: 5 };
  const a = M.refsFor('dock', 3000, 100, sh), b = M.refsFor('dock', 9000, 500, sh), c = M.refsFor('dock', 9000, 500, { vD: 5, nDev: 2 });
  assert.ok(b.tRef > a.tRef && b.NRef > a.NRef); assert.ok(c.NRef < b.NRef);
  assert.ok(M.refsFor('exit', 5000, 300, sh).NRef < M.refsFor('dock', 5000, 300, sh).NRef, 'wyjście wymaga mniej interakcji niż dokowanie');
});
t('ranking: liga z prestiżu, w lidze czystość, brak danych liczy się jako 0', () => {
  const mk = (name, prestige, cs, m) => ({ name, prestige, bests: Object.fromEntries(cs.map((C, i) => ['k' + i, { C, m, t: 1 }])) });
  const rows = M.leaderboard([
    mk('A', M.threshold(3.2), [0.9, 0.9, 0.9, 0.9, 0.9], 3.2), mk('B', M.threshold(3.4), [0.6, 0.6, 0.6, 0.6, 0.6], 3.4),
    mk('C', M.threshold(5.1), [0.2], 5.1), mk('D', M.threshold(3.3), [1], 3.3)]);
  assert.strictEqual(rows[0].name, 'C'); assert.strictEqual(rows[0].league, 5);
  assert.deepStrictEqual(rows.slice(1).map((r) => r.name), ['A', 'B', 'D'], 'liga 3: A (0,9) > B (0,6) > D (jedno zaliczenie 1,0 / 5 = 0,2)');
  const tb = M.trackBoard([{ n: 'x', C: 0.8, t: 100 }, { n: 'y', C: 0.8, t: 90 }, { n: 'z', C: 0.9, t: 500 }]);
  assert.deepStrictEqual(tb.map((r) => r.n), ['z', 'y', 'x']);
});
t('formatowanie punktów', () => {
  assert.strictEqual(M.fmtPts(4.09), '4,1'); assert.strictEqual(M.fmtPts(184.3), '184'); assert.strictEqual(M.fmtPts(12500), '12 500');
  assert.strictEqual(M.fmtPts(3.42e13), '3,4·10¹³'); assert.strictEqual(M.fmtPts(2.1e21), '2,1·10²¹');
  assert.strictEqual(M.fmtPts(0.43), '0,43'); assert.strictEqual(M.fmtPts(4.4e-4), '4,4·10⁻⁴'); assert.strictEqual(M.fmtPts(0), '0');
});
t('kariera zachłanna (zawsze najtrudniejszy otwarty manewr, bez porażek): ok. 12–16 zaliczeń na poziom, całość 120–170', () => {
  const list = [];
  for (const port of PORTS) for (const sc of port.scen) for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
    const d = M.describe({ port, sc, shipKey: k, load: ld, IND, DIFF, SHIPS }); if (d) list.push(d);
  }
  list.sort((a, b) => a.m - b.m);
  let Pi = 0, runs = 0, atLevel = {};
  while (runs < 1000) {
    const open = list.filter((x) => M.isOpen(x.m, Pi)); const best = open.reduce((a, b) => (b.m > a.m ? b : a));
    Pi += M.reward(best.m, 0.75); runs++;
    const lv = Math.floor(M.level(Pi)); if (!(lv in atLevel)) atLevel[lv] = runs;
    if (best === list.at(-1) && Pi > 2 * best.theta) break;
  }
  assert.ok(runs >= 120 && runs <= 170, 'zaliczeń do szczytu: ' + runs);
  for (let lv = 2; lv <= 9; lv++) { const d = atLevel[lv + 1] - atLevel[lv]; assert.ok(d >= 10 && d <= 18, 'poziom ' + lv + ' trwa ' + d); }
});
console.log('\nGotowe: ' + n + ' testów przeszło.');
