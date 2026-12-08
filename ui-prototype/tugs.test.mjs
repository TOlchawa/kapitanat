// Testy czystych funkcji holowników (tugs.mjs): histereza wygaszenia, pomiar wolnej wody, wybór trybu, animacja i położenie. Uruchomienie: node tugs.test.mjs
import * as T from './tugs.mjs';
let n = 0;
const ok = (c, msg) => { n++; if (!c) { console.error('BŁĄD: ' + msg); process.exit(1); } };
const near = (a, b, e, msg) => ok(Math.abs(a - b) <= e, msg + ' (jest ' + a + ', oczekiwano ' + b + ' ± ' + e + ')');

// 1. wygaszenie z histerezą (progi 40 % i 45 %)
ok(T.assistOffNext(false, 0.41) === false && T.assistOffNext(false, 0.39) === true, 'wygaszenie poniżej 40 %');
ok(T.assistOffNext(true, 0.44) === true && T.assistOffNext(true, 0.46) === false, 'powrót dopiero od 45 %');
let off = false, flips = 0; for (const e of [0.5, 0.41, 0.39, 0.42, 0.44, 0.43, 0.41, 0.46, 0.43]) { const o2 = T.assistOffNext(off, e); if (o2 !== off) flips++; off = o2; }
ok(flips === 2, 'histereza: dwie zmiany stanu, nie więcej (jest ' + flips + ')');

// 2. połowa szerokości kadłuba (prostokąt 100 × 20 ze ściętym dziobem)
const outline = [[50, 0], [40, 10], [-50, 10], [-50, -10], [40, -10]];
near(T.hullHalfAt(outline, 0), 10, 1e-9, 'szerokość w środku');
near(T.hullHalfAt(outline, 45), 5, 1e-9, 'szerokość na ściętym dziobie');
ok(T.hullHalfAt(outline, 60) === 0, 'poza kadłubem 0');

// 3. pomiar wolnej wody: ściana po prawej burcie 20 m od kadłuba (statek w początku układu, kurs 0 = północ, prawa burta = wschód)
const wall = (n, e) => e >= 10 + 20;
const s0 = { x: 0, y: 0, psi: 0 };
near(T.tugRoom(wall, s0, 0, 10, +1), 20, 1.01, 'odstęp do ściany po prawej');
ok(T.tugRoom(wall, s0, 0, 10, -1) === T.TUG.RAY_CAP, 'po lewej woda do końca zasięgu');
const wall2 = (n, e) => e >= 10 + 3;
near(T.tugRoom(wall2, s0, 0, 10, +1), 3, 1.01, 'statek tuż przy kei');
const s90 = { x: 0, y: 0, psi: Math.PI / 2 };                       // kurs na wschód: prawa burta = południe (n maleje)
near(T.tugRoom((n, e) => n <= -(10 + 15), s90, 0, 10, +1), 15, 1.01, 'obrót kursu: prawa burta na południe');

// 4. wybór trybu
ok(T.tugMode(null, 40, 100) === 'push', 'dość miejsca po stronie pchającego: pchanie');
ok(T.tugMode(null, 20, 100) === 'pull', 'brak miejsca dla pchającego, woda po stronie siły: ciągnięcie');
ok(T.tugMode(null, 20, 40) === 'none', 'brak miejsca z obu stron: holownik nie pracuje');
ok(T.tugMode('push', 34, 100) === 'push' && T.tugMode('push', 32, 100) === 'pull', 'próg pchania 33 m');
ok(T.tugMode('pull', 40, 100) === 'pull', 'ciągnięcie zostaje przy 40 m (histereza)');
ok(T.tugMode('pull', 46, 100) === 'push', 'po oddaleniu ponad 45 m wraca do pchania');
ok(T.tugMode('pull', 20, 53) === 'pull' && T.tugMode('pull', 20, 51) === 'none', 'ciągnięcie trwa, póki jest 52 m wody po stronie siły');
ok(T.tugMode(null, 20, 57) === 'none' && T.tugMode(null, 20, 59) === 'pull', 'ciągnięcie od 58 m wody');
ok(T.tugK({ mode: 'push' }) === 1 && T.tugK({ mode: 'pull' }) === 0.85 && T.tugK({ mode: 'none' }) === 0 && T.tugK({ mode: null }) === 1, 'mnożnik siły');

// 5. decyzja: statek burtą do kei po prawej (roomS mały, roomP duży)
{
  const tv = T.tugNew();
  T.tugDecide(tv, 0.5, false, 200, 3);                                // siła w prawo, do kei: pchanie od strony wody (lewa burta)
  ok(tv.mode === 'push' && tv.stT === -1 && tv.pfT === 0 && tv.visT === 1, 'siła do kei: pchanie z lewej burty');
  T.tugDecide(tv, -0.5, false, 200, 3);                               // siła w lewo, od kei: ciągnięcie z lewej burty (od strony wody)
  ok(tv.mode === 'pull' && tv.stT === -1 && tv.pfT === 1, 'siła od kei: ciągnięcie z lewej burty, ta sama burta co pchanie');
  T.tugDecide(tv, -0.5, false, 200, 60);                              // statek oddalił się od kei o 60 m
  ok(tv.mode === 'push' && tv.stT === 1 && tv.pfT === 0, 'po oddaleniu wraca do pchania z burty od kei');
  T.tugDecide(tv, -0.5, true, 200, 60);                               // wygaszony przez prędkość
  ok(tv.visT === 0 && tv.mode === 'push', 'wygaszony: ukryty, tryb zapamiętany');
  T.tugDecide(tv, -0.5, false, 10, 10);                               // wąski dok
  ok(tv.mode === 'none' && tv.visT === 0, 'brak miejsca z obu stron: holownik wyłączony');
  T.tugDecide(tv, 0, false, 10, 10);
  ok(tv.mode === null && tv.visT === 0 && tv.ghT === 1, 'nastawa 0: duszek');
  const tl = T.tugNew(); T.tugDecide(tl, 0.5, false, 3, 200);          // kei po lewej, siła w prawo (od kei): ciągnięcie z prawej burty
  ok(tl.mode === 'pull' && tl.stT === 1, 'kei po lewej, siła od kei: ciągnięcie z prawej burty');
}
// duszek nie skacze między burtami, gdy z obu stron ciasno
{
  const tv = T.tugNew(); let sw = 0, last = tv.stT;
  for (let i = 0; i < 20; i++) { T.tugDecide(tv, 0, false, 10, 12); if (tv.stT !== last) { sw++; last = tv.stT; } }
  ok(sw <= 1, 'duszek przechodzi najwyżej raz (' + sw + ')');
}

// 6. animacja
{
  const tv = T.tugNew(); T.tugDecide(tv, 0.5, false, 200, 200); tv.gh = 0;
  for (let i = 0; i < 6; i++) T.tugAnimate(tv, 1 / 60);
  ok(tv.vis > 0.1 && tv.vis < 0.2, 'pojawianie się w ok. 0,7 s');
  T.tugDecide(tv, -0.5, false, 200, 200); T.tugDecide(tv, -0.5, false, 3, 200);    // teraz pchanie od strony kei niemożliwe
  const t0 = tv.st; ok(tv.stT !== t0 || tv.pfT === 1, 'cel zmieniony');
  for (let i = 0; i < 60 * 8; i++) T.tugAnimate(tv, 1 / 60);
  ok(Math.abs(tv.st - tv.stT) < 1e-9 && Math.abs(tv.pf - tv.pfT) < 1e-9 && Math.abs(tv.vis - 1) < 1e-9, 'po 8 s stan dotarł do celu');
  const sw = T.tugNew(); sw.st = -1; sw.stT = 1; sw.vis = 1; sw.visT = 1; sw.gh = 0; sw.ghT = 0;
  let steps = 0; while (Math.abs(sw.st - 1) > 1e-9 && steps < 1e4) { T.tugAnimate(sw, 1 / 60); steps++; }
  near(steps / 60, 3, 0.1, 'obejście statku trwa ok. 3 s');
  const hid = T.tugNew(); hid.st = -1; hid.stT = 1; hid.vis = 0; hid.visT = 0; hid.gh = 0; hid.ghT = 0; T.tugAnimate(hid, 1 / 60);
  ok(hid.st === 1, 'niewidoczny holownik staje od razu na stanowisku');
}

// 7. położenie i lina
{
  const tv = T.tugNew(); const L = 150, hw = 11.5, bx0 = 0.38 * L;
  tv.st = -1; tv.pf = 0;
  let p = T.tugPose(tv, bx0, L, hw);
  near(p.lat, -(hw + 14.5), 1e-9, 'pchający z lewej: odległość od burty'); near(p.hd, Math.PI / 2, 1e-9, 'pchający z lewej: dziobem w prawo (do statku)'); near(p.lon, bx0, 1e-9, 'bez przesunięcia wzdłuż statku');
  tv.st = 1; tv.pf = 1; p = T.tugPose(tv, bx0, L, hw);
  near(p.lat, hw + 39, 1e-9, 'ciągnący z prawej: środek 39 m od burty'); near(p.hd, Math.PI / 2, 1e-9, 'ciągnący z prawej: dziobem w prawo (od statku)');
  const ln = T.tugLine(p, 0, tv.st, hw);
  near(ln[1], hw, 1e-9, 'lina zaczyna się na burcie'); near(ln[3], hw + 25, 1e-9, 'lina kończy się 25 m od burty, na rufie holownika'); near(ln[0], ln[2], 1e-9, 'lina poprzeczna');
  tv.st = 0; tv.pf = 0; p = T.tugPose(tv, bx0, L, hw);
  near(p.lon, L / 2 + T.TUG.END, 1e-9, 'obchodzący stoi za dziobem'); near(p.lat, 0, 1e-9, 'obchodzący na osi statku'); near(Math.abs(p.hd), 0, 1e-9, 'obchodzący równolegle do statku');
  const ps = T.tugPose(tv, -bx0, L, hw); near(ps.lon, -(L / 2 + T.TUG.END), 1e-9, 'grupa rufowa obchodzi rufę');
  ok(T.tugLineAlpha({ vis: 1, pf: 1, st: 1 }) === 1 && T.tugLineAlpha({ vis: 1, pf: 0, st: 1 }) === 0 && T.tugLineAlpha({ vis: 1, pf: 1, st: 0.5 }) === 0, 'lina tylko u ciągnącego na stanowisku');
  ok(T.tugAlpha({ vis: 0, gh: 1 }) === 0.35 && T.tugAlpha({ vis: 0.8, gh: 0 }) === 0.8, 'przezroczystość: duszek 35 %');
}
console.log('tugs.test.mjs: ' + n + ' sprawdzeń OK');
