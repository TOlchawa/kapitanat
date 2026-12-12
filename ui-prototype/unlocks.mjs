// Odblokowania i okno gratulacji (czyste funkcje, bez przeglądarki; testy: node unlocks.test.mjs).
// Pomysł: gra ma katalog „odblokowań” (ranga, statek, ładunek, port, a wątki dopisują swoje: rejsy, kanały, piratów).
// Każde odblokowanie to deskryptor z czystym predykatem open(st). Kariera pamięta listę widzianych (career.seen);
// po każdej zmianie postępu porównujemy open() z listą widzianych, a nowe układamy w kolejkę okien gratulacji.
// Pierwsze sprawdzenie (brak listy) tylko zapisuje stan wyjściowy bez okien: istniejący gracz nie dostaje lawiny gratulacji
// za to, co już miał, a nowy gracz za to, co dostaje na starcie.
//
// st = { prestige, mu, career }: prestiż (z uwzględnieniem trybu „cheat”), poziom μ = log100(prestiż/20), zapis kariery.
// Deskryptor: { id, kind, title, text | body(st) → { text, chips }, art, open(st), order?, label?, absorbs?: [id], textAbsorb? }.
// art to opis obrazka: { type: 'rank', n } | { type: 'ship', key, laden } | { type: 'port', id } | { type: 'ports', ids } | { type: 'poster', key };
// obrazek rysuje Art.render(spec, { w, h }) (rysunki statków i portów), a rangi i atrapy rysuje ten plik.

const __ = typeof globalThis.__kapT === 'function' ? globalThis.__kapT : (k, ...a) => (a.length ? k.replace(/\{(\d+)\}/g, (m, i) => (+i < a.length ? String(a[+i]) : m)) : k);   // i18n-prelude: w grze podstawia się globalne __ (build.mjs usuwa tę linię), w testach w Node działa jako tożsamość
const KAP_LANG = globalThis.__kapLang || 'pl';   // i18n-prelude: w grze globalny KAP_LANG (patrz wyżej)
const KAP_NUM = globalThis.__kapNum || { dec: ',', grp: '\u00a0' };   // i18n-prelude: w grze podstawia się globalne KAP_NUM (build.mjs usuwa tę linię), w testach w Node: zapis polski
export const KINDS = {
  rank:   { label: __('Awans'),                order: 0 },
  ship:   { label: __('Nowy statek'),          order: 1 },
  load:   { label: __('Rejsy z ładunkiem'),    order: 2 },
  port:   { label: __('Nowy port'),            order: 3 },
  voyage: { label: __('Nowy rodzaj rejsu'),    order: 4 },
  canal:  { label: __('Nowy kanał'),           order: 5 },
  event:  { label: __('Nowe wydarzenie'),      order: 6 },
};
const KIND_OTHER = { label: __('Nowa możliwość'), order: 9 };
export const kindOf = (k) => KINDS[k] || KIND_OTHER;

// Statki szkoleniowe są otwarte od początku gry; „dalekomorskie” to wszystkie pozostałe (od kabotażowca).
export const TRAINING_SHIPS = ['motorowka', 'kuterek', 'barka', 'holownik', 'kuter'];
export const isSeagoing = (k) => !TRAINING_SHIPS.includes(k);

/* ---------- drobne narzędzia ---------- */
export const fmtNum = (x, d = 0) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', KAP_NUM.dec);
export function joinPl(list) {            // „A”, „A i B”, „A, B i C”
  if (list.length <= 1) return list.join('');
  return list.slice(0, -1).join(', ') + __(' i ') + list[list.length - 1];
}
export function pl(n, one, few, many) {   // polska liczba: 1 port, 2–4 porty (poza 12–14), 5+ portów
  const a = Math.abs(n), t = a % 10, h = a % 100;
  if (KAP_LANG !== 'pl') return a === 1 ? one : many;           // en/fr/de: liczba pojedyncza albo mnoga
  return a === 1 ? one : t >= 2 && t <= 4 && !(h >= 12 && h <= 14) ? few : many;
}
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------- opisy statków (z pamięci autora, ostrożne liczby; wymiary, prędkość i drogę hamowania podaje model gry) ---------- */
const SHIP_BLURB = {
  coaster: __('Mały statek handlowy do rejsów przybrzeżnych: wozi nawozy, zboże i drobnicę od portu do portu wzdłuż wybrzeży. To pierwszy statek morski w Twojej karierze, a od niego zaczynają się porty, które dotąd były poza zasięgiem.'),
  feeder: __('Kontenerowiec zasilający wozi kontenery między wielkimi portami przeładunkowymi a mniejszymi. Dłuższy i cięższy od kabotażowca: droga hamowania liczy się już w kilometrach, więc na wejście do portu trzeba zacząć zwalniać wcześniej.'),
  pctc: __('Samochodowiec: wysoki, pudełkowaty kadłub mieści na pokładach kilka tysięcy aut. Ma ogromną nawiewność, więc boczny wiatr znosi go znacznie mocniej niż inne statki tej wielkości. Ma za to ster dziobowy i holowniki do pomocy.'),
  carrier: __('Lotniskowiec: ponad 330 m długości, ale lekki i zwrotny jak na swoje rozmiary. Szybki, jednak do dobicia wymaga dużo miejsca i spokojnej ręki.'),
  lngm: __('Gazowiec LNG typu Moss: prawie 290 m długości i cztery kule ze skroplonym gazem, które wystają wysoko nad pokład, więc wiatr działa na niego jak na żagiel, mocniej niż na gazowiec ze zbiornikami wbudowanymi w kadłub. Napędza go turbina parowa na jedną śrubę, a zatrzymuje się dopiero po prawie trzech kilometrach.'),
  lngq: __('Gazowiec LNG typu Q-Flex: 315 m długości i 50 m szerokości, zbiorniki membranowe wbudowane w kadłub, więc pokład jest prawie płaski, a wiatr działa na niego znacznie słabiej niż na gazowiec z kulami. Ma dwie śruby i dwa stery, ale jest bardzo ciężki i zatrzymuje się dopiero po ponad trzech kilometrach.'),
  carrierw: __('Lotniskowiec szerokokadłubowy (koncepcyjny): ponad 330 m długości i kadłub o ponad jedną czwartą szerszy niż u dzisiejszych okrętów, które mają wąski kadłub i szeroki pokład. Bardzo ciężki i szybki, więc zatrzymuje się dopiero po kilku kilometrach, a w ciasnym porcie brakuje mu miejsca na zakręt.'),
  heavylift: __('Statek ciężarowy typu Vanguard: 275 m długości i 70 m szerokości, płaski pokład do wożenia platform wiertniczych i innych ciężkich konstrukcji. Ma ogromną nawiewność, słaby ster i słaby bieg wsteczny, więc przy wietrze potrzebuje holowników.'),
  panamax: __('Kontenerowiec typu Panamax: największy statek, który mieścił się w dawnych śluzach Kanału Panamskiego. Długi, cięższy od feedera i wymagający na krętych torach.'),
  ulcv: __('Jeden z największych kontenerowców świata: około 400 m długości i ponad 20 tysięcy kontenerów. Przyjmują go tylko największe porty, a każdy błąd na torze kosztuje dużo miejsca.'),
  vlcc: __('Supertankowiec VLCC: 330 m i około 320 tysięcy ton nośności. Rozpędzony zatrzymuje się dopiero po kilku kilometrach, więc o manewrze decyduje się dużo wcześniej niż w porcie.'),
  ulcc: __('Supertankowiec ULCC: największy typ statku w grze (440 tysięcy ton nośności, 380 m). Powolny, ciężki i bardzo trudny w ciasnych torach; to szczyt drabiny statków.'),
};
const SHIP_BLURB_OTHER = __('Nowy statek w Twojej flocie. Sprawdź jego możliwości na liście statków i w misjach.');

const TYPE_NAME_LONG = { dock: __('dokowanie'), exit: __('wyjście z portu'), transit: __('przejście toru') };

/* ---------- katalog odblokowań gry ---------- */
// ctx: { ships: [{ key, name, L, B, vKn, stopKm }], shipMin: { 'klucz.ballast'|'klucz.laden': m },
//        ports: [{ id, name, country, note, types }], portMin: { id: m } (najłatwiejszy manewr statku dalekomorskiego w porcie),
//        isOpen(m, prestige), rankNames: [...], levelPts(n), fmtPts(x), maneuversOpen(key, prestige) → liczba }
export function buildCatalogue(ctx) {
  const out = [];
  const { rankNames, levelPts, fmtPts } = ctx;
  rankNames.forEach((name, n) => {
    if (n < 1) return;                                            // ranga 0 (Kadet) to start gry
    const next = rankNames[n + 1];
    out.push({
      id: 'rank:' + n, kind: 'rank', order: n, title: name, art: { type: 'rank', n, name },
      open: (st) => Math.floor(st.mu) >= n,
      body: () => ({
        text: __('Awansujesz na rangę {0}. Twój prestiż przekroczył {1} punktów: każdy kolejny poziom to sto razy więcej punktów i coraz trudniejsze statki oraz porty.{2}', name, fmtPts(levelPts(n)), next ? __(' Następna ranga, {0}, czeka przy {1} punktach.', next, fmtPts(levelPts(n + 1))) : __(' To najwyższa ranga w grze.')),
        chips: [__('poziom {0}', n), __('{0} pkt', fmtPts(levelPts(n)))],
      }),
    });
  });
  for (const s of ctx.ships) {
    if (!isSeagoing(s.key)) continue;                             // szkoleniowe są od początku
    const mB = ctx.shipMin[s.key + '.ballast'], mL = ctx.shipMin[s.key + '.laden'];
    if (mB == null || mL == null) continue;
    const mFirst = Math.min(mB, mL);
    out.push({
      id: 'ship:' + s.key, kind: 'ship', order: mFirst, title: s.name,
      art: { type: 'ship', key: s.key, name: s.name, laden: mL <= mB },
      open: (st) => ctx.isOpen(mFirst, st.prestige),
      absorbs: ['load:' + s.key],
      body: (st) => {
        const both = ctx.isOpen(Math.max(mB, mL), st.prestige);
        const n = ctx.maneuversOpen(s.key, st.prestige);
        return {
          text: (SHIP_BLURB[s.key] || SHIP_BLURB_OTHER)
            + (both ? __(' Możesz nim pływać zarówno w balaście, jak i załadowanym.') : __(' Na razie w balaście (bez ładunku); załadowany odblokuje się wyżej.'))
            + (s.only && s.only.length ? __(' Ten statek pływa wyłącznie w zadaniach typu: {0}.', joinPl(s.only.map((t) => TYPE_NAME_LONG[t] || t))) : ''),
          chips: [__('długość {0} m', fmtNum(s.L)), __('szerokość {0} m', fmtNum(s.B)), __('{0} węzłów', fmtNum(s.vKn, s.vKn % 1 ? 1 : 0)),
            __('s. hamowania ok. {0}', s.stopKm >= 1 ? fmtNum(s.stopKm, 1) + ' km' : fmtNum(Math.round(s.stopKm * 100) * 10) + ' m'), __('manewry: {0}', n)],
        };
      },
    });
    if (mB !== mL) {                                              // drugie załadowanie otwiera się wyżej: osobne, mniejsze gratulacje
      const first = mB < mL ? 'ballast' : 'laden', second = mB < mL ? 'laden' : 'ballast', mSecond = Math.max(mB, mL);
      out.push({
        id: 'load:' + s.key, kind: 'load', order: mSecond, title: s.name + (second === 'laden' ? __(': załadowany') : __(': w balaście')),
        art: { type: 'ship', key: s.key, name: s.name, laden: second === 'laden' },
        open: (st) => ctx.isOpen(mSecond, st.prestige),
        body: (st) => ({
          text: second === 'laden'
            ? __('Możesz teraz prowadzić {0} z pełnym ładunkiem. Ładunek to większy statek w ruchu, trudniejsze hamowanie i pełna stawka w misjach (w balaście płaci się tylko za podstawienie).', s.name)
            : __('Możesz teraz prowadzić {0} także w balaście, czyli bez ładunku: lżejszego, wyżej na wodzie i bardziej podatnego na wiatr.', s.name),
          chips: [__('manewry: {0}', ctx.maneuversOpen(s.key, st.prestige))],
        }),
      });
    }
  }
  for (const p of ctx.ports) {
    const m = ctx.portMin[p.id];
    if (m == null) continue;
    out.push({
      id: 'port:' + p.id, kind: 'port', order: m, title: p.name, art: { type: 'port', id: p.id, name: p.name },
      open: (st) => ctx.isOpen(m, st.prestige),
      body: () => ({
        text: __('{0}Port otwiera się dla statków morskich{1}', (p.country ? p.country + '. ' : '') + (p.note ? (p.noteShort != null ? p.noteShort : p.note.replace(/\s*Kontury z OpenStreetMap\.?$/, '')) + ' ' : ''), p.types && p.types.length ? __(': dostępne manewry to {0}.', joinPl(p.types.map((t) => TYPE_NAME_LONG[t] || t))) : '.'),
        chips: p.types ? p.types.map((t) => TYPE_NAME_LONG[t] || t) : [],
      }),
    });
  }
  return out;
}

/* ---------- wykrywanie nowych i kolejka ---------- */
export const isBaseline = (seen) => !Array.isArray(seen);

// Deskryptory otwarte teraz, których nie ma na liście widzianych.
export function freshOnes(descs, seen, st) {
  const have = new Set(Array.isArray(seen) ? seen : []);
  const out = [];
  for (const d of descs) {
    let open = false;
    try { open = !!d.open(st); } catch (e) { open = false; }       // błąd cudzego predykatu nie może zepsuć gry
    if (open && !have.has(d.id)) out.push(d);
  }
  return out;
}
export const openIds = (descs, st) => freshOnes(descs, [], st).map((d) => d.id);
export const markSeen = (seen, ids) => [...new Set([...(Array.isArray(seen) ? seen : []), ...ids])];

// Układa kartę okna z deskryptora: tekst i plakietki z body(st) albo ze statycznych pól.
function toCard(d, st, extra = {}) {
  const b = typeof d.body === 'function' ? d.body(st) : { text: d.text, chips: d.chips };
  return { ids: [d.id], kind: d.kind, label: d.label || kindOf(d.kind).label, title: d.title, text: (extra.text || (b && b.text) || ''), chips: (b && b.chips) || [], art: d.art || null };
}

// Kolejność: ranga, statek, ładunek, port, rejsy, kanały, wydarzenia (w rodzaju rosnąco wg order, potem id).
// Gdy otwiera się jednocześnie statek i jego ładunek, zostaje jedno okno (statek). Kilka portów naraz to jedno okno z kolażem.
export function buildQueue(fresh, st, opts = {}) {
  const ids = new Set(fresh.map((d) => d.id));
  const absorbed = new Set();
  for (const d of fresh) for (const a of d.absorbs || []) if (ids.has(a)) absorbed.add(a);
  const list = fresh.filter((d) => !absorbed.has(d.id))
    .sort((a, b) => kindOf(a.kind).order - kindOf(b.kind).order || (a.order ?? 0) - (b.order ?? 0) || (a.id < b.id ? -1 : 1));
  const ports = list.filter((d) => d.kind === 'port');
  const cards = [];
  for (const d of list) {
    if (d.kind === 'port' && ports.length > 1) {
      if (d !== ports[0]) continue;                                // pierwszy port niesie całą grupę
      const names = ports.map((p) => p.title);
      cards.push({
        ids: ports.map((p) => p.id), kind: 'port', label: __('Nowe porty'), title: names.length <= 3 ? joinPl(names) : names.length + ' ' + pl(names.length, __('port'), __('nowe porty'), __('nowych portów')),
        text: __('Odblokowano {0} {1} dla statków morskich: {2}. Każdy ma własny tor, nabrzeża i trudności; wybierz je na mapie świata.', names.length, pl(names.length, __('port'), __('porty'), __('portów')), joinPl(names)),
        chips: names.slice(0, 6), art: { type: 'ports', ids: ports.slice(0, 3).map((p) => p.art.id), names: names.slice(0, 3) },
      });
      continue;
    }
    const ab = (d.absorbs || []).filter((a) => absorbed.has(a));      // wchłonięte odblokowania też znikają z „nowych”, gdy okno się pokaże
    const card = toCard(d, st, ab.length && d.textAbsorb ? { text: d.textAbsorb } : {});
    card.ids.push(...ab);
    cards.push(card);
  }
  return opts.max ? cards.slice(0, opts.max) : cards;
}

/* ---------- obrazki: ranga (naramiennik ze złotymi belkami i gwiazdami) i atrapy statku i portu ---------- */
let uidN = 0;
const uid = (p) => p + (++uidN);
const star = (cx, cy, r, fill) => {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); }
  return '<polygon points="' + pts.join(' ') + '" fill="' + fill + '"/>';
};
// Tło sceny: niebo i morze o zmierzchu, z delikatnymi promieniami; wspólne dla rang i atrap.
function sceneBg(w, h, id, horizon = 0.64) {
  const hy = Math.round(h * horizon);
  let rays = '';
  for (let i = 0; i < 9; i++) { const a = -80 + i * 20; rays += '<path d="M' + w / 2 + ' ' + hy + 'L' + (w / 2 + Math.tan(a * Math.PI / 180) * h * 1.2).toFixed(0) + ' 0L' + (w / 2 + Math.tan((a + 7) * Math.PI / 180) * h * 1.2).toFixed(0) + ' 0Z"/>'; }
  let waves = '';
  for (let y = hy + 14, k = 0; y < h; y += 17, k++) waves += '<path d="M0 ' + y + 'q' + (22 + k * 3) + ' -5 ' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0t' + (44 + k * 6) + ' 0" fill="none" stroke="#9fd8ea" stroke-opacity="' + (0.16 - k * 0.012).toFixed(3) + '" stroke-width="1.6"/>';
  return '<defs><linearGradient id="' + id + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16324a"/><stop offset=".55" stop-color="#2d6c8a"/><stop offset="1" stop-color="#f3c77c"/></linearGradient>'
    + '<linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d6a86"/><stop offset="1" stop-color="#0a2e44"/></linearGradient></defs>'
    + '<rect width="' + w + '" height="' + hy + '" fill="url(#' + id + 's)"/><rect y="' + hy + '" width="' + w + '" height="' + (h - hy) + '" fill="url(#' + id + 'w)"/>'
    + '<g fill="#ffe9b3" opacity=".09">' + rays + '</g>' + waves;
}
// Naramiennik: n = 1…4 złote belki, powyżej 4 belki i (n − 4) gwiazd (do 7); kotwica na środku, guzik i szew dla wyglądu mundurowego.
export function rankArt(n, { w = 480, h = 270 } = {}) {
  const id = uid('rk'), bars = Math.min(4, n), stars = Math.max(0, Math.min(7, n - 4));
  const cx = w / 2, bw = Math.min(w - 120, 300), bh = 70 + bars * 22 + (stars ? 34 : 0), top = h * 0.5 - bh / 2 - 4, left = cx - bw / 2;
  let g = '';
  for (let i = 0; i < bars; i++) g += '<rect x="' + (left + 30) + '" y="' + (top + 52 + i * 22) + '" width="' + (bw - 60) + '" height="13" rx="2" fill="url(#' + id + 'g)" stroke="#8a6414" stroke-width=".8"/><rect x="' + (left + 30) + '" y="' + (top + 52 + i * 22) + '" width="' + (bw - 60) + '" height="4" rx="2" fill="#fff" opacity=".28"/>';
  let st = '';
  for (let i = 0; i < stars; i++) st += star(cx + (i - (stars - 1) / 2) * 34, top + 52 + bars * 22 + 14, 13, 'url(#' + id + 'g)');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Naramiennik rangi, poziom ' + n + '">'
    + sceneBg(w, h, id)
    + '<defs><linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".5" stop-color="#e0a526"/><stop offset="1" stop-color="#a87414"/></linearGradient>'
    + '<linearGradient id="' + id + 'n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#23496b"/><stop offset="1" stop-color="#0b2034"/></linearGradient></defs>'
    + '<rect x="' + (left - 4) + '" y="' + (top + 8) + '" width="' + (bw + 8) + '" height="' + (bh + 6) + '" rx="20" fill="#000" opacity=".3"/>'
    + '<rect x="' + left + '" y="' + top + '" width="' + bw + '" height="' + bh + '" rx="16" fill="url(#' + id + 'n)" stroke="url(#' + id + 'g)" stroke-width="3.5"/>'
    + '<rect x="' + (left + 9) + '" y="' + (top + 9) + '" width="' + (bw - 18) + '" height="' + (bh - 18) + '" rx="10" fill="none" stroke="#e0a526" stroke-opacity=".55" stroke-width="1.4" stroke-dasharray="5 4"/>'
    + '<g transform="translate(' + (cx - 15) + ' ' + (top + 14) + ') scale(1.25)" fill="none" stroke="url(#' + id + 'g)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.6"/><path d="M12 7.6V21M7.5 11.5h9M4.5 14.5c.6 4 3.7 6.5 7.5 6.5s6.9-2.5 7.5-6.5"/></g>'
    + '<circle cx="' + (left + bw - 22) + '" cy="' + (top + 24) + '" r="8" fill="url(#' + id + 'g)" stroke="#8a6414" stroke-width="1"/><circle cx="' + (left + 22) + '" cy="' + (top + 24) + '" r="8" fill="url(#' + id + 'g)" stroke="#8a6414" stroke-width="1"/>'
    + g + st
    + '</svg>';
}
// Atrapa statku, gdy nie ma rysunków (Art.render): prosta sylwetka z boku, kontenery gdy załadowany.
export function fallbackShipArt(spec, { w = 480, h = 270 } = {}) {
  const id = uid('fs'), laden = !!spec.laden, hy = Math.round(h * 0.64), len = Math.max(150, Math.min(520, (spec.L ? Math.log10(spec.L) - 0.9 : 1) * 260)), x0 = (w - len) / 2, hh = 38;
  let cont = '';
  if (laden) { const cols = ['#d9534f', '#e0a526', '#3f88c5', '#5ba85b', '#c9d3d8']; for (let i = 0; i < Math.floor((len - 120) / 22); i++) for (let r = 0; r < 2; r++) cont += '<rect x="' + (x0 + 50 + i * 22) + '" y="' + (hy - hh - 22 - r * 18) + '" width="20" height="16" fill="' + cols[(i * 3 + r) % cols.length] + '"/>'; }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + esc(spec.name || __('Statek')) + '">'
    + sceneBg(w, h, id)
    + '<path d="M' + x0 + ' ' + (hy - hh) + 'H' + (x0 + len) + 'L' + (x0 + len - 36) + ' ' + hy + 'H' + (x0 + 14) + 'Z" fill="#1d2d38" stroke="#0b141a" stroke-width="2"/>'
    + '<rect x="' + (x0 + 14) + '" y="' + (hy - hh - 56) + '" width="44" height="56" fill="#e8eff1" stroke="#0b141a" stroke-width="2"/>'
    + '<rect x="' + (x0 + 20) + '" y="' + (hy - hh - 46) + '" width="32" height="8" fill="#2b4a5e"/>' + cont
    + '<path d="M' + x0 + ' ' + (hy - 6) + 'H' + (x0 + len - 20) + '" stroke="#c4302b" stroke-width="5"/>'
    + '</svg>';
}
// Atrapa portu: mapa-miniatura bez danych (kotwica na wodzie przy lądzie).
export function fallbackPortArt(spec, { w = 480, h = 270 } = {}) {
  const id = uid('fp');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + esc(spec.name || __('Port')) + '">'
    + '<rect width="' + w + '" height="' + h + '" fill="#1d6a86"/><path d="M0 0H' + w * 0.45 + 'L' + w * 0.35 + ' ' + h * 0.55 + 'L' + w * 0.5 + ' ' + h + 'H0Z" fill="#e6dfc8"/>'
    + '<g transform="translate(' + (w / 2 - 30) + ' ' + (h / 2 - 40) + ') scale(2.5)" fill="none" stroke="#f5f8f8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.3"/><path d="M12 7.3V21M7.5 11.5h9M4.5 14.5c.6 4 3.7 6.5 7.5 6.5s6.9-2.5 7.5-6.5"/></g>'
    + '<title id="' + id + '">' + esc(spec.name || __('Port')) + '</title></svg>';
}
// Kolaż kilku portów obok siebie (jedno okno dla kilku nowych portów jednocześnie).
export function portsCollage(spec, { w = 480, h = 270 } = {}, Art) {
  const ids = spec.ids || [], n = Math.max(1, ids.length), cw = Math.floor(w / n);
  let g = '';
  ids.forEach((id, i) => {
    const o = { w: cw, h, label: (spec.names && spec.names[i]) || id };
    let inner = '';
    try { inner = Art && typeof Art.render === 'function' ? Art.render({ type: 'port', id }, o) : ''; } catch (e) { inner = ''; }
    g += '<svg x="' + i * cw + '" y="0" width="' + cw + '" height="' + h + '" viewBox="0 0 ' + cw + ' ' + h + '" preserveAspectRatio="xMidYMid slice">' + (inner || fallbackPortArt({ name: o.label }, o)) + '</svg>';
    if (i) g += '<rect x="' + (i * cw - 1) + '" y="0" width="2" height="' + h + '" fill="#fff" opacity=".85"/>';
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc((spec.names || []).join(', ')) + '">' + g + '</svg>';
}
// Router obrazków: rangi i kolaż portów rysuje ten plik, statki, porty i plakaty Art.render (art.mjs); w razie braku albo błędu atrapa.
export function renderArt(spec, size, Art) {
  const sz = size || { w: 480, h: 270 };
  try {
    if (!spec) return fallbackShipArt({}, sz);
    if (spec.type === 'rank') return rankArt(spec.n, sz);
    if (spec.type === 'ports') return portsCollage(spec, sz, Art);
    if (Art && typeof Art.render === 'function') { const s = Art.render(spec, { ...sz, label: spec.name || spec.label || '' }); if (s) return s; }
  } catch (e) { /* rysunek nie może zepsuć okna */ }
  if (spec && spec.type === 'port') return fallbackPortArt(spec, sz);
  return fallbackShipArt({ name: spec && (spec.name || spec.key) }, sz);
}
