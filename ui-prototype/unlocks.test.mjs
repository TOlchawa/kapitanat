// Testy odblokowań i okna gratulacji (bez przeglądarki): node unlocks.test.mjs
import * as U from './unlocks.mjs';
import * as M from './prestige.mjs';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } };

const fakeShips = [
  { key: 'kuter', name: 'Duży kuter rybacki 25 m', L: 25, B: 7, vKn: 10, stopKm: 0.15 },
  { key: 'coaster', name: 'Kabotażowiec 3000 dwt', L: 90, B: 14, vKn: 11.5, stopKm: 0.9358 },
  { key: 'feeder', name: 'Feeder 1000 TEU', L: 150, B: 23, vKn: 18, stopKm: 1.2 },
  { key: 'ulcc', name: 'Supertankowiec ULCC 440 000 dwt', L: 380, B: 68, vKn: 16.5, stopKm: 9 },
  { key: 'carrierw', name: 'Lotniskowiec szerokokadłubowy (koncepcyjny)', L: 333, B: 52, vKn: 31, stopKm: 2.5 },
  { key: 'lngq', name: 'Gazowiec LNG typu Q-Flex 211 000 m³', L: 315, B: 50, vKn: 19.5, stopKm: 3.3 },
  { key: 'lngm', name: 'Gazowiec LNG typu Moss 147 000 m³', L: 289.5, B: 49, vKn: 19, stopKm: 2.7 },
  { key: 'heavylift', name: 'Statek ciężarowy z platformą (typ Vanguard)', L: 275, B: 70, vKn: 12, stopKm: 2.2, only: ['exit'] },
];
const shipMin = { 'lngq.ballast': 4.9, 'lngq.laden': 5.1, 'lngm.ballast': 4.7, 'lngm.laden': 4.9, 'kuter.ballast': 0.02, 'kuter.laden': 0.28, 'coaster.ballast': 2.11, 'coaster.laden': 2.58, 'feeder.ballast': 3.12, 'feeder.laden': 3.46, 'ulcc.ballast': 6.01, 'ulcc.laden': 6.73, 'carrierw.ballast': 4.7, 'carrierw.laden': 4.9, 'heavylift.ballast': 5.17, 'heavylift.laden': 5.51 };
const ports = [
  { id: 'alg', name: 'Algeciras', country: 'Hiszpania', note: 'Zatoka Algeciras: długi falochron. Kontury z OpenStreetMap.', types: ['dock', 'exit'] },
  { id: 'sin', name: 'Singapur (Pasir Panjang)', country: 'Singapur', note: 'Terminale na półwyspach.', types: ['dock', 'exit'] },
  { id: 'sha', name: 'Szanghaj (Yangshan)', country: 'Chiny', note: '', types: ['dock', 'exit'] },
  { id: 'gdy', name: 'Gdynia', country: 'Polska', note: '', types: ['dock', 'exit', 'transit'] },
];
const portMin = { alg: 2.11, sin: 2.41, sha: 2.49, gdy: 2.52 };
const ctx = {
  ships: fakeShips, shipMin, ports, portMin, isOpen: M.isOpen, rankNames: M.RANKS, levelPts: (k) => 2 * M.PARAMS.R0 * M.PARAMS.KAPPA ** k, fmtPts: M.fmtPts,
  maneuversOpen: (k, pi) => (k === 'coaster' ? 12 : 3),
};
const cat = U.buildCatalogue(ctx);
const st = (prestige) => ({ prestige, mu: M.level(prestige) });
const ids = (arr) => arr.map((d) => d.id);

// 1. katalog: unikalne id, szkoleniowe statki bez odblokowań, 11 rang
ok(new Set(ids(cat)).size === cat.length, 'id są unikalne');
ok(!cat.some((d) => d.id === 'ship:kuter'), 'kuter (szkoleniowy) nie ma odblokowania');
ok(cat.filter((d) => d.kind === 'rank').length === M.RANKS.length - 1, 'rangi 1…n');
ok(cat.find((d) => d.id === 'load:coaster') && !cat.find((d) => d.id === 'load:nic'), 'ładunek kabotażowca');

// 1b. nowe statki (plan 2026-12-11): opis z własnego tekstu, a statek z ograniczeniem (ONLY_TYPES) dostaje zdanie o rodzaju zadań
{
  const hl = cat.find((d) => d.id === 'ship:heavylift'), cw = cat.find((d) => d.id === 'ship:carrierw');
  ok(hl && cw, 'katalog ma oba nowe statki');
  const lg = cat.find((d) => d.id === 'ship:lngm'); ok(lg, 'katalog ma gazowiec');
  const bl = lg.body(st(1e300));
  ok(/Moss/.test(bl.text) && /kule/.test(bl.text) && !/wyłącznie w zadaniach/.test(bl.text), 'gazowiec: własny opis (kule Moss), bez ograniczenia rodzajów zadań');
  ok(bl.chips.includes('szerokość 49 m'), 'plakietka z szerokością gazowca');
  const lq = cat.find((d) => d.id === 'ship:lngq'); ok(lq, 'katalog ma gazowiec Q-Flex');
  const bq = lq.body(st(1e300));
  ok(/Q-Flex/.test(bq.text) && /membranowe/.test(bq.text) && bq.chips.includes('szerokość 50 m') && !/kule/.test(bq.text.replace('z kulami','')), 'gazowiec Q-Flex: własny opis (membrana, dwie śruby), plakietka z szerokością');
  const bh = hl.body(st(1e300)), bc = cw.body(st(1e300));
  ok(/Vanguard/.test(bh.text) && /szerokokadłubowy/.test(bc.text), 'opisy własne, nie ogólny tekst o nowym statku');
  ok(/wyłącznie w zadaniach typu: wyjście z portu\./.test(bh.text), 'statek ciężarowy: zdanie „tylko wyjście z portu”: ' + bh.text.slice(-70));
  ok(!/wyłącznie w zadaniach/.test(bc.text), 'lotniskowiec szerokokadłubowy bez ograniczenia');
  ok(bh.chips.includes('szerokość 70 m') && bc.chips.includes('szerokość 52 m'), 'plakietki z szerokością');
}

// 2. start gry: nic nie jest otwarte poza tym, co ma gracz od zera; brak listy = stan wyjściowy
const s0 = st(0);
ok(U.isBaseline(null) && U.isBaseline(undefined) && !U.isBaseline([]), 'isBaseline');
ok(U.freshOnes(cat, [], s0).length === 0, 'na starcie nic nowego (prestiż 0)');
const baseIds = U.openIds(cat, st(3e5));
ok(baseIds.includes('rank:1') && baseIds.includes('rank:2'), 'rangi 1 i 2 przy 3e5 pkt');

// 3. skok: kolejka układa się: ranga → statek → port (ładunek jeszcze zamknięty)
const big = st(5e5);                                   // coaster.ballast (2,11) otwarty: 20·100^2,11 ≈ 3,3e5; laden 2,58 jeszcze nie
const f1 = U.freshOnes(cat, U.markSeen([], []), big);
const q1 = U.buildQueue(f1, big);
ok(q1[0].kind === 'rank' && q1[q1.length - 1].kind === 'port', 'kolejność: ranga na początku, port na końcu: ' + q1.map((c) => c.kind).join(','));
ok(q1.some((c) => c.kind === 'ship' && c.title.includes('Kabotażowiec')), 'jest statek');
ok(!q1.some((c) => c.kind === 'load'), 'ładunek jeszcze zamknięty');
const shipCard = q1.find((c) => c.kind === 'ship');
ok(/balaście/.test(shipCard.text) && /Na razie/.test(shipCard.text), 'tekst statku mówi o balaście: ' + shipCard.text.slice(-90));
ok(shipCard.chips.some((c) => /90 m/.test(c)) && shipCard.chips.some((c) => /11,5/.test(c)) && shipCard.chips.some((c) => /940 m/.test(c)), 'plakietki statku: ' + shipCard.chips.join(' | '));
ok(shipCard.art.type === 'ship' && shipCard.art.key === 'coaster', 'obrazek statku');
ok(q1.find((c) => c.kind === 'port').title === 'Algeciras', 'otwiera się tylko Algeciras');

// 4. widziane: po zapisaniu id nic nowego, a kolejny próg daje tylko różnicę
const seen1 = U.markSeen([], q1.flatMap((c) => c.ids));
ok(U.freshOnes(cat, seen1, big).length === 0, 'po zapisaniu widzianych nic nowego');
ok(JSON.stringify(U.markSeen(seen1, seen1)) === JSON.stringify(seen1), 'markSeen idempotentne');
const f2 = U.freshOnes(cat, seen1, st(4e6));          // laden coaster (2,58 → 20·100^2,58 ≈ 2,9e6) i porty singapur, szanghaj, gdynia
const q2 = U.buildQueue(f2, st(4e6));
ok(q2.some((c) => c.kind === 'load' && /załadowany/.test(c.title)), 'ładunek kabotażowca: ' + q2.map((c) => c.kind + ':' + c.title).join(' | '));
const portCard = q2.find((c) => c.kind === 'port');
ok(portCard && portCard.ids.length === 3 && portCard.art.type === 'ports' && portCard.art.ids.length === 3, 'trzy porty naraz = jedno okno z kolażem');
ok(portCard.title.includes('Singapur') && portCard.label === 'Nowe porty', 'tytuł grupy portów: ' + portCard.title);

// 5. statek i jego ładunek naraz: jedno okno (statek), tekst o obu załadowaniach
const f3 = U.freshOnes(cat, [], st(1e10));
const q3 = U.buildQueue(f3, st(1e10));
ok(!q3.some((c) => c.kind === 'load'), 'ładunek wchłonięty przez statek przy skoku o wiele poziomów');
ok(q3.find((c) => c.kind === 'ship' && c.art.key === 'coaster').ids.includes('load:coaster'), 'wchłonięty ładunek idzie na listę widzianych razem ze statkiem');
ok(/zarówno w balaście, jak i załadowanym/.test(q3.find((c) => c.kind === 'ship' && c.art.key === 'coaster').text), 'tekst „oba załadowania”');
ok(q3.filter((c) => c.kind === 'rank').length === 4 && q3.filter((c) => c.kind === 'rank')[0].title === 'Marynarz', 'rangi w kolejności rosnącej');

// 6. deskryptory zewnętrzne (rejsy, kanały, piraci): statyczny tekst, nieznany rodzaj, błąd predykatu
const ext = [
  { id: 'voyage:short', kind: 'voyage', title: 'Rejsy krótkie', text: 'Płyń z portu do portu.', art: { type: 'poster', key: 'short' }, open: (s) => s.prestige >= 1e6, order: 1e6 },
  { id: 'event:pirates', kind: 'event', title: 'Piraci', text: 'Uwaga na łodzie.', art: { type: 'poster', key: 'pirates' }, open: (s) => s.prestige >= 1e9 },
  { id: 'x:dziwny', kind: 'wymyslony', title: 'Coś nowego', text: 'Nowość.', open: () => true },
  { id: 'x:bug', kind: 'voyage', title: 'Zepsuty', text: '', open: () => { throw new Error('boom'); } },
];
const qe = U.buildQueue(U.freshOnes([...cat, ...ext], [], st(1e12)), st(1e12));
ok(qe.some((c) => c.title === 'Rejsy krótkie') && qe.some((c) => c.title === 'Piraci'), 'zewnętrzne trafiają do kolejki');
ok(!qe.some((c) => c.title === 'Zepsuty'), 'błąd predykatu pomijany');
const iv = qe.findIndex((c) => c.title === 'Rejsy krótkie'), ie = qe.findIndex((c) => c.title === 'Piraci'), ix = qe.findIndex((c) => c.title === 'Coś nowego');
ok(iv < ie && ie < ix, 'rejs przed wydarzeniem przed nieznanym rodzajem');
ok(qe[ix].label === 'Nowa możliwość', 'etykieta nieznanego rodzaju');

// 7. obrazki
const Art = { render: (spec, o) => '<svg data-t="' + spec.type + '" data-w="' + o.w + '"></svg>' };
ok(/^<svg/.test(U.renderArt({ type: 'rank', n: 3 }, { w: 480, h: 270 }, Art)) && /Naramiennik/.test(U.renderArt({ type: 'rank', n: 3 }, null, Art)), 'ranga rysowana lokalnie');
ok(/data-t="ship"/.test(U.renderArt({ type: 'ship', key: 'coaster' }, { w: 480, h: 270 }, Art)), 'statek przez Art.render');
ok(/<svg/.test(U.renderArt({ type: 'ship', key: 'coaster', name: 'X' }, { w: 480, h: 270 }, null)), 'atrapa statku bez Art');
ok(/<svg/.test(U.renderArt({ type: 'port', id: 'alg', name: 'A' }, { w: 480, h: 270 }, { render: () => { throw new Error('x'); } })), 'atrapa portu przy błędzie Art');
const col = U.renderArt({ type: 'ports', ids: ['a', 'b', 'c'], names: ['A', 'B', 'C'] }, { w: 480, h: 270 }, Art);
ok((col.match(/data-t="port"/g) || []).length === 3 && /aria-label="A, B, C"/.test(col), 'kolaż trzech portów');
for (let k = 1; k <= 11; k++) ok(U.rankArt(k).includes('</svg>'), 'rankArt ' + k);
ok(U.rankArt(11).match(/<polygon/g).length === 7, 'ranga 11: siedem gwiazd');
ok(U.rankArt(2).match(/width="240" height="13"/g).length === 2, 'ranga 2: dwie belki');

// 8. drobiazgi
ok(U.fmtNum(1.2, 1) === '1,2' && U.fmtNum(11.5, 1) === '11,5' && U.fmtNum(90) === '90', 'fmtNum');
ok(U.pl(1, 'port', 'porty', 'portów') === 'port' && U.pl(3, 'port', 'porty', 'portów') === 'porty' && U.pl(5, 'port', 'porty', 'portów') === 'portów' && U.pl(12, 'port', 'porty', 'portów') === 'portów' && U.pl(22, 'port', 'porty', 'portów') === 'porty', 'pl');
ok(U.joinPl(['A']) === 'A' && U.joinPl(['A', 'B']) === 'A i B' && U.joinPl(['A', 'B', 'C']) === 'A, B i C', 'joinPl');
ok(U.esc('<a href="x">&</a>') === '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;', 'esc');

console.log(bad ? bad + ' z ' + n + ' sprawdzeń nie przeszło' : 'wszystkie ' + n + ' sprawdzeń przeszło');
process.exit(bad ? 1 : 0);
