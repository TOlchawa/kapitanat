// Widok 3D z mostka (plan: docs/widok-z-mostka.md): czyste funkcje, bez przeglądarki i bez Three.js, żeby dało się je sprawdzić w Node.
// Oko kapitana to JEDNO miejsce na statek: środek „nawigacyjnego” domu z `decorFor` (template.html) i wysokość z `shipDims` (replay3d.mjs). Układ statku: x do przodu (dziób +),
// y na prawą burtę (+), h nad wodą [m]; kąty rozglądania w stopniach względem dziobu (yaw + w prawo, pitch + w górę).
// Scenę rysuje replay3d.mjs (`setEye`), a ten moduł mówi, GDZIE jest oko, JAKIE ma pole widzenia, JAK daleko wolno się rozglądać i KIEDY lornetka musi się sama skończyć.

export const BV = {
  YAW: 100,                                // za plecami jest ściana: rozglądanie do ±100° od dziobu
  PITCH_MIN: -35, PITCH_MAX: 25,           // w dół do pokładu przed dziobem, w górę do nieba
  ZOOM: { min: 3, max: 12, def: 7 },       // lornetka: krotność (7× jak lornetka morska 7×50)
  BASE_H: 72,                              // pole poziome widoku z mostka na ekranie poziomym [°]
  PORTRAIT_V: 75,                          // pole pionowe na telefonie pionowo (poziomo wychodzi ok. 65° w kadrze 360×430)
  MIN_V: 40, MAX_H: 100,                   // krótki ekran poziomo: pionowo nie mniej niż 40°, poziomo nie więcej niż 100°
  LAG: 0.1,                                // czas widoku = koniec zapisu − 0,1 s, żeby zawsze była następna próbka do interpolacji
  AUTO_S: 20,                              // lornetka kończy się, gdy prognoza pokazuje kontakt w ciągu tylu sekund
};

// Który z domów oznaczonych `bridge` w `decor` jest nawigacyjny (indeks wśród wpisów `bridge`; domyślnie pierwszy).
// ULCV ma dwa domy (tylny z kominem i przedni: mostek jest w przednim), reszta rozwiązuje się sama: statek ciężarowy ma sterówkę na dziobie (wpis 0), lotniskowce wyspę (wpis 0).
export const NAV_HOUSE = { ulcv: 1, heavylift: 0, carrier: 0, carrierw: 0 };
// Wysokość oka nad wodą ustawiona ręcznie [m], gdy wzór z `shipDims` daje coś nierealnego: oba lotniskowce (wzór dałby ok. 55 m, część 3.3 planu) i gazowiec Moss
// (kule 41,6 m zasłaniają wszystko przed dziobem; potrzeba ≥ 58 m, żeby woda zasłonięta przed dziobem nie przekraczała limitu 500 m z SOLAS V/22).
export const EYE_FIX = { carrier: 40, carrierw: 40, lngm: 58 };

// decor: [{ x0, x1, w, kind, y0?, y1? }] w ułamkach długości (x) i połowy szerokości (y). Zwraca { i (indeks w decor), d } albo null, gdy statek nie ma domu.
export function navHouse(key, decor) {
  const idx = [];
  (decor || []).forEach((d, i) => { if (d.kind === 'bridge') idx.push(i); });
  if (!idx.length) return null;
  const k = Math.min(NAV_HOUSE[key] || 0, idx.length - 1);
  return { i: idx[k], d: decor[idx[k]] };
}

// Oko: { x, y, h, house } w metrach (house: indeks wpisu `decor`, którego NIE rysujemy w widoku z mostka, bo kamera stoi w jego środku).
// dm: wynik shipDims(key, L, B, T, Tl). Wysokość: mały statek (< 40 m) 0,8 wysokości kabiny nad pokładem, lotniskowiec 1,5 wysokości wyspy + 0,5 m, reszta 1,11 wysokości domu
// (dom i sterówka nad nim; patrz buildShipGeo). Bez domu (nie zdarza się w grze) oko jest na środku, na wysokości 0,8 m nad pokładem.
export function eyeFor(key, L, B, dm, decor) {
  const nh = navHouse(key, decor), half = B / 2, car = key === 'carrier' || key === 'carrierw';
  let x = 0, y = 0, h = dm.F + 0.8, house = -1;
  if (nh) {
    const d = nh.d;
    x = (d.x0 + d.x1) / 2 * L;
    y = d.y0 != null && d.y1 != null ? (d.y0 + d.y1) / 2 * half : 0;
    h = L < 40 ? dm.F + 0.8 * dm.bridgeH : car ? dm.F + 1.5 * dm.bridgeH + 0.5 : dm.F + 1.11 * dm.bridgeH;
    house = nh.i;
  }
  if (EYE_FIX[key] != null) h = EYE_FIX[key];
  return { x, y, h, house };
}

// Odległość do widocznego horyzontu z wysokości oka [km]: wzór geometryczny 3,57·√h (bez refrakcji).
export const horizonKm = (h) => 3.57 * Math.sqrt(Math.max(0, h));

// Pole widzenia (pionowe, w stopniach, bo tego chce kamera Three.js) dla kadru w pikselach.
// Pion: 75° (poziomo ok. 65° w kadrze 360×430). Poziom: 72° poziomo, ale pionowo co najmniej 40° (krótki telefon poziomo: poziomo rośnie, do 100°).
export function fovFor(w, h) {
  const asp = w > 0 && h > 0 ? w / h : 1.6, D = Math.PI / 180;
  if (asp < 1) return BV.PORTRAIT_V;
  let v = 2 * Math.atan(Math.tan(BV.BASE_H * D / 2) / asp) / D;
  if (v < BV.MIN_V) v = BV.MIN_V;
  const hMax = 2 * Math.atan(Math.tan(v * D / 2) * asp) / D;
  if (hMax > BV.MAX_H) v = 2 * Math.atan(Math.tan(BV.MAX_H * D / 2) / asp) / D;
  return v;
}
// Pole widzenia poziome dla pola pionowego i proporcji kadru (do podpisów i testów).
export const hFovOf = (vFov, w, h) => 2 * Math.atan(Math.tan(vFov * Math.PI / 360) * (w / h)) * 180 / Math.PI;

export const clampYaw = (yaw) => Math.max(-BV.YAW, Math.min(BV.YAW, yaw));
export const clampPitch = (p) => Math.max(BV.PITCH_MIN, Math.min(BV.PITCH_MAX, p));
export const clampZoom = (z) => Math.max(BV.ZOOM.min, Math.min(BV.ZOOM.max, z));

// Lornetka: pole widzenia dzieli się przez krotność (w mierze tangensa, jak prawdziwy zoom): 72° przy 7× daje ok. 11,9°.
export const binoFov = (vFov, zoom) => 2 * Math.atan(Math.tan(vFov * Math.PI / 360) / clampZoom(zoom)) * 180 / Math.PI;

// Rozglądanie: przeciągnięcie o (dx, dy) pikseli. Kąt na piksel wynika z pola widzenia, więc przy większym zoomie obraz obraca się wolniej.
// `vFov`: aktualne pole pionowe, `hpx`: wysokość kadru w pikselach. Znak: przeciągnięcie w prawo obraca widok w lewo (świat jedzie za palcem).
export function dragLook(look, dx, dy, vFov, hpx) {
  const per = vFov / Math.max(1, hpx);
  return { yaw: clampYaw(look.yaw - dx * per), pitch: clampPitch(look.pitch + dy * per) };
}

// Czas, który pokazuje widok na żywo: koniec zapisu minus LAG (nie wcześniej niż początek).
export const liveTime = (start, end) => Math.max(start, end - BV.LAG);

// Czy lornetka musi się teraz skończyć? Statek płynie dalej na ostatnich nastawach, a w lornetce nie ma sterowania.
// st: { contact (gra zatrzymana po zetknięciu), done (zadanie zaliczone albo zakończone), predT (czas do kontaktu z prognozy 30/60/90 s w sekundach, null = brak) }.
export function binoAutoExit(st) {
  if (st.contact) return 'contact';
  if (st.done) return 'done';
  if (st.predT != null && st.predT <= BV.AUTO_S) return 'pred';
  return null;
}

// Przycisk U przełącza widok, a Shift+U lornetkę (w widoku z mostka). Zwraca nazwę działania albo null.
export function keyAction(key, shift, st) {
  const k = String(key).toLowerCase();
  if (!st.open) return null;
  if (st.bino) {
    if (key === 'Escape' || (k === 'u' && shift)) return 'exitBino';
    if (k === 'u') return 'swap';
    if (key === '+' || key === '=') return 'zoomIn';
    if (key === '-' || key === '_') return 'zoomOut';
    if (key === 'ArrowLeft') return 'lookL';
    if (key === 'ArrowRight') return 'lookR';
    if (key === 'ArrowUp') return 'lookU';
    if (key === 'ArrowDown') return 'lookD';
  }
  if (k === ',' || k === '<') return 'lookL';
  if (k === '.' || k === '>') return 'lookR';
  if (key === 'PageUp') return 'lookU';
  if (key === 'PageDown') return 'lookD';
  if (key === 'Home') return 'center';
  if (k === 'u') return shift ? 'bino' : 'swap';
  return null;
}
