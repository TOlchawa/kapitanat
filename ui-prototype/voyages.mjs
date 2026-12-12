// Rejsy (zadania złożone) gry kapitanat: wyjście z portu A, rejs po morzu (opcjonalnie przez kanał Sueski albo Panamski), dokowanie w porcie B,
// a w rejonach zagrożonych także atak piratów. Czyste funkcje, bez przeglądarki i bez Phasera. build.mjs wkleja ten plik do template.html
// (bez słowa `export`), testy: node voyages.test.mjs.
// Rejs to ŁAŃCUCH zwykłych manewrów z katalogu prestiżu (wyjście, przejście kanału, dokowanie) przedzielonych odcinkami morskimi, a każdy manewr
// liczy się jak zawsze (czystość, prestiż, ranking). Rejs dokłada premię za ukończenie całości, zapłatę za ładunek na całej trasie i zdarzenia na morzu.
// Modele misji (missions.mjs: porty, kanały, ładunki) i prestiżu (prestige.mjs) dostaje się z zewnątrz w `ctx`, żeby plik nie miał importów.
//
// Zasady (od użytkownika, 2026-12-01):
//  1. Zadania złożone odblokowują się, gdy gracz dostaje statki dalekomorskie (pierwszy z nich: PCTC). Rejsy mogą prowadzić też kabotażowiec i feeder
//     (w swoim zasięgu), czyli statki, które gracz już ma, więc od razu po odblokowaniu jest z czego wybierać.
//  2. Na początek rejsy krótkie, na kolejnych poziomach dalekie, potem rejsy przez kanały Sueski i Panamski, a na końcu zdarzenia z piratami.
//  3. Poziom odblokowania rodzaju rejsu to poziom pierwszego statku dalekomorskiego plus przesunięcie DL, ale nie niżej niż poziom, od którego istnieje
//     choć jeden rejs tego rodzaju o manewrach otwartych dla gracza (żeby odblokowanie nie było puste) i nie niżej niż poprzedni rodzaj.
//
// ctx: { J (missions.mjs), ports: Map id → port { id, name, lat, lon }, cat: Map klucz → wpis katalogu { m, k, ld, port, type }, isOpen(m, prestiż), level(prestiż), M0 }.

const __ = typeof globalThis.__kapT === 'function' ? globalThis.__kapT : (k, ...a) => (a.length ? k.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : k);   // i18n-prelude: w grze podstawia się globalne __ (build.mjs usuwa tę linię), w testach w Node działa jako tożsamość
export const VOY = {
  DEEP: ['pctc', 'panamax', 'carrier', 'lngm', 'lngq', 'carrierw', 'vlcc', 'ulcv', 'ulcc'],   // statki dalekomorskie (poniżej to kabotaż i żegluga bliska)
  SHORT_KM: 3000,        // rejs krótki: do 3000 km (po drodze morskiej)
  SHIPS: ['coaster', 'feeder', 'pctc', 'panamax', 'carrier', 'lngm', 'lngq', 'carrierw', 'vlcc', 'ulcv', 'ulcc'],   // statki, które mogą pływać rejsami (kabotażowiec i feeder tylko w swoim zasięgu: RANGE_KM z missions.mjs)
  DL: { short: 0, long: 0.75, canal: 1.5, pirates: 2.25 },   // o ile poziomów prestiżu (każdy to 100 razy więcej punktów) później niż pierwszy statek dalekomorski
  N: 3,                  // tyle rejsów leży na tablicy
  BONUS: 0.5,            // premia za ukończenie rejsu: 50% sumy punktów prestiżu ze wszystkich etapów (łącznie z piratami)
  SEA_K: 1.2,            // zapas: gdy dla pary portów nie ma szlaku w grafie, droga morska = odległość po kuli ziemskiej × tyle (jak w misjach)
  PIRATE_P: 0.75,        // szansa ataku w rejonie ryzyka (rejs z flagą piractwa)
  W_SIGMA: 1.2, W_FLOOR: 0.02,     // wagi losowania: poziom gracza ± sigma (jak w misjach)
  TIER_W: { short: 1, long: 1, canal: 1.5, pirates: 2 },   // wyższe rodzaje częściej trafiają na tablicę, gdy są odblokowane
  W_SAME_SHIP: 0.3, W_SAME_PORT: 0.3,
  SEA_DAYS_PER_KM: 1 / 700,   // czas rejsu w dniach na kilometr (ok. 15 węzłów = 650 km/dobę), do pokazania graczowi
};
export const TIERS = ['short', 'long', 'canal', 'pirates'];
export const TIER_NAME = { short: 'Rejs krótki', long: 'Rejs daleki', canal: 'Rejs przez kanał', pirates: 'Rejs z ryzykiem piratów' };   // kanoniczne (polskie), tłumaczone przy wyświetlaniu (__)

// Porty końcowe rejsów: bez portów kanałowych (psd, suz, cri, bal): te są końcami kanałów i mają własne misje przejścia toru.
export const ENDPOINTS = ['rtm', 'ham', 'gdn', 'gdy', 'alg', 'pir', 'nyc', 'sts', 'cpt', 'jea', 'sin', 'sha', 'lax', 'syd'];
// Akweny, w których dwa porty łączy trasa bez kanału (porty należą do kilku naraz, np. Kapsztad).
export const BASIN = {
  ATL: ['rtm', 'ham', 'gdn', 'gdy', 'alg', 'pir', 'nyc', 'sts', 'cpt'],
  IND: ['cpt', 'jea', 'sin', 'sha', 'syd'],
  PAC: ['lax', 'sha', 'sin', 'syd'],
};
export const sameBasin = (a, b) => Object.values(BASIN).some((s) => s.includes(a) && s.includes(b));
// Kanały: porty na końcach (w nich gra ma manewr „przejście toru”), strony świata jak w SIDES z missions.mjs.
const CANALS = [
  { key: 'suez', name: 'Kanał Sueski', len: 193, sides: ['N', 'S'], ends: { N: 'psd', S: 'suz' } },
  { key: 'panama', name: 'Kanał Panamski', len: 82, sides: ['A', 'P'], ends: { A: 'cri', P: 'bal' } },
];
export const GULF = 'Zatoka Adeńska i Morze Arabskie';   // kanoniczne (polskie): trafia do zapisu rejsu, tłumaczone przy wyświetlaniu

// Trasa A → B (obiekty portów z lat/lon): { km, canals: [{ key, name, entry, exit, len }], path: [id...], legs: [km1, km2] | null } albo null.
export function routeBetween(a, b, ctx) {
  if (a.id === b.id) return null;
  const J = ctx.J, cand = [];
  // odległość morska = długość szlaku po grafie (omija lądy); bez szlaku: linia prosta × SEA_K
  const seaKm = (x, y) => { const p = lanePath(x.id, y.id, ctx.ports); return p.length > 2 ? laneKm(p) : J.gcKm(x, y) * VOY.SEA_K; };
  if (sameBasin(a.id, b.id)) cand.push({ km: seaKm(a, b), canals: [], path: [a.id, b.id], legs: null });
  for (const c of CANALS) {
    const [sa, sb] = c.sides, S = J.SIDES;
    let from = null, to = null;
    if (S[sa].includes(a.id) && S[sb].includes(b.id)) { from = sa; to = sb; }
    else if (S[sb].includes(a.id) && S[sa].includes(b.id)) { from = sb; to = sa; }
    if (!from) continue;
    const ea = ctx.ports.get(c.ends[from]), eb = ctx.ports.get(c.ends[to]);
    const k1 = seaKm(a, ea), k2 = seaKm(eb, b);
    cand.push({ km: k1 + c.len + k2, canals: [{ key: c.key, name: c.name, entry: ea.id, exit: eb.id, len: c.len }], path: [a.id, ea.id, eb.id, b.id], legs: [k1, k2] });
  }
  return cand.length ? cand.sort((p, q) => p.km - q.km)[0] : null;
}

// Rejon ryzyka piractwa dla trasy: { zone, leg } (leg: numer odcinka morskiego, na którym leży rejon) albo null. Zasady orientacyjne (z pamięci autora):
// kanał Sueski od strony Azji (Zatoka Adeńska, Somalia), Zatoka Gwinejska (Europa ↔ Kapsztad), Cieśnina Malakka (Singapur ↔ Szanghaj, Dubaj, Sydney),
// Morze Arabskie (Dubaj ↔ Kapsztad, Szanghaj, Sydney).
export function riskOf(a, b, route, ctx) {
  const ids = [a.id, b.id], has = (x) => ids.includes(x), other = (x) => ids.find((i) => i !== x);
  if (route.canals.some((c) => c.key === 'suez')) return { zone: GULF, leg: ctx.J.SIDES.S.includes(b.id) ? 1 : 0 };   // rejon leży po stronie Azji
  if (has('cpt') && ['rtm', 'ham', 'gdn', 'gdy', 'alg', 'pir'].includes(other('cpt'))) return { zone: 'Zatoka Gwinejska', leg: 0 };
  if (has('sin') && ['sha', 'jea', 'syd'].includes(other('sin'))) return { zone: 'Cieśnina Malakka', leg: 0 };
  if (has('jea') && ['cpt', 'sha', 'syd'].includes(other('jea'))) return { zone: 'Morze Arabskie i Somalia', leg: 0 };
  return null;
}

const catKey = (portId, scId, k, ld) => [portId, scId, k, ld].join('|');

// Etapy rejsu: wyjście, odcinki morskie, przejście kanału, dokowanie. Etap: { t: 'exit'|'canal'|'dock', port, key } albo { t: 'sea', from, to, km, ev }.
// ev: zdarzenie piratów { type: 'pirates', zone } na odcinku, który leży w rejonie ryzyka (gdy piractwo odblokowane).
export function buildStages(a, b, route, risk, k, ld, withPirates = true) {
  const st = [], keys = [];
  const man = (t, port, sc, extra) => { const key = catKey(port, sc, k, ld); keys.push(key); st.push({ t, port, key, ...extra }); };
  const ev = (leg) => (withPirates && risk && risk.leg === leg ? { type: 'pirates', zone: risk.zone } : null);
  man('exit', a.id, 'exit');
  if (!route.canals.length) st.push({ t: 'sea', from: a.id, to: b.id, km: Math.round(route.km), ev: ev(0) });
  else {
    const c = route.canals[0];
    st.push({ t: 'sea', from: a.id, to: c.entry, km: Math.round(route.legs[0]), ev: ev(0) });
    man('canal', c.entry, 'transit', { canal: c.name });
    st.push({ t: 'sea', from: c.exit, to: b.id, km: Math.round(route.legs[1]), ev: ev(1) });
  }
  man('dock', b.id, 'entry');
  return { stages: st, keys };
}

// Wszystkie rejsy (bez ładunku) możliwe do poprowadzenia dla danego katalogu: para portów, statek dalekomorski, załadowanie, trasa i etapy.
// Rejs odpada, gdy któryś manewr nie istnieje w katalogu albo odrzuca go reguła misji (np. tor za ciasny wg pilota skryptowego).
// need: poziom, od którego wszystkie manewry rejsu są otwarte; tier: rodzaj bazowy (bez piratów), risk: rejon ryzyka.
export function candidates(ctx) {
  if (ctx._cands) return ctx._cands;
  const out = [];
  for (const ia of ENDPOINTS) for (const ib of ENDPOINTS) {
    const a = ctx.ports.get(ia), b = ctx.ports.get(ib);
    if (!a || !b || ia === ib) continue;
    const route = routeBetween(a, b, ctx);
    if (!route) continue;
    const risk = riskOf(a, b, route, ctx), base = route.canals.length ? 'canal' : route.km > VOY.SHORT_KM ? 'long' : 'short';
    for (const k of VOY.SHIPS) for (const ld of ['ballast', 'laden']) {
      if (route.km > (ctx.J.RANGE_KM[k] || Infinity)) continue;      // kabotażowiec i feeder nie popłyną dalej, niż pozwala zasięg
      const { stages, keys } = buildStages(a, b, route, risk, k, ld);
      const ents = keys.map((key) => ctx.cat.get(key));
      if (ents.some((e) => !e || !ctx.J.eligible(e, ctx.ports.get(e.port)))) continue;
      out.push({ a: ia, b: ib, k, ld, route, risk, base, tier: risk ? 'pirates' : base, stages, keys, need: Math.max(...ents.map((e) => e.m)) });
    }
  }
  ctx._cands = out;
  return out;
}

// Poziom pierwszego statku dalekomorskiego (z najłatwiejszego manewru tego statku); sm: Map 'statek.załadowanie' → wpis z polem m.
export function deepLevel(shipMin) {
  let mu = Infinity;
  for (const k of VOY.DEEP) for (const ld of ['ballast', 'laden']) { const e = shipMin[k + '.' + ld]; if (e && e.m < mu) mu = e.m; }
  return mu;
}
// Poziomy odblokowania rodzajów rejsów: { short, long, canal, pirates } (poziom prestiżu μ).
export function tierLevels(ctx, mu0) {
  const cs = candidates(ctx), out = {};
  let prev = -Infinity;
  for (const t of TIERS) {
    const need = Math.min(Infinity, ...cs.filter((c) => c.tier === t || (t !== 'pirates' && c.base === t && !c.risk)).map((c) => c.need));
    out[t] = Math.max(mu0 + VOY.DL[t], need === Infinity ? -Infinity : need, prev);
    prev = out[t];
  }
  return out;
}
export const tierOpen = (levels, t, mu) => mu >= levels[t] - 1e-9;
// Ile rodzajów rejsów (0..4) jest otwartych przy danym prestiżu. Gra zapamiętuje tę liczbę przy losowaniu tablicy: gdy wzrośnie (odblokował się
// nowy rodzaj), karty wylosowane wcześniej, wśród których nie ma nowego rodzaju, są wymieniane (inaczej gracz widziałby stare krótkie rejsy w nieskończoność).
export function openTiers(ctx, mu0, prestige) {
  const lv = tierLevels(ctx, mu0), mu = Math.max(ctx.level(prestige), ctx.M0);
  return TIERS.filter((t) => tierOpen(lv, t, mu)).length;
}
// Kolejny zablokowany rodzaj rejsów: { tier, level } (poziom prestiżu, od którego się odblokuje) albo null, gdy odblokowane są wszystkie.
export function nextTier(ctx, mu0, prestige) {
  const lv = tierLevels(ctx, mu0), mu = Math.max(ctx.level(prestige), ctx.M0), t = TIERS.find((x) => !tierOpen(lv, x, mu));
  return t ? { tier: t, level: lv[t] } : null;
}

// Pełny rejs z kandydata: ładunek (dla załadowanego), zapłata za całą trasę i flaga zdarzenia. Atak piratów jest zapisany w etapie (stage.ev),
// a czy do niego dojdzie, rozstrzyga się dopiero na morzu (VOY.PIRATE_P), żeby powtórzony rejs nie był taki sam.
export function makeVoyage(c, ctx, rng, piratesOpen) {
  const J = ctx.J, a = ctx.ports.get(c.a), b = ctx.ports.get(c.b);
  const pick = (arr) => arr[Math.floor(rng() * arr.length) % arr.length];
  const cg = pick(J.CARGO[c.k]), q = J.roundQ(cg.q[0] + rng() * (cg.q[1] - cg.q[0]), cg.u);
  const km = Math.round(c.route.km), laden = c.ld === 'laden';
  const full = q * km * cg.rate;
  const stages = c.stages.map((s) => ({ ...s, ev: piratesOpen ? s.ev : null }));
  const tier = c.risk && piratesOpen ? 'pirates' : c.base;
  return {
    id: 'V' + c.a + c.b + c.k + c.ld[0] + '#' + Math.floor(rng() * 1e9).toString(36), kind: 'voyage', tier,
    k: c.k, ld: c.ld, from: { name: a.name, id: a.id }, to: { name: b.name, id: b.id }, km, path: c.route.path,
    via: c.route.canals.map((x) => x.name), risk: c.risk && piratesOpen ? c.risk.zone : null,
    cargo: laden ? { name: cg.n, qty: q, unit: cg.u } : null, pay: J.roundPay(laden ? full : full * J.JOB.BALLAST_PAY),
    stages, keys: c.keys, need: c.need, days: Math.max(1, Math.round(km * VOY.SEA_DAYS_PER_KM)),
  };
}

// Losowanie `n` rejsów dla gracza: rodzaje odblokowane, wszystkie manewry otwarte, wagi wokół poziomu gracza. `avoid`: klucze (para + statek) do pominięcia.
export function drawVoyages({ ctx, prestige, mu0, rng, n = VOY.N, avoid = [] }) {
  const lv = tierLevels(ctx, mu0), mu = Math.max(ctx.level(prestige), ctx.M0), piratesOpen = tierOpen(lv, 'pirates', mu);
  const sig = (c) => c.a + '>' + c.b + '/' + c.k;
  const pool = candidates(ctx).filter((c) => {
    if (avoid.includes(sig(c)) || !c.keys.every((key) => ctx.isOpen(ctx.cat.get(key).m, prestige))) return false;
    return tierOpen(lv, c.risk && piratesOpen ? 'pirates' : c.base, mu);
  });
  const w = pool.map((c) => Math.max(VOY.W_FLOOR, Math.exp(-(((mu - c.need) / VOY.W_SIGMA) ** 2))) * VOY.TIER_W[c.risk && piratesOpen ? 'pirates' : c.base]);
  const out = [];
  for (let i = 0; i < n; i++) {
    let tot = 0; for (const x of w) tot += x;
    if (!(tot > 0)) break;
    let r = rng() * tot, j = 0;
    for (; j < pool.length - 1; j++) { r -= w[j]; if (r <= 0) break; }
    const c = pool[j];
    out.push(makeVoyage(c, ctx, rng, piratesOpen));
    for (let t = 0; t < pool.length; t++) {
      const o = pool[t];
      if (o.a === c.a && o.b === c.b && o.k === c.k) w[t] = 0;
      else { if (o.k === c.k) w[t] *= VOY.W_SAME_SHIP; if (o.a === c.a || o.b === c.b || o.a === c.b || o.b === c.a) w[t] *= VOY.W_SAME_PORT; }
    }
  }
  return out;
}


// Deskryptory odblokowań rejsów dla okna gratulacji (interfejs uzgodniony z wątkiem okna): { id, kind, title, text, art, open(career) }.
// career: obiekt z polem `prestige` (liczba). open() jest czystym predykatem: poziom prestiżu ≥ poziom odblokowania rodzaju rejsu.
export function voyageUnlocks(ctx, mu0) {
  const lv = tierLevels(ctx, mu0);
  const T = {
    short: ['voyage', __('Zadania złożone: rejsy krótkie'), __('Odblokowałeś statki dalekomorskie, więc od teraz możesz podjąć zadanie złożone: wyjść z portu, przepłynąć morze do drugiego portu i tam zacumować. Na początek krótkie dystanse, do 3000 km. Za ukończenie całego rejsu dostajesz premię do prestiżu.')],
    long: ['voyage', __('Rejsy dalekie'), __('Rejsy ponad 3000 km: przez Atlantyk, wzdłuż Afryki, przez Pacyfik. Dłuższa trasa to więcej ładunku w drodze i więcej punktów, ale też statki, które wymagają większej wprawy w portach.')],
    canal: ['canal', __('Kanały Sueski i Panamski'), __('Rejsy przez kanały: po drodze przechodzisz tor kanału jako osobny etap, a morze przedziela wyjście z portu, kanał i dokowanie. Kanał Sueski łączy Europę z Azją, Panamski Atlantyk z Pacyfikiem.')],
    pirates: ['event', __('Piraci!'), __('W niebezpiecznych rejonach (Zatoka Adeńska, Cieśnina Malakka, Zatoka Gwinejska) statek może zostać zaatakowany. Utrzymaj prędkość, rób uniki i użyj armatek wodnych. Tankowce są najbardziej narażone, bo płyną wolno.')],
  };
  return TIERS.map((t) => ({ id: 'voyage:' + t, kind: T[t][0], title: T[t][1], text: T[t][2], art: { type: 'poster', key: t }, level: lv[t], open: (career) => tierOpen(lv, t, ctx.level(career.prestige)) }));
}

// Rejs z zapisu jest ważny, gdy jego rodzaj jest nadal odblokowany, a wszystkie manewry istnieją i są otwarte.
export function voyageValid(v, ctx, prestige, mu0) {
  if (!v || !v.keys || !v.keys.length) return false;
  const lv = tierLevels(ctx, mu0), mu = Math.max(ctx.level(prestige), ctx.M0);
  if (!tierOpen(lv, v.tier === 'pirates' ? 'pirates' : v.tier, mu)) return false;
  return v.keys.every((key) => { const e = ctx.cat.get(key); return !!e && ctx.isOpen(e.m, prestige) && ctx.J.eligible(e, ctx.ports.get(e.port)); });
}

// Zapłata za cały rejs: stawka · (0,5 + 0,5 · średnia czystość etapów); przejęcie przez piratów = 0.
export function voyagePayout(v, Cs, J, captured = false) {
  if (captured) return 0;
  const C = Cs.length ? Cs.reduce((x, y) => x + y, 0) / Cs.length : 0;
  return Math.round(v.pay * (J.JOB.PAY_F0 + J.JOB.PAY_F1 * Math.max(0, Math.min(1, C))));
}
export const voyageBonus = (points) => points * VOY.BONUS;

// Podpis etapu dla gracza.
export function stageLabel(s, ports) {
  const nm = (id) => (ports.get(id) ? __(ports.get(id).name) : id);   // nazwy w zapisie są polskie (kanoniczne), tłumaczymy przy wyświetlaniu
  if (s.t === 'exit') return __('Wyjście z portu: {0}', nm(s.port));
  if (s.t === 'dock') return __('Wejście i dobicie: {0}', nm(s.port));
  if (s.t === 'canal') return __(s.canal) + ' (' + nm(s.port) + ')';
  return __('Rejs: {0} → {1}{2}', nm(s.from), nm(s.to), s.ev ? __(' (strefa piratów)') : '');
}


/* ============================================================
   Szlaki morskie: graf węzłów (szerokość, długość) i łańcuchy żeglugi, po których płynie statek w animacji rejsu.
   Węzły są ręcznie ułożone tak, by szlaki omijały lądy; porty gry są węzłami o swoich współrzędnych.
   ============================================================ */
export const LANE_NODES = {
  BA1: [55.0, 17.6], BA2: [55.2, 14.5], BEL: [55.3, 11.0], KAT: [56.6, 11.7], SKA: [57.9, 10.4], NSN: [57.0, 5.0], NS: [53.0, 3.2], GB: [54.1, 7.6], JT1: [55.5, 7.5], JT2: [57.5, 8.0],
  CH1: [51.0, 1.6], CH2: [49.8, -2.8], OUE: [48.7, -6.2], BIS: [46.5, -6.5], FIN: [43.7, -9.8], POR: [37.0, -10.0], GIB: [35.95, -5.7],
  MED1: [36.4, -1.0], MED2: [37.4, 8.5], SIC: [36.6, 11.5], SICS: [35.3, 13.5], MED3: [35.6, 17.0], CRT: [34.3, 24.5], MED4: [33.8, 29.5], PSDA: [31.8, 32.0], PEL: [36.0, 22.9], AEG: [37.1, 24.1],
  GS1: [28.6, 32.9], RS1: [27.0, 34.4], RS2: [22.5, 37.5], RS3: [17.5, 40.5], RS4: [13.5, 42.7], BAB: [12.6, 43.4], GOA: [12.2, 47.5], GOA2: [13.0, 52.0], ARA: [14.5, 58.0],
  ARA2: [18.5, 60.5], OMN: [23.8, 61.5], GO: [24.8, 58.5], HOR: [26.2, 56.8], IO1: [7.0, 71.0], SL: [5.0, 79.8], BOB: [5.5, 88.0], MAL1: [6.4, 95.2], MLK1: [5.6, 97.8], MLK2: [3.8, 99.8], MLK: [2.5, 101.0], SIN1: [1.1, 103.6], SSE: [1.5, 104.6],
  SCS1: [5.0, 108.5], SCS2: [12.0, 113.5], SCS3: [19.0, 117.5], TW: [23.5, 119.0], ECS1: [27.5, 122.0], ECS2: [30.0, 123.5], ECS3: [29.0, 128.0],
  JP1: [30.5, 132.0], JP2: [32.5, 138.0], JP3: [35.5, 145.0], PAC1: [41.0, 170.0], PAC2: [42.0, -165.0], PAC3: [40.0, -140.0], PAC4: [35.0, -123.0],
  CRI1: [10.2, -80.0], CAR1: [13.0, -75.5], MONA: [18.3, -67.9], ATL1: [27.0, -60.0], NYC1: [36.0, -70.0], NYC2: [40.4, -73.7], ATL2: [38.0, -40.0], ATL3: [38.5, -20.0], ATL4: [42.0, -45.0],
  BAL1: [8.5, -79.4], PN1: [6.5, -81.5], PN2: [7.0, -87.0], PAC6: [12.0, -100.0], PAC7: [20.0, -110.0], PAC8: [28.0, -118.5],
  STS1: [-26.0, -44.0], SA1: [-23.0, -38.0], SA2: [-8.0, -31.5], SA3: [5.0, -29.0], ATL5: [18.0, -27.0], CV: [28.0, -19.0], WAF1: [15.0, -18.5], WAF3: [8.0, -15.0], WAF4: [4.0, -10.0], GG: [3.0, -2.0], WAF2: [-12.0, 6.0], CPT1: [-30.0, 14.0], SA4: [-32.0, -20.0],
  AGU: [-35.8, 21.0], IO3: [-33.0, 40.0], IO4: [-18.0, 60.0], IO5: [0.0, 64.0], IO7: [-5.0, 80.0],
  KAR: [-2.0, 108.0], JAV: [-6.0, 115.9], LOM: [-8.8, 115.85], IND1: [-15.0, 110.5], WA1: [-35.5, 113.5], GAB: [-38.5, 130.0], TAS: [-40.5, 146.5], BAS: [-39.5, 148.2], TAS2: [-37.5, 151.0], SYD1: [-34.0, 152.5],
  PS1: [20.0, 127.0], PS2: [10.0, 132.5], PS3: [-1.5, 143.0], PSA: [-3.0, 152.5], PSB: [-4.5, 158.5], PSC: [-10.0, 163.5], PSD: [-16.0, 166.5], PS5: [-24.0, 160.0],
};
// Łańcuchy: kolejne węzły są połączone odcinkami; id portów gry (rtm, psd, ...) są węzłami o współrzędnych portu.
export const LANE_CHAINS = [
  ['gdy', 'BA1'], ['gdn', 'BA1'], ['BA1', 'BA2', 'BEL', 'KAT', 'SKA', 'NSN', 'NS'], ['ham', 'GB', 'NS'], ['GB', 'JT1', 'JT2', 'SKA'], ['rtm', 'NS'],
  ['NS', 'CH1', 'CH2', 'OUE', 'BIS', 'FIN', 'POR', 'GIB'], ['alg', 'GIB'],
  ['GIB', 'MED1', 'MED2', 'SIC', 'SICS', 'MED3', 'CRT', 'MED4', 'PSDA', 'psd'], ['MED3', 'PEL', 'AEG', 'pir'],
  ['suz', 'GS1', 'RS1', 'RS2', 'RS3', 'RS4', 'BAB', 'GOA', 'GOA2', 'ARA'], ['ARA', 'ARA2', 'OMN', 'GO', 'HOR', 'jea'],
  ['ARA', 'IO1', 'SL', 'BOB', 'MAL1', 'MLK1', 'MLK2', 'MLK', 'SIN1', 'sin'], ['SIN1', 'SSE', 'SCS1', 'SCS2', 'SCS3', 'TW', 'ECS1', 'ECS2', 'sha'],
  ['ECS2', 'ECS3', 'JP1', 'JP2', 'JP3', 'PAC1', 'PAC2', 'PAC3', 'PAC4', 'lax'],
  ['cri', 'CRI1', 'CAR1', 'MONA', 'ATL1', 'NYC1', 'NYC2', 'nyc'], ['ATL1', 'ATL2', 'ATL3', 'POR'], ['NYC1', 'ATL4', 'ATL3'], ['ATL1', 'CV'],
  ['bal', 'BAL1', 'PN1', 'PN2', 'PAC6', 'PAC7', 'PAC8', 'lax'], ['PAC8', 'PAC4'],
  ['sts', 'STS1', 'SA1', 'SA2', 'SA3', 'ATL5', 'CV', 'POR'], ['ATL1', 'SA2'], ['CV', 'WAF1', 'WAF3', 'WAF4', 'GG', 'WAF2', 'CPT1', 'cpt'], ['STS1', 'SA4', 'CPT1'],
  ['cpt', 'AGU', 'IO3', 'IO4', 'IO7', 'SL'], ['IO4', 'IO5', 'ARA'],
  ['SSE', 'KAR', 'JAV', 'LOM', 'IND1', 'WA1', 'GAB', 'TAS', 'BAS', 'TAS2', 'SYD1', 'syd'], ['ECS1', 'PS1', 'PS2', 'PS3', 'PSA', 'PSB', 'PSC', 'PSD', 'PS5', 'SYD1'],
];
const laneCache = new Map();
const hav = (a, b) => { const R = Math.PI / 180, dla = (b[0] - a[0]) * R, dlo = (b[1] - a[1]) * R, h = Math.sin(dla / 2) ** 2 + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.sin(dlo / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };
// Najkrótszy szlak między portami (id) po grafie: lista [lat, lon] od portu A do portu B. ports: Map id → { lat, lon }. Brak szlaku: odcinek prosty.
export function lanePath(fromId, toId, ports) {
  const key = fromId + '>' + toId;
  if (laneCache.has(key)) return laneCache.get(key);
  const co = (id) => (LANE_NODES[id] ? LANE_NODES[id] : ports.get(id) ? [ports.get(id).lat, ports.get(id).lon] : null);
  const adj = new Map(), link = (a, b) => { if (!co(a) || !co(b)) return; const d = hav(co(a), co(b)); (adj.get(a) || adj.set(a, []).get(a)).push([b, d]); (adj.get(b) || adj.set(b, []).get(b)).push([a, d]); };
  for (const ch of LANE_CHAINS) for (let i = 0; i + 1 < ch.length; i++) link(ch[i], ch[i + 1]);
  const dist = new Map([[fromId, 0]]), prev = new Map(), todo = new Set([fromId]);
  while (todo.size) {
    let u = null; for (const x of todo) if (u === null || dist.get(x) < dist.get(u)) u = x;
    todo.delete(u); if (u === toId) break;
    for (const [v, d] of adj.get(u) || []) { const nd = dist.get(u) + d; if (!dist.has(v) || nd < dist.get(v)) { dist.set(v, nd); prev.set(v, u); todo.add(v); } }
  }
  let out;
  if (!dist.has(toId)) out = [co(fromId), co(toId)].filter(Boolean);
  else { out = []; for (let u = toId; u !== undefined; u = prev.get(u)) out.unshift(co(u)); }
  laneCache.set(key, out);
  return out;
}
export const laneKm = (path) => path.reduce((s, p, i) => (i ? s + hav(path[i - 1], p) : 0), 0);

/* ============================================================
   Piraci: małe łodzie atakują statek na otwartym morzu (czysty model, bez grafiki).
   Układ współrzędnych jak w symulatorze: x = północ, y = wschód, kąt psi liczony od północy zgodnie z ruchem wskazówek zegara,
   w układzie statku bx do przodu i by na prawą burtę.
   ============================================================ */
export const PIR = {
  V: 11.5,            // prędkość łodzi [m/s] w spokojnym morzu (22 kn)
  V_WIND_LOSS: 0.03,  // utrata prędkości na każdy m/s wiatru powyżej 8 (na fali łódź zwalnia)
  TURN: 0.8,          // zwrotność łodzi [rad/s]
  DIST0: [800, 1100], // odległość początkowa łodzi od statku [m] (wykrycie na radarze)
  SECTOR: 1.0,        // łodzie zbliżają się z kierunku dziobowego sektora ±SECTOR rad od trawersu (prawa albo lewa burta)
  ALONGSIDE: 16,      // łódź „przy burcie”: bliżej niż tyle metrów od burty i w obrębie długości statku
  T_BOARD: 60,        // sekundy do zdobycia statku, gdy statek stoi, a łódź przy burcie
  U_SAFE: 10,         // powyżej tej prędkości statku [m/s] (19,4 kn) abordaż nie jest możliwy (przy burcie nie da się utrzymać drabiny); tankowce (15 kn) są najbardziej narażone
  R_FREE: 0.003,      // do tej prędkości kątowej [rad/s] (0,17°/s) statek „płynie prosto”: dryf od wiatru i drobne korekty steru nie są unikiem
  R_EVADE: 0.012,     // prędkość kątowa statku [rad/s] (0,7°/s), przy której unik całkiem zrzuca łódź od burty (między R_FREE a R_EVADE: proporcjonalnie)
  CANNON_R: 80,       // zasięg armatek wodnych [m]
  CANNON_S: 150,      // zapas wody na armatki [s] pracy
  CANNON_DP: 0.3,     // armatki zbijają postęp abordażu o tyle na sekundę
  GIVEUP: 20,         // łódź, która nie dogania statku przez tyle sekund, rezygnuje
  REPEL: 8,           // sekundy ostrzału armatkami, po których łódź zawraca
  EVENT_T: 420,       // czas zdarzenia [s]: po nim ocalali piraci rezygnują
  DM: 0,              // poprawka trudności zdarzenia względem trudności statku [stopnie podwojenia]
  DM_PER_SKIFF: 0.25, // za każdą kolejną łódź
  N: [2, 5],          // liczba łodzi: od 2 na poziomie odblokowania do 5
};
// Trudność zdarzenia: trudność statku (s ze skali prestiżu) + poprawka za liczbę łodzi.
export const piracyM = (s, nSkiffs) => s + PIR.DM + PIR.DM_PER_SKIFF * (nSkiffs - 1);
// Liczba łodzi zależna od tego, ile poziomów ponad próg piratów ma gracz.
export const skiffCount = (over) => Math.max(PIR.N[0], Math.min(PIR.N[1], PIR.N[0] + Math.floor(over)));

const TAU = 2 * Math.PI;
const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
// Pozycja punktu statku (bx, by) w układzie świata.
export function shipPoint(sh, bx, by) { const c = Math.cos(sh.psi), s = Math.sin(sh.psi); return [sh.x + bx * c - by * s, sh.y + bx * s + by * c]; }
// Łodzie ustawione na pierścieniu wokół statku, po obu burtach (rng: 0..1).
export function newSkiffs(n, sh, rng) {
  const out = [], side0 = rng() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? -side0 : side0, d = PIR.DIST0[0] + rng() * (PIR.DIST0[1] - PIR.DIST0[0]);
    const brg = sh.psi + side * (Math.PI / 2 + (rng() * 2 - 1) * PIR.SECTOR), x = sh.x + d * Math.cos(brg), y = sh.y + d * Math.sin(brg);
    out.push({ id: i, x, y, psi: wrap(brg + Math.PI), v: PIR.V, p: 0, maxP: 0, side, state: 'hunt', slow: 0, hit: 0, away: 0 });
  }
  return out;
}
// Położenie punktu w układzie statku (bx, by) z pozycji świata.
export function toBody(sh, x, y) { const c = Math.cos(sh.psi), s = Math.sin(sh.psi), dx = x - sh.x, dy = y - sh.y; return [dx * c + dy * s, -dx * s + dy * c]; }
// Jeden krok modelu (dt [s]). sh: { x, y, psi, u, r, L, B } statek; env: { wind [m/s], cannon: bool }. Zwraca { captured, gone, alongside } i zmienia łodzie w miejscu.
export function stepSkiffs(sk, sh, dt, env) {
  const vmax = PIR.V * Math.max(0.5, 1 - PIR.V_WIND_LOSS * Math.max(0, (env.wind || 0) - 8));
  let captured = false, alongside = 0, gone = 0, cannonUse = 0;
  const [tn, te] = [sh.u * Math.cos(sh.psi), sh.u * Math.sin(sh.psi)];
  for (const k of sk) {
    if (k.state === 'gone') { gone++; continue; }
    const [bx, by] = toBody(sh, k.x, k.y), dist = Math.hypot(bx, by);
    const hullSide = Math.abs(by) - sh.B / 2, within = Math.abs(bx) <= sh.L / 2 + 6 && hullSide <= PIR.ALONGSIDE && hullSide > -2;
    const hose = env.cannon && dist < PIR.CANNON_R + sh.L / 2;
    if (hose) { k.hit += dt; cannonUse = 1; }
    if (k.state === 'flee') {                                     // zawraca z dala od statku
      const away = Math.atan2(k.y - sh.y, k.x - sh.x); k.psi += Math.max(-PIR.TURN * dt, Math.min(PIR.TURN * dt, wrap(away - k.psi))); k.v = vmax;
      k.x += k.v * Math.cos(k.psi) * dt; k.y += k.v * Math.sin(k.psi) * dt; k.p = Math.max(0, k.p - 0.1 * dt);
      if (dist > 900) { k.state = 'gone'; gone++; }
      continue;
    }
    // cel: rufowy kwadrant burty tej łodzi (tam najniżej nad wodą i bez fali dziobowej); z wyprzedzeniem o prędkość statku
    const [gx, gy] = shipPoint(sh, -0.3 * sh.L, k.side * (sh.B / 2 + 8));
    const lead = 1.0, dx = gx + tn * lead - k.x, dy = gy + te * lead - k.y, want = Math.atan2(dy, dx);
    k.psi += Math.max(-PIR.TURN * dt, Math.min(PIR.TURN * dt, wrap(want - k.psi)));
    const dg = Math.hypot(dx, dy);
    let v = dg > 90 ? vmax : Math.min(vmax, Math.max(2, sh.u + 1.2 + dg * 0.12));
    if (hose) v *= 0.7;
    k.v += Math.max(-4 * dt, Math.min(4 * dt, v - k.v));
    k.x += k.v * Math.cos(k.psi) * dt; k.y += k.v * Math.sin(k.psi) * dt;
    // kadłub statku nie przepuszcza łodzi: wypychamy na zewnątrz burty
    const [nx, ny] = toBody(sh, k.x, k.y);
    if (Math.abs(nx) < sh.L / 2 && Math.abs(ny) < sh.B / 2 + 2) { const sgn = ny >= 0 ? 1 : -1, [px, py] = shipPoint(sh, nx, sgn * (sh.B / 2 + 2)); k.x = px; k.y = py; }
    // przy burcie: postęp abordażu zależy od prędkości statku i od uników (tempo skrętu); armatki zbijają postęp
    const alongNow = within && k.state !== 'gone';
    if (alongNow) {
      alongside++;
      const sp = Math.max(0, 1 - Math.max(0, sh.u) / PIR.U_SAFE), evade = Math.max(0, Math.min(1, (Math.abs(sh.r) - PIR.R_FREE) / (PIR.R_EVADE - PIR.R_FREE))), ev = 1 - evade;
      k.p = Math.min(1, Math.max(0, k.p + (sp * ev / PIR.T_BOARD) * dt - (hose ? PIR.CANNON_DP * dt : 0) - evade * 0.06 * dt));
      k.slow = 0;
    } else {
      k.p = Math.max(0, k.p - (hose ? PIR.CANNON_DP * dt : 0.03 * dt));
      // łódź, której statek ucieka (jest szybszy, niż ona potrafi płynąć), po pewnym czasie rezygnuje
      if (vmax <= sh.u + 0.6 && dg > 50) k.slow += dt; else k.slow = Math.max(0, k.slow - dt);
      if (k.slow > PIR.GIVEUP) k.state = 'flee';
    }
    if (k.hit > PIR.REPEL) k.state = 'flee';
    k.maxP = Math.max(k.maxP, k.p);
    if (k.p >= 1) captured = true;
  }
  return { captured, gone, alongside, cannonUse };
}
// Czystość zdarzenia (0..1) z największego postępu abordażu, zużytej wody i liczby łodzi, które odpędzono armatkami.
export function pirateClean(sk, cannonSeconds) {
  const maxP = Math.max(0, ...sk.map((k) => k.maxP));
  return Math.max(0.2, Math.min(1, 1 - 0.8 * maxP - 0.1 * Math.min(1, cannonSeconds / PIR.CANNON_S)));
}
