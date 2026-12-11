// Model prestiżu i rankingu gry kapitanat: same czyste funkcje, bez zależności od przeglądarki ani Phasera.
// Opis i uzasadnienie: dokument „Prestiż i ranking – projekt modelu” (https://claude.ai/artifact/G1jGBrX5bHLNmpfrpEz1Sg).
// build.mjs wkleja ten plik do template.html (bez słowa `export`), testy: node prestige.test.mjs.
//
// Jedna skala: trudność mierzymy w „stopniach podwojenia” (+1 = 2 razy trudniej), punkty rosną 100 razy na stopień.
//   m = s + p + δ_typ      s: trudność statku, p: trudność portu dla tego statku, δ: poprawka za rodzaj manewru
//   R = R0 · 100^m · f(C)  nagroda za zaliczenie, C: czystość 0..1
//   θ = K · R0 · 100^m     próg prestiżu, od którego manewr się odblokowuje (poniżej M0 otwarty od startu)

const __ = typeof globalThis.__kapT === 'function' ? globalThis.__kapT : (k, ...a) => (a.length ? k.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : k);   // i18n-prelude: w grze podstawia się globalne __ (build.mjs usuwa tę linię), w testach w Node działa jako tożsamość
const KAP_NUM = globalThis.__kapNum || { dec: ',', grp: '\u00a0' };   // i18n-prelude: w grze podstawia się globalne KAP_NUM (build.mjs usuwa tę linię), w testach w Node: zapis polski
export const PARAMS = {
  R0: 10,            // nagroda bazowa [pkt] dla manewru o trudności 0
  KAPPA: 100,        // mnożnik punktów na stopień trudności (zasada „2 razy trudniej = 100 razy więcej punktów”)
  K: 2,              // próg odblokowania = tyle czystych zaliczeń danego manewru, ile mówi K
  M0: 1.0,           // manewry o trudności ≤ M0 są otwarte od startu („Kadet”): kuter ma od razu wyjścia i dokowanie w łatwych portach
  Q0: 8,             // tor szerszy niż Q0 szerokości statku nie dodaje trudności
  W_MIN: 0.75,       // mnożnik punktów od wiatru: bezwietrznie −25 %
  W_MAX: 3.5,        // ... a przy wietrze ekstremalnym (od W_EXT) +250 % (od użytkownika; wiatr nie zmienia trudności ani progów, tylko punkty)
  W_EXT: 20,         // wiatr [m/s], od którego mnożnik jest największy (Beaufort 8, sztorm); liczy się wiatr faktycznie działający na statek, w osłonie brzegu mniejszy
  W_POW: 1.5,        // kształt: 4 m/s ≈ ×1,0 (łagodna bryza), 10 m/s ≈ ×1,7, 15 m/s ≈ ×2,5
  SIZE_M: 10000,     // każde 10 km osi toru = +1 stopień (rozmiar portu)
  TURN_DEG: 360,     // każde 360° zmian kursu na torze = +1 stopień (zakręty)
  DELTA: { dock: 0, exit: -0.5, transit: -0.25 },   // poprawka trudności za rodzaj manewru (wyjście: 10 razy mniej punktów)
  W: { t: 0.3, i: 0.4, f: 0.3 },                    // bazowe wagi czasu, interakcji i końcówki w czystości C (przejście toru); wyjście i dokowanie: zob. MAIN
  W_MAIN: 2 / 3,     // waga głównej cechy manewru; pozostałe 1/3 dzielą się po równo (po 1/6) między dwie pozostałe cechy
  MAIN: { exit: 't', dock: 'i' },   // wyjście z portu: głównie czas (2/3), dokowanie: głównie liczba akcji (2/3), przejście toru: wagi bazowe
  FREE_ZERO: ['tel', 'rud', 'thr', 'bow', 'stern'],   // zerowanie nie liczy się jako akcja: ster (środek), maszyna (stop), ster dziobowy (strumieniowy) i oba holowniki; liny cumownicze liczą się dalej
  F0: 0.25, F1: 0.75,                               // f(C) = F0 + F1·C
  MERGE_S: 3,        // zmiany tego samego urządzenia w odstępach do 3 s liczą się jako jedna interakcja (jedno „pociągnięcie suwaka”)
  MAX_GROUP_S: 10,   // ... ale jedna interakcja trwa najwyżej 10 s: ciągłe poprawianie steru przez minutę to kilka interakcji, nie jedna
  DEV_W: { tel: 1, rud: 1, thr: 1, bow: 2, stern: 2, lin: 1 },   // waga interakcji: maszyna, ster, ster dziobowy, holowniki (po 2), liny cumownicze (podanie albo puszczenie)
  DOCK_V: 0.15, DOCK_ANG: 6,   // limity dobicia dużych statków (m/s, stopnie); mniejsze statki mają większe, zob. berthLimits
  DOCK_V_MAX: 0.4,   // najwyższy limit prędkości dobicia [m/s] (= miękki kontakt z odbijaczem w grze)
  DOCK_ANG_MAX: 15,  // najwyższy limit kąta dobicia [°] (motorówka)
  DWT_PER_DISP: 0.7, // nośność ≈ 0,7 wyporności (do krzywych PIANC/EAU)
  CLEAR_B: 0.5,      // końcówka wyjścia/przejścia: odstęp od brzegu do 0,5 szerokości statku daje pełną ocenę
  CF_MIN: 0.05,      // dolna granica oceny końcówki
  REF_SHIP: 'kuter.ballast',   // statek odniesienia skali s (s = 0)
  ONLY_TYPES: { heavylift: ['exit'] },   // statki specjalistyczne: wolno im tylko wymienione rodzaje manewru (dock, exit, transit); statek ciężarowy z platformą pływa wyłącznie w zadaniach wyjścia z portu (od użytkownika, 2026-12-11)
  SHIP_ADJ: { barka: -3.0 },   // redakcyjna korekta trudności statku (decyzja użytkownika o kolejności: barka rzeczna na szczeblu małego kutra, choć z masy i drogi hamowania wychodzi nad kutrem 25 m)
  TOP_N: 5,          // ranking: ile najlepszych zaliczeń liczy się do wskaźnika czystości
};

const log2 = Math.log2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- trudność statku ---------- */
// ind: { dispKt, stopKm, Tp } ze `ship-indicators.json`; ref: te same pola statku odniesienia.
// adj: redakcyjna korekta statku (PARAMS.SHIP_ADJ), 0 gdy brak.
export function shipS(ind, ref, adj = 0) {
  return (log2(ind.dispKt / ref.dispKt) + log2(ind.stopKm / ref.stopKm) + log2(ind.Tp / ref.Tp)) / 3 + adj;
}

/* ---------- trudność portu dla statku ---------- */
// met: { wmin, turn, len, adj } z `world/difficulty.json`; B: szerokość statku [m]. Wiatr nie wchodzi do trudności: zmienia tylko punkty (windMult).
export function portP(met, B, P = PARAMS) {
  const q = met.wmin / B;
  const space = q >= P.Q0 ? 0 : Math.min(3.5, log2((P.Q0 - 1) / Math.max(q - 1, 0.25)));
  const bends = log2(1 + met.turn / P.TURN_DEG);
  const size = log2(1 + met.len / P.SIZE_M);
  const adj = met.adj || 0;
  return { space, bends, size, adj, total: space + bends + size + adj };
}

/* ---------- trudność manewru, nagroda, próg, poziom ---------- */
export const maneuverM = (s, p, type, P = PARAMS) => s + p + P.DELTA[type];
export const reward = (m, C = 1, P = PARAMS) => P.R0 * Math.pow(P.KAPPA, m) * (P.F0 + P.F1 * C);
export const threshold = (m, P = PARAMS) => (m <= P.M0 ? 0 : P.K * P.R0 * Math.pow(P.KAPPA, m));
export const isOpen = (m, prestige, P = PARAMS) => prestige >= threshold(m, P);
// Poziom prestiżu μ: największa trudność manewru, która jest już otwarta (ciągły; 0 na starcie).
export const level = (prestige, P = PARAMS) => (prestige <= 0 ? 0 : Math.max(0, Math.log(prestige / (P.K * P.R0)) / Math.log(P.KAPPA)));
export const RANKS = [__('Kadet'), __('Marynarz'), __('Sternik'), __('Oficer'), __('Starszy oficer'), __('Kapitan'), __('Kapitan portowy'), __('Starszy kapitan'), __('Komandor'), __('Kontradmirał'), __('Admirał'), __('Admirał floty')];
export const rankName = (mu) => RANKS[Math.min(RANKS.length - 1, Math.floor(mu))];

/* ---------- statki specjalistyczne: dozwolone rodzaje manewru ---------- */
// Jedno miejsce prawdy dla reguły „ten statek tylko wyjście z portu”: katalog manewrów (describe), blokady na listach (playable), misje i testy czytają PARAMS.ONLY_TYPES.
export const onlyTypes = (shipKey, P = PARAMS) => P.ONLY_TYPES[shipKey] || null;                            // null = statek ogólny, wolno wszystko
export const typeAllowed = (shipKey, type, P = PARAMS) => { const o = onlyTypes(shipKey, P); return !o || o.includes(type); };
const SC_TYPE = { entry: 'dock', exit: 'exit', transit: 'transit' };                                         // rodzaj scenariusza portu → rodzaj manewru
export const scenType = (sc) => (sc && SC_TYPE[sc.type]) || null;                                            // null = trening (np. basen), bez rodzaju
// Czy scenariusz jest dozwolony dla statku (także scenariusze treningowe bez punktów: statek ograniczony ma tylko swoje rodzaje).
export const scenAllowed = (shipKey, sc, P = PARAMS) => { const o = onlyTypes(shipKey, P); return !o || (!!scenType(sc) && o.includes(scenType(sc))); };

/* ---------- katalog manewrów ---------- */
// Rodzaj manewru z opisu scenariusza portu; null = trening (bez punktów).
export function maneuverType(sc) {
  if (!sc || !sc.mission) return null;
  if (sc.type === 'entry' && sc.mission.type === 'berth') return 'dock';
  if (sc.type === 'exit' && sc.mission.type === 'gate') return 'exit';
  if (sc.type === 'transit' && sc.mission.type === 'gate') return 'transit';
  return null;
}

// Mnożnik punktów od wiatru (−25 % bez wiatru … +250 % przy wietrze ekstremalnym); U: wiatr faktycznie działający na statek [m/s].
export const windMult = (U, P = PARAMS) => P.W_MIN + (P.W_MAX - P.W_MIN) * Math.pow(clamp((U || 0) / P.W_EXT, 0, 1), P.W_POW);

// Limity dobicia zależne od statku (v: prędkość do nabrzeża [m/s], ang: kąt [°], reach: zasięg rzutu cumy [m]); ind: { dispKt, L } ze `ship-indicators.json`.
// v: krzywa EAU 2012 „normal” (prędkość dobijania w funkcji nośności, 15 cm/s od 60 000 t w górę, 45 cm/s przy 2000 t, poniżej tej nośności ekstrapolacja
// z tym samym nachyleniem), z ograniczeniem do DOCK_V_MAX. Kąt: 6° od 100 m długości, mniejsze statki więcej (6° · (100/L)^0,4, najwyżej 15°).
// Zasięg: rzut linki rzutowej z wolnej burty (12 m/s pod 35° z oporem 0,7), z którego bierzemy część pewną: 3 m (poniżej 15 m długości), 5 (do 40 m), 8 (do 120 m), 10 m.
// hold: ile sekund statek musi utrzymać się w limitach (zasięg cumy, prędkość do kei i wzdłuż niej, kąt), żeby cumy zostały podane i statek był zacumowany:
// 4 s (poniżej 15 m), 6 s (do 40 m), 10 s (do 120 m), 15 s. Wartość robocza (czas podania lin przez załogę), bez źródła.
const EAU = [[2000, 0.45], [8000, 0.34], [20000, 0.20], [40000, 0.1525], [60000, 0.15]];
export function berthLimits(ind, P = PARAMS) {
  const dwt = ind.dispKt * 1000 * P.DWT_PER_DISP;
  let v;
  if (dwt >= EAU[EAU.length - 1][0]) v = EAU[EAU.length - 1][1];
  else {
    let i = 0; while (i < EAU.length - 2 && dwt > EAU[i + 1][0]) i++;
    const [a, va] = EAU[i], [b, vb] = EAU[i + 1];
    v = va * Math.pow(dwt / a, Math.log(vb / va) / Math.log(b / a));      // dla dwt < 2000 ta sama potęga co w pierwszym przedziale
  }
  const L = ind.L;
  return {
    v: Math.min(P.DOCK_V_MAX, v),
    ang: L >= 100 ? P.DOCK_ANG : Math.min(P.DOCK_ANG_MAX, P.DOCK_ANG * Math.pow(100 / L, 0.4)),
    reach: L < 15 ? 3 : L < 40 ? 5 : L < 120 ? 8 : 10,
    hold: L < 15 ? 4 : L < 40 ? 6 : L < 120 ? 10 : 15,
  };
}

// Cały opis manewru: { type, s, p, parts, m, wm (mnożnik wiatru scenariusza), R1 (nagroda przy C=1 i wietrze scenariusza), theta, ell }.
export function describe({ port, sc, shipKey, load, IND, DIFF, SHIPS, P = PARAMS }) {
  const type = maneuverType(sc);
  const met = DIFF[port.id];
  if (!type || !met || port.id === 'cw') return null;
  if (!typeAllowed(shipKey, type, P)) return null;               // statek specjalistyczny: manewru tego rodzaju nie ma w katalogu
  const ref = IND[P.REF_SHIP], ind = IND[shipKey + '.' + load];
  const s = shipS(ind, ref, P.SHIP_ADJ[shipKey] || 0), parts = portP(met, SHIPS[shipKey].B, P);
  const m = maneuverM(s, parts.total, type, P), wm = windMult(sc.wind ? sc.wind[1] : met.wind, P);
  return { type, s, p: parts.total, parts, m, wm, R1: reward(m, 1, P) * wm, theta: threshold(m, P), ell: (met.ell && met.ell[sc.id]) || met.len };
}

/* ---------- interakcje ---------- */
// log: [{ t, d, v }] zmian nastaw (t: czas symulacji [s], d: urządzenie, v: nowa wartość). Seria zmian tego samego urządzenia
// w odstępach ≤ MERGE_S liczy się jako jedna interakcja, ale seria dłuższa niż MAX_GROUP_S zaczyna kolejną.
// Zerowanie (ster na środek, maszyna stop, ster dziobowy i holowniki na 0: urządzenie z FREE_ZERO i nowa wartość 0) nie jest akcją: wypada z dziennika przed grupowaniem,
// więc nie zaczyna nowej interakcji ani nie przedłuża poprzedniej; `free` to liczba takich zdarzeń (do pokazania graczowi).
export const isFreeZero = (e, P = PARAMS) => e.v === 0 && P.FREE_ZERO.includes(e.d);
export function countInteractions(log, P = PARAMS) {
  const last = {}, start = {}, groups = {}; let free = 0;
  for (const e of log) {
    if (isFreeZero(e, P)) { free++; continue; }
    if (last[e.d] == null || e.t - last[e.d] > P.MERGE_S || e.t - start[e.d] > P.MAX_GROUP_S) { groups[e.d] = (groups[e.d] || 0) + 1; start[e.d] = e.t; }
    last[e.d] = e.t;
  }
  let N = 0; const by = {};
  for (const [d, g] of Object.entries(groups)) { by[d] = g; N += g * (P.DEV_W[d] ?? 1); }
  return { N, by, free };
}

/* ---------- wzorce (prowizoryczne, do czasu nagrania prawdziwych) ---------- */
// ship: { vD [m/s], nDev [liczba dostępnych urządzeń: maszyna, ster, ster dziobowy, holownik dziobowy i rufowy] }
export function refsFor(type, ell, turn, ship) {
  const vRef = Math.min(0.55 * ship.vD, 3.6);
  const tFinal = { dock: 240, exit: 180, transit: 60 }[type];
  const nBase = { dock: 16 + Math.min(20, turn / 30), exit: 10 + Math.min(15, turn / 45), transit: 8 + Math.min(20, turn / 30) }[type];
  return { tRef: ell / vRef + tFinal, NRef: Math.max(4, nBase * (0.6 + 0.4 * ship.nDev / 5)) };
}

/* ---------- czystość ---------- */
// finish: dokowanie { v, ang, vLim, angLim } (limity statku z berthLimits; bez nich limity dużych statków), wyjście i przejście { dmin, B }.
export function finishScore(type, finish, P = PARAMS) {
  if (type === 'dock') return Math.max(P.CF_MIN, 1 - Math.max(finish.v / (finish.vLim || P.DOCK_V), finish.ang / (finish.angLim || P.DOCK_ANG)));
  return clamp(finish.dmin / (P.CLEAR_B * finish.B), P.CF_MIN, 1);
}
// Wagi (wykładniki średniej geometrycznej) czasu, interakcji i końcówki dla rodzaju manewru; zawsze sumują się do 1.
// Wyjście: czas 2/3, dokowanie: interakcje 2/3, pozostałe dwie cechy po 1/6; przejście toru: wagi bazowe W.
export function weights(type, P = PARAMS) {
  const main = P.MAIN[type];
  if (!main) return { ...P.W };
  const o = (1 - P.W_MAIN) / 2;
  return { t: o, i: o, f: o, [main]: P.W_MAIN };
}
export function cleanliness({ t, tRef, N, NRef, type, finish }, P = PARAMS) {
  const ct = Math.min(1, tRef / Math.max(t, 1)), ci = Math.min(1, NRef / Math.max(N, 1)), cf = finishScore(type, finish, P);
  const w = weights(type, P);
  const C = Math.pow(ct, w.t) * Math.pow(ci, w.i) * Math.pow(cf, w.f);
  return { ct, ci, cf, C, w };
}
// Pełna ocena zaliczonego manewru.
// wEff: średni wiatr działający na statek w próbie [m/s] (bez niego mnożnik wiatru = 1).
export function scoreRun({ m, type, t, log, finish, tRef, NRef, wEff }, P = PARAMS) {
  const { N, by, free } = countInteractions(log, P);
  const c = cleanliness({ t, tRef, N, NRef, type, finish }, P);
  const wm = wEff == null ? 1 : windMult(wEff, P);
  return { N, by, free, ...c, wm, points: reward(m, c.C, P) * wm };
}

/* ---------- ranking ---------- */
// bests: { kategoria: { C, m, t } } najlepsze zaliczenia gracza; wskaźnik czystości WC = suma C pięciu najlepszych
// zaliczeń z przedziału trudności [μ − 1, μ + 1] podzielona przez 5 (brak zaliczeń liczy się jako 0).
export function cleanIndex(bests, mu, P = PARAMS) {
  const c = Object.values(bests).filter((b) => b.m >= mu - 1 && b.m <= mu + 1).map((b) => b.C).sort((a, b) => b - a).slice(0, P.TOP_N);
  return c.reduce((a, b) => a + b, 0) / P.TOP_N;
}
// rows: [{ name, prestige, bests }] → posortowane: liga (⌊μ⌋) malejąco, potem WC, potem prestiż.
export function leaderboard(rows, P = PARAMS) {
  return rows.map((r) => { const mu = level(r.prestige, P); return { ...r, mu, league: Math.floor(mu), wc: cleanIndex(r.bests || {}, mu, P) }; })
    .sort((a, b) => b.league - a.league || b.wc - a.wc || b.prestige - a.prestige);
}
// Ranking toru (jednego manewru): najwyższe C, przy remisie krótszy czas.
export const trackBoard = (rows) => rows.slice().sort((a, b) => b.C - a.C || a.t - b.t);

/* ---------- formatowanie ---------- */
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
// 184 → 184, 12500 → „12 500”, 3,4·10¹³ dla dużych (od 100 000), 4,4·10⁻⁴ dla bardzo małych (poniżej 0,1).
export function fmtPts(x) {
  if (!isFinite(x)) return '∞';
  if (x <= 0) return '0';
  const sci = () => { const e = Math.floor(Math.log10(x)), mant = x / Math.pow(10, e); return mant.toFixed(1).replace('.', KAP_NUM.dec) + '·10' + String(e).split('').map((c) => SUP[c]).join(''); };
  if (x < 0.1) return sci();                                  // samouczki: punkty rzędu 10⁻⁴
  if (x < 100000) return (x < 1 ? x.toFixed(2) : x < 10 ? x.toFixed(1) : String(Math.round(x))).replace('.', KAP_NUM.dec).replace(/\B(?=(\d{3})+(?!\d))/g, KAP_NUM.grp);
  return sci();
}
