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
t('trudność portu: składniki i monotoniczność względem szerokości statku (wiatr nie wchodzi do trudności)', () => {
  const rtm = DIFF.rtm;
  const f = M.portP(rtm, SHIPS.feeder.B), u = M.portP(rtm, SHIPS.ulcv.B);
  assert.strictEqual(f.space, 0); assert.ok(u.space > 0.9 && u.space < 1.1, 'ULCV w Rotterdamie ma ciasny tor: ' + u.space);
  near(f.bends, Math.log2(1 + 380 / 360), 1e-9); near(f.size, Math.log2(1 + 10728 / 10000), 1e-9);
  assert.strictEqual(f.wind, undefined, 'wiatr nie jest składnikiem trudności portu');
  assert.ok(M.portP({ ...rtm, adj: 1 }, 30).total - M.portP(rtm, 30).total === 1, 'korekta redakcyjna dodaje się 1:1');
  assert.ok(M.portP(DIFF.nyc, 30).size > M.portP(DIFF.gdy, 30).size, 'większy port = więcej punktów (rozmiar)');
  assert.ok(M.portP(DIFF.nyc, 30).bends > M.portP(DIFF.alg, 30).bends, 'więcej zakrętów = więcej punktów');
});
t('mnożnik wiatru: −25 % bez wiatru, +250 % od wiatru ekstremalnego, rośnie monotonicznie', () => {
  near(M.windMult(0), 0.75, 1e-12); near(M.windMult(20), 3.5, 1e-12); near(M.windMult(40), 3.5, 1e-12, 'powyżej progu bez dalszego wzrostu');
  near(M.windMult(4), 1.0, 0.01, 'łagodna bryza ok. ×1');
  let prev = 0; for (let u = 0; u <= 25; u += 0.5) { const w = M.windMult(u); assert.ok(w >= prev - 1e-12, 'monotoniczny w ' + u); assert.ok(w >= 0.75 - 1e-12 && w <= 3.5 + 1e-12); prev = w; }
  assert.ok(M.windMult(3) < M.windMult(6), 'słabszy wiatr (osłona) daje mniej punktów');
});
t('limity dobicia zależne od statku: małe statki mają większy margines, duże jak dotąd', () => {
  const L = {}; for (const k of Object.keys(SHIPS)) L[k] = M.berthLimits({ dispKt: IND[k + '.laden'].dispKt, L: IND[k + '.laden'].L });
  for (const k of ['ulcv', 'vlcc', 'ulcc', 'carrier', 'panamax']) { near(L[k].v, 0.15, 0.002, k + ': 0,15 m/s jak dotąd'); near(L[k].ang, 6, 1e-9); assert.strictEqual(L[k].reach, 10); }
  for (const k of ['motorowka', 'kuterek', 'kuter', 'holownik']) { near(L[k].v, 0.4, 1e-9, k + ': ograniczone do 0,4 m/s'); assert.ok(L[k].ang > 9 && L[k].ang <= 15, k + ' kąt ' + L[k].ang); }
  near(L.motorowka.ang, 15, 1e-9); assert.strictEqual(L.motorowka.reach, 3); assert.strictEqual(L.kuter.reach, 5); assert.strictEqual(L.barka.reach, 8);
  assert.strictEqual(L.motorowka.hold, 4); assert.strictEqual(L.holownik.hold, 6); assert.strictEqual(L.kuter.hold, 6); assert.strictEqual(L.barka.hold, 10); assert.strictEqual(L.ulcc.hold, 15);   // czas podania lin rośnie ze statkiem
  for (const k of Object.keys(L)) assert.ok(L[k].hold >= 4 && L[k].hold <= 15, k + ': czas podania lin ' + L[k].hold);
  const order = ['ulcc', 'pctc', 'feeder', 'coaster', 'kuter']; for (let i = 1; i < order.length; i++) assert.ok(L[order[i]].v >= L[order[i - 1]].v - 1e-12, 'limit rośnie ku mniejszym statkom: ' + order[i]);
  assert.ok(L.feeder.v > 0.15 && L.feeder.v < 0.3 && L.pctc.v > 0.15 && L.pctc.v < L.feeder.v, 'feeder i PCTC pośrednio: ' + L.feeder.v + ', ' + L.pctc.v);
  for (const k of Object.keys(L)) assert.ok(L[k].v >= 0.15 && L[k].v <= 0.4 && L[k].ang >= 6 && L[k].ang <= 15, k);
});
t('ocena końcówki dobijania względem limitów statku, mnożnik wiatru w punktach', () => {
  const lim = { vLim: 0.4, angLim: 15 };
  near(M.finishScore('dock', { v: 0.2, ang: 3, ...lim }), 0.5, 1e-9, 'połowa limitu motorówki to 0,5');
  near(M.finishScore('dock', { v: 0.2, ang: 3 }), M.PARAMS.CF_MIN, 1e-9, 'bez limitów statku: limit dużych statków 0,15 → poniżej minimum');
  const base = { m: 2, type: 'dock', t: 100, log: [], finish: { v: 0.05, ang: 2, ...lim }, tRef: 100, NRef: 4 };
  const a = M.scoreRun(base), b = M.scoreRun({ ...base, wEff: 20 }), c = M.scoreRun({ ...base, wEff: 0 });
  near(b.points / a.points, 3.5, 1e-9); near(c.points / a.points, 0.75, 1e-9); near(a.wm, 1, 1e-12);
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
  const log = [{ t: 10, d: 'rud', v: 5 }, { t: 11, d: 'rud', v: 10 }, { t: 12.5, d: 'rud', v: 15 }, { t: 40, d: 'rud', v: -5 }, { t: 41, d: 'bow', v: 0.25 }, { t: 100, d: 'bow', v: -0.25 }, { t: 20, d: 'tel', v: 5 }];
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
  // wagi dokowania: czas 1/6, interakcje 2/3, końcówka 1/6 (od 2026-12-01; poprzednio 0,3 / 0,4 / 0,3 dawało 0,78 / 0,95 / 0,24)
  near(A.C, 0.776, 0.005); near(B.C, 0.970, 0.005); near(C.C, 0.273, 0.005);
  near(A.cf, 0.667, 0.005); near(B.ct, 1, 1e-9); near(C.ci, 0.333, 0.005);
  // punkty: różnica ok. 2,2 raza między najlepszym a najgorszym
  const m = 2.44, pa = M.reward(m, A.C), pb = M.reward(m, B.C), pc = M.reward(m, C.C);
  near(pb / pc, 2.15, 0.1); assert.ok(pa < pb && pc < pa);
});
t('wagi czystości: wyjście 2/3 czas, dokowanie 2/3 interakcje, przejście bez zmian; zawsze suma 1', () => {
  const wx = M.weights('exit'), wd = M.weights('dock'), wt = M.weights('transit');
  near(wx.t, 2 / 3, 1e-12); near(wd.i, 2 / 3, 1e-12); assert.deepStrictEqual(wt, { t: 0.3, i: 0.4, f: 0.3 });
  // reszta (1/3) dzieli się po równo między dwie pozostałe cechy
  near(wx.i, 1 / 6, 1e-12); near(wx.f, 1 / 6, 1e-12); near(wd.t, 1 / 6, 1e-12); near(wd.f, 1 / 6, 1e-12);
  for (const w of [wx, wd, wt]) near(w.t + w.i + w.f, 1, 1e-12);
  // wyjście: wolniejsze o połowę (ct = 2/3) boli bardziej niż w dokowaniu; dokowanie: dwa razy więcej akcji (ci = 1/2) boli bardziej niż w wyjściu
  const run = (type, over) => M.cleanliness({ t: 100, tRef: 100, N: 10, NRef: 10, type, finish: type === 'dock' ? { v: 0, ang: 0 } : { dmin: 99, B: 10 }, ...over }).C;
  assert.ok(run('exit', { t: 150 }) < run('dock', { t: 150 }) && run('exit', { t: 150 }) < run('transit', { t: 150 }), 'czas waży najwięcej przy wyjściu');
  assert.ok(run('dock', { N: 20 }) < run('exit', { N: 20 }) && run('dock', { N: 20 }) < run('transit', { N: 20 }), 'akcje ważą najwięcej przy dokowaniu');
  near(run('exit', { t: 150 }), Math.pow(2 / 3, 2 / 3), 1e-12); near(run('dock', { N: 20 }), Math.pow(1 / 2, 2 / 3), 1e-12);
  assert.strictEqual(run('exit', {}), 1); assert.strictEqual(run('dock', {}), 1);
});
t('zerowanie steru, maszyny, steru dziobowego i holowników nie liczy się jako akcja (zmiana na wartość różną od zera tak, liny też)', () => {
  // ster: 10 → 0 (środek) → -10; maszyna: 0,5 → 0 (stop): zera wypadają, reszta liczy się jak dotąd
  const log = [{ t: 10, d: 'rud', v: 10 }, { t: 30, d: 'rud', v: 0 }, { t: 50, d: 'rud', v: -10 }, { t: 60, d: 'tel', v: 0.5 }, { t: 90, d: 'tel', v: 0 }];
  const r = M.countInteractions(log);
  assert.deepStrictEqual(r.by, { rud: 2, tel: 1 }); assert.strictEqual(r.N, 3); assert.strictEqual(r.free, 2);
  // samo zerowanie to zero akcji
  assert.strictEqual(M.countInteractions([{ t: 5, d: 'rud', v: 0 }, { t: 9, d: 'tel', v: 0 }]).N, 0);
  // zero nie zaczyna nowej interakcji: 10 → 0 → 5 w odstępach ≤ 3 s od ostatniej prawdziwej zmiany to wciąż jedna seria
  assert.strictEqual(M.countInteractions([{ t: 0, d: 'rud', v: 10 }, { t: 2, d: 'rud', v: 0 }, { t: 3, d: 'rud', v: 5 }]).by.rud, 1);
  // zero nie przedłuża poprzedniej serii: odstęp liczy się od ostatniej prawdziwej zmiany (4 s > 3 s), więc to dwie akcje
  assert.strictEqual(M.countInteractions([{ t: 0, d: 'rud', v: 10 }, { t: 2, d: 'rud', v: 0 }, { t: 4, d: 'rud', v: 5 }]).by.rud, 2);
  // zerowanie steru dziobowego (strumieniowego) i obu holowników też jest darmowe (2026-12-01), a zmiana na wartość różną od zera liczy się jak dotąd
  const tugs = M.countInteractions([{ t: 0, d: 'thr', v: 0 }, { t: 20, d: 'bow', v: 0 }, { t: 40, d: 'stern', v: 0 }]);
  assert.strictEqual(tugs.N, 0); assert.strictEqual(tugs.free, 3);
  const tugs2 = M.countInteractions([{ t: 0, d: 'thr', v: 0.5 }, { t: 5, d: 'thr', v: 0 }, { t: 20, d: 'bow', v: 0.25 }, { t: 30, d: 'bow', v: 0 }, { t: 40, d: 'stern', v: -0.5 }, { t: 50, d: 'stern', v: 0 }]);
  assert.strictEqual(tugs2.N, 1 + 2 + 2); assert.strictEqual(tugs2.free, 3);
  // liny cumownicze (podanie albo puszczenie) liczą się dalej, także gdy wartość to 0
  const lin = M.countInteractions([{ t: 0, d: 'lin', v: 1 }, { t: 60, d: 'lin', v: 0 }]);
  assert.strictEqual(lin.N, 2); assert.strictEqual(lin.free, 0);
  // wynik próby: zerowania nie obniżają czystości
  const base = { m: 2, type: 'dock', t: 100, finish: { v: 0, ang: 0, vLim: 0.4, angLim: 15 }, tRef: 100, NRef: 2 };
  const withZero = M.scoreRun({ ...base, log: [{ t: 1, d: 'rud', v: 5 }, { t: 20, d: 'rud', v: 0 }, { t: 40, d: 'tel', v: 0.3 }, { t: 70, d: 'tel', v: 0 }] });
  const noZero = M.scoreRun({ ...base, log: [{ t: 1, d: 'rud', v: 5 }, { t: 40, d: 'tel', v: 0.3 }] });
  assert.strictEqual(withZero.N, 2); assert.strictEqual(withZero.free, 2); near(withZero.points, noZero.points, 1e-9);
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
  console.log('     (kariera: ' + runs + ' zaliczeń, poziomy: ' + JSON.stringify(atLevel) + ')');
  assert.ok(runs >= 110 && runs <= 170, 'zaliczeń do szczytu: ' + runs);
  const top = Math.max(...Object.keys(atLevel).map(Number));   // wiatr nie wchodzi już do trudności, więc najtrudniejszy manewr jest nieco łatwiejszy niż dawniej
  for (let lv = 2; lv < top; lv++) { const d = atLevel[lv + 1] - atLevel[lv]; assert.ok(d >= 10 && d <= 18, 'poziom ' + lv + ' trwa ' + d); }
});
t('lotniskowiec szerokokadłubowy i statek ciężarowy: miejsce na drabinie (plan 2026-12-11)', () => {
  const ref = IND[P.REF_SHIP], S = (k, ld) => M.shipS(IND[k + '.' + ld], ref, P.SHIP_ADJ[k] || 0);
  for (const ld of ['laden', 'ballast']) {
    assert.ok(S('carrierw', ld) > S('carrier', ld) && S('carrierw', ld) < S('vlcc', ld), 'lotniskowiec szerokokadłubowy między dzisiejszym a VLCC (' + ld + ')');
    assert.ok(S('heavylift', ld) > S('panamax', ld) - 0.01 && S('heavylift', ld) < S('vlcc', ld), 'statek ciężarowy między Panamaxem a VLCC (' + ld + ')');
  }
  near(S('carrierw', 'laden'), 4.87, 0.05, 'carrierw zał.'); near(S('heavylift', 'laden'), 5.18, 0.05, 'heavylift zał.'); near(S('heavylift', 'ballast'), 4.84, 0.05, 'heavylift bal.');
  assert.ok(SHIPS.carrierw.B > SHIPS.carrier.B + 10, 'kadłub szerszy o ponad 10 m'); assert.strictEqual(SHIPS.carrierw.L, SHIPS.carrier.L);
});
t('gazowiec LNG typu Moss: miejsce na drabinie (2026-12-12)', () => {
  const ref = IND[P.REF_SHIP], S = (k, ld) => M.shipS(IND[k + '.' + ld], ref, P.SHIP_ADJ[k] || 0);
  for (const ld of ['laden', 'ballast']) assert.ok(S('lngm', ld) > S('panamax', ld) && S('lngm', ld) < S('vlcc', ld), 'gazowiec między Panamaxem a VLCC (' + ld + ')');
  near(S('lngm', 'laden'), 4.92, 0.05, 'lngm zał.'); near(S('lngm', 'ballast'), 4.70, 0.05, 'lngm bal.');
  near(IND['lngm.laden'].stopKm, 2.7, 0.05, 'droga hamowania 1,46 Mm z danych 135 tys. m³ (2,70 km)'); near(IND['lngm.laden'].tdL, 3.36, 0.2, 'średnica taktyczna ok. 3,2–3,4 L');
  assert.strictEqual(M.onlyTypes('lngm'), null, 'gazowiec bez ograniczeń rodzajów manewru');
  for (const ld of ['laden', 'ballast']) assert.ok(S('lngq', ld) > S('lngm', ld) && S('lngq', ld) < S('vlcc', ld), 'Q-Flex (większy, cięższy) trudniejszy od gazowca Moss, łatwiejszy od VLCC (' + ld + ')');
  near(S('lngq', 'laden'), 5.00, 0.05, 'lngq zał.'); near(S('lngq', 'ballast'), 4.77, 0.05, 'lngq bal.'); near(IND['lngq.laden'].tdL, 3.05, 0.2, 'średnica taktyczna Q-Flex ok. 3 L');
  assert.ok(SHIPS.lngq.loading.laden.AL / SHIPS.lngq.L < 0.75 * SHIPS.lngm.loading.laden.AL / SHIPS.lngm.L, 'membrana: nawiewność na metr długości wyraźnie mniejsza niż u Mossa'); assert.strictEqual(M.onlyTypes('lngq'), null);
  assert.ok(SHIPS.lngm.loading.laden.AL > SHIPS.panamax.loading.laden.AL && SHIPS.lngm.loading.laden.AL / SHIPS.lngm.L > SHIPS.panamax.loading.laden.AL / SHIPS.panamax.L, 'nawiewność na metr długości większa niż u Panamaxa (kule Moss)');
});
t('ONLY_TYPES: statek ciężarowy ma tylko wyjście z portu; pozostałe statki nie są ograniczone', () => {
  assert.deepStrictEqual(M.onlyTypes('heavylift'), ['exit']); assert.strictEqual(M.onlyTypes('carrier'), null); assert.strictEqual(M.onlyTypes('carrierw'), null);
  assert.ok(M.typeAllowed('heavylift', 'exit') && !M.typeAllowed('heavylift', 'dock') && !M.typeAllowed('heavylift', 'transit'));
  for (const k of Object.keys(SHIPS)) if (k !== 'heavylift') for (const ty of ['dock', 'exit', 'transit']) assert.ok(M.typeAllowed(k, ty), k + ' ' + ty);
  const sc = (type, mission) => ({ type, mission: { type: mission } });
  assert.strictEqual(M.scenType(sc('entry', 'berth')), 'dock'); assert.strictEqual(M.scenType(sc('exit', 'gate')), 'exit'); assert.strictEqual(M.scenType(sc('transit', 'gate')), 'transit'); assert.strictEqual(M.scenType({ type: 'practice' }), null);
  assert.ok(M.scenAllowed('heavylift', sc('exit', 'gate')) && !M.scenAllowed('heavylift', sc('entry', 'berth')) && !M.scenAllowed('heavylift', sc('transit', 'gate')) && !M.scenAllowed('heavylift', { type: 'practice' }), 'także trening: tylko wyjście');
  assert.ok(M.scenAllowed('carrier', { type: 'practice' }) && M.scenAllowed('carrierw', sc('entry', 'berth')), 'statki ogólne mają wszystko');
});
t('katalog: statek ciężarowy ma wpisy wyłącznie dla wyjścia (każdy port ze scenariuszem wyjścia), a progi mieszczą się w planie', () => {
  const types = new Set(); let nExit = 0, nPorts = 0; const mins = {};
  for (const port of PORTS) {
    if (port.id === 'cw') continue;
    let any = false;
    for (const sc of port.scen) for (const ld of ['laden', 'ballast']) {
      const d = M.describe({ port, sc, shipKey: 'heavylift', load: ld, IND, DIFF, SHIPS });
      if (!d) continue; types.add(d.type); any = true; nExit++;
      if (!mins[ld] || d.m < mins[ld].m) mins[ld] = { m: d.m, port: port.id };
    }
    if (any) nPorts++;
    assert.ok(any, port.id + ': statek ciężarowy może wyjść z każdego portu (w katalogu)');
  }
  assert.deepStrictEqual([...types], ['exit']); assert.strictEqual(nPorts, 18); assert.strictEqual(nExit, 36);
  near(mins.ballast.m, 5.17, 0.06, 'najłatwiejsze wyjście w balaście'); near(mins.laden.m, 5.51, 0.06, 'najłatwiejsze wyjście załadowanego'); assert.strictEqual(mins.laden.port, 'sin');
  assert.strictEqual(M.rankName(M.level(M.threshold(mins.ballast.m))), 'Kapitan', 'ranga pierwszego wyjścia statku ciężarowego');
  const cw = M.describe({ port: PORTS.find((p) => p.id === 'alg'), sc: PORTS.find((p) => p.id === 'alg').scen.find((x) => x.type === 'entry'), shipKey: 'carrierw', load: 'laden', IND, DIFF, SHIPS });
  assert.ok(cw && cw.type === 'dock', 'lotniskowiec szerokokadłubowy dokuje normalnie');
});
console.log('\nGotowe: ' + n + ' testów przeszło.');
