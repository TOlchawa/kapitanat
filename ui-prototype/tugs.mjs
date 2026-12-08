// Holowniki: tryb pracy (pchanie, ciągnięcie na linie, brak miejsca), wygaszenie przy prędkości i stan wizualny holownika (położenie wokół kadłuba, obrót, przezroczystość).
// Czyste funkcje bez przeglądarki: dane z gry (stan statku, odstępy od lądu) dostają od wywołującego, a ich wynik jest zapisywany w stanie statku (`s.tv`), więc cofnięcie
// czasu, predykcja i powtórka 3D widzą dokładnie to samo co ekran gry. Układ statku jak w sim.mjs: x w stronę dziobu, y w stronę prawej burty.
// Fizyka (sim.mjs, `step`) dostaje od tego modułu tylko mnożnik siły `tugK`: pchanie 1, ciągnięcie 0,85, brak miejsca 0.

export const TUG = {
  LEN: 28,            // długość holownika [m]; pchający stoi dziobem do burty, w poprzek statku, więc zajmuje tyle wody
  PUSH_ROOM: 33,      // pchanie potrzebuje wolnej wody po stronie holownika: długość + zapas 5 m [m]
  PUSH_BACK: 45,      // z ciągnięcia wraca do pchania dopiero, gdy statek oddali się od przeszkody o tyle [m] (histereza)
  LINE: 25,           // długość liny holowniczej [m]
  PULL_ROOM: 58,      // ciągnięcie potrzebuje wolnej wody po stronie siły: lina + długość holownika + zapas [m]
  PULL_KEEP: 52,      // ciągnięcie trwa, dopóki tej wody jest co najmniej tyle (histereza)
  PULL_EFF: 0.85,     // siła ciągnięcia względem pchania (lina pod kątem zamienia część siły na pionową)
  PUSH_DIST: 14.5,    // środek holownika od burty przy pchaniu [m]
  OFF: 0.4,           // wygaszenie: poniżej tej części pełnej siły holownik jest ukryty
  ON: 0.45,           // powrót od tej części (histereza, żeby nie migotało)
  SWING: 0.67,        // jak szybko holownik obchodzi statek [stanowisko/s] (cały obrót ok. 3 s)
  TURN: 0.67,         // jak szybko zmienia się z pchającego w ciągnącego [1/s]
  FADE: 1.5,          // pojawianie się i znikanie [1/s]
  END: 24,            // o ile za dziób albo rufę wychodzi holownik, obchodząc statek [m]
  SPACING: 14,        // odstęp między holownikami jednej grupy wzdłuż statku [m]
  RAY_STEP: 2,        // krok pomiaru wolnej wody [m]
  RAY_CAP: 70,        // dalej niż tyle nie mierzymy [m]
};
TUG.PULL_DIST = TUG.LINE + TUG.LEN / 2;       // środek ciągnącego holownika od burty [m]

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const toward = (v, t, dv) => (t > v ? Math.min(t, v + dv) : Math.max(t, v - dv));

// Wygaszenie z histerezą: `off` to poprzedni stan, `eff` skuteczność przy tej prędkości (0…1 pełnej siły).
export const assistOffNext = (off, eff) => (off ? eff < TUG.ON : eff < TUG.OFF);

// Połowa szerokości kadłuba na wysokości x (obrys [[bx, by]…], symetryczny); 0, gdy x leży poza kadłubem.
export function hullHalfAt(outline, x) {
  let m = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
    const t = (x - a[0]) / (b[0] - a[0]);
    m = Math.max(m, Math.abs(a[1] + (b[1] - a[1]) * t));
  }
  return m;
}

// Wolna woda od burty na wysokości bx po jednej stronie (side −1 lewa, +1 prawa) do pierwszej twardej przeszkody; isLand(n, e) → true, gdy punkt nie jest wodą.
// Próbkujemy co RAY_STEP, wynik z dokładnością do połowy kroku; nie więcej niż `cap`.
export function tugRoom(isLand, s, bx, hw, side, cap = TUG.RAY_CAP) {
  const c = Math.cos(s.psi), sn = Math.sin(s.psi);
  for (let d = 0.5; d <= cap; d += TUG.RAY_STEP) {
    const by = side * (hw + d), n = s.x + bx * c - by * sn, e = s.y + bx * sn + by * c;
    if (isLand(n, e)) return Math.max(0, d - TUG.RAY_STEP / 2);
  }
  return cap;
}

// Tryb pracy. prev: poprzedni ('push' | 'pull' | 'none' | null = świeża decyzja), roomOpp: wolna woda po stronie przeciwnej do siły (tam stałby pchający holownik),
// roomSame: wolna woda po stronie siły (tam stoi ciągnący). Pchanie, gdy się mieści; inaczej ciągnięcie; inaczej holownik nie pracuje.
// Z ciągnięcia wraca do pchania dopiero po oddaleniu (PUSH_BACK), ciągnięcie zostaje, póki jest dość wody (PULL_KEEP).
export function tugMode(prev, roomOpp, roomSame) {
  const pushOk = roomOpp >= (prev === 'pull' ? TUG.PUSH_BACK : TUG.PUSH_ROOM);
  if (pushOk) return 'push';
  return roomSame >= (prev === 'pull' ? TUG.PULL_KEEP : TUG.PULL_ROOM) ? 'pull' : 'none';
}
// Mnożnik siły dla fizyki.
export const tugK = (tv) => (tv.mode === 'none' ? 0 : tv.mode === 'pull' ? TUG.PULL_EFF : 1);

// Stan jednego rzędu holowników (dziób albo rufa). st: stanowisko wokół statku (−1 lewa burta … +1 prawa, 0 = za dziobem/rufą), pf: 0 pchanie … 1 ciągnięcie,
// vis: przezroczystość holownika pracującego, gh: przezroczystość „duszka” (holownik czeka przy nastawie 0). Pola z T na końcu to cele animacji.
export const tugNew = (st = -1) => ({ mode: null, d: 0, off: false, rP: TUG.RAY_CAP, rS: TUG.RAY_CAP, st, stT: st, pf: 0, pfT: 0, vis: 0, visT: 0, gh: 1, ghT: 1 });
export const tugCopy = (tv) => ({ ...tv });

// Decyzja (kilka razy na sekundę): p nastawa (−1…1, + = siła w prawo), off wygaszony przez prędkość, roomP i roomS wolna woda z lewej i z prawej burty.
export function tugDecide(tv, p, off, roomP, roomS) {
  tv.rP = roomP; tv.rS = roomS;
  if (Math.abs(p) < 0.001) {                       // czeka: zostaje na swojej burcie, a gdy tam brak miejsca, przechodzi na drugą
    tv.mode = null; tv.d = 0;
    const here = tv.stT < 0 ? roomP : roomS, other = tv.stT < 0 ? roomS : roomP;
    if (here < TUG.PUSH_ROOM && other > here) tv.stT = tv.stT < 0 ? 1 : -1;
    tv.pfT = 0; tv.visT = 0; tv.ghT = off ? 0 : 1;
    return;
  }
  const d = p > 0 ? 1 : -1;
  if (tv.d !== d) tv.mode = null;                  // zmiana kierunku: decyzja od nowa
  tv.d = d;
  tv.mode = tugMode(tv.mode, d > 0 ? roomP : roomS, d > 0 ? roomS : roomP);
  if (tv.mode !== 'none') { tv.stT = tv.mode === 'pull' ? d : -d; tv.pfT = tv.mode === 'pull' ? 1 : 0; }
  tv.visT = !off && tv.mode !== 'none' ? 1 : 0; tv.ghT = 0;
}

// Animacja co krok fizyki. Niewidoczny holownik od razu staje na swoim stanowisku (nie pływa niewidzialnie), widoczny płynnie obchodzi statek.
export function tugAnimate(tv, dt) {
  tv.vis = toward(tv.vis, tv.visT, TUG.FADE * dt);
  tv.gh = toward(tv.gh, tv.ghT, TUG.FADE * dt);
  if (tv.vis < 0.02 && tv.gh < 0.02) { tv.st = tv.stT; tv.pf = tv.pfT; return; }
  tv.st = toward(tv.st, tv.stT, TUG.SWING * dt);
  tv.pf = toward(tv.pf, tv.pfT, TUG.TURN * dt);
}
export function tugSnap(tv) { tv.vis = tv.visT; tv.gh = tv.ghT; tv.st = tv.stT; tv.pf = tv.pfT; }

// Przezroczystość do narysowania (pracujący albo duszek).
export const tugAlpha = (tv) => Math.max(tv.vis, 0.35 * tv.gh);
// Przezroczystość liny: tylko ciągnący holownik stojący już na swoim stanowisku.
export const tugLineAlpha = (tv) => tv.vis * smooth((tv.pf - 0.5) / 0.5) * smooth((Math.abs(tv.st) - 0.85) / 0.15);

// Położenie środka grupy w układzie statku: lat (+ prawa burta), lon (+ dziób), hd (kurs holownika względem statku [rad]; 0 = równolegle z dziobem do przodu).
// bx0: miejsce przyłożenia grupy (0,38 L dla dziobu, −0,38 L dla rufy), hw: połowa szerokości kadłuba tam, L: długość statku.
export function tugPose(tv, bx0, L, hw) {
  const dist = TUG.PUSH_DIST + (TUG.PULL_DIST - TUG.PUSH_DIST) * tv.pf;
  const end = Math.sign(bx0 || 1) * (L / 2 + TUG.END);
  return { lat: tv.st * (hw + dist), lon: bx0 + (end - bx0) * Math.sqrt(Math.max(0, 1 - Math.abs(tv.st))), hd: (2 * tv.pf - 1) * tv.st * Math.PI / 2 };
}
// Punkt w układzie holownika (f do przodu, r w prawo od jego dziobu) → układ statku, dla holownika o środku (lat, lon) i kursie hd.
export function tugPoint(pose, lonOff, f, r) {
  const c = Math.cos(pose.hd), sn = Math.sin(pose.hd);
  return [pose.lon + lonOff + f * c - r * sn, pose.lat + f * sn + r * c];
}
// Lina: od burty (bx, ±hw) do rufy holownika. Zwraca [x0, y0, x1, y1] w układzie statku.
export function tugLine(pose, lonOff, st, hw) {
  const a = tugPoint(pose, lonOff, -TUG.LEN / 2, 0);
  return [pose.lon + lonOff, Math.sign(st) * hw, a[0], a[1]];
}
