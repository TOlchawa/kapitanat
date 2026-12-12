// Misje gry kapitanat: losowanie 4 zadań do wyboru, trasa „z–do”, ładunek i zapłata. Czyste funkcje, bez przeglądarki i bez Phasera.
// Misja to jeden manewr z katalogu prestiżu (port, scenariusz, statek, załadowanie) opatrzony fabułą: skąd i dokąd płynie statek,
// co wiezie i ile za to dostanie. Punkty prestiżu liczy model z prestige.mjs, kasa na razie niczemu nie służy (nic nie można kupić).
// build.mjs wkleja ten plik do template.html (bez słowa `export`), testy: node missions.test.mjs.
//
// Zasady (od użytkownika, 2026-11-29):
//  1. Do wyboru jest 4 losowych misji ze statków, portów i kanałów, które gracz ma już odblokowane (próg prestiżu manewru).
//  2. Trasy z–do mają ładunek, a zapłata zależy od ładunku, odległości i rodzaju statku.
//  3. Statki śródlądowe (motorówka i barka rzeczna) pływają tylko z portu do portu na rzece.
//     Rzeka musi mieć w grze mapę portu (Hamburg, Rotterdam, Nowy Jork, Gdańsk), ale drugi koniec trasy leży gdzie chce.
//
// Uwaga o danych: nazwy sąsiednich przystani i odległości rzeczne/morskie są ORIENTACYJNE (z pamięci autora, nie z map).

const __ = typeof globalThis.__kapT === 'function' ? globalThis.__kapT : (k, ...a) => (a.length ? k.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : k);   // i18n-prelude: w grze podstawia się globalne __ (build.mjs usuwa tę linię), w testach w Node działa jako tożsamość
const KAP_NUM = globalThis.__kapNum || { dec: ',', grp: '\u00a0' };   // i18n-prelude: w grze podstawia się globalne KAP_NUM (build.mjs usuwa tę linię), w testach w Node: zapis polski
export const JOB = {
  N: 4,                 // tyle misji gracz ma do wyboru
  SEA_K: 1.2,           // droga morska = odległość po kuli ziemskiej × tyle
  BALLAST_PAY: 0.2,     // rejs bez ładunku płaci 20% stawki (opłata za podstawienie)
  PAY_MIN_KM: 5,        // najkrótsza liczona odległość [km]
  PAY_F0: 0.5, PAY_F1: 0.5,   // wypłata = stawka · (F0 + F1·czystość)
  W_SIGMA: 1.2,         // szerokość preferencji trudności wokół poziomu gracza [stopnie podwojenia]
  W_FLOOR: 0.02,        // najmniejsza waga: łatwiejsze manewry też mogą się trafić
  W_SAME_SHIP: 0.15, W_SAME_PORT: 0.3,   // mnożniki wag po wylosowaniu statku / portu (żeby cztery misje się różniły)
};

export const INLAND = ['motorowka', 'barka'];                       // statki śródlądowe
export const LOCAL = ['motorowka', 'barka', 'kuterek', 'kuter', 'holownik'];   // pływają tylko w okolicy (przystanie sąsiednie albo rzeka)
export const RANGE_KM = { coaster: 3000, feeder: 8000 };         // dalej niż to nie popłyną; reszta statków bez ograniczeń

// Rzeki, na których w grze jest mapa portu. ends: drugi koniec trasy (rzeczny port), km: długość szlaku wodnego.
export const RIVERS = {
  rtm: { river: 'Ren i Waal', ends: [['Duisburg', 225], ['Nijmegen', 100], ['Dordrecht', 25], ['Antwerpia', 110]] },
  ham: { river: 'Łaba', ends: [['Lauenburg', 50], ['Magdeburg', 300], ['Lubeka', 115]] },
  nyc: { river: 'Hudson', ends: [['Poughkeepsie', 130], ['Kingston', 160], ['Albany', 250]] },
  gdn: { river: 'Wisła', ends: [['Tczew', 45], ['Kwidzyn', 105], ['Grudziądz', 170]] },
};

// Statki specjalistyczne, które płyną „na pole instalacji”: z portu na morze do stanowiska (zamiast do sąsiedniej przystani). Zob. SITES i PARAMS.ONLY_TYPES (prestige.mjs): tylko wyjście z portu.
export const SITE_SHIPS = ['heavylift'];
// Stanowiska instalacji na morzu (platformy wiertnicze, pola naftowe i gazowe, farmy wiatrowe) w okolicy portów gry: [nazwa, km]. ORIENTACYJNE (z pamięci autora, nie z map):
// nazwy prawdziwych pól i farm, odległości drogą morską zaokrąglone; jak NEARBY, do poprawienia po sprawdzeniu.
export const SITES = {
  rtm: [['farma wiatrowa Hollandse Kust', 60], ['pole gazowe K14 (Morze Północne)', 150]],
  ham: [['farma wiatrowa przy Helgolandzie', 190], ['farma wiatrowa Borkum Riffgrund', 280]],
  gdn: [['farma wiatrowa Baltic Power', 120], ['platforma B3 (Bałtyk)', 100]],
  gdy: [['farma wiatrowa Baltic Power', 110], ['platforma B3 (Bałtyk)', 95]],
  alg: [['budowa farmy wiatrowej w Zatoce Kadyksu', 150], ['stanowisko instalacji w Cieśninie Gibraltarskiej', 30]],
  pir: [['złoże Prinos (Morze Trackie)', 560], ['stanowisko instalacji w Zatoce Sarońskiej', 40]],
  psd: [['złoże Zohr (Morze Śródziemne)', 190], ['stanowisko instalacji u wybrzeży Delty Nilu', 70]],
  suz: [['pole naftowe July (Zatoka Sueska)', 160], ['stanowisko instalacji w Zatoce Sueskiej', 60]],
  sin: [['pole gazowe Natuna D-Alpha', 1100], ['stanowisko instalacji u wybrzeży Wietnamu', 1250]],
  sha: [['farma wiatrowa Donghai Bridge', 70], ['pole gazowe Pinghu (Morze Wschodniochińskie)', 400]],
  lax: [['pole Beta (Long Beach)', 35], ['platformy Santa Barbara Channel', 160]],
  nyc: [['farma wiatrowa Empire Wind', 80], ['farma wiatrowa Atlantic Shores', 130]],
  bal: [['stanowisko instalacji w Zatoce Panamskiej', 100], ['złoże Amistad (Zatoka Guayaquil)', 1300]],
  cri: [['stanowisko instalacji u wybrzeży Panamy', 90], ['złoże Chuchupa (Kolumbia)', 800]],
  sts: [['złoże Tupi (pre-sal, basen Santos)', 300], ['złoże Sapinhoá (pre-sal)', 290]],
  jea: [['pole Upper Zakum', 220], ['wyspa Das (Abu Zabi)', 270]],
  cpt: [['stanowisko instalacji w Zatoce Saldanha', 140], ['pole gazowe Ibhubesi', 380]],
  syd: [['strefa wiatrowa Hunter (Newcastle)', 160], ['platformy Bass Strait (Kingfish)', 900]],
};

// Najbliższe przystanie portów morskich (dla małych statków morskich i kabotażowców bez dalszego partnera): [nazwa, km].
export const NEARBY = {
  rtm: [['Scheveningen', 25], ['IJmuiden', 70], ['Zeebrugge', 95]],
  ham: [['Stade', 40], ['Brunsbüttel', 80], ['Cuxhaven', 100]],
  gdn: [['Gdynia', 20], ['Hel', 45], ['Władysławowo', 60]],
  gdy: [['Sopot', 10], ['Hel', 35], ['Jastarnia', 38]],
  alg: [['Gibraltar', 10], ['Ceuta', 28], ['Tarifa', 30]],
  pir: [['Salamina', 10], ['Eleusis', 20], ['Egina', 30]],
  psd: [['Port Fuad', 3], ['Damietta', 75]],
  suz: [['Adabija', 15], ['Ajn Suchna', 45]],
  sin: [['Batam', 25], ['Johor Bahru', 30]],
  sha: [['Luchaogang', 40], ['Zhoushan', 90]],
  lax: [['Long Beach', 8], ['Avalon (Catalina)', 55], ['Port Hueneme', 90]],
  nyc: [['Brooklyn', 15], ['Perth Amboy', 25], ['Sandy Hook', 40]],
  bal: [['Panama (miasto)', 6], ['Taboga', 15]],
  cri: [['Colón', 3], ['Portobelo', 35]],
  sts: [['Guarujá', 5], ['Cubatão', 20], ['Bertioga', 30]],
  jea: [['Dubaj Marina', 20], ['Mina Raszid', 35], ['Szardża', 55]],
  cpt: [['Hout Bay', 20], ['Simon’s Town', 45], ['Saldanha', 140]],
  syd: [['Manly', 20], ['Port Kembla', 70], ['Newcastle', 150]],
};

// Kanały: manewr „przejście toru” w portach na ich końcach. opp: port na drugim końcu, len: długość kanału [km].
// side: strona świata, z której statek wchodzi do kanału tym końcem (dla rejsów oceanicznych przez kanał).
export const CANAL = {
  psd: { name: 'Kanał Sueski', opp: 'suz', len: 193, side: 'N' },
  suz: { name: 'Kanał Sueski', opp: 'psd', len: 193, side: 'S' },
  cri: { name: 'Kanał Panamski', opp: 'bal', len: 82, side: 'A' },
  bal: { name: 'Kanał Panamski', opp: 'cri', len: 82, side: 'P' },
};
// Porty gry po obu stronach kanałów (rejsy oceaniczne): Sueski N = Europa i Morze Śródziemne, S = Azja i Zatoka; Panamski A = Atlantyk, P = Pacyfik.
export const SIDES = {
  N: ['rtm', 'ham', 'gdn', 'gdy', 'alg', 'pir', 'nyc'], S: ['sin', 'sha', 'jea', 'syd'],
  A: ['nyc', 'rtm', 'ham', 'alg', 'sts', 'gdn'], P: ['lax', 'sha', 'sin', 'syd'],
};
// Rejs przez kanał zaczyna się po stronie `side` tego końca, a kończy po przeciwnej.
const OPP_SIDE = { N: 'S', S: 'N', A: 'P', P: 'A' };

// Ładunki: n nazwa, u jednostka, q [min, max], rate [$ za jednostkę na kilometr]. Zapłata = ilość · odległość · stawka.
// Stawki z grubsza z rzędu wielkości (frachty rzeczywiste); to nie jest model ekonomii.
export const CARGO = {
  motorowka: [{ n: 'pasażerowie (wodna taksówka)', u: 'os.', q: [3, 8], rate: 0.9 }, { n: 'paczki i zaopatrzenie dla statków', u: 't', q: [0.3, 0.8], rate: 32 }],
  kuterek: [{ n: 'świeże ryby', u: 't', q: [1.5, 5], rate: 45 }, { n: 'ryby w lodzie dla przetwórni', u: 't', q: [2, 5], rate: 38 }],
  kuter: [{ n: 'dorsze i śledzie', u: 't', q: [15, 40], rate: 40 }, { n: 'krewetki', u: 't', q: [8, 20], rate: 70 }],
  holownik: [{ n: 'holowana barka z piaskiem', u: 't', q: [600, 1800], rate: 0.15 }, { n: 'holowana barka z żwirem', u: 't', q: [500, 1500], rate: 0.15 }, { n: 'sprzęt portowy na barce roboczej', u: 't', q: [200, 700], rate: 0.2 }],
  barka: [{ n: 'zboże', u: 't', q: [1200, 2400], rate: 0.035 }, { n: 'węgiel', u: 't', q: [1200, 2400], rate: 0.03 }, { n: 'żwir i piasek', u: 't', q: [1000, 2200], rate: 0.025 }, { n: 'kontenery', u: 'TEU', q: [100, 190], rate: 0.45 }],
  coaster: [{ n: 'nawozy', u: 't', q: [1800, 3000], rate: 0.025 }, { n: 'zboże', u: 't', q: [2000, 3000], rate: 0.022 }, { n: 'drobnica', u: 't', q: [1200, 2600], rate: 0.035 }, { n: 'stal w kręgach', u: 't', q: [1500, 2800], rate: 0.03 }, { n: 'drewno', u: 't', q: [1500, 2500], rate: 0.028 }],
  feeder: [{ n: 'kontenery', u: 'TEU', q: [450, 950], rate: 0.2 }],
  pctc: [{ n: 'samochody', u: 'szt.', q: [3000, 6300], rate: 0.06 }],
  panamax: [{ n: 'kontenery', u: 'TEU', q: [2400, 4300], rate: 0.12 }],
  ulcv: [{ n: 'kontenery', u: 'TEU', q: [13000, 23000], rate: 0.1 }],
  vlcc: [{ n: 'ropa naftowa', u: 't', q: [200000, 300000], rate: 0.0025 }],
  lngm: [{ n: 'skroplony gaz ziemny (LNG)', u: 'm³', q: [115000, 140000], rate: 0.005 }],   // 147 tys. m³ pojemności, napełnienie do ok. 98,5 %; stawka tak, żeby rejs płacił jak VLCC
  lngq: [{ n: 'skroplony gaz ziemny (LNG)', u: 'm³', q: [185000, 210000], rate: 0.004 }],   // 211 tys. m³ pojemności, napełnienie do ok. 98,5 %
  ulcc: [{ n: 'ropa naftowa', u: 't', q: [320000, 420000], rate: 0.0025 }],
  carrier: [{ n: 'grupa lotnicza (przerzut)', u: 'samolotów', q: [40, 70], rate: 2 }],
  carrierw: [{ n: 'grupa lotnicza (przerzut)', u: 'samolotów', q: [50, 90], rate: 2 }],
  heavylift: [{ n: 'platforma wiertnicza typu jack-up', u: 't', q: [9000, 15000], rate: 0.12 }, { n: 'kadłub platformy półzanurzalnej', u: 't', q: [25000, 50000], rate: 0.06 }, { n: 'moduły górnej części platformy (topside)', u: 't', q: [5000, 20000], rate: 0.1 }],
};

const R = 6371;
const rad = (d) => d * Math.PI / 180;
// Odległość po kuli ziemskiej [km].
export function gcKm(a, b) {
  const dla = rad(b.lat - a.lat), dlo = rad(b.lon - a.lon);
  const h = Math.sin(dla / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dlo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];
function pickW(items, w, rng) {
  let tot = 0; for (const x of w) tot += x;
  if (!(tot > 0)) return -1;
  let r = rng() * tot;
  for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return i; }
  return items.length - 1;
}

// Zaokrąglenie ilości do ładnej liczby dla danej jednostki.
export function roundQ(q, u) {
  if (u === 'os.' || u === 'samolotów') return Math.max(1, Math.round(q));
  if (u === 't' && q < 10) return Math.round(q * 10) / 10;
  const step = q >= 100000 ? 5000 : q >= 10000 ? 500 : q >= 2000 ? 100 : q >= 200 ? 50 : q >= 30 ? 10 : 1;
  return Math.max(1, Math.round(q / step) * step);
}
// Zapłata zaokrąglona do trzech cyfr znaczących.
export function roundPay(x) {
  if (x <= 0) return 0;
  const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(x)) - 2));
  return Math.round(x / e) * e;
}
const NB = ' ';
const grp = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
export function fmtMoney(x) {
  if (!isFinite(x)) return '∞';
  if (x >= 1e9) return (x / 1e9).toFixed(1).replace('.', KAP_NUM.dec) + NB + __('mld') + NB + '$';
  if (x >= 1e6) return (x / 1e6).toFixed(1).replace('.', KAP_NUM.dec) + NB + __('mln') + NB + '$';
  return grp(Math.round(x)) + NB + '$';
}
export function fmtQty(q, u) {
  const s = q < 10 && u === 't' && !Number.isInteger(q) ? String(q).replace('.', KAP_NUM.dec) : grp(Math.round(q));
  return s + NB + __(u);
}

// Czy manewr może być misją: statki śródlądowe tylko na rzekach z mapą, a tor, który pilot skryptowy przeszedł tylko z uderzeniem w brzeg
// albo nie przeszedł w rozsądnym czasie (pole `fit` portu), pomijamy, żeby misja nie była z góry beznadziejna.
export function eligible(e, port) {
  if (INLAND.includes(e.k) && !RIVERS[e.port]) return false;
  if (port && port.fit && !port.fit.includes(e.k)) return false;
  return true;
}

// Partner trasy dla manewru w porcie `e.port`: { name, id?, km, via?, kind }.
function partnerFor(e, ports, rng) {
  const here = ports.get(e.port);
  if (INLAND.includes(e.k)) {
    const rv = RIVERS[e.port], [name, km] = pick(rv.ends, rng);
    return { name, km, via: rv.river, kind: 'river' };
  }
  const near = () => { const [name, km] = pick(NEARBY[e.port] || [['przystań w okolicy', 20]], rng); return { name, km, kind: 'local' }; };
  if (e.type === 'transit' && CANAL[e.port]) {                    // kanał: małe statki przechodzą go lokalnie, duże odbywają rejs przez kanał
    const c = CANAL[e.port], opp = ports.get(c.opp);
    if (LOCAL.includes(e.k) || e.k === 'coaster') return { name: opp.name, id: opp.id, km: c.len, via: c.name, kind: 'canal' };
    const far = SIDES[OPP_SIDE[c.side]].map((id) => ports.get(id)).filter(Boolean);
    const dst = pick(far, rng), near0 = (SIDES[c.side].map((id) => ports.get(id)).filter((p) => p && p.id !== here.id));
    const org = pick(near0.length ? near0 : far, rng);
    // statek przechodzi kanał: origin → (ten koniec kanału) → kanał → (drugi koniec) → dst; mission gra manewr na tym końcu
    const km = (gcKm(org, here) + c.len + gcKm(ports.get(c.opp), dst)) * JOB.SEA_K;
    return { name: dst.name, id: dst.id, org: org.name, orgId: org.id, km, via: c.name, kind: 'voyage' };
  }
  if (SITE_SHIPS.includes(e.k)) { const [name, km] = pick(SITES[e.port] || [['stanowisko instalacji na morzu', 80]], rng); return { name, km, kind: 'site' }; }   // statek specjalistyczny: z portu na pole instalacji
  if (LOCAL.includes(e.k)) return near();
  const range = RANGE_KM[e.k] || Infinity;
  const cand = [...ports.values()].filter((p) => p.id !== e.port && p.id !== 'cw' && p.lat != null && gcKm(here, p) * JOB.SEA_K <= range);
  if (!cand.length) return near();
  const p = pick(cand, rng);
  return { name: p.name, id: p.id, km: gcKm(here, p) * JOB.SEA_K, kind: 'sea' };
}

const roleOf = (e) => {
  const canal = e.type === 'transit' && CANAL[e.port];
  if (e.type === 'dock' || (e.type === 'transit' && !canal)) return 'arrive';     // statek przypływa do portu (tor podejściowy też)
  if (e.type === 'exit') return 'depart';
  return 'pass';                                                                   // przejście kanału
};

export const LABEL = {
  arrive: { laden: 'Dostawa ładunku', ballast: 'Dojazd po ładunek' },
  depart: { laden: 'Rejs z ładunkiem', ballast: 'Wyjście w balaście' },
  pass: { laden: 'Przejście kanału z ładunkiem', ballast: 'Przejście kanału w balaście' },
};
export const LABEL_SITE = { laden: 'Dowóz platformy na pole instalacji', ballast: 'Wyjście po kolejną platformę' };   // wyjście statku specjalistycznego na pole instalacji
export const TASK = { dock: 'wejście do portu i zacumowanie', exit: 'wyjście z portu od nabrzeża', transit: 'przejście toru' };

// Pełna misja dla wpisu katalogu: { id, key, port, sc, k, ld, type, m, R1, from, to, via, km, label, cargo, pay, kind, task }.
export function makeJob(e, ctx, rng) {
  const ports = ctx.ports, here = ports.get(e.port);
  const pt = partnerFor(e, ports, rng), role = roleOf(e);
  const km = Math.max(JOB.PAY_MIN_KM, pt.km);
  const cg = pick(CARGO[e.k], rng), q = roundQ(cg.q[0] + rng() * (cg.q[1] - cg.q[0]), cg.u);
  const laden = e.ld === 'laden';
  const full = q * km * cg.rate;
  const pay = roundPay(laden ? full : full * JOB.BALLAST_PAY);
  const me = { name: here.name, id: here.id };
  let from, to;
  if (pt.kind === 'voyage') { from = { name: pt.org, id: pt.orgId }; to = { name: pt.name, id: pt.id }; }       // cały rejs; manewr w porcie na końcu kanału
  else if (role === 'arrive') { from = { name: pt.name, id: pt.id }; to = me; }
  else { from = me; to = { name: pt.name, id: pt.id }; }                                                         // wyjście albo przejście kanału
  return {
    id: e.key + '#' + Math.floor(rng() * 1e9).toString(36), key: e.key, port: e.port, sc: e.sc, k: e.k, ld: e.ld, type: e.type, m: e.m, R1: e.R1,
    from, to, via: pt.via || null, km: Math.round(km), kind: pt.kind, label: pt.kind === 'site' ? LABEL_SITE[e.ld] : LABEL[role][e.ld], task: TASK[e.type],
    cargo: laden ? { name: cg.n, qty: q, unit: cg.u } : null, pay,
  };
}

// Losowanie `n` misji z wpisów katalogu otwartych przy prestiżu `prestige`. Wagi: bliżej poziomu gracza = chętniej; ten sam statek i port
// po wylosowaniu tracą wagę, a ten sam (port, scenariusz, statek) wypada całkiem. `avoid`: klucze wpisów, których nie losujemy (np. aktualne misje).
export function drawJobs({ entries, ctx, prestige, rng, n = JOB.N, avoid = [] }) {
  const mu = Math.max(ctx.level(prestige), ctx.M0);
  const pool = entries.filter((e) => ctx.isOpen(e.m, prestige) && eligible(e, ctx.ports.get(e.port)) && !avoid.includes(e.key));
  const w = pool.map((e) => Math.max(JOB.W_FLOOR, Math.exp(-(((mu - e.m) / JOB.W_SIGMA) ** 2))));
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = pickW(pool, w, rng);
    if (j < 0) break;
    const e = pool[j];
    out.push(makeJob(e, ctx, rng));
    for (let t = 0; t < pool.length; t++) {
      const o = pool[t];
      if (o.port === e.port && o.sc === e.sc && o.k === e.k) w[t] = 0;
      else { if (o.k === e.k) w[t] *= JOB.W_SAME_SHIP; if (o.port === e.port) w[t] *= JOB.W_SAME_PORT; }
    }
  }
  return out;
}

// Wypłata za zaliczoną misję: stawka · (0,5 + 0,5 · czystość).
export const payout = (job, C) => Math.round(job.pay * (JOB.PAY_F0 + JOB.PAY_F1 * Math.max(0, Math.min(1, C))));
