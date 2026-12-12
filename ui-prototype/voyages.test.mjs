// Testy modelu rejsów (voyages.mjs): trasy, kanały, rejony piratów, poziomy odblokowania, losowanie, zapłata i model piratów. Uruchom: node voyages.test.mjs
import fs from 'fs';
import * as M from './prestige.mjs';
import * as J from './missions.mjs';
import * as V from './voyages.mjs';
import { SHIPS } from '../ship-sim-prototype/sim.mjs';
const rd = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const PORTS = rd('./world/ports.json'), IND = rd('../ship-sim-prototype/ship-indicators.json'), DIFF = rd('./world/difficulty.json');

// Katalog manewrów jak w template.html (sekcja 10b).
const cat = new Map(), shipMin = {};
for (const port of PORTS) for (const sc of port.scen) for (const k of Object.keys(SHIPS)) for (const ld of ['laden', 'ballast']) {
  const d = M.describe({ port, sc, shipKey: k, load: ld, IND, DIFF, SHIPS });
  if (!d) continue;
  const e = { key: [port.id, sc.id, k, ld].join('|'), port: port.id, sc: sc.id, k, ld, ...d };
  cat.set(e.key, e);
  const sk = k + '.' + ld; if (!shipMin[sk] || e.m < shipMin[sk].m) shipMin[sk] = e;
}
const ports = new Map(PORTS.map((p) => [p.id, p]));
export const ctx = { J, ports, cat, isOpen: M.isOpen, level: M.level, M0: M.PARAMS.M0 };
const mu0 = V.deepLevel(shipMin);
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL:', msg); } else console.log('ok  :', msg); };
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

if (process.argv[2] === 'probe') {
  const lv = V.tierLevels(ctx, mu0);
  console.log('mu0', mu0.toFixed(2), 'levels', JSON.stringify(Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, +v.toFixed(2)]))));
  const cs = V.candidates(ctx);
  console.log('kandydaci', cs.length, 'wg rodzaju', JSON.stringify(Object.fromEntries(V.TIERS.map((t) => [t, cs.filter((c) => c.tier === t).length]))));
  for (const t of ['short', 'long', 'canal']) { const a = cs.filter((c) => c.base === t).sort((x, y) => x.need - y.need).slice(0, 4); console.log(t, a.map((c) => c.a + '>' + c.b + '/' + c.k + '/' + c.ld + ' need ' + c.need.toFixed(2) + ' ' + Math.round(c.route.km) + 'km').join(' | ')); }
  console.log('max need', Math.max(...cs.map((c) => c.need)).toFixed(2));
  process.exit(0);
}

const P = (id) => ports.get(id);

// --- trasy i kanały ---
{
  const r = V.routeBetween(P('rtm'), P('sin'), ctx);
  ok(r && r.canals.length === 1 && r.canals[0].key === 'suez' && r.canals[0].entry === 'psd' && r.canals[0].exit === 'suz', 'Rotterdam → Singapur idzie przez Suez od strony Port Saidu');
  const back = V.routeBetween(P('sin'), P('rtm'), ctx);
  ok(back.canals[0].entry === 'suz' && back.canals[0].exit === 'psd', 'Singapur → Rotterdam wchodzi w Suez od strony Port Taufik');
  const km1 = r.legs[0] + r.canals[0].len + r.legs[1];
  ok(Math.abs(km1 - r.km) < 1e-6 && r.km > 12000 && r.km < 20000, 'droga przez Suez to suma odcinków i ma sensowną długość: ' + Math.round(r.km) + ' km');
  const lax = V.routeBetween(P('sts'), P('lax'), ctx);
  ok(lax.canals[0].key === 'panama' && lax.canals[0].entry === 'cri' && lax.canals[0].exit === 'bal', 'Santos → Los Angeles przez Panamę od strony Atlantyku');
  const direct = V.routeBetween(P('rtm'), P('nyc'), ctx);
  ok(direct.canals.length === 0 && direct.km > 6000 && direct.km < 8500, 'Rotterdam → Nowy Jork bez kanału: ' + Math.round(direct.km) + ' km');
  ok(V.routeBetween(P('jea'), P('lax'), ctx) === null, 'Dubaj → Los Angeles: brak trasy w grze (nie ma kanału ani wspólnego akwenu)');
  const nyc = V.routeBetween(P('nyc'), P('sin'), ctx);
  ok(nyc.canals.length === 1, 'Nowy Jork → Singapur ma kanał (krótszy z dwóch)');
  ok(V.routeBetween(P('rtm'), P('rtm'), ctx) === null, 'ten sam port: brak trasy');
}
// --- rejony piratów ---
{
  const rs = (a, b) => { const r = V.routeBetween(P(a), P(b), ctx); return V.riskOf(P(a), P(b), r, ctx); };
  ok(rs('rtm', 'sin').leg === 1 && rs('sin', 'rtm').leg === 0 && rs('rtm', 'sin').zone === V.GULF, 'Suez: rejon ryzyka leży po stronie Azji (odcinek 1 w stronę Azji, 0 z Azji)');
  ok(rs('rtm', 'cpt').zone === 'Zatoka Gwinejska' && rs('gdy', 'cpt').zone === 'Zatoka Gwinejska', 'Europa ↔ Kapsztad: Zatoka Gwinejska');
  ok(rs('sin', 'sha').zone === 'Cieśnina Malakka', 'Singapur ↔ Szanghaj: Cieśnina Malakka');
  ok(rs('rtm', 'nyc') === null && rs('sts', 'lax') === null && rs('gdn', 'gdy') === null, 'Atlantyk i Panama bez rejonu ryzyka');
}
// --- etapy ---
{
  const a = P('rtm'), b = P('sin'), r = V.routeBetween(a, b, ctx), risk = V.riskOf(a, b, r, ctx);
  const { stages, keys } = V.buildStages(a, b, r, risk, 'ulcv', 'laden');
  ok(stages.map((s) => s.t).join() === 'exit,sea,canal,sea,dock', 'rejs przez kanał: wyjście, morze, kanał, morze, dokowanie');
  ok(keys.join() === 'rtm|exit|ulcv|laden,psd|transit|ulcv|laden,sin|entry|ulcv|laden', 'klucze manewrów w katalogu: ' + keys.join(' · '));
  ok(stages[1].ev == null && stages[3].ev && stages[3].ev.type === 'pirates', 'piraci tylko na odcinku po stronie Azji');
  const plain = V.buildStages(a, b, r, risk, 'ulcv', 'laden', false);
  ok(plain.stages.every((s) => !s.ev), 'bez odblokowanych piratów odcinki nie mają zdarzeń');
  const d = V.buildStages(P('rtm'), P('nyc'), V.routeBetween(P('rtm'), P('nyc'), ctx), null, 'pctc', 'ballast');
  ok(d.stages.map((s) => s.t).join() === 'exit,sea,dock', 'rejs bez kanału: wyjście, morze, dokowanie');
  ok(keys.every((k) => cat.has(k)), 'wszystkie klucze istnieją w katalogu');
}
// --- poziomy odblokowania ---
{
  const lv = V.tierLevels(ctx, mu0);
  ok(Math.abs(lv.short - mu0) < 1e-9, 'rejsy krótkie odblokowują się razem z pierwszym statkiem dalekomorskim (poziom ' + mu0.toFixed(2) + ')');
  ok(lv.short < lv.long && lv.long < lv.canal && lv.canal < lv.pirates, 'kolejność: krótkie < dalekie < kanały < piraci (' + V.TIERS.map((t) => lv[t].toFixed(2)).join(' < ') + ')');
  const cs = V.candidates(ctx);
  for (const t of V.TIERS) ok(cs.some((c) => (t === 'pirates' ? c.risk : c.base === t && !c.risk) && c.need <= lv[t] + 1e-9), 'rodzaj „' + t + '” ma co najmniej jeden rejs otwarty na swoim poziomie');
  ok(cs.every((c) => c.keys.every((k) => cat.has(k))), 'każdy kandydat ma komplet manewrów w katalogu');
  ok(cs.every((c) => c.route.km <= (J.RANGE_KM[c.k] || Infinity)), 'kabotażowiec i feeder nie przekraczają swojego zasięgu');
  ok(V.tierOpen(lv, 'short', mu0) && !V.tierOpen(lv, 'long', mu0), 'na poziomie pierwszego statku dalekomorskiego otwarte tylko rejsy krótkie');
}
// --- ile rodzajów otwartych i który odblokuje się następny (odświeżanie tablicy, podpowiedź „brakuje”) ---
{
  const lv = V.tierLevels(ctx, mu0), pts = (mu) => M.threshold(mu), eps = 1e-6;
  const n = (mu) => V.openTiers(ctx, mu0, pts(mu));
  ok(V.openTiers(ctx, mu0, 0) === 0 && n(lv.short - eps) === 0 && n(lv.short) === 1 && n(lv.long - eps) === 1 && n(lv.long) === 2, 'openTiers rośnie dokładnie na progach rodzajów (0 → 1 → 2)');
  ok(n(lv.canal) === 3 && n(lv.pirates) === 4 && n(9) === 4, 'openTiers: kanały 3, piraci 4, nie więcej niż 4');
  const nx = (mu) => V.nextTier(ctx, mu0, pts(mu));
  ok(nx(lv.short).tier === 'long' && Math.abs(nx(lv.short).level - lv.long) < 1e-9, 'po odblokowaniu krótkich następne są dalekie, z poziomem ' + lv.long.toFixed(2));
  ok(nx(lv.long).tier === 'canal' && nx(lv.canal).tier === 'pirates' && nx(lv.pirates) === null, 'kolejność następnych: dalekie → kanały → piraci → nic');
  ok(V.nextTier(ctx, mu0, 0).tier === 'short', 'przed odblokowaniem pierwszy zablokowany rodzaj to krótkie');
}
// --- tablica po odblokowaniu dalekich: losowanie daje dalekie rejsy (w 2000 tablic nie brakuje ich na poziomie tuż nad progiem) ---
{
  const lv = V.tierLevels(ctx, mu0), at = (mu) => M.threshold(mu) * 1.0001;
  let withLong = 0, longs = 0, n = 0;
  for (let s = 1; s <= 600; s++) {
    const vs = V.drawVoyages({ ctx, prestige: at(lv.long), mu0, rng: rng(s), n: V.VOY.N });
    n += vs.length; if (vs.some((v) => v.tier === 'long')) withLong++; longs += vs.filter((v) => v.tier === 'long').length;
  }
  ok(n === 600 * V.VOY.N && withLong / 600 > 0.7 && longs / n > 0.25, 'tuż nad progiem dalekich: ' + Math.round(100 * withLong / 600) + ' % tablic ma co najmniej jeden rejs daleki, ' + Math.round(100 * longs / n) + ' % kart to dalekie');
  const shortOnly = V.drawVoyages({ ctx, prestige: at(lv.short), mu0, rng: rng(7), n: 30 });
  ok(shortOnly.length > 0 && shortOnly.every((v) => v.tier === 'short'), 'przed progiem dalekich losują się wyłącznie krótkie');
}
// --- deskryptory odblokowań (interfejs okna gratulacji) ---
{
  const ds = V.voyageUnlocks(ctx, mu0), lv = V.tierLevels(ctx, mu0), at = (mu) => ({ prestige: 20 * Math.pow(100, mu) * 1.0001 });
  ok(ds.length === 4 && ds.map((d) => d.id).join() === 'voyage:short,voyage:long,voyage:canal,voyage:pirates', 'cztery deskryptory: ' + ds.map((d) => d.id).join(', '));
  ok(ds.every((d) => d.title && d.text && d.art.type === 'poster' && ['voyage', 'canal', 'event'].includes(d.kind) && typeof d.open === 'function'), 'deskryptory mają tytuł, tekst, plakat i predykat open');
  ok(!ds[0].open({ prestige: 0 }) && ds[0].open(at(lv.short)) && !ds[1].open(at(lv.short)) && ds[1].open(at(lv.long)) && !ds[3].open(at(lv.canal)) && ds[3].open(at(lv.pirates)), 'open() otwiera się dokładnie na poziomach rodzajów rejsów');
}
// --- szlaki morskie ---
{
  const ids = [...V.ENDPOINTS, 'psd', 'suz', 'cri', 'bal'];
  const bad = [], miss = [];
  const cs = V.candidates(ctx), seen = new Set();
  for (const c of cs) for (const st of c.stages) {
    if (st.t !== 'sea' || seen.has(st.from + '>' + st.to)) continue;
    seen.add(st.from + '>' + st.to);
    const p = V.lanePath(st.from, st.to, ports), km = V.laneKm(p), gc = J.gcKm(ports.get(st.from), ports.get(st.to));
    if (p.length < 3 && gc > 600) miss.push(st.from + '>' + st.to);
    if (km < gc * 0.97 || km > Math.max(gc * 4.2, gc + 1500)) bad.push(st.from + '>' + st.to + ' ' + Math.round(km) + '/' + Math.round(gc));
  }
  ok(miss.length === 0, 'każdy odcinek morski rejsów (' + seen.size + ') ma szlak po grafie' + (miss.length ? ': ' + miss.slice(0, 6).join(', ') : ''));
  ok(bad.length === 0, 'długość szlaku mieści się między linią prostą a 4,2 razy dłuższą (Bałtyk ↔ Morze Śródziemne okrąża Europę)' + (bad.length ? ': ' + bad.slice(0, 10).join(', ') : ''));
  const rs = V.lanePath('rtm', 'psd', ports);
  ok(rs[0][0] === ports.get('rtm').lat && rs[rs.length - 1][0] === ports.get('psd').lat, 'szlak zaczyna się w porcie początkowym i kończy w końcowym');
  const route = V.routeBetween(ports.get('rtm'), ports.get('sin'), ctx);
  const km = V.laneKm(V.lanePath('rtm', 'psd', ports)) + 193 + V.laneKm(V.lanePath('suz', 'sin', ports));
  ok(km > route.km * 0.9 && km < route.km * 1.6, 'szlak Rotterdam → Port Said → Suez → Singapur ma długość zbliżoną do drogi z modelu (' + Math.round(km) + ' wobec ' + Math.round(route.km) + ' km)');
  // czy odcinki grafu nie przecinają lądów świata (uproszczone kontury Natural Earth)
  const land = rd('./world/world-land.json'), u = land.u;
  const rings = land.rings.map((r) => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i + 1] / u, r[i] / u]); return a; });   // [lat, lon]
  const cross = (p1, p2, q1, q2) => { const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return o(p1, p2, q1) * o(p1, p2, q2) < 0 && o(q1, q2, p1) * o(q1, q2, p2) < 0; };
  const hits = [];
  for (const ch of V.LANE_CHAINS) for (let i = 0; i + 1 < ch.length; i++) {
    const co = (id) => V.LANE_NODES[id] || [ports.get(id).lat, ports.get(id).lon], a = co(ch[i]), b = co(ch[i + 1]);
    if (Math.abs(a[1] - b[1]) > 180) continue;
    let n = 0; for (const r of rings) for (let k = 0; k < r.length; k++) if (cross(a, b, r[k], r[(k + 1) % r.length])) n++;
    const portEnd = ports.has(ch[i]) || ports.has(ch[i + 1]);       // przy porcie uproszczone kontury lądu bywają grubsze niż kei: pomijamy
    if (n > 0 && !portEnd) hits.push(ch[i] + '–' + ch[i + 1] + ' (' + n + ')');
  }
  console.log('info: odcinki szlaków przecinające kontury lądu: ' + (hits.join(', ') || 'brak'));
  ok(hits.length <= 8, 'odcinki szlaków między węzłami prawie nie przecinają lądów (' + hits.length + ' z ' + V.LANE_CHAINS.reduce((s, c) => s + c.length - 1, 0) + ')');
}
// --- losowanie ---
{
  const lv = V.tierLevels(ctx, mu0);
  const prestigeAt = (mu) => 20 * Math.pow(100, mu) * 1.0001;
  const vctx = { ...ctx };
  const at = (mu, n = 3, seed = 1) => V.drawVoyages({ ctx: vctx, prestige: prestigeAt(mu), mu0, rng: rng(seed), n });
  const d0 = at(lv.short);
  ok(d0.length === 3 && d0.every((v) => v.tier === 'short'), 'na starcie rejsów: trzy rejsy krótkie (' + d0.map((v) => v.from.name + '→' + v.to.name + ' ' + v.k).join(', ') + ')');
  ok(d0.every((v) => v.keys.every((k) => M.isOpen(cat.get(k).m, prestigeAt(lv.short)))), 'wszystkie manewry wylosowanych rejsów są otwarte');
  const d1 = at(lv.canal + 0.2, 3, 7);
  ok(d1.length === 3, 'wyższy poziom: nadal trzy rejsy');
  const seen = new Set(); for (let s = 1; s < 40; s++) for (const v of at(lv.pirates + 0.3, 3, s)) seen.add(v.tier);
  ok(seen.has('pirates') && seen.has('canal'), 'po odblokowaniu piratów losują się rejsy z ryzykiem i kanałowe: ' + [...seen].join(', '));
  const pir = (() => { for (let s = 1; s < 80; s++) for (const v of at(lv.pirates + 0.3, 3, s)) if (v.tier === 'pirates') return v; })();
  ok(pir && pir.risk && pir.stages.some((s) => s.ev), 'rejs z piratami ma nazwę rejonu i zdarzenie na odcinku: ' + (pir && pir.risk));
  const low = []; for (let s = 1; s < 40; s++) low.push(...at(lv.short, 3, s));
  ok(low.every((v) => v.tier === 'short' && !v.stages.some((s) => s.ev)), 'poniżej odblokowania wyższych rodzajów nie ma kanałów ani piratów');
  const avoid = V.drawVoyages({ ctx: vctx, prestige: prestigeAt(lv.short), mu0, rng: rng(5), n: 3, avoid: [d0[0].path[0] + '>' + d0[0].path[d0[0].path.length - 1] + '/' + d0[0].k] });
  ok(avoid.every((v) => !(v.from.id === d0[0].from.id && v.to.id === d0[0].to.id && v.k === d0[0].k)), 'avoid pomija wskazane rejsy');
  ok(d0.every((v) => V.voyageValid(v, vctx, prestigeAt(lv.short), mu0)), 'voyageValid przyjmuje świeżo wylosowane rejsy');
  ok(!V.voyageValid(pir, vctx, prestigeAt(lv.short), mu0), 'voyageValid odrzuca rejs z piratami przy niższym poziomie');
  const ladenV = d0.find((v) => v.ld === 'laden'), ballV = d0.find((v) => v.ld === 'ballast');
  ok(!ladenV || (ladenV.cargo && ladenV.pay > 0), 'załadowany rejs ma ładunek i zapłatę');
  ok(!ballV || (ballV.cargo === null && ballV.pay > 0), 'rejs w balaście bez ładunku płaci za podstawienie');
}
// --- zapłata i premia ---
{
  const v = { pay: 1000 };
  ok(V.voyagePayout(v, [1, 1], J) === 1000 && V.voyagePayout(v, [0, 0], J) === 500, 'zapłata: 100% przy czystości 1, 50% przy 0');
  ok(V.voyagePayout(v, [1, 1], J, true) === 0, 'przejęcie przez piratów: brak zapłaty');
  ok(V.voyageBonus(200) === 100, 'premia za ukończenie rejsu to połowa punktów etapów');
}
// --- model piratów ---
{
  const mk = (u, r = 0) => ({ x: 0, y: 0, psi: 0, u, r, L: 330, B: 58 });
  const run = (u, { turn = 0, cannon = false, wind = 4, n = 3, seed = 3, T = 420 } = {}) => {
    const sh = mk(u), sk = V.newSkiffs(n, sh, rng(seed)); let cap = false, cannonS = 0, t = 0, gone = 0;
    for (; t < T; t += 0.25) {
      sh.psi += turn * 0.25; sh.r = turn;
      const o = V.stepSkiffs(sk, sh, 0.25, { wind, cannon: cannon && cannonS < V.PIR.CANNON_S });
      sh.x += sh.u * Math.cos(sh.psi) * 0.25; sh.y += sh.u * Math.sin(sh.psi) * 0.25;
      if (o.cannonUse) cannonS += 0.25;
      gone = o.gone; if (o.captured) { cap = true; break; }
    }
    return { cap, t, gone, maxP: Math.max(...sk.map((k) => k.maxP)), alongside: sk.filter((k) => k.state === 'hunt').length };
  };
  const slow = run(3), tanker = run(7.7), fast = run(11);
  ok(slow.cap, 'powolny statek (3 m/s) zostaje zdobyty przez 3 łodzie w ' + Math.round(slow.t) + ' s');
  ok(!fast.cap && fast.maxP < 0.05, 'statek z prędkością 21 kn nie jest zdobyty (postęp ' + fast.maxP.toFixed(2) + ')');
  ok(tanker.maxP > fast.maxP, 'tankowiec 15 kn jest bardziej narażony niż szybki statek (postęp ' + tanker.maxP.toFixed(2) + ' wobec ' + fast.maxP.toFixed(2) + ')');
  const evade = run(7.7, { turn: 0.012 }), plain = run(7.7);
  ok(evade.maxP < plain.maxP, 'manewr uniku (zakręt 0,7°/s) zmniejsza postęp abordażu (' + evade.maxP.toFixed(2) + ' < ' + plain.maxP.toFixed(2) + ')');
  const cn = run(3, { cannon: true });
  ok(cn.t > slow.t || !cn.cap, 'armatki wodne opóźniają zdobycie statku (' + Math.round(cn.t) + ' s wobec ' + Math.round(slow.t) + ' s)');
  ok(V.pirateClean([{ maxP: 0 }], 0) === 1 && V.pirateClean([{ maxP: 1 }], 0) === 0.2, 'czystość zdarzenia: 1 bez zagrożenia, 0,2 przy prawie-zdobyciu');
  ok(V.skiffCount(0) === 2 && V.skiffCount(10) === 5 && V.piracyM(5, 3) === 5.5, 'liczba łodzi 2…5, trudność rośnie o 0,25 na łódź');
  const sh = mk(7.7), pts = V.newSkiffs(4, sh, rng(9)), d = pts.map((k) => Math.hypot(k.x, k.y));
  ok(d.every((x) => x >= 799 && x <= 1101), 'łodzie startują 800–1100 m od statku');
}
{   // nowe statki (plan 2026-12-11): szeroki lotniskowiec pływa rejsami jak dzisiejszy, statek ciężarowy ma tylko wyjście z portu, więc rejsów nie obsługuje
  const cs = V.candidates(ctx);
  ok(V.VOY.DEEP.includes('carrierw') && V.VOY.SHIPS.includes('carrierw'), 'lotniskowiec szerokokadłubowy jest statkiem dalekomorskim i może pływać rejsami');
  ok(!V.VOY.SHIPS.includes('heavylift') && !V.VOY.DEEP.includes('heavylift') && !cs.some((c) => c.k === 'heavylift'), 'statek ciężarowy (tylko wyjście z portu) nie występuje w rejsach, kanałach ani u piratów');
  ok(cs.some((c) => c.k === 'carrierw'), 'rejsy mają kandydatów z lotniskowcem szerokokadłubowym (' + cs.filter((c) => c.k === 'carrierw').length + ')');
}
{   // gazowiec LNG typu Moss: statek dalekomorski jak lotniskowiec (rejsy, kanały)
  const cs = V.candidates(ctx);
  ok(V.VOY.DEEP.includes('lngm') && V.VOY.SHIPS.includes('lngm'), 'gazowiec jest statkiem dalekomorskim i może pływać rejsami');
  ok(cs.some((c) => c.k === 'lngm'), 'rejsy mają kandydatów z gazowcem (' + cs.filter((c) => c.k === 'lngm').length + ')');
  ok(V.VOY.DEEP.includes('lngq') && V.VOY.SHIPS.includes('lngq') && cs.some((c) => c.k === 'lngq'), 'Q-Flex jest statkiem dalekomorskim i ma rejsy');
}
console.log(fails ? '\n' + fails + ' NIEUDANYCH' : '\nwszystkie testy przeszły');
process.exit(fails ? 1 : 0);
