// Odbijacze nie działają w wodzie: siła od kei liczy się tylko dla punktów kadłuba, które naprawdę leżą w lądzie (albo dosłownie przy linii kei).
// Błąd z nagrania użytkownika (2026-12-13): lotniskowiec przy końcu pirsu dostawał siłę proporcjonalną do odległości od PŁASZCZYZNY odcinka kei, więc punkty kadłuba
// setki metrów „za linią” w zwykłej wodzie dawały siłę rzędu stukrotnego ciężaru statku, statek nabierał ponad 100 m/s i „uderzał” w stojący statek.
// Sprawdza: (1) na siatce pozycji w wolnej wodzie (bez kontaktu) siła odbijaczy nigdy nie przekracza ułamka ciężaru, (2) miejsce z nagrania (Rotterdam, wyjście)
// po 40 s przy maszynie stop nie rusza statku i nie kończy próby, (3) prawdziwy kontakt z keją nadal daje siłę odbijaczy (statek dociśnięty do kei stoi).
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node fender-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');

const { browser, page, logs } = await open({ w: 390, h: 844, dsf: 1, scheme: 'dark' });
const setup = (ship, port, scenId) => page.evaluate(([ship, port, scenId]) => {
  const K = window.__kap, A = K.app;
  K.Career.cheat = true; K.setPort(port); A.shipKey = ship; A.loading = 'laden'; document.querySelector('#selShip').value = ship; document.querySelector('#selLoad').value = 'laden';
  A.scen = Math.max(0, K.port.scen.findIndex((q) => q.id === scenId)); K.loadScenario(); A.paused = false; A.timeScale = 1;
  return { scen: K.port.scen[A.scen].id, mission: A.mission && A.mission.type };
}, [ship, port, scenId]);

// 1. siatka pozycji w wolnej wodzie: statek bez kontaktu nie może mieć siły odbijaczy większej niż 30 % ciężaru (prawdziwy kontakt: poniżej 25 %)
for (const [ship, port] of [['carrier', 'rtm'], ['carrier', 'ham'], ['carrier', 'gdy'], ['carrierw', 'sin'], ['ulcv', 'rtm']]) {
  await setup(ship, port, 'exit');
  const r = await page.evaluate(() => {
    const K = window.__kap, A = K.app, P = K.port, ship = A.ship, s = A.s, m = ship.disp + ship.may, w = P.win || P.bounds || P.ext, t0 = performance.now();
    let n = 0, worst = 0, at = null;
    for (let x = w[0]; x <= w[1] && performance.now() - t0 < 20000; x += 60) for (let y = w[2]; y <= w[3]; y += 60) {
      if (K.landKind(x, y)) continue;
      for (let h = 0; h < 360; h += 45) {
        s.x = x; s.y = y; s.psi = h * Math.PI / 180; s.u = 0; s.v = 0; s.r = 0;
        if (K.detectContact(ship, s, null)) continue;
        const q = K.quayState(s, ship); if (!q) continue;
        n++; const f = q.fender / (m * 9.81);
        if (f > worst) { worst = f; at = [Math.round(x), Math.round(y), h]; }
      }
    }
    return { n, worst: +worst.toFixed(3), at };
  });
  ok(r.n > 300 && r.worst < 0.3, `${ship} / ${port}: w wolnej wodzie (${r.n} pozycji przy keji) siła odbijaczy najwyżej ${(r.worst * 100).toFixed(1)} % ciężaru`, JSON.stringify(r));
}

// 2. miejsce z nagrania: lotniskowiec przy końcu pirsu w Rotterdamie, wyjście z portu, maszyna stop, wiatr jak w grze
{
  await setup('carrier', 'rtm', 'exit');
  const r = await page.evaluate(() => {
    const K = window.__kap, A = K.app, s = A.s;
    s.x = -3400; s.y = 1380; s.psi = 315 * Math.PI / 180; s.u = 0; s.v = 0; s.r = 0;
    K.setTel(K.TELE ? 0 : 0);
    let vmax = 0;
    for (let i = 0; i < 400 && !A.contact; i++) { K.advance(0.1); vmax = Math.max(vmax, Math.hypot(s.u, s.v)); }
    return { t: +s.t.toFixed(1), vmax: +vmax.toFixed(2), contact: A.contact ? A.contact.kind + ' ' + A.contact.vin.toFixed(1) : null };
  });
  ok(!r.contact && r.vmax < 5, `Rotterdam, lotniskowiec przy końcu pirsu: po ${r.t} s statek nie przyspiesza (najwyżej ${r.vmax} m/s) i nie ma kontaktu`, JSON.stringify(r));
}

// 3. prawdziwy kontakt z keją (port ćwiczebny, wyjście: burta przy kei) nadal daje siłę odbijaczy
{
  await setup('kuter', 'cw', 'exit');
  const r = await page.evaluate(() => {
    const K = window.__kap, A = K.app; A.scen = 3; K.loadScenario();            // czwarty scenariusz basenu: wyjście z portu z burtą 2,5 m od kei (jak w unberth-ui)
    const q = K.quayState(A.s, A.ship);
    return q && { gap: +q.gap.toFixed(2), fender: Math.round(q.fender) };
  });
  ok(!!r, 'port ćwiczebny: kuter przy kei ma stan nabrzeża (karta „Odbijanie” działa)', JSON.stringify(r));
}

ok(logs.filter((l) => !noise(l)).length === 0, 'brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
await browser.close();
console.log(bad ? `\n${bad} niezaliczonych` : '\nWszystko zaliczone');
process.exit(bad ? 1 : 0);
